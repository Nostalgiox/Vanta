#include "vanta/steam/SteamScanner.hpp"
#include "vanta/steam/VdfParser.hpp"

#include <algorithm>
#include <cctype>
#include <cstdlib>
#include <fstream>
#include <iterator>
#include <set>
#include <stdexcept>
#include <system_error>

#ifdef _WIN32
#ifndef WIN32_LEAN_AND_MEAN
#define WIN32_LEAN_AND_MEAN
#endif
#ifndef NOMINMAX
#define NOMINMAX
#endif
#include <windows.h>
#include <cwchar>
#endif

namespace vanta::steam
{

    namespace
    {

        std::filesystem::path pathFromUtf8(const std::string &value)
        {
#if defined(__cpp_char8_t)
            return std::filesystem::path(std::u8string(
                reinterpret_cast<const char8_t *>(value.data()),
                value.size()));
#else
            return std::filesystem::u8path(value);
#endif
        }

        std::string readFile(const std::filesystem::path &path)
        {
            std::ifstream file(path);

            if (!file.is_open())
            {
                throw std::runtime_error("Cannot open file: " + path.string());
            }

            return {
                std::istreambuf_iterator<char>(file),
                std::istreambuf_iterator<char>()};
        }

        std::string getValue(const VdfNode &node, const std::string &key)
        {
            const VdfNode *child = node.get(key);

            return child ? child->value : "";
        }

        std::filesystem::path normalizePath(
            const std::filesystem::path &path)
        {
            std::error_code error;
            auto result = std::filesystem::weakly_canonical(path, error);

            return error ? path.lexically_normal() : result;
        }

        bool hasLibraryConfiguration(const std::filesystem::path &candidate)
        {
            std::error_code error;

            return std::filesystem::exists(
                       candidate / "steamapps" / "libraryfolders.vdf",
                       error) &&
                   !error;
        }

#ifdef _WIN32

        bool isSteamInstallation(const std::filesystem::path &candidate)
        {
            std::error_code error;

            if (std::filesystem::exists(candidate / L"steam.exe", error) && !error)
            {
                return true;
            }

            error.clear();

            return hasLibraryConfiguration(candidate);
        }

        std::filesystem::path readRegistryPath(
            HKEY root,
            const wchar_t *subKey,
            const wchar_t *valueName)
        {
            DWORD type = 0;
            DWORD size = 0;

            LONG status = RegGetValueW(
                root,
                subKey,
                valueName,
                RRF_RT_REG_SZ | RRF_RT_REG_EXPAND_SZ,
                &type,
                nullptr,
                &size);

            if (status != ERROR_SUCCESS || size == 0)
            {
                return {};
            }

            std::wstring buffer(size / sizeof(wchar_t), L'\0');

            status = RegGetValueW(
                root,
                subKey,
                valueName,
                RRF_RT_REG_SZ | RRF_RT_REG_EXPAND_SZ,
                &type,
                buffer.data(),
                &size);

            if (status != ERROR_SUCCESS)
            {
                return {};
            }

            buffer.resize(wcslen(buffer.c_str()));

            if (buffer.empty())
            {
                return {};
            }

            return std::filesystem::path(buffer);
        }

        std::filesystem::path detectWindowsSteam()
        {
            struct RegistryLocation
            {
                HKEY root;
                const wchar_t *key;
                const wchar_t *value;
            };

            static const RegistryLocation locations[] = {
                {HKEY_CURRENT_USER, L"Software\\Valve\\Steam", L"SteamPath"},
                {HKEY_LOCAL_MACHINE, L"SOFTWARE\\WOW6432Node\\Valve\\Steam", L"InstallPath"},
                {HKEY_LOCAL_MACHINE, L"SOFTWARE\\Valve\\Steam", L"InstallPath"},
            };

            for (const auto &location : locations)
            {
                const auto candidate = readRegistryPath(
                    location.root,
                    location.key,
                    location.value);

                if (!candidate.empty() && isSteamInstallation(candidate))
                {
                    return candidate;
                }
            }

            const wchar_t *environmentVariables[] = {
                L"ProgramFiles(x86)",
                L"ProgramFiles",
                L"ProgramW6432"};

            for (const wchar_t *variable : environmentVariables)
            {
                const wchar_t *value = _wgetenv(variable);

                if (!value || !*value)
                {
                    continue;
                }

                const auto candidate = std::filesystem::path(value) / L"Steam";

                if (isSteamInstallation(candidate))
                {
                    return candidate;
                }
            }

            return {};
        }

#endif

    }

    SteamScanner::SteamScanner() = default;

