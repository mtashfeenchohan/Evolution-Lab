# Evolution Lab

An interactive artificial life and evolution simulator built with **C++17** and **CMake** using only the C++ standard library — available both as a **live browser-based WebAssembly simulator** and as the original **terminal MVP**.

- **Live Browser Simulator**: https://mtashfeenchohan.github.io/Evolution-Lab/
- **Core Engine**: Pure C++17 (`src/`) compiled natively for desktop **and** to WebAssembly via Emscripten (`web/wasm_bindings.cpp`) with zero duplicated simulation logic in JavaScript.

## Overview

Evolution Lab lets you configure an environment, define custom species with 18 genetic traits, run multi-generation simulations, observe individual organism decisions in real time, and inspect live population statistics and evolutionary events. All metrics, births, deaths, predation kills, mutations, species divergence events, and extinctions are computed directly from live simulation state.

## Browser Simulator (WebAssembly)

The browser front end under `web/` runs the exact same C++17 `Simulation::step()` engine compiled to WebAssembly (`evolution_lab.{js,wasm}`):

- **Live Ecosystem Canvas**: HiDPI HTML5 Canvas rendering terrain (`Empty`, `Water`, `Obstacle`), food units, and smoothly interpolated organism silhouettes typed by species (`Herbivore`, `Omnivore`, `Predator`, `Scavenger`), with optional vitals rings, grid overlay, motion trails, and infected halos.
- **Playback & Controls**: Start / Pause / Resume (`Space`), Step (`.`), Advance Generation (`G`), Reset, and speed slider (`1–30` ticks/sec).
- **Real-Time Charts**: Population dynamics (total + by species type) and Fitness / Energy / Genetic Diversity time-series graphs.
- **Organism & Genome Inspector**: Click any organism (or search by ID) to inspect vitals, behavior state, last action, clickable lineage links (parents & children), and all 18 genetic traits (clearly marking the 13 active vs 5 stored traits).
- **Species Lab & Environment**: Manage species (spawn, clone, delete, edit 18-trait base genome), switch between all 10 `Presets`, adjust climate/world/disease parameters, filter the live Event Log, and **Save / Load `.evo` files** directly via the C++ `SaveSystem` running on Emscripten MEMFS.
- **Auto-Deployment**: GitHub Actions (`.github/workflows/deploy-pages.yml`) compiles the C++17 engine with Emscripten on every push to `main` and publishes the bundle to GitHub Pages.

### Build the Browser Version Locally

