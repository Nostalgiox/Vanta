
#include "vanta/steam/SteamAppClassifier.hpp"

#include <cassert>
#include <iostream>

using namespace vanta::steam;

int main()
{
    SteamAppClassifier classifier;

    // Test 1: Torchlight: Infinite
    SteamAppMetadata torchlight;
    torchlight.available = true;
    torchlight.type = "game";
    torchlight.categoryIds = {2, 1, 9};
    torchlight.genres = {"Action", "Adventure", "RPG"};

    assert(
        classifier.classify(torchlight) == AppClassification::Game);

    // Test 2: Aseprite
    SteamAppMetadata aseprite;
    aseprite.available = true;
    aseprite.type = "game";
    aseprite.genres = {
        "Animation & Modeling",
        "Design & Illustration",
        "Game Development"};

    assert(
        classifier.classify(aseprite) == AppClassification::Software);

    // Test 3: Proton Experimental - unavailable metadata
    SteamAppMetadata proton;
    proton.available = false;

    assert(
        classifier.classify(proton) == AppClassification::Unknown);

    // Test 4: Aseprite - polskie nazwy gatunków
    SteamAppMetadata asepritePolish;
    asepritePolish.available = true;
    asepritePolish.type = "game";
    asepritePolish.genres = {
        "Animacja i modelowanie",
        "Projektowanie i ilustracja",
        "Tworzenie gier"};

    assert(
        classifier.classify(asepritePolish) == AppClassification::Software);

    // Test 5: Torchlight: Infinite - polskie gatunki i kategorie
    SteamAppMetadata torchlightPolish;
    torchlightPolish.available = true;
    torchlightPolish.type = "game";
    torchlightPolish.categoryIds = {2, 1, 9, 38, 27};
    torchlightPolish.genres = {
        "Akcja",
        "Przygodowe",
        "RPG",
        "Free to Play"};

    assert(
        classifier.classify(torchlightPolish) == AppClassification::Game);

    // Test 6: Brak kategorii rozgrywki i nieznany gatunek
    SteamAppMetadata unknown;
    unknown.available = true;
    unknown.type = "game";
    unknown.genres = {"Unknown Genre"};

    assert(
        classifier.classify(unknown) == AppClassification::Unknown);

    std::cout << "All classifier tests passed!" << std::endl;

    return 0;
}