    bool SteamScanner::detectSteam()
    {
        steamPath.clear();

#ifdef _WIN32
        const auto detected = detectWindowsSteam();

        if (detected.empty())
        {
            return false;
        }

        steamPath = normalizePath(detected);
        return true;
#elif defined(__linux__)
        const char *home = std::getenv("HOME");

        if (!home)
        {
            return false;
        }

        const std::filesystem::path homePath(home);

        const std::vector<std::filesystem::path> candidates = {
            homePath / ".local/share/Steam",
            homePath / ".steam/steam",
            homePath / ".steam/root",
            homePath / ".var/app/com.valvesoftware.Steam/.local/share/Steam"};

        for (const auto &candidate : candidates)
        {
            if (hasLibraryConfiguration(candidate))
            {
                steamPath = normalizePath(candidate);
                return true;
            }
        }

        return false;
#else
        return false;
#endif
    }

    const std::filesystem::path &SteamScanner::getSteamPath() const
    {
        return steamPath;
    }

    std::vector<std::filesystem::path> SteamScanner::findLibraries() const
    {
        std::vector<std::filesystem::path> libraries;
        std::set<std::filesystem::path> uniqueLibraries;

        if (steamPath.empty())
        {
            return libraries;
        }

        const auto configPath =
            steamPath / "steamapps/libraryfolders.vdf";

        if (!std::filesystem::exists(configPath))
        {
            return libraries;
        }

        const auto root = VdfParser::parse(readFile(configPath));
        const VdfNode *libraryFolders = root.get("libraryfolders");

        if (!libraryFolders)
        {
            return libraries;
        }

        for (const auto &[key, node] : libraryFolders->children)
        {
            (void)key;

            const std::string path = getValue(node, "path");

            if (path.empty())
            {
                continue;
            }

            const auto libraryPath = normalizePath(pathFromUtf8(path));
            const auto steamApps = libraryPath / "steamapps";

            std::error_code error;

            if (std::filesystem::is_directory(steamApps, error) &&
                !error &&
                uniqueLibraries.insert(libraryPath).second)
            {
                libraries.push_back(libraryPath);
            }
        }

        const auto mainLibrary = normalizePath(steamPath);
        std::error_code error;

        if (std::filesystem::is_directory(mainLibrary / "steamapps", error) &&
            !error &&
            uniqueLibraries.insert(mainLibrary).second)
        {
            libraries.push_back(mainLibrary);
        }

        return libraries;
    }

    std::vector<InstalledApp> SteamScanner::scanLibrary(
        const std::filesystem::path &libraryPath) const
    {
        std::vector<InstalledApp> apps;

        const auto steamApps = libraryPath / "steamapps";

        std::error_code directoryError;

        if (!std::filesystem::is_directory(steamApps, directoryError) ||
            directoryError)
        {
            return apps;
        }

        std::error_code iteratorError;
        std::filesystem::directory_iterator iterator(steamApps, iteratorError);

        if (iteratorError)
        {
            return apps;
        }

        for (const auto &entry : iterator)
        {
            std::error_code entryError;

            if (!entry.is_regular_file(entryError) || entryError)
            {
                continue;
            }

            const auto filename = entry.path().filename().string();

            if (filename.rfind("appmanifest_", 0) != 0)
            {
                continue;
            }

            std::string extension = entry.path().extension().string();

            std::transform(
                extension.begin(),
                extension.end(),
                extension.begin(),
                [](unsigned char character)
                {
                    return static_cast<char>(std::tolower(character));
                });

            if (extension != ".acf")
            {
                continue;
            }

            try
            {
                const auto root = VdfParser::parse(readFile(entry.path()));
                const VdfNode *appState = root.get("AppState");

                if (!appState)
                {
                    continue;
                }

                const std::string appId = getValue(*appState, "appid");
                const std::string name = getValue(*appState, "name");
                const std::string installDirectory =
                    getValue(*appState, "installdir");

                if (appId.empty() || name.empty() ||
                    installDirectory.empty())
                {
                    continue;
                }

                const auto installPath =
                    steamApps / "common" / pathFromUtf8(installDirectory);

                std::error_code installError;

                if (!std::filesystem::is_directory(installPath, installError) ||
                    installError)
                {
                    continue;
                }

                apps.push_back({appId,
                                name,
                                installDirectory,
                                libraryPath,
                                normalizePath(installPath)});
            }
            catch (const std::exception &)
            {
                continue;
            }
        }

        return apps;
    }

    std::vector<InstalledApp> SteamScanner::scanInstalledApps()
    {
        std::vector<InstalledApp> apps;

        if (steamPath.empty() && !detectSteam())
        {
            return apps;
        }

        for (const auto &library : findLibraries())
        {
            auto libraryApps = scanLibrary(library);

            for (auto &app : libraryApps)
            {
                apps.push_back(std::move(app));
            }
        }

        return apps;
    }

}
