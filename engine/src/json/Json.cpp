#include "vanta/json/Json.hpp"

#include <cctype>
#include <cstdlib>
#include <stdexcept>

namespace vanta::json
{

    const JsonValue *JsonValue::get(const std::string &key) const
    {
        if (type != Type::Object)
        {
            return nullptr;
        }

        const auto it = object.find(key);

        return it == object.end() ? nullptr : &it->second;
    }

    namespace
    {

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

    }

    JsonParser::JsonParser(const std::string &input)
        : input(input)
    {
    }

    [[noreturn]] void JsonParser::fail(const std::string &message) const
    {
        throw std::runtime_error(message);
    }

    void JsonParser::skipWhitespace()
    {
        while (position < input.size() &&
               std::isspace(static_cast<unsigned char>(input[position])))
        {
            ++position;
        }
    }

    char JsonParser::peek() const
    {
        if (position >= input.size())
        {
            fail("unexpected end of input");
        }

        return input[position];
    }

    char JsonParser::consume()
    {
        const char character = peek();
        ++position;
        return character;
    }

    void JsonParser::expect(char expected)
    {
        if (consume() != expected)
        {
            fail("unexpected character");
        }
    }

    void JsonParser::expectLiteral(const std::string &literal)
    {
        if (input.compare(position, literal.size(), literal) != 0)
        {
            fail("invalid literal");
        }

        position += literal.size();
    }

    JsonValue JsonParser::parse()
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

    JsonValue JsonParser::parseValue()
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

    JsonValue JsonParser::parseNumber()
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

    unsigned int JsonParser::parseHex4()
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

    std::string JsonParser::parseString()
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

    JsonValue JsonParser::parseArray()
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

    JsonValue JsonParser::parseObject()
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

    std::string escapeString(const std::string &value)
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

}
