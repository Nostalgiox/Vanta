#include <cctype>
#include <cmath>
#include <cstdlib>
#include <filesystem>
#include <iostream>
#include <limits>
#include <stdexcept>
#include <string>
#include <vector>

#include "vanta/json/Json.hpp"
#include "vanta/process/ProcessManager.hpp"
#include "vanta/steam/SteamAppClassifier.hpp"
#include "vanta/steam/SteamScanner.hpp"

#if defined(VANTA_PLATFORM_WINDOWS)
#define VANTA_PLATFORM "windows"
#elif defined(VANTA_PLATFORM_LINUX)
#define VANTA_PLATFORM "linux"
#else
#define VANTA_PLATFORM "unknown"
#endif

namespace
{

    using vanta::json::JsonParser;
    using vanta::json::JsonValue;

    std::string escapeJson(const std::string &value)
    {
        return vanta::json::escapeString(value);
    }

    std::string pathToUtf8(const std::filesystem::path &path)
    {
#if defined(__cpp_char8_t)
        const std::u8string value = path.u8string();
        return std::string(
            reinterpret_cast<const char *>(value.data()),
            value.size());
#else
        return path.u8string();
#endif
    }

    std::string makeIdField(const JsonValue *idValue)
    {
        if (idValue && idValue->type == JsonValue::Type::String)
        {
            return "\"id\":\"" + escapeJson(idValue->string) + "\",";
        }

        return "\"id\":null,";
    }

    void printError(const std::string &idField, const std::string &message)
    {
        std::cout
            << "{" << idField
            << "\"status\":\"error\",\"message\":\""
            << escapeJson(message)
            << "\"}"
            << std::endl;
    }

    void printProcessObject(const vanta::process::ProcessInfo &process)
    {
        std::cout
            << "{"
            << "\"pid\":" << process.pid << ","
            << "\"name\":\"" << escapeJson(process.name) << "\","
            << "\"path\":\"" << escapeJson(process.path) << "\""
            << "}";
    }

    void printAttachedProcess(const vanta::process::ProcessManager &manager)
    {
        if (manager.attachedPid() < 0)
        {
            std::cout << "null";
            return;
        }

        std::cout
            << "{"
            << "\"pid\":" << manager.attachedPid() << ","
            << "\"name\":\"" << escapeJson(manager.attachedName()) << "\""
            << "}";
    }

    void scanSteam(const std::string &idField)
    {
        try
        {
            vanta::steam::SteamScanner scanner;

            if (!scanner.detectSteam())
            {
                printError(idField, "steam_not_found");
                return;
            }

            const auto apps = scanner.scanInstalledApps();

            std::cout << "{" << idField << "\"status\":\"ok\",\"apps\":[";

            for (std::size_t i = 0; i < apps.size(); ++i)
            {
                const auto &app = apps[i];

                if (i > 0)
                {
                    std::cout << ",";
                }

                std::cout
                    << "{"
                    << "\"appId\":\"" << escapeJson(app.appId) << "\","
                    << "\"name\":\"" << escapeJson(app.name) << "\","
                    << "\"installDirectory\":\""
                    << escapeJson(app.installDirectory) << "\","
                    << "\"libraryPath\":\""
                    << escapeJson(pathToUtf8(app.libraryPath)) << "\","
                    << "\"installPath\":\""
                    << escapeJson(pathToUtf8(app.installPath)) << "\""
                    << "}";
            }

            std::cout << "]}" << std::endl;
        }
        catch (const std::exception &error)
        {
            printError(idField, error.what());
        }
    }

    void classifyApp(const JsonValue &request, const std::string &idField)
    {
        const JsonValue *available = request.get("available");
        const JsonValue *type = request.get("type");
        const JsonValue *categoryIds = request.get("categoryIds");
        const JsonValue *genres = request.get("genres");

        if (!available || available->type != JsonValue::Type::Boolean ||
            !type || type->type != JsonValue::Type::String ||
            !categoryIds || categoryIds->type != JsonValue::Type::Array ||
            !genres || genres->type != JsonValue::Type::Array)
        {
            printError(idField, "invalid_classify_arguments");
            return;
        }

        vanta::steam::SteamAppMetadata metadata;

        metadata.available = available->boolean;
        metadata.type = type->string;

        for (const auto &item : categoryIds->array)
        {
            if (item.type != JsonValue::Type::Number ||
                std::floor(item.number) != item.number ||
                item.number < static_cast<double>(std::numeric_limits<int>::min()) ||
                item.number > static_cast<double>(std::numeric_limits<int>::max()))
            {
                printError(idField, "invalid_classify_arguments");
                return;
            }

            metadata.categoryIds.push_back(static_cast<int>(item.number));
        }

        for (const auto &item : genres->array)
        {
            if (item.type != JsonValue::Type::String)
            {
                printError(idField, "invalid_classify_arguments");
                return;
            }

            metadata.genres.push_back(item.string);
        }

        const vanta::steam::SteamAppClassifier classifier;

        const auto classification = classifier.classify(metadata);

        std::cout
            << "{" << idField
            << "\"status\":\"ok\",\"classification\":\""
            << vanta::steam::SteamAppClassifier::toString(classification)
            << "\"}"
            << std::endl;
    }

