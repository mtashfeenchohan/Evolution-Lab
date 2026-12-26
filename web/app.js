// Evolution Lab — Browser Dashboard Controller
// All simulation, genetics, natural selection, speciation, statistics, and
// .evo save/load logic executes inside the compiled C++17 WebAssembly module.

const TYPE_COLORS = {
  0: '#38BDF8', // Herbivore
  1: '#F43F5E', // Predator
  2: '#A78BFA', // Omnivore
  3: '#F59E0B', // Scavenger
};

const SPECIES_PALETTE = [
  '#38BDF8', '#A78BFA', '#F43F5E', '#34D399', '#F59E0B',
  '#60A5FA', '#E879F9', '#FB7185', '#2DD4BF', '#FBBF24',
];

const STATE_NAMES = [
  'SEARCHING', 'MOVING', 'EATING', 'DRINKING', 'RESTING', 'FLEEING',
  'HUNTING', 'ATTACKING', 'REPRODUCING', 'SOCIALIZING', 'SICK', 'DYING', 'DEAD',
];

const MAX_HISTORY = 320;

// ---- App State ----
let engine = null;
let traitMeta = [];
let presets = [];
let snapshot = null;
let running = false;
let ticksPerSecond = 4;
let lastTickTime = 0;
let rafId = null;
let selectedOrganismId = null;
let hoveredOrganism = null;
let editingSpeciesId = null;
let lastEventTotal = 0;
let allEvents = [];
let history = [];
let toastTimer = null;

// Visual interpolation state (strictly rendering-only; coordinates come from C++)
const prevPos = new Map();
const currPos = new Map();
const trails = new Map();
const speciesColors = new Map();

// ---- DOM References ----
const el = (id) => document.getElementById(id);

const dom = {
  loadingOverlay: el('loading-overlay'),
  loadingTitle: el('loading-title'),
  loadingSubtitle: el('loading-subtitle'),
  statusBadge: el('status-badge'),
  statusLabel: el('status-label'),
  btnPlay: el('btn-play'),
  btnPlayLabel: el('btn-play-label'),
  iconPlay: el('icon-play'),
  iconPause: el('icon-pause'),
  btnStep: el('btn-step'),
  btnGen: el('btn-gen'),
  btnReset: el('btn-reset'),
  speedSlider: el('speed-slider'),
  speedValue: el('speed-value'),
  btnExportEvo: el('btn-export-evo'),
  btnImportEvo: el('btn-import-evo'),
  inputImportEvo: el('input-import-evo'),

  kpiTick: el('kpi-tick'),
  kpiGen: el('kpi-generation'),
  kpiCalendar: el('kpi-calendar'),
  kpiPop: el('kpi-population'),
  kpiSpecies: el('kpi-species'),
  kpiFood: el('kpi-food'),
  kpiFitness: el('kpi-fitness'),
  kpiDiversity: el('kpi-diversity'),

  worldTitle: el('world-title'),
  metaSeed: el('meta-seed'),
  metaDims: el('meta-dims'),
  metaTemp: el('meta-temp'),
  metaHumidity: el('meta-humidity'),
  metaDiseasePill: el('meta-disease-pill'),

  optRings: el('opt-rings'),
  optGrid: el('opt-grid'),
  optTrails: el('opt-trails'),

  worldStage: el('world-stage'),
  worldCanvas: el('world-canvas'),
  tooltip: el('canvas-tooltip'),
  extinctionBanner: el('extinction-banner'),
  btnExtinctionReset: el('btn-extinction-reset'),

  cntBirths: el('cnt-births'),
  cntDeaths: el('cnt-deaths'),
  cntKills: el('cnt-kills'),
  cntMutations: el('cnt-mutations'),

  chartPop: el('chart-population'),
  chartMetrics: el('chart-metrics'),

  inspectIdInput: el('inspect-id-input'),
  btnInspectId: el('btn-inspect-id'),
  btnPickActive: el('btn-pick-active'),
  orgEmpty: el('organism-empty'),
  orgDetail: el('organism-detail'),
  orgId: el('org-id'),
  orgStatusPill: el('org-status-pill'),
  orgInfectedPill: el('org-infected-pill'),
  orgSpeciesLine: el('org-species-line'),
  orgStateBadge: el('org-state-badge'),
  orgLastAction: el('org-last-action'),
  orgEnergyVal: el('org-energy-val'),
  orgEnergyBar: el('org-energy-bar'),
  orgHealthVal: el('org-health-val'),
  orgHealthBar: el('org-health-bar'),
  orgHydrationVal: el('org-hydration-val'),
  orgHydrationBar: el('org-hydration-bar'),
  orgFitnessVal: el('org-fitness-val'),
  orgFitnessBar: el('org-fitness-bar'),
  orgGen: el('org-gen'),
  orgAge: el('org-age'),
  orgPos: el('org-pos'),
  orgParents: el('org-parents'),
  orgChildren: el('org-children'),
  orgGenomeList: el('org-genome-list'),

  btnToggleNewSpecies: el('btn-toggle-new-species'),
  newSpeciesForm: el('new-species-form'),
  btnCancelSpecies: el('btn-cancel-species'),
  spName: el('sp-name'),
  spType: el('sp-type'),
  spSymbol: el('sp-symbol'),
  spPop: el('sp-pop'),
  speciesList: el('species-list'),

  presetSelect: el('preset-select'),
  presetDesc: el('preset-desc'),
  btnApplyPreset: el('btn-apply-preset'),
  envName: el('env-name'),
  envSeed: el('env-seed'),
  btnRandSeed: el('btn-rand-seed'),
  btnResetWithSeed: el('btn-reset-with-seed'),
  envWidth: el('env-width'),
  envHeight: el('env-height'),
  envPopLimit: el('env-pop-limit'),
  envDayLength: el('env-day-length'),
  envFood: el('env-food'),
  envWater: el('env-water'),
  envSeason: el('env-season'),
  envTerrain: el('env-terrain'),
  envTemp: el('env-temp'),
  envTempVal: el('env-temp-val'),
  envHumidity: el('env-humidity'),
  envHumidityVal: el('env-humidity-val'),
  envStability: el('env-stability'),
  envStabilityVal: el('env-stability-val'),
  envDisease: el('env-disease'),
  diseaseFields: el('disease-fields'),
  envInf: el('env-inf'),
  envInfVal: el('env-inf-val'),
  envSev: el('env-sev'),
  envSevVal: el('env-sev-val'),
  envRec: el('env-rec'),
  envRecVal: el('env-rec-val'),
  envMort: el('env-mort'),
  envMortVal: el('env-mort-val'),
  envPres: el('env-pres'),
  envPresVal: el('env-pres-val'),
  btnApplyEnv: el('btn-apply-env'),
  btnRegenWorld: el('btn-regen-world'),

  eventFilter: el('event-filter'),
  eventCount: el('event-count'),
  eventLog: el('event-log'),

  genomeModal: el('genome-modal'),
  genomeModalTitle: el('genome-modal-title'),
  genomeModalBody: el('genome-modal-body'),
  btnCloseModal: el('btn-close-modal'),
  btnCancelModal: el('btn-cancel-modal'),
  btnRandomizeGenome: el('btn-randomize-genome'),
  btnSaveGenome: el('btn-save-genome'),

  toast: el('toast'),
};

