#include "vanta/process/ProcessManager.hpp"

#include <algorithm>
#include <cctype>
#include <stdexcept>
#include <string>
#include <vector>

#ifdef _WIN32
#ifndef WIN32_LEAN_AND_MEAN
#define WIN32_LEAN_AND_MEAN
#endif
#ifndef NOMINMAX
#define NOMINMAX
#endif
#include <windows.h>
#include <tlhelp32.h>
#include <cwchar>
#elif defined(__linux__)
#include <filesystem>
#include <fstream>
#include <system_error>
#endif

namespace vanta::process
{

#ifdef _WIN32

    namespace
    {

        std::string wideToUtf8(const wchar_t *value, std::size_t length)
        {
            if (!value || length == 0)
            {
                return {};
            }

            const int size = WideCharToMultiByte(
                CP_UTF8,
                0,
                value,
                static_cast<int>(length),
                nullptr,
                0,
                nullptr,
                nullptr);

            if (size <= 0)
            {
                return {};
            }

            std::string result(static_cast<std::size_t>(size), '\0');

            WideCharToMultiByte(
                CP_UTF8,
                0,
                value,
                static_cast<int>(length),
                result.data(),
                size,
                nullptr,
                nullptr);

            return result;
        }

        std::string getProcessPath(HANDLE process)
        {
            wchar_t buffer[MAX_PATH];

            DWORD size = static_cast<DWORD>(
                sizeof(buffer) / sizeof(buffer[0]));

            if (!QueryFullProcessImageNameW(
                    process,
                    0,
                    buffer,
                    &size))
            {
                return {};
            }

            return wideToUtf8(buffer, size);
        }

        std::string baseName(const std::string &path)
        {
            const auto separator = path.find_last_of("\\/");

            return separator == std::string::npos
                       ? path
                       : path.substr(separator + 1);
        }

        bool processExists(DWORD pid)
        {
            HANDLE process = OpenProcess(
                PROCESS_QUERY_LIMITED_INFORMATION,
                FALSE,
                pid);

            if (!process)
            {
                return GetLastError() != ERROR_INVALID_PARAMETER;
            }

            CloseHandle(process);
            return true;
        }

        void closeHandle(void *&handle)
        {
            if (handle)
            {
                CloseHandle(static_cast<HANDLE>(handle));
                handle = nullptr;
            }
        }

    }

    ProcessManager::ProcessManager() = default;

    ProcessManager::~ProcessManager()
    {
        detach();
    }

    std::vector<ProcessInfo> ProcessManager::list() const
    {
        std::vector<ProcessInfo> processes;

        HANDLE snapshot = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);

        if (snapshot == INVALID_HANDLE_VALUE)
        {
            throw std::runtime_error("process_list_failed");
        }

        PROCESSENTRY32W entry{};
        entry.dwSize = sizeof(entry);

        if (Process32FirstW(snapshot, &entry))
        {
            do
            {
                if (entry.th32ProcessID == 0)
                {
                    continue;
                }

                ProcessInfo info;
                info.pid = static_cast<int>(entry.th32ProcessID);
                info.name = wideToUtf8(
                    entry.szExeFile,
                    wcslen(entry.szExeFile));

                HANDLE process = OpenProcess(
                    PROCESS_QUERY_LIMITED_INFORMATION,
                    FALSE,
                    entry.th32ProcessID);

                if (process)
                {
                    info.path = getProcessPath(process);
                    CloseHandle(process);
                }

                if (info.path.empty())
                {
                    info.path = info.name;
                }

                processes.push_back(std::move(info));
            } while (Process32NextW(snapshot, &entry));
        }

        CloseHandle(snapshot);

        std::sort(
            processes.begin(),
            processes.end(),
            [](const ProcessInfo &left, const ProcessInfo &right)
            {
                if (left.name != right.name)
                {
                    return left.name < right.name;
                }

                return left.pid < right.pid;
            });

        return processes;
    }

    ProcessInfo ProcessManager::attach(int pid)
    {
        if (pid <= 0)
        {
            throw std::runtime_error("invalid_pid");
        }

        const DWORD processId = static_cast<DWORD>(pid);

        HANDLE process = OpenProcess(
            PROCESS_VM_READ | PROCESS_VM_WRITE | PROCESS_VM_OPERATION |
                PROCESS_QUERY_LIMITED_INFORMATION,
            FALSE,
            processId);

        if (!process)
        {
            if (!processExists(processId))
            {
                throw std::runtime_error("process_not_found");
            }

            throw std::runtime_error("attach_failed");
        }

        closeHandle(handle_);
        handle_ = process;
        attachedPid_ = pid;

        ProcessInfo info;
        info.pid = pid;
        info.path = getProcessPath(process);
        info.name = baseName(info.path);

        if (info.name.empty())
        {
            info.name = "unknown";
        }

        attachedName_ = info.name;

        return info;
    }

    bool ProcessManager::detach()
    {
        if (attachedPid_ < 0 && handle_ == nullptr)
        {
            return false;
        }

        closeHandle(handle_);
        attachedPid_ = -1;
        attachedName_.clear();

        return true;
    }

