#pragma once

#include <map>
#include <string>
#include <vector>

namespace vanta::json
{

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

        const JsonValue *get(const std::string &key) const;
    };

    class JsonParser
    {
    public:
        explicit JsonParser(const std::string &input);

        JsonValue parse();

    private:
        const std::string &input;
        std::size_t position = 0;

        [[noreturn]] void fail(const std::string &message) const;

        void skipWhitespace();

        char peek() const;

        char consume();

        void expect(char expected);

        void expectLiteral(const std::string &literal);

        JsonValue parseValue();

        JsonValue parseNumber();

        unsigned int parseHex4();

        std::string parseString();

        JsonValue parseArray();

        JsonValue parseObject();
    };

    std::string escapeString(const std::string &value);

}
