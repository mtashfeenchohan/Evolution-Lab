// Evolution Lab — WebAssembly bindings (Emscripten / Embind).
// Wraps the existing C++17 simulation engine without duplicating or modifying
// any simulation, genetics, evolution, statistics, or save/load logic.

#include <emscripten/bind.h>
#include <emscripten/val.h>

#include <algorithm>
#include <cmath>
#include <filesystem>
#include <fstream>
#include <random>
#include <sstream>
#include <string>
#include <unordered_map>
#include <vector>

#include "data/Experiment.h"
#include "data/SaveSystem.h"
#include "organisms/Genome.h"
#include "organisms/Organism.h"
#include "organisms/Species.h"
#include "organisms/evolution/Selection.h"
#include "simulation/Environment.h"
#include "simulation/Simulation.h"
#include "simulation/World.h"
#include "statistics/Statistics.h"

namespace fs = std::filesystem;
using emscripten::val;

namespace {

constexpr int TRAIT_COUNT = static_cast<int>(Trait::COUNT);

bool isTraitActiveInEngine(Trait t) {
    switch (t) {
        case Trait::Size:
        case Trait::EnergyCapacity:
        case Trait::Aggression:
        case Trait::RiskTolerance:
        case Trait::SocialBehavior:
            return false;
        default:
            return true;
    }
}

std::string sanitizeFilename(const std::string& raw) {
    std::string out;
    out.reserve(raw.size());
    for (char c : raw) {
        if ((c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') ||
            (c >= '0' && c <= '9') || c == '-' || c == '_') {
            out.push_back(c);
        } else if (c == ' ') {
            out.push_back('_');
        }
    }
    return out.empty() ? "experiment" : out;
}

val genomeToVal(const Genome& g) {
    val arr = val::array();
    for (int i = 0; i < TRAIT_COUNT; ++i) {
        arr.call<void>("push", g.get(static_cast<Trait>(i)));
    }
    return arr;
}

void applyGenomeFromVal(Genome& g, const val& arr) {
    if (arr.isUndefined() || arr.isNull()) return;
    int len = arr["length"].as<int>();
    int limit = std::min(len, TRAIT_COUNT);
    for (int i = 0; i < limit; ++i) {
        g.set(static_cast<Trait>(i), arr[i].as<double>());
    }
}

val envToVal(const Environment& env) {
    val o = val::object();
    o.set("worldWidth", env.worldWidth);
    o.set("worldHeight", env.worldHeight);
    o.set("populationLimit", env.populationLimit);
    o.set("foodQuantity", env.foodQuantity);
    o.set("waterQuantity", env.waterQuantity);
    o.set("temperature", env.temperature);
    o.set("humidity", env.humidity);
    o.set("dayLength", env.dayLength);
    o.set("season", static_cast<int>(env.season));
    o.set("seasonName", seasonName(env.season));
    o.set("terrain", static_cast<int>(env.terrain));
    o.set("terrainName", terrainTypeName(env.terrain));
    o.set("environmentalStability", env.environmentalStability);
    o.set("diseaseEnabled", env.diseaseEnabled);
    o.set("infectionRate", env.infectionRate);
    o.set("severity", env.severity);
    o.set("recoveryRate", env.recoveryRate);
    o.set("mortalityRate", env.mortalityRate);
    o.set("diseasePressure", env.diseasePressure);
    return o;
}

void applyEnvFromVal(Environment& env, const val& o) {
    if (o.hasOwnProperty("worldWidth"))
        env.worldWidth = std::clamp(o["worldWidth"].as<int>(), 10, 80);
    if (o.hasOwnProperty("worldHeight"))
        env.worldHeight = std::clamp(o["worldHeight"].as<int>(), 6, 30);
    if (o.hasOwnProperty("populationLimit"))
        env.populationLimit = std::clamp(o["populationLimit"].as<int>(), 10, 5000);
    if (o.hasOwnProperty("foodQuantity"))
        env.foodQuantity = std::clamp(o["foodQuantity"].as<int>(), 0, 5000);
    if (o.hasOwnProperty("waterQuantity"))
        env.waterQuantity = std::clamp(o["waterQuantity"].as<int>(), 0, 5000);
    if (o.hasOwnProperty("temperature"))
        env.temperature = std::clamp(o["temperature"].as<double>(), -40.0, 60.0);
    if (o.hasOwnProperty("humidity"))
        env.humidity = std::clamp(o["humidity"].as<double>(), 0.0, 100.0);
    if (o.hasOwnProperty("dayLength"))
        env.dayLength = std::clamp(o["dayLength"].as<int>(), 4, 200);
    if (o.hasOwnProperty("season"))
        env.season = static_cast<Season>(std::clamp(o["season"].as<int>(), 0, 3));
    if (o.hasOwnProperty("terrain"))
        env.terrain = static_cast<TerrainType>(std::clamp(o["terrain"].as<int>(), 0, 4));
    if (o.hasOwnProperty("environmentalStability"))
        env.environmentalStability = std::clamp(o["environmentalStability"].as<double>(), 0.0, 1.0);
    if (o.hasOwnProperty("diseaseEnabled"))
        env.diseaseEnabled = o["diseaseEnabled"].as<bool>();
    if (o.hasOwnProperty("infectionRate"))
        env.infectionRate = std::clamp(o["infectionRate"].as<double>(), 0.0, 1.0);
    if (o.hasOwnProperty("severity"))
        env.severity = std::clamp(o["severity"].as<double>(), 0.0, 1.0);
    if (o.hasOwnProperty("recoveryRate"))
        env.recoveryRate = std::clamp(o["recoveryRate"].as<double>(), 0.0, 1.0);
    if (o.hasOwnProperty("mortalityRate"))
        env.mortalityRate = std::clamp(o["mortalityRate"].as<double>(), 0.0, 1.0);
    if (o.hasOwnProperty("diseasePressure"))
        env.diseasePressure = std::clamp(o["diseasePressure"].as<double>(), 0.0, 1.0);
}

struct InitialSpeciesBlueprint {
    Species spec;
    int initialPopulation = 0;
};

} // namespace

class EvolutionLabEngine {
public:
    EvolutionLabEngine() {
        seedDefaultEcosystem(421337u);
    }

