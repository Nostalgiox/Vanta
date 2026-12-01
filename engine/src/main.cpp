
#include <iostream>
#include <string>

#include "vanta/steam/SteamScanner.hpp"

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

}

int main()
{
    std::string input;

    // Informacja o uruchomieniu silnika.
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