// ---- Helpers ----
function showToast(msg, duration = 2600) {
  dom.toast.textContent = msg;
  dom.toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { dom.toast.hidden = true; }, duration);
}

function getSpeciesColor(sp) {
  if (!sp) return '#94A3B8';
  if (!speciesColors.has(sp.id)) {
    // Give the initial iconic species type-consistent hues, variants shift cleanly.
    const defaultType = TYPE_COLORS[sp.type];
    const usedCount = speciesColors.size;
    if (usedCount < 3 && sp.parentSpeciesId === -1 && defaultType) {
      speciesColors.set(sp.id, defaultType);
    } else {
      speciesColors.set(sp.id, SPECIES_PALETTE[(sp.id + usedCount) % SPECIES_PALETTE.length]);
    }
  }
  return speciesColors.get(sp.id);
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

function switchTab(tabName) {
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    const active = btn.dataset.tab === tabName;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
  });
  document.querySelectorAll('.tab-pane').forEach((pane) => {
    pane.classList.toggle('active', pane.id === `tab-${tabName}`);
  });
}

function formatOrgId(id) {
  return '#' + String(id).padStart(6, '0');
}

function classifyEvent(text) {
  if (/emerged|EXTINCT/i.test(text)) return 'speciation';
  if (/produced child/i.test(text)) return 'reproduction';
  if (/Mutation/i.test(text)) return 'mutation';
  if (/hunted/i.test(text)) return 'predation';
  if (/Virus|infected|disease/i.test(text)) return 'disease';
  return 'other';
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

// ---- Simulation State Sync ----
function resetVisualState() {
  prevPos.clear();
  currPos.clear();
  trails.clear();
  speciesColors.clear();
  history = [];
  allEvents = [];
  lastEventTotal = 0;
  selectedOrganismId = null;
  hoveredOrganism = null;
  dom.tooltip.hidden = true;
}

function syncFromEngine(recordHistory = true) {
  snapshot = engine.getSnapshot();
  const livingIds = new Set();

  for (const o of snapshot.organisms) {
    livingIds.add(o.id);
    if (currPos.has(o.id)) {
      prevPos.set(o.id, currPos.get(o.id));
    } else {
      prevPos.set(o.id, { x: o.x, y: o.y });
    }
    currPos.set(o.id, { x: o.x, y: o.y });

    if (!trails.has(o.id)) trails.set(o.id, []);
    const tr = trails.get(o.id);
    const last = tr[tr.length - 1];
    if (!last || last.x !== o.x || last.y !== o.y) {
      tr.push({ x: o.x, y: o.y });
      if (tr.length > 6) tr.shift();
    }
  }

  for (const id of currPos.keys()) {
    if (!livingIds.has(id)) {
      currPos.delete(id);
      prevPos.delete(id);
      trails.delete(id);
    }
  }

  // Ensure species colors assigned deterministically
  snapshot.species.forEach((sp) => getSpeciesColor(sp));

  // Record history point
  if (recordHistory) {
    const st = snapshot.stats;
    const prev = history[history.length - 1];
    if (!prev || prev.tick !== snapshot.tick) {
      history.push({
        tick: snapshot.tick,
        pop: st.population,
        herb: st.herbivores,
        omni: st.omnivores,
        pred: st.predators,
        scav: st.scavengers,
        fitness: st.avgFitness,
        energy: st.avgEnergy / 100.0,
        diversity: st.geneticDiversity,
      });
      if (history.length > MAX_HISTORY) history.shift();
    }
  }

  // Incremental event log fetch
  if (snapshot.eventCount < lastEventTotal) {
    allEvents = [];
    lastEventTotal = 0;
  }
  if (snapshot.eventCount !== lastEventTotal) {
    const res = engine.getEventLog(lastEventTotal);
    for (const ev of res.events) allEvents.push(ev);
    lastEventTotal = res.total;
    if (allEvents.length > 1500) allEvents.splice(0, allEvents.length - 1000);
    renderEventLog();
  }

  // Update world canvas aspect ratio when dims change
  const w = snapshot.world.width;
  const h = snapshot.world.height;
  dom.worldStage.style.aspectRatio = `${w} / ${h}`;

  updateTelemetry();
  updateStatusUI();
  renderSpeciesList();
  if (selectedOrganismId !== null) renderOrganismInspector(selectedOrganismId);
  renderCharts();

  if (snapshot.stats.population === 0 && running) {
    setRunning(false);
  }
  dom.extinctionBanner.hidden = snapshot.stats.population > 0;
}

function updateStatusUI() {
  const extinct = snapshot && snapshot.stats.population === 0;
  dom.statusBadge.classList.remove('status-running', 'status-paused', 'status-extinct');
  if (extinct) {
    dom.statusBadge.classList.add('status-extinct');
    dom.statusLabel.textContent = 'EXTINCT';
  } else if (running) {
    dom.statusBadge.classList.add('status-running');
    dom.statusLabel.textContent = 'RUNNING';
  } else {
    dom.statusBadge.classList.add('status-paused');
    dom.statusLabel.textContent = 'PAUSED';
  }
  dom.iconPlay.toggleAttribute('hidden', running);
  dom.iconPause.toggleAttribute('hidden', !running);
  dom.btnPlayLabel.textContent = running ? 'Pause' : 'Start';
}

function setRunning(next) {
  if (next && snapshot && snapshot.stats.population === 0) return;
  running = next;
  lastTickTime = performance.now();
  updateStatusUI();
}

function updateTelemetry() {
  const s = snapshot.stats;
  const e = snapshot.env;
  dom.kpiTick.textContent = Math.round(snapshot.tick).toLocaleString();
  dom.kpiGen.textContent = snapshot.generation;
  dom.kpiCalendar.textContent = `Y${snapshot.year} · ${e.seasonName}`;
  dom.kpiPop.textContent = s.population;
  dom.kpiSpecies.textContent = s.speciesCount;
  dom.kpiFood.textContent = s.food;
  dom.kpiFitness.textContent = s.avgFitness.toFixed(2);
  dom.kpiDiversity.textContent = s.geneticDiversity.toFixed(2);

  dom.worldTitle.textContent = snapshot.experimentName;
  dom.metaSeed.textContent = `Seed ${Math.round(snapshot.seed)}`;
  dom.metaDims.textContent = `${snapshot.world.width}×${snapshot.world.height}`;
  dom.metaTemp.textContent = `${e.temperature.toFixed(1)}°C`;
  dom.metaHumidity.textContent = `${Math.round(e.humidity)}%`;
  dom.metaDiseasePill.hidden = !e.diseaseEnabled;

  dom.cntBirths.textContent = Math.round(s.births);
  dom.cntDeaths.textContent = Math.round(s.deaths);
  dom.cntKills.textContent = Math.round(s.predatorKills);
  dom.cntMutations.textContent = Math.round(s.mutationEvents);
}

// ---- Environment Form Sync ----
function syncEnvForm() {
  const e = snapshot.env;
  dom.envName.value = snapshot.experimentName;
  dom.envSeed.value = Math.round(snapshot.seed);
  dom.envWidth.value = e.worldWidth;
  dom.envHeight.value = e.worldHeight;
  dom.envPopLimit.value = e.populationLimit;
  dom.envDayLength.value = e.dayLength;
  dom.envFood.value = e.foodQuantity;
  dom.envWater.value = e.waterQuantity;
  dom.envSeason.value = String(e.season);
  dom.envTerrain.value = String(e.terrain);
  dom.envTemp.value = Math.round(e.temperature);
  dom.envTempVal.textContent = `${Math.round(e.temperature)}°C`;
  dom.envHumidity.value = Math.round(e.humidity);
  dom.envHumidityVal.textContent = `${Math.round(e.humidity)}%`;
  dom.envStability.value = e.environmentalStability;
  dom.envStabilityVal.textContent = e.environmentalStability.toFixed(2);
  dom.envDisease.checked = e.diseaseEnabled;
  dom.diseaseFields.classList.toggle('disabled', !e.diseaseEnabled);
  dom.envInf.value = e.infectionRate;
  dom.envInfVal.textContent = e.infectionRate.toFixed(2);
  dom.envSev.value = e.severity;
  dom.envSevVal.textContent = e.severity.toFixed(2);
  dom.envRec.value = e.recoveryRate;
  dom.envRecVal.textContent = e.recoveryRate.toFixed(3);
  dom.envMort.value = e.mortalityRate;
  dom.envMortVal.textContent = e.mortalityRate.toFixed(3);
  dom.envPres.value = e.diseasePressure;
  dom.envPresVal.textContent = e.diseasePressure.toFixed(2);
}

function readEnvForm() {
  return {
    worldWidth: parseInt(dom.envWidth.value, 10) || 44,
    worldHeight: parseInt(dom.envHeight.value, 10) || 20,
    populationLimit: parseInt(dom.envPopLimit.value, 10) || 350,
    dayLength: parseInt(dom.envDayLength.value, 10) || 24,
    foodQuantity: parseInt(dom.envFood.value, 10) || 300,
    waterQuantity: parseInt(dom.envWater.value, 10) || 300,
    season: parseInt(dom.envSeason.value, 10) || 0,
    terrain: parseInt(dom.envTerrain.value, 10) || 0,
    temperature: parseFloat(dom.envTemp.value),
    humidity: parseFloat(dom.envHumidity.value),
    environmentalStability: parseFloat(dom.envStability.value),
    diseaseEnabled: dom.envDisease.checked,
    infectionRate: parseFloat(dom.envInf.value),
    severity: parseFloat(dom.envSev.value),
    recoveryRate: parseFloat(dom.envRec.value),
    mortalityRate: parseFloat(dom.envMort.value),
    diseasePressure: parseFloat(dom.envPres.value),
  };
}

// ---- Organism Inspector ----
function renderOrganismInspector(id) {
  const o = engine.getOrganism(id);
  if (!o) {
    dom.orgEmpty.hidden = false;
    dom.orgDetail.hidden = true;
    return;
  }
  dom.orgEmpty.hidden = true;
  dom.orgDetail.hidden = false;

  dom.orgId.textContent = formatOrgId(o.id);
  dom.orgStatusPill.textContent = o.alive ? 'ALIVE' : 'DEAD';
  dom.orgStatusPill.className = `mini-pill ${o.alive ? 'pill-alive' : 'pill-dead'}`;
  dom.orgInfectedPill.hidden = !o.infected;
  dom.orgSpeciesLine.textContent = `${o.speciesName} · ${o.speciesTypeName}`;
  dom.orgStateBadge.textContent = o.stateName;
  dom.orgLastAction.textContent = `Action: ${o.lastAction || '(none)'}`;

  dom.orgEnergyVal.textContent = Math.round(o.energy);
  dom.orgEnergyBar.style.width = `${clamp(o.energy, 0, 100)}%`;
  dom.orgHealthVal.textContent = Math.round(o.health);
  dom.orgHealthBar.style.width = `${clamp(o.health, 0, 100)}%`;
  dom.orgHydrationVal.textContent = Math.round(o.hydration);
  dom.orgHydrationBar.style.width = `${clamp(o.hydration, 0, 100)}%`;
  dom.orgFitnessVal.textContent = o.fitness.toFixed(2);
  dom.orgFitnessBar.style.width = `${clamp(o.fitness * 100, 0, 100)}%`;

  dom.orgGen.textContent = o.generation;
  dom.orgAge.textContent = `${o.age} / ${o.maxAge}`;
  dom.orgPos.textContent = `(${o.x}, ${o.y})`;

  // Lineage clickable links
  const parentsHtml = [];
  if (o.parentA > 0) parentsHtml.push(`<button class="id-link" data-org="${o.parentA}">#${o.parentA}</button>`);
  if (o.parentB > 0) parentsHtml.push(`<button class="id-link" data-org="${o.parentB}">#${o.parentB}</button>`);
  dom.orgParents.innerHTML = parentsHtml.length ? parentsHtml.join(' ') : '<span class="muted">Founder</span>';

  if (o.children.length) {
    const shown = o.children.slice(0, 12).map((cid) => `<button class="id-link" data-org="${cid}">#${cid}</button>`);
    if (o.children.length > 12) shown.push(`<span class="muted">+${o.children.length - 12}</span>`);
    dom.orgChildren.innerHTML = shown.join(' ');
  } else {
    dom.orgChildren.innerHTML = '<span class="muted">None</span>';
  }

  // 18-trait Genome bars
  dom.orgGenomeList.innerHTML = traitMeta.map((meta) => {
    const val = o.genome[meta.index] ?? 0;
    const pct = clamp(val * 100, 0, 100);
    const dotClass = meta.active ? 'dot-active' : 'dot-stored';
    const barColor = meta.active ? 'linear-gradient(90deg,#3B82F6,#8B5CF6)' : '#475569';
    return `
      <div class="genome-row" title="${meta.active ? 'Active in current simulation engine' : 'Stored, inherited & mutated for future expansion'}">
        <span class="genome-name ${meta.active ? '' : 'stored'}"><i class="${dotClass}"></i>${escapeHtml(meta.name)}</span>
        <div class="bar-track"><div class="bar-fill" style="width:${pct.toFixed(1)}%;background:${barColor}"></div></div>
        <span class="genome-val mono">${val.toFixed(2)}</span>
      </div>`;
  }).join('');
}

function selectOrganism(id, focusTab = false) {
  selectedOrganismId = id;
  dom.inspectIdInput.value = id;
  renderOrganismInspector(id);
  if (focusTab) switchTab('organism');
}

// ---- Species List & Editor ----
function renderSpeciesList() {
  if (!snapshot.species.length) {
    dom.speciesList.innerHTML = '<div class="empty-state">No species in this experiment yet.</div>';
    return;
  }
  const threshold = 0.85;
  dom.speciesList.innerHTML = snapshot.species.map((sp) => {
    const color = getSpeciesColor(sp);
    const driftPct = clamp((sp.avgDivergence / threshold) * 100, 0, 100);
    const origin = sp.parentSpeciesId !== -1 ? ` · Variant of #${sp.parentSpeciesId}` : '';
    const extinctLabel = sp.extinct ? `<span class="mini-pill pill-dead">EXTINCT G${sp.extinctionGeneration}</span>` : '';
    return `
      <div class="species-card ${sp.extinct ? 'extinct' : ''}" data-sp-id="${sp.id}">
        <div class="species-head">
          <div class="species-title">
            <span class="species-swatch" style="background:${color}"></span>
            <span>${escapeHtml(sp.name)}</span>
            ${extinctLabel}
          </div>
          <span class="mono muted tiny">${escapeHtml(sp.typeName)}${origin}</span>
        </div>
        <div class="species-stats mono">
          <div><span>Population</span><strong>${sp.population}</strong></div>
          <div><span>Avg Fitness</span><strong>${sp.avgFitness.toFixed(2)}</strong></div>
          <div><span>Created</span><strong>G${sp.generationCreated}</strong></div>
        </div>
        <div class="drift-row">
          <div><span>Genetic Drift (avg vs base)</span><span class="mono">${sp.avgDivergence.toFixed(2)} / ${threshold.toFixed(2)}</span></div>
          <div class="bar-track"><div class="bar-fill" style="width:${driftPct.toFixed(1)}%;background:linear-gradient(90deg,#3B82F6,#8B5CF6)"></div></div>
        </div>
        <div class="species-actions">
          <button class="btn btn-secondary btn-sm" data-act="spawn" data-id="${sp.id}">+10 Spawn</button>
          <button class="btn btn-ghost btn-sm" data-act="edit" data-id="${sp.id}">Genome</button>
          <button class="btn btn-ghost btn-sm" data-act="clone" data-id="${sp.id}">Clone</button>
          <button class="btn btn-danger-ghost btn-sm" data-act="delete" data-id="${sp.id}">Delete</button>
        </div>
      </div>`;
  }).join('');
}

function openGenomeModal(speciesId) {
  const sp = snapshot.species.find((s) => s.id === speciesId);
  if (!sp) return;
  editingSpeciesId = speciesId;
  dom.genomeModalTitle.textContent = `Edit Base Genome — ${sp.name}`;
  dom.genomeModalBody.innerHTML = traitMeta.map((meta) => {
    const val = sp.baseGenome[meta.index] ?? 0.5;
    return `
      <label class="slider-field">
        <div class="slider-head">
          <span><i class="${meta.active ? 'dot-active' : 'dot-stored'}" style="margin-right:4px"></i>${escapeHtml(meta.name)}</span>
          <strong class="mono" id="gm-val-${meta.index}">${val.toFixed(2)}</strong>
        </div>
        <input type="range" min="0" max="1" step="0.01" value="${val.toFixed(2)}" data-trait="${meta.index}" />
      </label>`;
  }).join('');
  dom.genomeModalBody.querySelectorAll('input[type="range"]').forEach((inp) => {
    inp.addEventListener('input', () => {
      el(`gm-val-${inp.dataset.trait}`).textContent = parseFloat(inp.value).toFixed(2);
    });
  });
  dom.genomeModal.hidden = false;
}

function closeGenomeModal() {
  dom.genomeModal.hidden = true;
  editingSpeciesId = null;
}

// ---- Event Log ----
function renderEventLog() {
  const filter = dom.eventFilter.value;
  const filtered = [];
  for (let i = allEvents.length - 1; i >= 0 && filtered.length < 150; --i) {
    const text = allEvents[i];
    const kind = classifyEvent(text);
    if (filter === 'all' || kind === filter) {
      filtered.push({ text, kind });
    }
  }
  dom.eventCount.textContent = `${allEvents.length} events`;
  if (!filtered.length) {
    dom.eventLog.innerHTML = '<div class="empty-state">No matching events recorded yet.</div>';
    return;
  }
  dom.eventLog.innerHTML = filtered.map((item) =>
    `<div class="event-item event-${item.kind}">${escapeHtml(item.text)}</div>`
  ).join('');
}

// ---- Canvas World Renderer ----
let worldGeometry = { cellSize: 20, offsetX: 0, offsetY: 0 };

function resizeCanvasHiDPI(canvas) {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const targetW = Math.max(1, Math.round(rect.width * dpr));
  const targetH = Math.max(1, Math.round(rect.height * dpr));
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }
  return { width: rect.width, height: rect.height, dpr };
}