    void seedDefaultEcosystem(unsigned seedValue) {
        if (seedValue == 0) {
            std::random_device rd;
            seedValue = rd();
        }
        exp_ = Experiment();
        exp_.name = "Balanced Ecosystem";
        Environment& env = exp_.sim.env;
        env.worldWidth = 44;
        env.worldHeight = 20;
        env.populationLimit = 350;
        env.foodQuantity = 320;
        env.waterQuantity = 300;
        env.temperature = 22.0;
        env.humidity = 55.0;
        env.dayLength = 24;
        env.season = Season::Spring;
        env.terrain = TerrainType::Plains;
        env.environmentalStability = 0.8;
        env.diseaseEnabled = false;

        exp_.sim.init(seedValue);
        exp_.sim.world.generate(env.worldWidth, env.worldHeight, exp_.sim.rng);
        exp_.sim.world.seedFood(env.foodQuantity / 3, exp_.sim.rng);

        // Herbivore species
        Species herb;
        herb.name = "Aurelia Grazer";
        herb.type = SpeciesType::Herbivore;
        herb.symbol = "o";
        herb.baseGenome.set(Trait::Speed, 0.56);
        herb.baseGenome.set(Trait::Size, 0.45);
        herb.baseGenome.set(Trait::Strength, 0.35);
        herb.baseGenome.set(Trait::Vision, 0.65);
        herb.baseGenome.set(Trait::Lifespan, 0.68);
        herb.baseGenome.set(Trait::EnergyCapacity, 0.55);
        herb.baseGenome.set(Trait::Metabolism, 0.34);
        herb.baseGenome.set(Trait::FoodEfficiency, 0.72);
        herb.baseGenome.set(Trait::WaterRequirement, 0.38);
        herb.baseGenome.set(Trait::TemperatureTolerance, 0.62);
        herb.baseGenome.set(Trait::Aggression, 0.20);
        herb.baseGenome.set(Trait::Curiosity, 0.62);
        herb.baseGenome.set(Trait::RiskTolerance, 0.35);
        herb.baseGenome.set(Trait::ReproductionRate, 0.66);
        herb.baseGenome.set(Trait::MutationRate, 0.14);
        herb.baseGenome.set(Trait::DiseaseResistance, 0.58);
        herb.baseGenome.set(Trait::Camouflage, 0.55);
        herb.baseGenome.set(Trait::SocialBehavior, 0.70);

        // Omnivore species
        Species omni;
        omni.name = "Vesper Forager";
        omni.type = SpeciesType::Omnivore;
        omni.symbol = "V";
        omni.baseGenome.set(Trait::Speed, 0.58);
        omni.baseGenome.set(Trait::Size, 0.52);
        omni.baseGenome.set(Trait::Strength, 0.55);
        omni.baseGenome.set(Trait::Vision, 0.62);
        omni.baseGenome.set(Trait::Lifespan, 0.64);
        omni.baseGenome.set(Trait::EnergyCapacity, 0.60);
        omni.baseGenome.set(Trait::Metabolism, 0.38);
        omni.baseGenome.set(Trait::FoodEfficiency, 0.64);
        omni.baseGenome.set(Trait::WaterRequirement, 0.42);
        omni.baseGenome.set(Trait::TemperatureTolerance, 0.66);
        omni.baseGenome.set(Trait::Aggression, 0.48);
        omni.baseGenome.set(Trait::Curiosity, 0.70);
        omni.baseGenome.set(Trait::RiskTolerance, 0.52);
        omni.baseGenome.set(Trait::ReproductionRate, 0.58);
        omni.baseGenome.set(Trait::MutationRate, 0.15);
        omni.baseGenome.set(Trait::DiseaseResistance, 0.55);
        omni.baseGenome.set(Trait::Camouflage, 0.45);
        omni.baseGenome.set(Trait::SocialBehavior, 0.52);

        // Predator species
        Species pred;
        pred.name = "Apex Stalker";
        pred.type = SpeciesType::Predator;
        pred.symbol = "X";
        pred.baseGenome.set(Trait::Speed, 0.76);
        pred.baseGenome.set(Trait::Size, 0.74);
        pred.baseGenome.set(Trait::Strength, 0.80);
        pred.baseGenome.set(Trait::Vision, 0.78);
        pred.baseGenome.set(Trait::Lifespan, 0.60);
        pred.baseGenome.set(Trait::EnergyCapacity, 0.72);
        pred.baseGenome.set(Trait::Metabolism, 0.32);
        pred.baseGenome.set(Trait::FoodEfficiency, 0.62);
        pred.baseGenome.set(Trait::WaterRequirement, 0.40);
        pred.baseGenome.set(Trait::TemperatureTolerance, 0.60);
        pred.baseGenome.set(Trait::Aggression, 0.82);
        pred.baseGenome.set(Trait::Curiosity, 0.68);
        pred.baseGenome.set(Trait::RiskTolerance, 0.74);
        pred.baseGenome.set(Trait::ReproductionRate, 0.36);
        pred.baseGenome.set(Trait::MutationRate, 0.12);
        pred.baseGenome.set(Trait::DiseaseResistance, 0.52);
        pred.baseGenome.set(Trait::Camouflage, 0.48);
        pred.baseGenome.set(Trait::SocialBehavior, 0.35);

        int herbId = exp_.sim.addSpecies(herb);
        int omniId = exp_.sim.addSpecies(omni);
        int predId = exp_.sim.addSpecies(pred);
        exp_.sim.spawnPopulation(herbId, 34);
        exp_.sim.spawnPopulation(omniId, 14);
        exp_.sim.spawnPopulation(predId, 6);

        initialPopulations_.clear();
        initialPopulations_[herbId] = 34;
        initialPopulations_[omniId] = 14;
        initialPopulations_[predId] = 6;
        captureInitialBlueprints();

        // Prime fitness values for immediate accurate inspection at tick 0.
        for (auto& o : exp_.sim.organisms) {
            if (o.alive) {
                o.fitness = Selection::calculateFitness(o, exp_.sim.env);
            }
        }
        exp_.sim.logEvent("Experiment '" + exp_.name + "' created (seed " + std::to_string(seedValue) + ")");
    }

