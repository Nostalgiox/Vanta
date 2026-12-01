
#include "vanta/steam/SteamAppClassifier.hpp"

#include <algorithm>
#include <cctype>
#include <string>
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

        const std::unordered_set<int> gameplayCategoryIds = {
            1, 2, 9, 27, 38};

        const std::unordered_set<std::string> softwareGenres = {
            // English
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
            "software training",

            // Polish
            "animacja i modelowanie",
            "projektowanie i ilustracja",
            "projektowanie i ilustrowanie",
            "tworzenie gier",
            "produkcja gier",
            "narzędzia",
            "produkcja audio",
            "produkcja wideo",
            "publikowanie w sieci",
            "edycja zdjęć",
            "księgowość",
            "edukacja",
            "szkolenia z oprogramowania"};
    }

    AppClassification SteamAppClassifier::classify(
        const SteamAppMetadata &metadata) const
    {
        if (!metadata.available)
        {
            return AppClassification::Unknown;
        }

        const std::string normalizedType = normalize(metadata.type);

        if (
            normalizedType == "software" ||
            normalizedType == "tool")
        {
            return AppClassification::Software;
        }

        if (normalizedType != "game")
        {
            return AppClassification::Unknown;
        }

        // Najpierw sprawdzamy kategorie typowe dla gier.
        for (const int categoryId : metadata.categoryIds)
        {
            if (gameplayCategoryIds.find(categoryId) != gameplayCategoryIds.end())
            {
                return AppClassification::Game;
            }
        }

        // Jeśli wszystkie gatunki wskazują na oprogramowanie,
        // klasyfikujemy aplikację jako Software.
        if (!metadata.genres.empty())
        {
            const bool allGenresAreSoftware = std::all_of(
                metadata.genres.begin(),
                metadata.genres.end(),
                [](const std::string &genre)
                {
                    return softwareGenres.find(normalize(genre)) != softwareGenres.end();
                });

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