    void listProcesses(
        const vanta::process::ProcessManager &manager,
        const std::string &idField)
    {
        try
        {
            const auto processes = manager.list();

            std::cout << "{" << idField << "\"status\":\"ok\",\"processes\":[";

            for (std::size_t i = 0; i < processes.size(); ++i)
            {
                if (i > 0)
                {
                    std::cout << ",";
                }

                printProcessObject(processes[i]);
            }

            std::cout << "]}" << std::endl;
        }
        catch (const std::exception &error)
        {
            printError(idField, error.what());
        }
    }

    void attachProcess(
        vanta::process::ProcessManager &manager,
        const JsonValue &request,
        const std::string &idField)
    {
        const JsonValue *pidValue = request.get("pid");

        if (!pidValue ||
            pidValue->type != JsonValue::Type::Number ||
            std::floor(pidValue->number) != pidValue->number ||
            pidValue->number <= 0 ||
            pidValue->number > static_cast<double>(std::numeric_limits<int>::max()))
        {
            printError(idField, "invalid_pid");
            return;
        }

        try
        {
            const auto process = manager.attach(
                static_cast<int>(pidValue->number));

            std::cout << "{" << idField << "\"status\":\"ok\",\"process\":";
            printProcessObject(process);
            std::cout << "}" << std::endl;
        }
        catch (const std::exception &error)
        {
            printError(idField, error.what());
        }
    }

    void detachProcess(
        vanta::process::ProcessManager &manager,
        const std::string &idField)
    {
        if (!manager.detach())
        {
            printError(idField, "not_attached");
            return;
        }

        std::cout
            << "{" << idField
            << "\"status\":\"ok\",\"message\":\"detached\"}"
            << std::endl;
    }

}

int main()
{
    std::string input;

    vanta::process::ProcessManager processManager;

    std::cout
        << "{\"event\":\"engine_ready\","
        << "\"platform\":\"" << VANTA_PLATFORM << "\","
        << "\"version\":\"0.1.0\"}"
        << std::endl;

    while (std::getline(std::cin, input))
    {
        if (!input.empty() && input.back() == '\r')
        {
            input.pop_back();
        }

        if (input.find_first_not_of(" \t\r\n") == std::string::npos)
        {
            continue;
        }

        JsonValue request;

        try
        {
            JsonParser parser(input);
            request = parser.parse();
        }
        catch (const std::exception &)
        {
            printError("\"id\":null,", "invalid_json");
            continue;
        }

        const std::string idField = makeIdField(request.get("id"));

        if (request.type != JsonValue::Type::Object)
        {
            printError(idField, "invalid_request");
            continue;
        }

        const JsonValue *commandValue = request.get("command");

        if (!commandValue || commandValue->type != JsonValue::Type::String)
        {
            printError(idField, "invalid_command");
            continue;
        }

        const std::string &command = commandValue->string;

        if (command == "ping")
        {
            std::cout
                << "{" << idField
                << "\"status\":\"ok\",\"message\":\"pong\"}"
                << std::endl;
        }
        else if (command == "info")
        {
            std::cout
                << "{" << idField
                << "\"status\":\"ok\","
                << "\"platform\":\"" << VANTA_PLATFORM << "\","
                << "\"version\":\"0.1.0\","
                << "\"attached\":";
            printAttachedProcess(processManager);
            std::cout << "}" << std::endl;
        }
        else if (command == "scan")
        {
            scanSteam(idField);
        }
        else if (command == "classify")
        {
            classifyApp(request, idField);
        }
        else if (command == "processes")
        {
            listProcesses(processManager, idField);
        }
        else if (command == "attach")
        {
            attachProcess(processManager, request, idField);
        }
        else if (command == "detach")
        {
            detachProcess(processManager, idField);
        }
        else if (command == "exit")
        {
            std::cout
                << "{" << idField
                << "\"status\":\"ok\",\"message\":\"shutdown\"}"
                << std::endl;
            break;
        }
        else
        {
            printError(idField, "unknown_command");
        }
    }

    return 0;
}