    void resetExperiment(unsigned newSeed) {
        if (newSeed == 0) {
            std::random_device rd;
            newSeed = rd();
        }
        Environment savedEnv = exp_.sim.env;
        std::string savedName = exp_.name;
        std::vector<InitialSpeciesBlueprint> blueprints = initialBlueprints_;
        if (blueprints.empty()) {
            seedDefaultEcosystem(newSeed);
            return;
        }

        exp_ = Experiment();
        exp_.name = savedName;
        exp_.sim.env = savedEnv;
        exp_.sim.init(newSeed);
        exp_.sim.world.generate(savedEnv.worldWidth, savedEnv.worldHeight, exp_.sim.rng);
        exp_.sim.world.seedFood(savedEnv.foodQuantity / 3, exp_.sim.rng);

        initialPopulations_.clear();
        for (const auto& bp : blueprints) {
            Species sp = bp.spec;
            sp.extinct = false;
            sp.extinctionGeneration = -1;
            sp.generationCreated = 1;
            sp.parentSpeciesId = -1;
            int id = exp_.sim.addSpecies(sp);
            initialPopulations_[id] = bp.initialPopulation;
            if (bp.initialPopulation > 0) {
                exp_.sim.spawnPopulation(id, bp.initialPopulation);
            }
        }
        captureInitialBlueprints();

        for (auto& o : exp_.sim.organisms) {
            if (o.alive) {
                o.fitness = Selection::calculateFitness(o, exp_.sim.env);
            }
        }
        exp_.sim.logEvent("Experiment '" + exp_.name + "' reset (seed " + std::to_string(newSeed) + ")");
    }

