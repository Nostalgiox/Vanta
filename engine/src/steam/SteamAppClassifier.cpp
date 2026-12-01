
#include "vanta/steam/SteamAppClassifier.hpp"

#include <algorithm>
#include <cctype>
#include <unordered_set>

namespace vanta::steam
{

    namespace
    {

        std::string normalize(const std::string &value)
        {
            std::string result = value;

            std::transform(
                result.begin(),
                result.end(),
                result.begin(),
                [](unsigned char character)
                {
                    return static_cast<char>(std::tolower(character));
                });

            return result;
        }

        // Steam category IDs associated with gameplay.
        const std::unordered_set<int> gameCategoryIds = {
            1,  // Multi-player
            2,  // Single-player
            9,  // Co-op
            27, // Cross-Platform Multiplayer
            38  // Online Co-op
        };

        // Genres associated with creative or productivity software.
        const std::unordered_set<std::string> softwareGenres = {
            "animation & modeling",
            "design & illustration",
            "game development",
            "utilities",
            "audio production",
            "video production",
            "web publishing",
            "photo editing",
            "accounting",
            "education",
            "software training"};

    }

    AppClassification SteamAppClassifier::classify(
        const SteamAppMetadata &metadata) const
    {

        // No metadata means that classification is not possible.
        if (!metadata.available)
        {
            return AppClassification::Unknown;
        }

        const std::string appType = normalize(metadata.type);

        // Explicit software types.
        if (appType == "software" || appType == "tool")
        {
            return AppClassification::Software;
        }

        // We currently classify only applications marked as games.
        if (appType != "game")
        {
            return AppClassification::Unknown;
        }

        // Gameplay categories are strong evidence that this is a game.
        for (const int categoryId : metadata.categoryIds)
        {
            if (gameCategoryIds.find(categoryId) != gameCategoryIds.end())
            {
                return AppClassification::Game;
            }
        }

        // Check whether the genres identify creative software.
        if (!metadata.genres.empty())
        {
            bool allGenresAreSoftware = true;

            for (const auto &genre : metadata.genres)
            {
                if (softwareGenres.find(normalize(genre)) == softwareGenres.end())
                {
                    allGenresAreSoftware = false;
                    break;
                }
            }

            if (allGenresAreSoftware)
            {
                return AppClassification::Software;
            }
        }

        return AppClassification::Unknown;
    }

    std::string SteamAppClassifier::toString(
        AppClassification classification)
    {
        switch (classification)
        {
        case AppClassification::Game:
            return "Game";

        case AppClassification::Software:
            return "Software";

        case AppClassification::Unknown:
        default:
            return "Unknown";
        }
    }

}
