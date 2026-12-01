
#pragma once

#include <string>
#include <vector>

namespace vanta::steam
{

    enum class AppClassification
    {
        Game,
        Software,
        Unknown
    };

    struct SteamAppMetadata
    {
        bool available = false;

        std::string type;

        std::vector<int> categoryIds;
        std::vector<std::string> genres;
    };

    class SteamAppClassifier
    {
    public:
        AppClassification classify(
            const SteamAppMetadata &metadata) const;

        static std::string toString(
            AppClassification classification);
    };

}