    void setExperimentName(const std::string& name) {
        if (!name.empty()) exp_.name = name;
    }

    void step() {
        if (exp_.sim.livingPopulation() > 0) {
            exp_.sim.step();
        }
    }

    void stepMany(int count) {
        int clamped = std::clamp(count, 1, 100);
        for (int i = 0; i < clamped; ++i) {
            if (exp_.sim.livingPopulation() == 0) break;
            exp_.sim.step();
        }
    }

    int advanceGeneration(int maxTicks) {
        int limit = std::clamp(maxTicks, 1, 600);
        int startGen = exp_.sim.generation;
        int ran = 0;
        while (ran < limit && exp_.sim.generation == startGen && exp_.sim.livingPopulation() > 0) {
            exp_.sim.step();
            ++ran;
        }
        return ran;
    }

    val getEnvironment() const {
        return envToVal(exp_.sim.env);
    }

    void setEnvironment(const val& envObj, bool regenerateWorld) {
        int oldW = exp_.sim.env.worldWidth;
        int oldH = exp_.sim.env.worldHeight;
        applyEnvFromVal(exp_.sim.env, envObj);
        if (regenerateWorld || exp_.sim.env.worldWidth != oldW || exp_.sim.env.worldHeight != oldH) {
            exp_.sim.world.generate(exp_.sim.env.worldWidth, exp_.sim.env.worldHeight, exp_.sim.rng);
            exp_.sim.world.seedFood(exp_.sim.env.foodQuantity / 3, exp_.sim.rng);
            for (auto& o : exp_.sim.organisms) {
                if (!o.alive) continue;
                o.x = std::clamp(o.x, 0, exp_.sim.world.width - 1);
                o.y = std::clamp(o.y, 0, exp_.sim.world.height - 1);
            }
        }
    }

