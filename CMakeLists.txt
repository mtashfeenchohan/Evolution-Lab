cmake_minimum_required(VERSION 3.15)

project(EvolutionLab LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

set(EVOLUTION_LAB_ENGINE_SOURCES
    src/simulation/World.cpp
    src/simulation/Environment.cpp
    src/simulation/Simulation.cpp

    src/organisms/Organism.cpp
    src/organisms/Genome.cpp
    src/organisms/Species.cpp

    src/organisms/evolution/EvolutionManager.cpp
    src/organisms/evolution/Mutation.cpp
    src/organisms/evolution/Selection.cpp
    src/organisms/evolution/Reproduction.cpp

    src/statistics/Statistics.cpp

    src/data/Experiment.cpp
    src/data/SaveSystem.cpp
)

if(EMSCRIPTEN)
    add_executable(evolution_lab
        ${EVOLUTION_LAB_ENGINE_SOURCES}
        web/wasm_bindings.cpp
    )

    target_include_directories(evolution_lab PRIVATE src)

    target_compile_options(evolution_lab PRIVATE
        -O2
        -fexceptions
        -include algorithm
    )

    target_link_options(evolution_lab PRIVATE
        -O2
        -lembind
        -fexceptions
        -sMODULARIZE=1
        -sEXPORT_ES6=1
        -sEXPORT_NAME=createEvolutionLab
        -sENVIRONMENT=web
        -sALLOW_MEMORY_GROWTH=1
        -sNO_EXIT_RUNTIME=1
        -sFILESYSTEM=1
    )

    set_target_properties(evolution_lab PROPERTIES
        OUTPUT_NAME "evolution_lab"
        SUFFIX ".js"
    )
else()
    add_executable(EvolutionLab
        src/main.cpp
        ${EVOLUTION_LAB_ENGINE_SOURCES}
    )

    target_include_directories(EvolutionLab PRIVATE src)
endif()