#elif defined(__linux__)

    namespace
    {

        bool isNumeric(const std::string &value)
        {
            return !value.empty() &&
                   std::all_of(
                       value.begin(),
                       value.end(),
                       [](unsigned char character)
                       {
                           return std::isdigit(character) != 0;
                       });
        }

        std::filesystem::path procPath(int pid)
        {
            return std::filesystem::path("/proc") / std::to_string(pid);
        }

        std::string readProcessName(const std::filesystem::path &directory)
        {
            std::ifstream file(directory / "comm");

            if (!file.is_open())
            {
                return {};
            }

            std::string name;
            std::getline(file, name);

            while (!name.empty() &&
                   (name.back() == '\n' || name.back() == '\r'))
            {
                name.pop_back();
            }

            return name;
        }

        std::string readProcessPath(const std::filesystem::path &directory)
        {
            std::error_code error;
            const auto target = std::filesystem::read_symlink(
                directory / "exe",
                error);

            if (error)
            {
                return {};
            }

            const std::string value = target.string();
            const std::string deletedSuffix = " (deleted)";

            if (value.size() > deletedSuffix.size() &&
                value.compare(
                    value.size() - deletedSuffix.size(),
                    deletedSuffix.size(),
                    deletedSuffix) == 0)
            {
                return value.substr(0, value.size() - deletedSuffix.size());
            }

            return value;
        }

    }

    ProcessManager::ProcessManager() = default;

    ProcessManager::~ProcessManager()
    {
        detach();
    }

    std::vector<ProcessInfo> ProcessManager::list() const
    {
        std::vector<ProcessInfo> processes;

        std::error_code error;
        std::filesystem::directory_iterator iterator("/proc", error);

        if (error)
        {
            throw std::runtime_error("process_list_failed");
        }

        for (const auto &entry : iterator)
        {
            const std::string filename = entry.path().filename().string();

            if (!isNumeric(filename))
            {
                continue;
            }

            const int pid = std::stoi(filename);

            if (pid <= 0)
            {
                continue;
            }

            const auto directory = entry.path();
            const std::string name = readProcessName(directory);

            if (name.empty())
            {
                continue;
            }

            ProcessInfo info;
            info.pid = pid;
            info.name = name;
            info.path = readProcessPath(directory);
            processes.push_back(std::move(info));
        }

        std::sort(
            processes.begin(),
            processes.end(),
            [](const ProcessInfo &left, const ProcessInfo &right)
            {
                if (left.name != right.name)
                {
                    return left.name < right.name;
                }

                return left.pid < right.pid;
            });

        return processes;
    }

    ProcessInfo ProcessManager::attach(int pid)
    {
        if (pid <= 0)
        {
            throw std::runtime_error("invalid_pid");
        }

        const auto directory = procPath(pid);
        std::error_code error;

        if (!std::filesystem::is_directory(directory, error) || error)
        {
            throw std::runtime_error("process_not_found");
        }

        const std::string name = readProcessName(directory);

        if (name.empty())
        {
            throw std::runtime_error("process_not_found");
        }

        // Właściwe podłączenie pamięci (ptrace / /proc/<pid>/mem) zostanie
        // dodane wraz z operacjami pamięci. Na tym etapie zapamiętujemy cel.
        attachedPid_ = pid;
        attachedName_ = name;

        ProcessInfo info;
        info.pid = pid;
        info.name = name;
        info.path = readProcessPath(directory);

        return info;
    }

    bool ProcessManager::detach()
    {
        if (attachedPid_ < 0)
        {
            return false;
        }

        attachedPid_ = -1;
        attachedName_.clear();

        return true;
    }

#else

    ProcessManager::ProcessManager() = default;

    ProcessManager::~ProcessManager() = default;

    std::vector<ProcessInfo> ProcessManager::list() const
    {
        throw std::runtime_error("unsupported_platform");
    }

    ProcessInfo ProcessManager::attach(int)
    {
        throw std::runtime_error("unsupported_platform");
    }

    bool ProcessManager::detach()
    {
        return false;
    }

#endif

    int ProcessManager::attachedPid() const
    {
        return attachedPid_;
    }

    std::string ProcessManager::attachedName() const
    {
        return attachedName_;
    }

}