    val getPresets() const {
        auto names = Presets::names();
        val arr = val::array();
        for (size_t i = 0; i < names.size(); ++i) {
            val item = val::object();
            item.set("index", static_cast<int>(i));
            item.set("name", names[i]);
            item.set("description", Presets::description(static_cast<int>(i)));
            arr.call<void>("push", item);
        }
        return arr;
    }

    val applyPreset(int presetIndex, bool resetWorld) {
        auto names = Presets::names();
        if (presetIndex >= 0 && presetIndex < static_cast<int>(names.size())) {
            Presets::apply(presetIndex, exp_.sim.env);
            exp_.name = names[presetIndex];
            exp_.sim.logEvent("Applied preset '" + names[presetIndex] + "'");
            if (resetWorld) {
                resetExperiment(exp_.sim.seed);
            }
        }
        return getEnvironment();
    }

    val getTraitMeta() const {
        val arr = val::array();
        for (int i = 0; i < TRAIT_COUNT; ++i) {
            Trait t = static_cast<Trait>(i);
            val item = val::object();
            item.set("index", i);
            item.set("name", Genome::traitName(t));
            item.set("active", isTraitActiveInEngine(t));
            arr.call<void>("push", item);
        }
        return arr;
    }

    int addSpecies(const std::string& name, int typeInt, const std::string& symbol,
                   int initialPop, const val& genomeArr) {
        Species sp;
        sp.name = name.empty() ? "Unnamed Species" : name;
        sp.type = static_cast<SpeciesType>(std::clamp(typeInt, 0, 3));
        sp.symbol = symbol.empty() ? speciesTypeSymbolDefault(sp.type) : symbol;
        if (genomeArr.isUndefined() || genomeArr.isNull() || genomeArr["length"].as<int>() == 0) {
            sp.baseGenome = Genome::randomize(exp_.sim.rng);
        } else {
            applyGenomeFromVal(sp.baseGenome, genomeArr);
        }
        int id = exp_.sim.addSpecies(sp);
        int clampedPop = std::clamp(initialPop, 0, 500);
        if (clampedPop > 0) {
            exp_.sim.spawnPopulation(id, clampedPop);
        }
        initialPopulations_[id] = clampedPop;
        captureInitialBlueprints();
        for (auto& o : exp_.sim.organisms) {
            if (o.alive && o.speciesId == id) {
                o.fitness = Selection::calculateFitness(o, exp_.sim.env);
            }
        }
        exp_.sim.logEvent("Species '" + sp.name + "' added (" + std::to_string(clampedPop) + " organisms)");
        return id;
    }

    bool updateSpeciesGenome(int speciesId, const val& genomeArr) {
        Species* sp = exp_.sim.findSpecies(speciesId);
        if (!sp) return false;
        applyGenomeFromVal(sp->baseGenome, genomeArr);
        captureInitialBlueprints();
        return true;
    }

    int cloneSpecies(int speciesId, int initialPop) {
        Species* sp = exp_.sim.findSpecies(speciesId);
        if (!sp) return -1;
        Species clone = *sp;
        clone.name = sp->name + " Clone";
        clone.extinct = false;
        clone.extinctionGeneration = -1;
        clone.parentSpeciesId = sp->id;
        int newId = exp_.sim.addSpecies(clone);
        int clampedPop = std::clamp(initialPop, 0, 500);
        if (clampedPop > 0) {
            exp_.sim.spawnPopulation(newId, clampedPop);
        }
        initialPopulations_[newId] = clampedPop;
        captureInitialBlueprints();
        return newId;
    }

    bool deleteSpecies(int speciesId) {
        auto it = std::remove_if(exp_.sim.species.begin(), exp_.sim.species.end(),
                                 [&](const Species& s) { return s.id == speciesId; });
        if (it == exp_.sim.species.end()) return false;
        exp_.sim.species.erase(it, exp_.sim.species.end());
        for (auto& o : exp_.sim.organisms) {
            if (o.speciesId == speciesId) o.alive = false;
        }
        initialPopulations_.erase(speciesId);
        captureInitialBlueprints();
        return true;
    }