With [Emscripten (`emsdk`)](https://emscripten.org/docs/getting_started/downloads.html) installed and activated:

```bash
emcmake cmake -S . -B build-wasm -DCMAKE_BUILD_TYPE=Release
cmake --build build-wasm

mkdir -p dist/wasm
cp web/index.html web/styles.css web/app.js dist/
cp build-wasm/evolution_lab.js build-wasm/evolution_lab.wasm dist/wasm/
python3 -m http.server 8080 --directory dist
```

Then open `http://localhost:8080` in your browser. (ES module WASM builds must be served over HTTP/HTTPS, not `file://`.)

## Key Features

- **Custom Species Laboratory**: Create, view, edit, delete, and clone species across four ecological types (`Herbivore`, `Predator`, `Omnivore`, `Scavenger`) with customizable ASCII symbols and initial populations.
- **18-Trait Genome & Inheritance**: Every organism carries an 18-gene genome normalized to `[0.0, 1.0]`, combined during reproduction via per-gene crossover (parent A, parent B, or average) and Gaussian mutation.
  - Traits actively driving mechanics today: `Speed`, `Strength`, `Vision`, `Lifespan`, `Metabolism`, `Food Efficiency`, `Water Requirement`, `Temperature Tolerance`, `Curiosity`, `Reproduction`, `Mutation Rate`, `Disease Resistance`, and `Camouflage`.
  - Traits stored, inherited, mutated, and configurable for future expansion: `Size`, `Energy Capacity`, `Aggression`, `Risk Tolerance`, and `Social Behavior`.
- **Dynamic Behavior & Needs**: Organisms track `energy`, `health`, `hydration`, `age` (max age `80–400` ticks from the `Lifespan` gene), and 13 behavior states (`SEARCHING`, `MOVING`, `EATING`, `DRINKING`, `RESTING`, `FLEEING`, `HUNTING`, `ATTACKING`, `REPRODUCING`, `SOCIALIZING`, `SICK`, `DYING`, `DEAD`).
- **Predation & Disease Systems**: Predators hunt adjacent non-predator organisms with success probability derived from predator and prey traits. An opt-in disease system supports spontaneous infection, proximity transmission, recovery, mortality, and resistance modulation.
- **Speciation & Extinction Detection**: Every 10 ticks, `EvolutionManager` checks for genetically diverged clusters (distance `>= 0.85` from a species' base genome, with at least 12 living members and 6 diverged members after 15+ generations) to spawn variant species, and marks species with zero living members as extinct.
- **Seasonal Calendar & Environment Controls**: Configure world dimensions (`10–80` × `6–30`), population cap, food/water quantities, temperature, humidity, day length, season (`Spring`, `Summer`, `Autumn`, `Winter`), terrain type (`Plains`, `Forest`, `Desert`, `Wetland`, `Tundra`), stability, and disease settings.
- **10 Environment Presets**: Ready-made presets (`Balanced Ecosystem`, `Food Scarcity`, `Predator Pressure`, `Predator-Free World`, `High Mutation`, `Disease Outbreak`, `Cold Environment`, `Hot Environment`, `Fast Reproduction`, `Survival Challenge`) that populate environment parameters (food, water, temperature, population limit, and disease settings).
- **Live Inspection & Statistics**: Inspect individual organisms (ancestry, children, vitals, full genome), browse the species database, view recent or full event logs, monitor recent organism decisions, and compute live statistics including sampled pairwise genetic diversity.
- **Plain-Text Persistence**: Save and reload complete experiments (seed, grid, food positions, species, organisms, lineage, and event logs) as human-readable `.evo` files under `experiments/`.

## Technologies Used

- **Language**: C++17 (`CMAKE_CXX_STANDARD 17`, `CMAKE_CXX_STANDARD_REQUIRED ON`)
- **WebAssembly**: Emscripten (`emcmake` / Embind, single-threaded ES6 module + MEMFS)
- **Browser Frontend**: HTML5 Canvas 2D, CSS3, ES Modules JavaScript (zero external JS/chart libraries)
- **Build System**: CMake `>= 3.15` (works natively with Visual Studio, Ninja, or Make, and for WASM via `emcmake`)
- **CI/CD Hosting**: GitHub Actions → GitHub Pages (`https://mtashfeenchohan.github.io/Evolution-Lab/`)
- **Core Libraries**: C++17 Standard Library only (`<filesystem>`, `<random>`, `<optional>`, `<algorithm>`, `<array>`, `<vector>`, etc.) — no external graphics or serialization dependencies

## Architecture & Folder Structure

```text
EvolutionLab/
├── CMakeLists.txt                # Dual target: native terminal EvolutionLab + Emscripten WASM
├── .gitignore
├── README.md
├── .github/
│   └── workflows/
│       └── deploy-pages.yml      # Auto-builds WASM and deploys to GitHub Pages on push to main
├── web/
│   ├── wasm_bindings.cpp         # Thin Embind wrapper around the real C++17 engine
│   ├── index.html                # Scientific simulation dashboard layout
│   ├── styles.css                # Dark scientific theme (#05070D / #0B1220, blue/purple accents)
│   └── app.js                    # Canvas 2D world renderer, time-series charts, inspector & UI
├── experiments/                  # Saved .evo experiment files (tracked via .gitkeep)
└── src/
    ├── main.cpp                  # Interactive menu and terminal UI only
    ├── simulation/
    │   ├── Environment.{h,cpp}   # Configurable climate, season, terrain, and disease parameters
    │   ├── World.{h,cpp}         # Grid terrain, food regeneration, queries, and ASCII renderer
    │   └── Simulation.{h,cpp}    # Central tick loop (needs, AI, predation, disease, reproduction, capping)
    ├── organisms/
    │   ├── Genome.{h,cpp}        # 18-gene representation, randomization, crossover, distance
    │   ├── Organism.{h,cpp}      # Organism state, vitals, lineage, and behavior state labels
    │   ├── Species.{h,cpp}       # Species metadata, type, symbol, and base genome
    │   └── evolution/
    │       ├── Mutation.{h,cpp}          # Per-gene Gaussian mutation with change records
    │       ├── Reproduction.{h,cpp}      # Reproduction eligibility, crossover, and mutation
    │       ├── Selection.{h,cpp}         # Fitness calculation and fittest-candidate helper
    │       └── EvolutionManager.{h,cpp}  # Speciation (divergence) and extinction detection
    ├── statistics/
    │   └── Statistics.{h,cpp}    # Read-only population, trait, and diversity snapshots
    └── data/
        ├── Experiment.{h,cpp}    # Experiment bundle and 10 environment presets
        └── SaveSystem.{h,cpp}    # Plain-text pipe-delimited .evo save/load via std::filesystem
```

`src/main.cpp` delegates all simulation state and updates to the engine modules under `src/simulation/`, `src/organisms/`, `src/statistics/`, and `src/data/`.

## Visual Representation

The current build renders the world directly to the terminal as an ASCII grid:

| Symbol | Meaning |
| --- | --- |
| `.` | Empty walkable tile |
| `*` | Food unit |
| `~` | Water tile |
| `#` | Obstacle tile |
| First character of species symbol | Living organism (e.g., `(` for default herbivore `(o)`, `<` for predator `<X>`) |

> For the desktop terminal build, the world renders directly as an ASCII grid. For the full interactive graphical canvas, open the [live browser simulator](https://mtashfeenchohan.github.io/Evolution-Lab/).

## Installation Requirements

- A C++17-compliant compiler:
  - **Windows**: Visual Studio 2022 with *Desktop development with C++* (MSVC) or MinGW-w64
  - **Linux / macOS**: GCC 8+ or Clang 7+ (with C++17 `<filesystem>` support)
- **CMake** `3.15` or newer
- **Ninja** or **Make** (optional; included with Visual Studio CMake tools on Windows)

No external libraries (such as SFML or ImGui) are required to build or run this version.

## Build Instructions

### Windows (PowerShell + Visual Studio / CMake)

```powershell
cmake -S . -B build
cmake --build build --config Release
```

Or with Ninja from a Visual Studio Developer Command Prompt / Developer PowerShell:

```powershell
cmake -S . -B build -G Ninja -DCMAKE_BUILD_TYPE=Release
cmake --build build
```

### Linux / macOS

```bash
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release
cmake --build build
```

## How to Run

Run the compiled executable from the project root (or a directory where you want `experiments/` created):

- **Windows (Visual Studio multi-config)**: `.\build\Release\EvolutionLab.exe`
- **Windows (Ninja / MinGW)**: `.\build\EvolutionLab.exe`
- **Linux / macOS**: `./build/EvolutionLab`

### Quick Start

1. Launch `EvolutionLab`.
2. Select **1. Create New Experiment**, name it, and choose a random or custom seed.
3. Adjust environment settings or enter **17** to apply a preset (then **18** when done).
4. Create one or more species (configure the 18 traits manually or accept randomized defaults) and set initial populations.
5. Optionally add a dedicated predator species.
6. Choose **5. Run Simulation** and select a mode:
   - **Live Simulation** — advances tick by tick (`ENTER` to continue, `P` to pause/return)
   - **Step Mode** — one tick per `ENTER`
   - **Generation Mode** — advances until the generation counter increments
   - **Behavior Mode** — step mode with the live Behavior Monitor panel
7. Inspect results using **6. Watch Behavior**, **7. Observe Organism**, **8. Species Database**, **9. Statistics**, and **10. Event Log**.
8. Use **11. Save Experiment** to write `experiments/<name>.evo`, and **2. Load Experiment** to resume later.

## Project Status & Future Improvements

- **Current status**: Functional C++17 simulation engine powering both the original **terminal MVP** and the **WebAssembly browser simulator** (hosted via GitHub Pages).
- **Planned / natural next improvements** (not yet implemented):
  - Native desktop graphical front end (e.g., SFML / ImGui / Qt) built on top of the existing engine without rewriting core logic.
  - Wiring the remaining stored traits (`Size`, `Energy Capacity`, `Aggression`, `Risk Tolerance`, `Social Behavior`) into simulation mechanics.
  - Expanding `TerrainType` generation and `Presets::apply` so all terrain types and preset descriptions (such as elevated mutation rate and predator pressure spawning) directly alter world generation and defaults.
  - Multi-character/color rendering on the grid and real-time charts for population and trait evolution over generations.
  - Automated unit tests covering genetics, speciation, and save/load round-trips.

## Author

**Muhammad Tashfeen Chohan**
- GitHub: [@mtashfeenchohan](https://github.com/mtashfeenchohan)
- Email: [m.tashfeenchohan@gmail.com](mailto:m.tashfeenchohan@gmail.com)
