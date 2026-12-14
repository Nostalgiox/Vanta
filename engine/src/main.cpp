#include <cctype>
#include <cmath>
#include <cstdlib>
#include <iostream>
#include <limits>
#include <map>
#include <stdexcept>
#include <string>
#include <vector>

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

    struct JsonValue
    {
        enum class Type
        {
            Null,
            Boolean,
            Number,
            String,
            Array,
            Object
        };

        Type type = Type::Null;
        bool boolean = false;
        double number = 0.0;
        std::string string;
        std::vector<JsonValue> array;
        std::map<std::string, JsonValue> object;

        const JsonValue *get(const std::string &key) const
        {
            if (type != Type::Object)
            {
                return nullptr;
            }

            const auto it = object.find(key);

            return it == object.end() ? nullptr : &it->second;
        }
    };

    void appendUtf8(std::string &output, unsigned int codePoint)
    {
        if (codePoint <= 0x7F)
        {
            output += static_cast<char>(codePoint);
        }
        else if (codePoint <= 0x7FF)
        {
            output += static_cast<char>(0xC0 | (codePoint >> 6));
            output += static_cast<char>(0x80 | (codePoint & 0x3F));
        }
        else if (codePoint <= 0xFFFF)
        {
            output += static_cast<char>(0xE0 | (codePoint >> 12));
            output += static_cast<char>(0x80 | ((codePoint >> 6) & 0x3F));
            output += static_cast<char>(0x80 | (codePoint & 0x3F));
        }
        else
        {
            output += static_cast<char>(0xF0 | (codePoint >> 18));
            output += static_cast<char>(0x80 | ((codePoint >> 12) & 0x3F));
            output += static_cast<char>(0x80 | ((codePoint >> 6) & 0x3F));
            output += static_cast<char>(0x80 | (codePoint & 0x3F));
        }
    }

    class JsonParser
    {
    public:
        explicit JsonParser(const std::string &input)
            : input(input)
        {
        }

        JsonValue parse()
        {
            skipWhitespace();

            JsonValue value = parseValue();

            skipWhitespace();

            if (position != input.size())
            {
                fail("unexpected trailing characters");
            }

            return value;
        }

    private:
        const std::string &input;
        std::size_t position = 0;

        [[noreturn]] void fail(const std::string &message) const
        {
            throw std::runtime_error(message);
        }

        void skipWhitespace()
        {
            while (position < input.size() &&
                   std::isspace(static_cast<unsigned char>(input[position])))
            {
                ++position;
            }
        }

        char peek() const
        {
            if (position >= input.size())
            {
                fail("unexpected end of input");
            }

            return input[position];
        }

        char consume()
        {
            const char character = peek();
            ++position;
            return character;
        }

        void expect(char expected)
        {
            if (consume() != expected)
            {
                fail("unexpected character");
            }
        }

        void expectLiteral(const std::string &literal)
        {
            if (input.compare(position, literal.size(), literal) != 0)
            {
                fail("invalid literal");
            }

            position += literal.size();
        }

        JsonValue parseValue()
        {
            skipWhitespace();

            const char character = peek();

            if (character == '{')
            {
                return parseObject();
            }

            if (character == '[')
            {
                return parseArray();
            }

            if (character == '"')
            {
                JsonValue value;
                value.type = JsonValue::Type::String;
                value.string = parseString();
                return value;
            }

            if (character == 't')
            {
                expectLiteral("true");

                JsonValue value;
                value.type = JsonValue::Type::Boolean;
                value.boolean = true;
                return value;
            }

            if (character == 'f')
            {
                expectLiteral("false");

                JsonValue value;
                value.type = JsonValue::Type::Boolean;
                value.boolean = false;
                return value;
            }

            if (character == 'n')
            {
                expectLiteral("null");
                return JsonValue{};
            }

            if (character == '-' ||
                std::isdigit(static_cast<unsigned char>(character)))
            {
                return parseNumber();
            }

            fail("unexpected token");
        }

        JsonValue parseNumber()
        {
            const std::size_t start = position;

            if (peek() == '-')
            {
                ++position;
            }

            if (position >= input.size() ||
                !std::isdigit(static_cast<unsigned char>(peek())))
            {
                fail("invalid number");
            }

            while (position < input.size() &&
                   std::isdigit(static_cast<unsigned char>(peek())))
            {
                ++position;
            }

            if (position < input.size() && peek() == '.')
            {
                ++position;

                if (position >= input.size() ||
                    !std::isdigit(static_cast<unsigned char>(peek())))
                {
                    fail("invalid number");
                }

                while (position < input.size() &&
                       std::isdigit(static_cast<unsigned char>(peek())))
                {
                    ++position;
                }
            }

            if (position < input.size() &&
                (peek() == 'e' || peek() == 'E'))
            {
                ++position;

                if (position < input.size() &&
                    (peek() == '+' || peek() == '-'))
                {
                    ++position;
                }

                if (position >= input.size() ||
                    !std::isdigit(static_cast<unsigned char>(peek())))
                {
                    fail("invalid number");
                }

                while (position < input.size() &&
                       std::isdigit(static_cast<unsigned char>(peek())))
                {
                    ++position;
                }
            }

            const std::string token = input.substr(start, position - start);

            char *end = nullptr;
            const double number = std::strtod(token.c_str(), &end);

            if (!end || *end != '\0')
            {
                fail("invalid number");
            }

            JsonValue value;
            value.type = JsonValue::Type::Number;
            value.number = number;
            return value;
        }

        unsigned int parseHex4()
        {
            if (position + 4 > input.size())
            {
                fail("invalid unicode escape");
            }

            unsigned int value = 0;

            for (int i = 0; i < 4; ++i)
            {
                const char character = input[position++];

                value <<= 4;

                if (character >= '0' && character <= '9')
                {
                    value |= static_cast<unsigned int>(character - '0');
                }
                else if (character >= 'a' && character <= 'f')
                {
                    value |= static_cast<unsigned int>(character - 'a' + 10);
                }
                else if (character >= 'A' && character <= 'F')
                {
                    value |= static_cast<unsigned int>(character - 'A' + 10);
                }
                else
                {
                    fail("invalid unicode escape");
                }
            }

            return value;
        }

        std::string parseString()
        {
            expect('"');

            std::string result;

            while (true)
            {
                if (position >= input.size())
                {
                    fail("unterminated string");
                }

                const char character = input[position++];

                if (character == '"')
                {
                    break;
                }

                if (static_cast<unsigned char>(character) < 0x20)
                {
                    fail("control character in string");
                }

                if (character != '\\')
                {
                    result += character;
                    continue;
                }

                if (position >= input.size())
                {
                    fail("unterminated escape");
                }

                const char escaped = input[position++];

                switch (escaped)
                {
                case '"':
                    result += '"';
                    break;
                case '\\':
                    result += '\\';
                    break;
                case '/':
                    result += '/';
                    break;
                case 'b':
                    result += '\b';
                    break;
                case 'f':
                    result += '\f';
                    break;
                case 'n':
                    result += '\n';
                    break;
                case 'r':
                    result += '\r';
                    break;
                case 't':
                    result += '\t';
                    break;
                case 'u':
                {
                    unsigned int codePoint = parseHex4();

                    if (codePoint >= 0xD800 && codePoint <= 0xDBFF)
                    {
                        if (position + 2 > input.size() ||
                            input[position] != '\\' ||
                            input[position + 1] != 'u')
                        {
                            fail("invalid surrogate pair");
                        }

                        position += 2;

                        const unsigned int low = parseHex4();

                        if (low < 0xDC00 || low > 0xDFFF)
                        {
                            fail("invalid surrogate pair");
                        }

                        codePoint = 0x10000 +
                                    ((codePoint - 0xD800) << 10) +
                                    (low - 0xDC00);
                    }
                    else if (codePoint >= 0xDC00 && codePoint <= 0xDFFF)
                    {
                        fail("invalid surrogate pair");
                    }

                    appendUtf8(result, codePoint);
                    break;
                }
                default:
                    fail("invalid escape");
                }
            }

            return result;
        }

        JsonValue parseArray()
        {
            expect('[');

            JsonValue value;
            value.type = JsonValue::Type::Array;

            skipWhitespace();

            if (peek() == ']')
            {
                ++position;
                return value;
            }

            while (true)
            {
                value.array.push_back(parseValue());

                skipWhitespace();

                const char character = consume();

                if (character == ']')
                {
                    break;
                }

                if (character != ',')
                {
                    fail("expected ',' or ']'");
                }
            }

            return value;
        }

        JsonValue parseObject()
        {
            expect('{');

            JsonValue value;
            value.type = JsonValue::Type::Object;

            skipWhitespace();

            if (peek() == '}')
            {
                ++position;
                return value;
            }

            while (true)
            {
                skipWhitespace();

                const std::string key = parseString();

                skipWhitespace();
                expect(':');

                value.object[key] = parseValue();

                skipWhitespace();

                const char character = consume();

                if (character == '}')
                {
                    break;
                }

                if (character != ',')
                {
                    fail("expected ',' or '}'");
                }
            }

            return value;
        }
    };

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
                    << escapeJson(app.libraryPath.string()) << "\","
                    << "\"installPath\":\""
                    << escapeJson(app.installPath.string()) << "\""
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
                << "\"version\":\"0.1.0\"}"
                << std::endl;
        }
        else if (command == "scan")
        {
            scanSteam(idField);
        }
        else if (command == "classify")
        {
            classifyApp(request, idField);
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