    bool spawnMore(int speciesId, int count) {
        Species* sp = exp_.sim.findSpecies(speciesId);
        if (!sp) return false;
        int clamped = std::clamp(count, 1, 200);
        exp_.sim.spawnPopulation(speciesId, clamped);
        sp->extinct = false;
        sp->extinctionGeneration = -1;
        for (auto& o : exp_.sim.organisms) {
            if (o.alive && o.speciesId == speciesId) {
                o.fitness = Selection::calculateFitness(o, exp_.sim.env);
            }
        }
        return true;
    }

    val getSnapshot() const {
        const Simulation& sim = exp_.sim;
        const World& w = sim.world;

        StatSnapshot st = Statistics::compute(
            sim.organisms, sim.species, w,
            sim.births, sim.deaths, sim.predatorKills, sim.mutationEvents
        );

        // Per-species live counts, fitness sums, and divergence sums.
        std::unordered_map<int, int> spPop;
        std::unordered_map<int, double> spFitSum;
        std::unordered_map<int, double> spDivSum;
        std::unordered_map<int, const Species*> spMap;
        for (const auto& sp : sim.species) {
            spMap[sp.id] = &sp;
        }

        val livingOrgs = val::array();
        for (const auto& o : sim.organisms) {
            if (!o.alive) continue;
            spPop[o.speciesId]++;
            spFitSum[o.speciesId] += o.fitness;
            auto sit = spMap.find(o.speciesId);
            if (sit != spMap.end()) {
                spDivSum[o.speciesId] += o.genome.distance(sit->second->baseGenome);
            }

            val rec = val::object();
            rec.set("id", o.id);
            rec.set("speciesId", o.speciesId);
            rec.set("x", o.x);
            rec.set("y", o.y);
            rec.set("energy", o.energy);
            rec.set("health", o.health);
            rec.set("hydration", o.hydration);
            rec.set("fitness", o.fitness);
            rec.set("age", o.age);
            rec.set("maxAge", o.maxAge());
            rec.set("generation", o.generation);
            rec.set("state", static_cast<int>(o.state));
            rec.set("infected", o.infected);
            livingOrgs.call<void>("push", rec);
        }

        val speciesArr = val::array();
        for (const auto& sp : sim.species) {
            int pop = spPop.count(sp.id) ? spPop[sp.id] : 0;
            val s = val::object();
            s.set("id", sp.id);
            s.set("name", sp.name);
            s.set("type", static_cast<int>(sp.type));
            s.set("typeName", speciesTypeName(sp.type));
            s.set("symbol", sp.symbol);
            s.set("generationCreated", sp.generationCreated);
            s.set("parentSpeciesId", sp.parentSpeciesId);
            s.set("extinct", sp.extinct);
            s.set("extinctionGeneration", sp.extinctionGeneration);
            s.set("population", pop);
            s.set("avgFitness", pop > 0 ? spFitSum[sp.id] / pop : 0.0);
            s.set("avgDivergence", pop > 0 ? spDivSum[sp.id] / pop : 0.0);
            s.set("baseGenome", genomeToVal(sp.baseGenome));
            speciesArr.call<void>("push", s);
        }

        val cells = val::array();
        for (int y = 0; y < w.height; ++y) {
            for (int x = 0; x < w.width; ++x) {
                Cell c = w.cellAt(x, y);
                int code = (c == Cell::Water) ? 1 : (c == Cell::Obstacle ? 2 : 0);
                cells.call<void>("push", code);
            }
        }

        val food = val::array();
        for (const auto& f : w.foodPositions) {
            food.call<void>("push", f.x);
            food.call<void>("push", f.y);
        }

        val worldObj = val::object();
        worldObj.set("width", w.width);
        worldObj.set("height", w.height);
        worldObj.set("cells", cells);
        worldObj.set("food", food);

        val statsObj = val::object();
        statsObj.set("population", st.population);
        statsObj.set("births", static_cast<double>(st.births));
        statsObj.set("deaths", static_cast<double>(st.deaths));
        statsObj.set("speciesCount", st.speciesCount);
        statsObj.set("predators", st.predators);
        statsObj.set("herbivores", st.herbivores);
        statsObj.set("omnivores", st.omnivores);
        statsObj.set("scavengers", st.scavengers);
        statsObj.set("avgFitness", st.avgFitness);
        statsObj.set("avgEnergy", st.avgEnergy);
        statsObj.set("geneticDiversity", st.geneticDiversity);
        statsObj.set("food", st.food);
        statsObj.set("water", st.water);
        statsObj.set("predatorKills", static_cast<double>(st.predatorKills));
        statsObj.set("mutationEvents", static_cast<double>(st.mutationEvents));

        val activeArr = val::array();
        for (int id : sim.lastActiveIds) {
            activeArr.call<void>("push", id);
        }

        val snap = val::object();
        snap.set("experimentName", exp_.name);
        snap.set("seed", static_cast<double>(sim.seed));
        snap.set("tick", static_cast<double>(sim.tick));
        snap.set("generation", sim.generation);
        snap.set("year", sim.year);
        snap.set("env", envToVal(sim.env));
        snap.set("totalOrganisms", static_cast<int>(sim.organisms.size()));
        snap.set("eventCount", static_cast<int>(sim.eventLog.size()));
        snap.set("world", worldObj);
        snap.set("organisms", livingOrgs);
        snap.set("species", speciesArr);
        snap.set("stats", statsObj);
        snap.set("lastActiveIds", activeArr);
        return snap;
    }