function drawOrganismShape(ctx, type, cx, cy, r) {
  ctx.beginPath();
  if (type === 1) {
    // Predator: sharp directional triangle
    ctx.moveTo(cx, cy - r * 1.15);
    ctx.lineTo(cx + r * 1.05, cy + r * 0.9);
    ctx.lineTo(cx - r * 1.05, cy + r * 0.9);
    ctx.closePath();
  } else if (type === 2) {
    // Omnivore: diamond
    ctx.moveTo(cx, cy - r * 1.1);
    ctx.lineTo(cx + r * 1.05, cy);
    ctx.lineTo(cx, cy + r * 1.1);
    ctx.lineTo(cx - r * 1.05, cy);
    ctx.closePath();
  } else if (type === 3) {
    // Scavenger: hexagon
    for (let i = 0; i < 6; ++i) {
      const a = (Math.PI / 3) * i - Math.PI / 6;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  } else {
    // Herbivore: circle
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
  }
}

function renderWorld(now) {
  if (!snapshot) return;
  const canvas = dom.worldCanvas;
  const { width, height, dpr } = resizeCanvasHiDPI(canvas);
  const ctx = canvas.getContext('2d');
  ctx.save();
  ctx.scale(dpr, dpr);

  // Subtle scientific dark backdrop
  ctx.fillStyle = '#060B16';
  ctx.fillRect(0, 0, width, height);

  const world = snapshot.world;
  const cellSize = Math.min(width / world.width, height / world.height);
  const boardW = cellSize * world.width;
  const boardH = cellSize * world.height;
  const offsetX = (width - boardW) / 2;
  const offsetY = (height - boardH) / 2;
  worldGeometry = { cellSize, offsetX, offsetY };

  // Subtle board frame
  ctx.fillStyle = '#08101F';
  ctx.fillRect(offsetX, offsetY, boardW, boardH);

  // Terrain cells
  const cells = world.cells;
  for (let y = 0; y < world.height; ++y) {
    for (let x = 0; x < world.width; ++x) {
      const c = cells[y * world.width + x];
      const px = offsetX + x * cellSize;
      const py = offsetY + y * cellSize;
      if (c === 1) {
        // Water pool tile
        ctx.fillStyle = 'rgba(37, 99, 235, 0.34)';
        ctx.fillRect(px, py, cellSize + 0.4, cellSize + 0.4);
        ctx.fillStyle = 'rgba(96, 165, 250, 0.14)';
        const wave = Math.sin(now * 0.002 + x * 0.8 + y * 0.6) * 0.5 + 0.5;
        ctx.fillRect(px + cellSize * 0.15, py + cellSize * (0.3 + wave * 0.2), cellSize * 0.7, Math.max(1.2, cellSize * 0.08));
      } else if (c === 2) {
        // Obstacle block
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(px + 1, py + 1, Math.max(1, cellSize - 2), Math.max(1, cellSize - 2));
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)';
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 1.5, py + 1.5, Math.max(1, cellSize - 3), Math.max(1, cellSize - 3));
      }
    }
  }

  // Optional subtle grid lines
  if (dom.optGrid.checked && cellSize >= 8) {
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.065)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= world.width; ++x) {
      const px = Math.round(offsetX + x * cellSize) + 0.5;
      ctx.moveTo(px, offsetY);
      ctx.lineTo(px, offsetY + boardH);
    }
    for (let y = 0; y <= world.height; ++y) {
      const py = Math.round(offsetY + y * cellSize) + 0.5;
      ctx.moveTo(offsetX, py);
      ctx.lineTo(offsetX + boardW, py);
    }
    ctx.stroke();
  }

  // Food markers
  const food = world.food;
  const foodR = clamp(cellSize * 0.14, 1.8, 3.6);
  ctx.fillStyle = 'rgba(52, 211, 153, 0.85)';
  ctx.beginPath();
  for (let i = 0; i < food.length; i += 2) {
    const fx = offsetX + (food[i] + 0.5) * cellSize;
    const fy = offsetY + (food[i + 1] + 0.5) * cellSize;
    ctx.moveTo(fx + foodR, fy);
    ctx.arc(fx, fy, foodR, 0, Math.PI * 2);
  }
  ctx.fill();

  // Compute smooth interpolation factor between discrete C++ ticks
  const interval = 1000 / Math.max(1, ticksPerSecond);
  const rawT = running ? clamp((now - lastTickTime) / interval, 0, 1) : 1;
  const t = easeOutCubic(rawT);

  const spById = new Map();
  for (const sp of snapshot.species) spById.set(sp.id, sp);

  const showVitals = dom.optRings.checked;
  const showTrails = dom.optTrails.checked;
  const baseRadius = clamp(cellSize * 0.31, 3.2, 10.5);

  // Motion trails
  if (showTrails) {
    ctx.lineWidth = Math.max(1, cellSize * 0.08);
    ctx.lineCap = 'round';
    for (const o of snapshot.organisms) {
      const tr = trails.get(o.id);
      if (!tr || tr.length < 2) continue;
      const sp = spById.get(o.speciesId);
      ctx.strokeStyle = getSpeciesColor(sp) + '38';
      ctx.beginPath();
      for (let i = 0; i < tr.length; ++i) {
        const px = offsetX + (tr[i].x + 0.5) * cellSize;
        const py = offsetY + (tr[i].y + 0.5) * cellSize;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
  }

  // Draw living organisms
  for (const o of snapshot.organisms) {
    const sp = spById.get(o.speciesId);
    const color = getSpeciesColor(sp);
    const p0 = prevPos.get(o.id) || o;
    const cx = offsetX + (p0.x + (o.x - p0.x) * t + 0.5) * cellSize;
    const cy = offsetY + (p0.y + (o.y - p0.y) * t + 0.5) * cellSize;
    const r = baseRadius;

    // Subtle energy arc ring (vitals)
    if (showVitals && cellSize >= 12) {
      const ringR = r + 3.2;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
      ctx.stroke();

      const energyFrac = clamp(o.energy / 100, 0, 1);
      ctx.strokeStyle = o.energy < 25 ? '#F43F5E' : '#34D399';
      ctx.beginPath();
      ctx.arc(cx, cy, ringR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * energyFrac);
      ctx.stroke();
    }

    // Infected warning halo
    if (o.infected) {
      ctx.save();
      ctx.strokeStyle = '#EAB308';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([2.5, 2.5]);
      ctx.beginPath();
      ctx.arc(cx, cy, r + 5.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Selection ring
    if (o.id === selectedOrganismId) {
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(cx, cy, r + 6.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Organism body shape
    ctx.fillStyle = color;
    drawOrganismShape(ctx, sp ? sp.type : 0, cx, cy, r);
    ctx.fill();

    // Subtle dark outline so overlapping organisms stay crisp
    ctx.strokeStyle = 'rgba(5, 7, 13, 0.78)';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Low-health inner alert dot
    if (showVitals && o.health < 55 && r >= 4.2) {
      ctx.fillStyle = '#FFE4E6';
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(1.3, r * 0.28), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Board hairline border
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
  ctx.lineWidth = 1;
  ctx.strokeRect(offsetX + 0.5, offsetY + 0.5, boardW - 1, boardH - 1);

  ctx.restore();
}

function hitTestOrganism(clientX, clientY) {
  if (!snapshot) return null;
  const rect = dom.worldCanvas.getBoundingClientRect();
  const mx = clientX - rect.left;
  const my = clientY - rect.top;
  const { cellSize, offsetX, offsetY } = worldGeometry;
  const maxDist = Math.max(11, cellSize * 0.65);

  let best = null;
  let bestD = maxDist;
  for (const o of snapshot.organisms) {
    const cx = offsetX + (o.x + 0.5) * cellSize;
    const cy = offsetY + (o.y + 0.5) * cellSize;
    const d = Math.hypot(mx - cx, my - cy);
    if (d < bestD) { bestD = d; best = o; }
  }
  return best;
}

// ---- Time-Series Scientific Charts ----
function drawLineChart(canvas, seriesList, options = {}) {
  const { width, height, dpr } = resizeCanvasHiDPI(canvas);
  const ctx = canvas.getContext('2d');
  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, width, height);

  const padL = 36;
  const padR = 10;
  const padT = 10;
  const padB = 22;
  const plotW = Math.max(10, width - padL - padR);
  const plotH = Math.max(10, height - padT - padB);

  let maxY = options.fixedMax ?? 10;
  if (!options.fixedMax) {
    for (const s of seriesList) {
      for (const pt of history) {
        if (pt[s.key] > maxY) maxY = pt[s.key];
      }
    }
    maxY = Math.ceil(maxY * 1.15 / 10) * 10;
    if (maxY < 10) maxY = 10;
  }

  // Horizontal gridlines & Y labels
  ctx.font = '10px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  const ySteps = 4;
  for (let i = 0; i <= ySteps; ++i) {
    const frac = i / ySteps;
    const y = padT + plotH * (1 - frac);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.1)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padL, Math.round(y) + 0.5);
    ctx.lineTo(padL + plotW, Math.round(y) + 0.5);
    ctx.stroke();

    ctx.fillStyle = '#64748B';
    const val = maxY * frac;
    ctx.fillText(options.fixedMax ? val.toFixed(2) : Math.round(val).toString(), padL - 6, y);
  }

  if (history.length < 2) {
    ctx.fillStyle = '#5D6E87';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Run simulation to record telemetry', padL + plotW / 2, padT + plotH / 2);
    ctx.restore();
    return;
  }

  const firstTick = history[0].tick;
  const lastTick = history[history.length - 1].tick;
  const span = Math.max(1, lastTick - firstTick);

  // X axis labels
  ctx.fillStyle = '#64748B';
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillText(`T${firstTick}`, padL, padT + plotH + 6);
  ctx.textAlign = 'right';
  ctx.fillText(`T${lastTick}`, padL + plotW, padT + plotH + 6);

  // Lines
  for (const s of seriesList) {
    ctx.beginPath();
    for (let i = 0; i < history.length; ++i) {
      const x = padL + ((history[i].tick - firstTick) / span) * plotW;
      const y = padT + plotH * (1 - clamp(history[i][s.key] / maxY, 0, 1));
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = s.color;
    ctx.lineWidth = s.width || 1.75;
    ctx.lineJoin = 'round';
    ctx.stroke();

    if (s.fill) {
      ctx.lineTo(padL + plotW, padT + plotH);
      ctx.lineTo(padL, padT + plotH);
      ctx.closePath();
      ctx.fillStyle = s.fill;
      ctx.fill();
    }
  }

  ctx.restore();
}

function renderCharts() {
  drawLineChart(dom.chartPop, [
    { key: 'pop', color: '#E2E8F0', width: 2, fill: 'rgba(59, 130, 246, 0.08)' },
    { key: 'herb', color: '#38BDF8', width: 1.5 },
    { key: 'omni', color: '#A78BFA', width: 1.5 },
    { key: 'pred', color: '#F43F5E', width: 1.5 },
  ]);

  drawLineChart(dom.chartMetrics, [
    { key: 'fitness', color: '#3B82F6', width: 1.8, fill: 'rgba(59, 130, 246, 0.07)' },
    { key: 'energy', color: '#34D399', width: 1.6 },
    { key: 'diversity', color: '#8B5CF6', width: 1.8 },
  ], { fixedMax: 1.0 });
}

// ---- Animation Loop ----
function loop(now) {
  if (running && engine && snapshot) {
    const interval = 1000 / Math.max(1, ticksPerSecond);
    if (now - lastTickTime >= interval) {
      const stepsBehind = Math.min(4, Math.floor((now - lastTickTime) / interval));
      lastTickTime = now;
      engine.stepMany(stepsBehind);
      syncFromEngine(true);
    }
  }
  renderWorld(now);
  rafId = requestAnimationFrame(loop);
}

// ---- Wire Events ----
function bindEvents() {
  // Tabs
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // Top controls
  dom.btnPlay.addEventListener('click', () => setRunning(!running));
  dom.btnStep.addEventListener('click', () => {
    setRunning(false);
    engine.step();
    syncFromEngine(true);
  });
  dom.btnGen.addEventListener('click', () => {
    setRunning(false);
    const ran = engine.advanceGeneration(400);
    syncFromEngine(true);
    showToast(`Advanced ${ran} ticks (Generation ${snapshot.generation})`);
  });

  const doReset = (customSeed = 0) => {
    setRunning(false);
    engine.resetExperiment(customSeed);
    resetVisualState();
    syncFromEngine(true);
    syncEnvForm();
    showToast('Simulation reset');
  };
  dom.btnReset.addEventListener('click', () => doReset(0));
  dom.btnExtinctionReset.addEventListener('click', () => doReset(0));

  dom.speedSlider.addEventListener('input', () => {
    ticksPerSecond = parseInt(dom.speedSlider.value, 10) || 4;
    dom.speedValue.textContent = `${ticksPerSecond} t/s`;
  });

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    if (e.target.matches('input, select, textarea')) return;
    if (e.key === 'Escape' && !dom.genomeModal.hidden) { closeGenomeModal(); return; }
    if (!engine) return;
    if (e.code === 'Space') { e.preventDefault(); setRunning(!running); }
    else if (e.key === '.') { setRunning(false); engine.step(); syncFromEngine(true); }
    else if (e.key === 'g' || e.key === 'G') { setRunning(false); engine.advanceGeneration(400); syncFromEngine(true); }
  });

  // Canvas hover & click inspection
  dom.worldCanvas.addEventListener('mousemove', (e) => {
    const hit = hitTestOrganism(e.clientX, e.clientY);
    hoveredOrganism = hit;
    if (!hit) { dom.tooltip.hidden = true; return; }
    const sp = snapshot.species.find((s) => s.id === hit.speciesId);
    const rect = dom.worldStage.getBoundingClientRect();
    dom.tooltip.hidden = false;
    dom.tooltip.innerHTML = `${formatOrgId(hit.id)} · ${escapeHtml(sp ? sp.name : '?')}<br>E:${Math.round(hit.energy)} H:${Math.round(hit.health)} W:${Math.round(hit.hydration)} · ${STATE_NAMES[hit.state] || ''}`;
    const lx = clamp(e.clientX - rect.left + 12, 6, rect.width - 175);
    const ly = clamp(e.clientY - rect.top - 42, 6, rect.height - 44);
    dom.tooltip.style.left = `${lx}px`;
    dom.tooltip.style.top = `${ly}px`;
  });
  dom.worldCanvas.addEventListener('mouseleave', () => { dom.tooltip.hidden = true; });
  dom.worldCanvas.addEventListener('click', (e) => {
    const hit = hitTestOrganism(e.clientX, e.clientY);
    if (hit) selectOrganism(hit.id, true);
  });

  // Organism ID search & random pick
  dom.btnInspectId.addEventListener('click', () => {
    const id = parseInt(dom.inspectIdInput.value, 10);
    if (!id) return;
    const found = engine.getOrganism(id);
    if (!found) { showToast(`Organism #${id} not found`); return; }
    selectOrganism(id, true);
  });
  dom.inspectIdInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') dom.btnInspectId.click();
  });
  dom.btnPickActive.addEventListener('click', () => {
    if (!snapshot || !snapshot.organisms.length) return;
    const pick = snapshot.organisms[Math.floor(Math.random() * snapshot.organisms.length)];
    selectOrganism(pick.id, true);
  });
  dom.orgDetail.addEventListener('click', (e) => {
    const btn = e.target.closest('.id-link');
    if (btn) selectOrganism(parseInt(btn.dataset.org, 10), false);
  });

  // Species Lab
  dom.btnToggleNewSpecies.addEventListener('click', () => {
    dom.newSpeciesForm.hidden = !dom.newSpeciesForm.hidden;
  });
  dom.btnCancelSpecies.addEventListener('click', () => {
    dom.newSpeciesForm.hidden = true;
  });
  dom.newSpeciesForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const id = engine.addSpecies(
      dom.spName.value.trim() || 'Custom Species',
      parseInt(dom.spType.value, 10),
      dom.spSymbol.value.trim() || 'C',
      parseInt(dom.spPop.value, 10) || 12,
      []
    );
    dom.newSpeciesForm.hidden = true;
    dom.spName.value = '';
    syncFromEngine(true);
    showToast(`Added species #${id}`);
  });
  dom.speciesList.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    const id = parseInt(btn.dataset.id, 10);
    const act = btn.dataset.act;
    if (act === 'spawn') {
      engine.spawnMore(id, 10);
      syncFromEngine(true);
      showToast('Spawned 10 organisms');
    } else if (act === 'edit') {
      openGenomeModal(id);
    } else if (act === 'clone') {
      const nid = engine.cloneSpecies(id, 10);
      if (nid > 0) { syncFromEngine(true); showToast(`Cloned species as #${nid}`); }
    } else if (act === 'delete') {
      engine.deleteSpecies(id);
      syncFromEngine(true);
      showToast('Species removed');
    }
  });

  // Genome modal
  dom.btnCloseModal.addEventListener('click', closeGenomeModal);
  dom.btnCancelModal.addEventListener('click', closeGenomeModal);
  dom.btnRandomizeGenome.addEventListener('click', () => {
    dom.genomeModalBody.querySelectorAll('input[type="range"]').forEach((inp) => {
      const v = inp.dataset.trait === '14' ? (0.02 + Math.random() * 0.16) : Math.random();
      inp.value = v.toFixed(2);
      el(`gm-val-${inp.dataset.trait}`).textContent = v.toFixed(2);
    });
  });
  dom.btnSaveGenome.addEventListener('click', () => {
    if (editingSpeciesId === null) return;
    const arr = new Array(traitMeta.length).fill(0.5);
    dom.genomeModalBody.querySelectorAll('input[type="range"]').forEach((inp) => {
      arr[parseInt(inp.dataset.trait, 10)] = parseFloat(inp.value);
    });
    engine.updateSpeciesGenome(editingSpeciesId, arr);
    closeGenomeModal();
    syncFromEngine(false);
    showToast('Base genome updated (applies to newly spawned/reset members)');
  });

  // Environment & Presets
  dom.presetSelect.addEventListener('change', () => {
    const p = presets[parseInt(dom.presetSelect.value, 10)];
    dom.presetDesc.textContent = p ? p.description : '';
  });
  dom.btnApplyPreset.addEventListener('click', () => {
    const idx = parseInt(dom.presetSelect.value, 10);
    setRunning(false);
    engine.applyPreset(idx, true);
    resetVisualState();
    syncFromEngine(true);
    syncEnvForm();
    showToast(`Applied preset: ${presets[idx].name}`);
  });
  dom.btnRandSeed.addEventListener('click', () => {
    dom.envSeed.value = Math.floor(1 + Math.random() * 2000000000);
  });
  dom.btnResetWithSeed.addEventListener('click', () => {
    engine.setExperimentName(dom.envName.value.trim());
    engine.setEnvironment(readEnvForm(), true);
    doReset(parseInt(dom.envSeed.value, 10) || 0);
  });
  dom.btnApplyEnv.addEventListener('click', () => {
    engine.setExperimentName(dom.envName.value.trim());
    engine.setEnvironment(readEnvForm(), false);
    syncFromEngine(false);
    syncEnvForm();
    showToast('Environment updated');
  });
  dom.btnRegenWorld.addEventListener('click', () => {
    engine.setEnvironment(readEnvForm(), true);
    syncFromEngine(false);
    showToast('Terrain regenerated');
  });

  // Live slider readouts
  const liveReadout = (input, out, fmt) => {
    input.addEventListener('input', () => { out.textContent = fmt(parseFloat(input.value)); });
  };
  liveReadout(dom.envTemp, dom.envTempVal, (v) => `${Math.round(v)}°C`);
  liveReadout(dom.envHumidity, dom.envHumidityVal, (v) => `${Math.round(v)}%`);
  liveReadout(dom.envStability, dom.envStabilityVal, (v) => v.toFixed(2));
  liveReadout(dom.envInf, dom.envInfVal, (v) => v.toFixed(2));
  liveReadout(dom.envSev, dom.envSevVal, (v) => v.toFixed(2));
  liveReadout(dom.envRec, dom.envRecVal, (v) => v.toFixed(3));
  liveReadout(dom.envMort, dom.envMortVal, (v) => v.toFixed(3));
  liveReadout(dom.envPres, dom.envPresVal, (v) => v.toFixed(2));
  dom.envDisease.addEventListener('change', () => {
    dom.diseaseFields.classList.toggle('disabled', !dom.envDisease.checked);
  });

  // Event filter
  dom.eventFilter.addEventListener('change', renderEventLog);

  // Save / Load .evo (using actual C++ SaveSystem via Emscripten MEMFS)
  dom.btnExportEvo.addEventListener('click', () => {
    const content = engine.exportEvo();
    if (!content) { showToast('Failed to export .evo file'); return; }
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(snapshot.experimentName || 'evolution_lab').replace(/[^a-z0-9_-]+/gi, '_')}.evo`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('Exported .evo experiment file');
  });

  dom.btnImportEvo.addEventListener('click', () => dom.inputImportEvo.click());
  dom.inputImportEvo.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setRunning(false);
    const text = await file.text();
    const res = engine.importEvo(text);
    dom.inputImportEvo.value = '';
    if (!res.ok) {
      showToast(res.error || 'Invalid .evo file', 4000);
      return;
    }
    resetVisualState();
    syncFromEngine(true);
    syncEnvForm();
    showToast(`Loaded experiment: ${res.name}`);
  });

  // Redraw charts on resize
  window.addEventListener('resize', () => {
    renderCharts();
  });
}

// ---- Boot WASM Engine ----
async function init() {
  bindEvents();
  try {
    const wasmModuleUrl = new URL('./wasm/evolution_lab.js', import.meta.url).href;
    const { default: createEvolutionLab } = await import(wasmModuleUrl);
    const wasmMod = await createEvolutionLab({
      locateFile: (path) => new URL(`./wasm/${path}`, import.meta.url).href,
    });
    engine = new wasmMod.EvolutionLabEngine();
    traitMeta = engine.getTraitMeta();
    presets = engine.getPresets();

    dom.presetSelect.innerHTML = presets.map((p) =>
      `<option value="${p.index}">${escapeHtml(p.name)}</option>`
    ).join('');
    dom.presetDesc.textContent = presets[0]?.description || '';

    // Enable controls
    [
      dom.btnPlay, dom.btnStep, dom.btnGen, dom.btnReset,
      dom.speedSlider, dom.btnExportEvo, dom.btnImportEvo,
    ].forEach((node) => { node.disabled = false; });

    syncFromEngine(true);
    syncEnvForm();
    if (snapshot.organisms.length) {
      selectOrganism(snapshot.organisms[0].id, false);
    }

    // Start gently paused? Better: auto-start so visitors immediately see alive evolution!
    setRunning(true);
    dom.loadingOverlay.classList.add('fade-out');
    setTimeout(() => { dom.loadingOverlay.hidden = true; }, 300);

    rafId = requestAnimationFrame(loop);
  } catch (err) {
    console.error('Failed to initialize Evolution Lab WASM:', err);
    dom.loadingTitle.textContent = 'WebAssembly Failed to Load';
    dom.loadingSubtitle.textContent = err?.message || 'Ensure wasm/evolution_lab.{js,wasm} are built and served over HTTP/HTTPS.';
  }
}

init();
