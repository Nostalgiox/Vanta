#include "vanta/steam/VdfParser.hpp"

#include <cstdlib>
#include <iostream>
#include <string>

using namespace vanta::steam;

namespace
{

    int failures = 0;

    void check(bool condition, const std::string &message)
    {
        if (!condition)
        {
            std::cerr << "FAILED: " << message << std::endl;
            ++failures;
        }
    }

}

int main()
{
    // Test 1: Windowsowe ścieżki bibliotek ze znakami ucieczki w VDF.
    {
        const std::string content = R"VDF(
"libraryfolders"
{
    "0"
    {
        "path"        "C:\\Program Files (x86)\\Steam"
        "label"       ""
    }
    "1"
    {
        "path"        "D:\\SteamLibrary\\Gry"
        "apps"
        {
            "228980"    "123456"
        }
    }
}
)VDF";

        const auto root = VdfParser::parse(content);
        const VdfNode *libraryFolders = root.get("libraryfolders");

        check(libraryFolders != nullptr, "libraryfolders node exists");

        if (libraryFolders)
        {
            const VdfNode *first = libraryFolders->get("0");
            const VdfNode *second = libraryFolders->get("1");

            check(first != nullptr && first->get("path") != nullptr,
                  "first library path exists");
            check(second != nullptr && second->get("path") != nullptr,
                  "second library path exists");

            if (first && first->get("path"))
            {
                check(first->get("path")->value ==
                          "C:\\Program Files (x86)\\Steam",
                      "Windows path with spaces and backslashes is unescaped");
            }

            if (second && second->get("path"))
            {
                check(second->get("path")->value == "D:\\SteamLibrary\\Gry",
                      "Windows path on another drive is unescaped");
            }
        }
    }

    // Test 2: UTF-8 w nazwie aplikacji (polskie znaki).
    {
        const std::string content =
            "\"AppState\"\n"
            "{\n"
            "    \"appid\"      \"123456\"\n"
            "    \"name\"       \"Przygoda: Łódź i Żółw\"\n"
            "    \"installdir\" \"Przygoda\"\n"
            "}\n";

        const auto root = VdfParser::parse(content);
        const VdfNode *appState = root.get("AppState");

        check(appState != nullptr, "AppState node exists");

        if (appState && appState->get("name"))
        {
            check(appState->get("name")->value ==
                      "Przygoda: Łódź i Żółw",
                  "UTF-8 application name is preserved");
        }
    }

    // Test 3: Plik z BOM UTF-8 na początku.
    {
        const std::string content =
            std::string("\xEF\xBB\xBF") +
            "\"AppState\"\n"
            "{\n"
            "    \"appid\" \"42\"\n"
            "    \"name\"  \"Gra z BOM\"\n"
            "}\n";

        const auto root = VdfParser::parse(content);
        const VdfNode *appState = root.get("AppState");

        check(appState != nullptr, "BOM file parses AppState");
        check(appState != nullptr && appState->get("appid") &&
                  appState->get("appid")->value == "42",
              "BOM file keeps appid value");
        check(appState != nullptr && appState->get("name") &&
                  appState->get("name")->value == "Gra z BOM",
              "BOM file keeps name value");
    }

    // Test 4: Komentarze i cudzysłowy w wartościach.
    {
        const std::string content = R"VDF(
// komentarz
"AppState"
{
    "appid" "7" // komentarz po wartości
    "name"  "Gra \"Cytat\""
}
)VDF";

        const auto root = VdfParser::parse(content);
        const VdfNode *appState = root.get("AppState");

        check(appState != nullptr && appState->get("name") != nullptr &&
                  appState->get("name")->value == "Gra \"Cytat\"",
              "escaped quotes in value are preserved");
    }

    // Test 5: Niepoprawny VDF rzuca wyjątek.
    {
        bool threw = false;

        try
        {
            VdfParser::parse("\"AppState\" { \"name\" \"Gra\"");
        }
        catch (const std::exception &)
        {
            threw = true;
        }

        check(threw, "unterminated object throws");
    }

    if (failures > 0)
    {
        std::cerr << failures << " VDF test(s) failed!" << std::endl;
        return 1;
    }

    std::cout << "All VDF parser tests passed!" << std::endl;
    return 0;
}