    val getOrganism(int id) const {
        for (const auto& o : exp_.sim.organisms) {
            if (o.id != id) continue;
            const Species* sp = exp_.sim.findSpecies(o.speciesId);
            val rec = val::object();
            rec.set("id", o.id);
            rec.set("speciesId", o.speciesId);
            rec.set("speciesName", sp ? sp->name : std::string("Unknown"));
            rec.set("speciesType", sp ? static_cast<int>(sp->type) : -1);
            rec.set("speciesTypeName", sp ? speciesTypeName(sp->type) : std::string("Unknown"));
            rec.set("symbol", sp ? sp->symbol : std::string("?"));
            rec.set("generation", o.generation);
            rec.set("age", o.age);
            rec.set("maxAge", o.maxAge());
            rec.set("x", o.x);
            rec.set("y", o.y);
            rec.set("energy", o.energy);
            rec.set("health", o.health);
            rec.set("hydration", o.hydration);
            rec.set("fitness", o.fitness);
            rec.set("state", static_cast<int>(o.state));
            rec.set("stateName", behaviorStateName(o.state));
            rec.set("alive", o.alive);
            rec.set("infected", o.infected);
            rec.set("diseaseSeverity", o.diseaseSeverity);
            rec.set("lastAction", o.lastAction);
            rec.set("parentA", o.parentA);
            rec.set("parentB", o.parentB);

            val children = val::array();
            for (int c : o.children) children.call<void>("push", c);
            rec.set("children", children);
            rec.set("genome", genomeToVal(o.genome));
            return rec;
        }
        return val::null();
    }

    val getEventLog(int fromIndex) const {
        const auto& log = exp_.sim.eventLog;
        int start = std::max(0, fromIndex);
        val events = val::array();
        if (start < static_cast<int>(log.size())) {
            for (size_t i = static_cast<size_t>(start); i < log.size(); ++i) {
                events.call<void>("push", log[i]);
            }
        }
        val out = val::object();
        out.set("total", static_cast<int>(log.size()));
        out.set("events", events);
        return out;
    }

    std::string exportEvo() const {
        const std::string dir = "/evo_tmp";
        Experiment temp = exp_;
        temp.name = sanitizeFilename(exp_.name);
        if (!SaveSystem::save(temp, dir)) return "";
        std::string path = dir + "/" + temp.name + ".evo";
        std::ifstream in(path);
        std::stringstream ss;
        ss << in.rdbuf();
        in.close();
        std::error_code ec;
        fs::remove(path, ec);
        return ss.str();
    }

