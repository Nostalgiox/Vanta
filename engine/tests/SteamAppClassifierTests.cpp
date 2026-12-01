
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

    std::cout << "All classifier tests passed!" << std::endl;

    return 0;
}
