#include <iostream>
#include <string>
#include <vector>
#include <sstream>
#include <stdexcept>

#include "vanta/steam/SteamScanner.hpp"
#include "vanta/steam/SteamAppClassifier.hpp"

#ifdef _WIN32
#define VANTA_PLATFORM "windows"
#elif __linux__
#define VANTA_PLATFORM "linux"
#else
#define VANTA_PLATFORM "unknown"
#endif

namespace
{

    std::string escapeJson(const std::string &value)
    {
        std::string result;

        for (const unsigned char character : value)
        {
            switch (character)
            {
            case '"':
                result += "\\\"";
                break;
            case '\\':
                result += "\\\\";
                break;
            case '\b':
                result += "\\b";
                break;
            case '\f':
                result += "\\f";
                break;
            case '\n':
                result += "\\n";
                break;
            case '\r':
                result += "\\r";
                break;
            case '\t':
                result += "\\t";
                break;
            default:
                if (character < 0x20)
                {
                    const char hex[] = "0123456789abcdef";
                    result += "\\u00";
                    result += hex[(character >> 4) & 0x0F];
                    result += hex[character & 0x0F];
                }
                else
                {
                    result += static_cast<char>(character);
                }
            }
        }

        return result;
    }

    void printError(const std::string &message)
    {
        std::cout
            << "{\"status\":\"error\",\"message\":\""
            << escapeJson(message)
            << "\"}"
            << std::endl;
    }

    std::vector<std::string> split(
        const std::string &value,
        char delimiter)
    {
        std::vector<std::string> result;
        std::stringstream stream(value);
        std::string item;

        while (std::getline(stream, item, delimiter))
        {
            result.push_back(item);
        }

        return result;
    }

    void scanSteam()
    {
        try
        {
            vanta::steam::SteamScanner scanner;

            if (!scanner.detectSteam())
            {
                printError("steam_not_found");
                return;
            }

            const auto apps = scanner.scanInstalledApps();

            std::cout << "{\"status\":\"ok\",\"apps\":[";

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
                    << escapeJson(app.libraryPath.string()) << "\","
                    << "\"installPath\":\""
                    << escapeJson(app.installPath.string()) << "\""
                    << "}";
            }

            std::cout << "]}" << std::endl;
        }
        catch (const std::exception &error)
        {
            printError(error.what());
        }
    }

    void classifyApp(const std::string &command)
    {
        try
        {
            const auto fields = split(command, '|');

            if (fields.size() != 5)
            {
                printError("invalid_classify_arguments");
                return;
            }

            vanta::steam::SteamAppMetadata metadata;

            metadata.available = fields[1] == "1" || fields[1] == "true";
            metadata.type = fields[2];

            // Kategorie Steam: identyfikatory oddzielone przecinkami.
            if (!fields[3].empty())
            {
                const auto categoryIds = split(fields[3], ',');

                for (const auto &categoryId : categoryIds)
                {
                    if (categoryId.empty())
                    {
                        continue;
                    }

                    std::size_t parsedCharacters = 0;
                    const int id = std::stoi(categoryId, &parsedCharacters);

                    if (parsedCharacters != categoryId.size())
                    {
                        throw std::invalid_argument("invalid_category_id");
                    }

                    metadata.categoryIds.push_back(id);
                }
            }

            // Gatunki oddzielone średnikami.
            if (!fields[4].empty())
            {
                metadata.genres = split(fields[4], ';');
            }

            const vanta::steam::SteamAppClassifier classifier;

            const auto classification = classifier.classify(metadata);

            std::cout
                << "{\"status\":\"ok\",\"classification\":\""
                << vanta::steam::SteamAppClassifier::toString(classification)
                << "\"}"
                << std::endl;
        }
        catch (const std::exception &)
        {
            printError("invalid_classify_arguments");
        }
    }

}

int main()
{
    std::string input;

    std::cout
        << "{\"event\":\"engine_ready\","
        << "\"platform\":\"" << VANTA_PLATFORM << "\","
        << "\"version\":\"0.1.0\"}"
        << std::endl;

    while (std::getline(std::cin, input))
    {

        if (input == "ping")
        {
            std::cout
                << "{\"status\":\"ok\",\"message\":\"pong\"}"
                << std::endl;
        }
        else if (input == "info")
        {
            std::cout
                << "{\"status\":\"ok\","
                << "\"platform\":\"" << VANTA_PLATFORM << "\","
                << "\"version\":\"0.1.0\"}"
                << std::endl;
        }
        else if (input == "scan")
        {
            scanSteam();
        }
        else if (input.rfind("classify|", 0) == 0)
        {
            classifyApp(input);
        }
        else if (input == "exit")
        {
            std::cout
                << "{\"status\":\"ok\",\"message\":\"shutdown\"}"
                << std::endl;
            break;
        }
        else
        {
            printError("unknown_command");
        }
    }

    return 0;
}
