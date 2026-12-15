cmake_minimum_required(VERSION 3.20)

project(VantaEngine
    VERSION 0.1.0
    DESCRIPTION "Vanta Native Game Trainer Engine"
    LANGUAGES CXX
)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

add_executable(vanta-engine
    src/main.cpp
    src/json/Json.cpp
    src/process/ProcessManager.cpp
    src/steam/VdfParser.cpp
    src/steam/SteamScanner.cpp
    src/steam/SteamAppClassifier.cpp
)

target_include_directories(vanta-engine
    PRIVATE
        ${CMAKE_CURRENT_SOURCE_DIR}/include
)

if(WIN32)
    target_compile_definitions(vanta-engine PRIVATE VANTA_PLATFORM_WINDOWS)
    target_link_libraries(vanta-engine PRIVATE Advapi32)
elseif(UNIX)
    target_compile_definitions(vanta-engine PRIVATE VANTA_PLATFORM_LINUX)
endif()

if(MSVC)
    target_compile_options(vanta-engine PRIVATE /W4 /utf-8)
else()
    target_compile_options(vanta-engine PRIVATE -Wall -Wextra -Wpedantic)
endif()

function(vanta_add_test target)
    add_executable(${target} ${ARGN})
    target_include_directories(${target}
        PRIVATE
            ${CMAKE_CURRENT_SOURCE_DIR}/include
    )
    if(MSVC)
        target_compile_options(${target} PRIVATE /W4 /utf-8)
    else()
        target_compile_options(${target} PRIVATE -Wall -Wextra -Wpedantic)
    endif()
    add_test(NAME ${target} COMMAND ${target})
endfunction()

enable_testing()

vanta_add_test(vanta-classifier-tests
    tests/SteamAppClassifierTests.cpp
    src/steam/SteamAppClassifier.cpp
)

vanta_add_test(vanta-vdf-tests
    tests/VdfParserTests.cpp
    src/steam/VdfParser.cpp
)

vanta_add_test(vanta-json-tests
    tests/JsonTests.cpp
    src/json/Json.cpp
)

vanta_add_test(vanta-process-tests
    tests/ProcessManagerTests.cpp
    src/process/ProcessManager.cpp
)
