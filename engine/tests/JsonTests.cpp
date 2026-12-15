#include "vanta/json/Json.hpp"

#include <iostream>
#include <string>

using namespace vanta::json;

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

    void expectThrow(const std::string &text, const std::string &name)
    {
        bool threw = false;

        try
        {
            JsonParser(text).parse();
        }
        catch (const std::exception &)
        {
            threw = true;
        }

        check(threw, name);
    }

}

int main()
{
    // Test 1: obiekt żądania z różnymi typami wartości.
    {
        const auto value = JsonParser(
                               R"({"id":"7","command":"attach","pid":1234,"flag":true,"tags":["a","b"],"nothing":null})")
                               .parse();

        check(value.type == JsonValue::Type::Object, "object type");
        check(value.get("id") && value.get("id")->type == JsonValue::Type::String &&
                  value.get("id")->string == "7",
              "id string");
        check(value.get("pid") && value.get("pid")->type == JsonValue::Type::Number &&
                  value.get("pid")->number == 1234,
              "pid number");
        check(value.get("flag") && value.get("flag")->type == JsonValue::Type::Boolean &&
                  value.get("flag")->boolean,
              "boolean true");
        check(value.get("tags") && value.get("tags")->array.size() == 2 &&
                  value.get("tags")->array[1].string == "b",
              "array values");
        check(value.get("nothing") && value.get("nothing")->type == JsonValue::Type::Null,
              "null value");
    }

    // Test 2: ucieczki i UTF-8 (w tym para zastępcza).
    {
        const auto value = JsonParser(
                               R"({"text":"Linia\nCytat \"x\" \\ \u0142 \uD83D\uDE00"})")
                               .parse();

        const auto *text = value.get("text");

        check(text != nullptr &&
                  text->string == "Linia\nCytat \"x\" \\ \xC5\x82 \xF0\x9F\x98\x80",
              "escapes and unicode");
    }

    // Test 3: liczby ujemne, dziesiętne i wykładnicze.
    {
        const auto value = JsonParser("[-1, 2.5, 1e3]").parse();

        check(value.type == JsonValue::Type::Array && value.array.size() == 3,
              "numbers array");
        check(value.array[0].number == -1 &&
                  value.array[1].number == 2.5 &&
                  value.array[2].number == 1000,
              "number values");
    }

    // Test 4: niepoprawne dokumenty.
    expectThrow("{", "unterminated object");
    expectThrow("{\"a\":1} extra", "trailing characters");
    expectThrow("{\"a\":\"\\q\"}", "invalid escape");
    expectThrow("[1,]", "trailing comma");
    expectThrow("", "empty input");

    // Test 5: get() na wartości innej niż obiekt.
    {
        const auto value = JsonParser("[1]").parse();
        check(value.get("x") == nullptr, "get on array returns null");
    }

    // Test 6: escapeString.
    check(escapeString("a\"b\\c\n\x01") == "a\\\"b\\\\c\\n\\u0001",
          "escapeString");

    if (failures > 0)
    {
        std::cerr << failures << " JSON test(s) failed!" << std::endl;
        return 1;
    }

    std::cout << "All JSON parser tests passed!" << std::endl;
    return 0;
}