    val importEvo(const std::string& content) {
        val result = val::object();
        const std::string dir = "/evo_tmp";
        fs::create_directories(dir);
        const std::string path = dir + "/import.evo";
        {
            std::ofstream out(path);
            if (!out.is_open()) {
                result.set("ok", false);
                result.set("error", std::string("Could not write temporary file in MEMFS."));
                return result;
            }
            out << content;
        }
        try {
            Experiment loaded;
            if (!SaveSystem::load(loaded, "import", dir)) {
                result.set("ok", false);
                result.set("error", std::string("Failed to load .evo file."));
                return result;
            }
            exp_ = std::move(loaded);
            initialPopulations_.clear();
            for (const auto& sp : exp_.sim.species) {
                int pop = 0;
                for (const auto& o : exp_.sim.organisms) {
                    if (o.alive && o.speciesId == sp.id) ++pop;
                }
                initialPopulations_[sp.id] = pop;
            }
            captureInitialBlueprints();
            result.set("ok", true);
            result.set("name", exp_.name);
        } catch (const std::exception& e) {
            result.set("ok", false);
            result.set("error", std::string("Invalid .evo format: ") + e.what());
        } catch (...) {
            result.set("ok", false);
            result.set("error", std::string("Invalid .evo file contents."));
        }
        std::error_code ec;
        fs::remove(path, ec);
        return result;
    }

private:
    Experiment exp_;
    std::unordered_map<int, int> initialPopulations_;
    std::vector<InitialSpeciesBlueprint> initialBlueprints_;

    void captureInitialBlueprints() {
        initialBlueprints_.clear();
        for (const auto& sp : exp_.sim.species) {
            if (sp.parentSpeciesId != -1) continue;
            InitialSpeciesBlueprint bp;
            bp.spec = sp;
            bp.initialPopulation = initialPopulations_.count(sp.id) ? initialPopulations_[sp.id] : 10;
            initialBlueprints_.push_back(bp);
        }
    }
};

EMSCRIPTEN_BINDINGS(evolution_lab_module) {
    emscripten::class_<EvolutionLabEngine>("EvolutionLabEngine")
        .constructor<>()
        .function("seedDefaultEcosystem", &EvolutionLabEngine::seedDefaultEcosystem)
        .function("resetExperiment", &EvolutionLabEngine::resetExperiment)
        .function("setExperimentName", &EvolutionLabEngine::setExperimentName)
        .function("step", &EvolutionLabEngine::step)
        .function("stepMany", &EvolutionLabEngine::stepMany)
        .function("advanceGeneration", &EvolutionLabEngine::advanceGeneration)
        .function("getEnvironment", &EvolutionLabEngine::getEnvironment)
        .function("setEnvironment", &EvolutionLabEngine::setEnvironment)
        .function("getPresets", &EvolutionLabEngine::getPresets)
        .function("applyPreset", &EvolutionLabEngine::applyPreset)
        .function("getTraitMeta", &EvolutionLabEngine::getTraitMeta)
        .function("addSpecies", &EvolutionLabEngine::addSpecies)
        .function("updateSpeciesGenome", &EvolutionLabEngine::updateSpeciesGenome)
        .function("cloneSpecies", &EvolutionLabEngine::cloneSpecies)
        .function("deleteSpecies", &EvolutionLabEngine::deleteSpecies)
        .function("spawnMore", &EvolutionLabEngine::spawnMore)
        .function("getSnapshot", &EvolutionLabEngine::getSnapshot)
        .function("getOrganism", &EvolutionLabEngine::getOrganism)
        .function("getEventLog", &EvolutionLabEngine::getEventLog)
        .function("exportEvo", &EvolutionLabEngine::exportEvo)
        .function("importEvo", &EvolutionLabEngine::importEvo);
}
