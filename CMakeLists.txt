
cmake_minimum_required(VERSION 3.15)

project(EvolutionLab LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

add_executable(EvolutionLab

    src/main.cpp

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

target_include_directories(EvolutionLab PRIVATE src)
