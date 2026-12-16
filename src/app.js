import { BUILTIN_FOODS, CUISINE_FILTERS } from './foods.js';
import {
  ACTIVITY_LEVELS,
  FITNESS_GOALS,
  DEFAULT_PROFILE,
  calculateUserTargets,
  calculateFoodMacros,
  sumMacros,
  cmToFtIn,
  ftInToCm,
  kgToLbs,
  lbsToKg,
  ozToGrams,
  gramsToOz,
} from './nutrition.js';

// =========================================================================
// Storage Keys & Initial State
// =========================================================================
const STORAGE_KEYS = {
  PROFILE: 'macroatlas_profile_v1',
  LOGS: 'macroatlas_logs_v1',
  CUSTOM_FOODS: 'macroatlas_custom_foods_v1',
  THEME: 'macroatlas_theme_v1',
};

const MEAL_SLOTS = [
  { id: 'breakfast', label: 'Breakfast' },
  { id: 'lunch', label: 'Lunch' },
  { id: 'dinner', label: 'Dinner' },
  { id: 'snacks', label: 'Snacks' },
];

const RING_CIRCUMFERENCE = 2 * Math.PI * 62; // ~389.56

const state = {
  profile: loadJson(STORAGE_KEYS.PROFILE, { ...DEFAULT_PROFILE }),
  logsByDate: loadJson(STORAGE_KEYS.LOGS, {}),
  customFoods: loadJson(STORAGE_KEYS.CUSTOM_FOODS, []),
  onlineFoods: [],
  theme: loadStorage(STORAGE_KEYS.THEME, 'light'),

  activeDate: getTodayIso(),
  selectedFoodId: BUILTIN_FOODS[0].id,
  weightGrams: BUILTIN_FOODS[0].defaultGrams,
  weightUnit: 'g', // 'g' | 'oz'
  selectedMeal: 'breakfast',

  searchQuery: '',
  scopeFilter: 'all', // 'all' | 'local' | 'international' | 'high-protein' | 'custom'
  cuisineFilter: 'All',
};

let toastTimer = null;
let deferredInstallPrompt = null;

// =========================================================================
// DOM Cache
// =========================================================================
const dom = {
  html: document.documentElement,
  themeColorMeta: document.getElementById('themeColorMeta'),
  installAppBtn: document.getElementById('installAppBtn'),
  prevDayBtn: document.getElementById('prevDayBtn'),
  nextDayBtn: document.getElementById('nextDayBtn'),
  activeDateInput: document.getElementById('activeDateInput'),
  dateFriendlyLabel: document.getElementById('dateFriendlyLabel'),
  jumpProfileBtn: document.getElementById('jumpProfileBtn'),
  topbarTargetPill: document.getElementById('topbarTargetPill'),
  openCustomFoodBtn: document.getElementById('openCustomFoodBtn'),
  themeToggleBtn: document.getElementById('themeToggleBtn'),
  themeIconMoon: document.getElementById('themeIconMoon'),
  themeIconSun: document.getElementById('themeIconSun'),

  // Dashboard Summary
  calorieRingFill: document.getElementById('calorieRingFill'),
  calConsumedValue: document.getElementById('calConsumedValue'),
  calRemainingText: document.getElementById('calRemainingText'),
  activeGoalBadge: document.getElementById('activeGoalBadge'),
  calTargetValue: document.getElementById('calTargetValue'),
  profileSummaryLine: document.getElementById('profileSummaryLine'),
  dashBmrValue: document.getElementById('dashBmrValue'),
  dashTdeeValue: document.getElementById('dashTdeeValue'),
  dashBmiValue: document.getElementById('dashBmiValue'),
  dashWaterValue: document.getElementById('dashWaterValue'),
  proteinRateBadge: document.getElementById('proteinRateBadge'),

  protConsumed: document.getElementById('protConsumed'),
  protTarget: document.getElementById('protTarget'),
  protPct: document.getElementById('protPct'),
  protBar: document.getElementById('protBar'),

  carbsConsumed: document.getElementById('carbsConsumed'),
  carbsTarget: document.getElementById('carbsTarget'),
  carbsPct: document.getElementById('carbsPct'),
  carbsBar: document.getElementById('carbsBar'),

  fatConsumed: document.getElementById('fatConsumed'),
  fatTarget: document.getElementById('fatTarget'),
  fatPct: document.getElementById('fatPct'),
  fatBar: document.getElementById('fatBar'),

  fiberConsumed: document.getElementById('fiberConsumed'),
  fiberTarget: document.getElementById('fiberTarget'),
  netCarbsConsumed: document.getElementById('netCarbsConsumed'),
  sugarConsumed: document.getElementById('sugarConsumed'),
  sugarLimit: document.getElementById('sugarLimit'),
  satFatConsumed: document.getElementById('satFatConsumed'),
  sodiumConsumed: document.getElementById('sodiumConsumed'),
  cholConsumed: document.getElementById('cholConsumed'),

  // Inspector
  selectedFoodScopeBadge: document.getElementById('selectedFoodScopeBadge'),
  selectedFoodCuisineBadge: document.getElementById('selectedFoodCuisineBadge'),
  selectedFoodCategory: document.getElementById('selectedFoodCategory'),
  selectedFoodName: document.getElementById('selectedFoodName'),
  selectedFoodLocalName: document.getElementById('selectedFoodLocalName'),
  calcCalories: document.getElementById('calcCalories'),
  calcCalPctDaily: document.getElementById('calcCalPctDaily'),
  foodWeightInput: document.getElementById('foodWeightInput'),
  foodWeightSlider: document.getElementById('foodWeightSlider'),
  weightMinusBtn: document.getElementById('weightMinusBtn'),
  weightPlusBtn: document.getElementById('weightPlusBtn'),
  unitGramsBtn: document.getElementById('unitGramsBtn'),
  unitOzBtn: document.getElementById('unitOzBtn'),
  quickPortionsRow: document.getElementById('quickPortionsRow'),

  calcProtein: document.getElementById('calcProtein'),
  calcProteinEnergyPct: document.getElementById('calcProteinEnergyPct'),
  calcProteinDailyPct: document.getElementById('calcProteinDailyPct'),
  calcCarbs: document.getElementById('calcCarbs'),
  calcCarbsEnergyPct: document.getElementById('calcCarbsEnergyPct'),
  calcNetCarbsNote: document.getElementById('calcNetCarbsNote'),
  calcFat: document.getElementById('calcFat'),
  calcFatEnergyPct: document.getElementById('calcFatEnergyPct'),
  calcSatFatNote: document.getElementById('calcSatFatNote'),
  splitBarProtein: document.getElementById('splitBarProtein'),
  splitBarCarbs: document.getElementById('splitBarCarbs'),
  splitBarFat: document.getElementById('splitBarFat'),
  calcFiber: document.getElementById('calcFiber'),
  calcSugar: document.getElementById('calcSugar'),
  calcSodium: document.getElementById('calcSodium'),
  calcCholesterol: document.getElementById('calcCholesterol'),

  mealChips: Array.from(document.querySelectorAll('.meal-chip')),
  addToLogBtn: document.getElementById('addToLogBtn'),
  logBtnWeight: document.getElementById('logBtnWeight'),
  logBtnMeal: document.getElementById('logBtnMeal'),

  // Catalog
  catalogCountBadge: document.getElementById('catalogCountBadge'),
  foodSearchInput: document.getElementById('foodSearchInput'),
  onlineSearchBtn: document.getElementById('onlineSearchBtn'),
  onlineSearchStatus: document.getElementById('onlineSearchStatus'),
  scopeTabs: Array.from(document.querySelectorAll('.scope-tab')),
  cuisinePillsRow: document.getElementById('cuisinePillsRow'),
  foodCatalogList: document.getElementById('foodCatalogList'),

  // Profile
  profileSection: document.getElementById('profileSection'),
  profileMetricBtn: document.getElementById('profileMetricBtn'),
  profileImperialBtn: document.getElementById('profileImperialBtn'),
  genderButtons: Array.from(document.querySelectorAll('[data-gender]')),
  profileAge: document.getElementById('profileAge'),
  heightMetricGroup: document.getElementById('heightMetricGroup'),
  heightImperialGroup: document.getElementById('heightImperialGroup'),
  weightMetricGroup: document.getElementById('weightMetricGroup'),
  weightImperialGroup: document.getElementById('weightImperialGroup'),
  profileHeightCm: document.getElementById('profileHeightCm'),
  profileHeightFt: document.getElementById('profileHeightFt'),
  profileHeightIn: document.getElementById('profileHeightIn'),
  profileWeightKg: document.getElementById('profileWeightKg'),
  profileWeightLbs: document.getElementById('profileWeightLbs'),
  activityDropdownWrap: document.getElementById('activityDropdownWrap'),
  profileActivity: document.getElementById('profileActivity'),
  profileActivityText: document.getElementById('profileActivityText'),
  profileActivityMenu: document.getElementById('profileActivityMenu'),
  goalSelectorGrid: document.getElementById('goalSelectorGrid'),

  resCalories: document.getElementById('resCalories'),
  resCalDelta: document.getElementById('resCalDelta'),
  resProtein: document.getElementById('resProtein'),
  resProteinRatio: document.getElementById('resProteinRatio'),
  resCarbs: document.getElementById('resCarbs'),
  resCarbsPct: document.getElementById('resCarbsPct'),
  resFat: document.getElementById('resFat'),
  resFatPct: document.getElementById('resFatPct'),
  resFiber: document.getElementById('resFiber'),
  resBmi: document.getElementById('resBmi'),
  resBmiCat: document.getElementById('resBmiCat'),
  formulaNote: document.getElementById('formulaNote'),

  // Meal Log & Weekly Chart
  exportDataBtn: document.getElementById('exportDataBtn'),
  importDataBtn: document.getElementById('importDataBtn'),
  importDataInput: document.getElementById('importDataInput'),
  clearDayBtn: document.getElementById('clearDayBtn'),
  mealLogContainer: document.getElementById('mealLogContainer'),
  weeklyAvgLabel: document.getElementById('weeklyAvgLabel'),
  weeklyBarChart: document.getElementById('weeklyBarChart'),

  // Custom Food Modal
  customFoodModal: document.getElementById('customFoodModal'),
  closeCustomModalBtn: document.getElementById('closeCustomModalBtn'),
  cancelCustomModalBtn: document.getElementById('cancelCustomModalBtn'),
  customFoodForm: document.getElementById('customFoodForm'),
  cfName: document.getElementById('cfName'),
  cfLocalName: document.getElementById('cfLocalName'),
  cfScope: document.getElementById('cfScope'),
  cfCuisine: document.getElementById('cfCuisine'),
  cfDefaultGrams: document.getElementById('cfDefaultGrams'),
  cfCalories: document.getElementById('cfCalories'),
  cfProtein: document.getElementById('cfProtein'),
  cfCarbs: document.getElementById('cfCarbs'),
  cfFat: document.getElementById('cfFat'),
  cfFiber: document.getElementById('cfFiber'),
  cfSugar: document.getElementById('cfSugar'),
  cfSatFat: document.getElementById('cfSatFat'),
  cfSodium: document.getElementById('cfSodium'),

  toast: document.getElementById('toast'),
};

// =========================================================================
// Initialization
// =========================================================================
function init() {
  applyTheme(state.theme);
  populateStaticControls();
  syncProfileInputsFromState();
  bindEvents();
  registerPwa();
  renderAll();
}

function registerPwa() {
  if ('serviceWorker' in navigator && window.location.protocol !== 'file:') {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {
        // Ignore registration errors in restricted previews
      });
    });
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    dom.installAppBtn?.classList.remove('hidden');
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    dom.installAppBtn?.classList.add('hidden');
    showToast('MacroAtlas installed! You can now use it offline anytime.');
  });

  dom.installAppBtn?.addEventListener('click', async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    const { outcome } = await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    dom.installAppBtn.classList.add('hidden');
    if (outcome === 'accepted') {
      showToast('Installing MacroAtlas...');
    }
  });
}

function populateStaticControls() {
  // Activity custom dropdown options
  dom.profileActivityMenu.innerHTML = ACTIVITY_LEVELS.map(
    (act) => `
      <button
        type="button"
        class="custom-select-option"
        role="option"
        aria-selected="false"
        data-activity-id="${act.id}"
      >
        <span class="custom-option-text">
          <span class="custom-option-title">${escapeHtml(act.label)}</span>
          <span class="custom-option-desc">${escapeHtml(act.description)}</span>
        </span>
        <span class="custom-option-mult mono-num">×${act.multiplier}</span>
      </button>`
  ).join('');

  // Goal buttons
  dom.goalSelectorGrid.innerHTML = FITNESS_GOALS.map(
    (goal) => `
      <button
        type="button"
        class="goal-btn"
        data-goal="${goal.id}"
        role="radio"
        aria-checked="false"
        title="${escapeHtml(goal.description)}"
      >
        ${escapeHtml(goal.shortLabel)}
      </button>`
  ).join('');

  // Cuisine pills
  dom.cuisinePillsRow.innerHTML = CUISINE_FILTERS.map(
    (cuisine) => `
      <button
        type="button"
        class="cuisine-pill ${cuisine === state.cuisineFilter ? 'active' : ''}"
        data-cuisine="${escapeHtml(cuisine)}"
      >
        ${escapeHtml(cuisine)}
      </button>`
  ).join('');
}

// =========================================================================
// Event Listeners
// =========================================================================
function bindEvents() {
  // Theme toggle
  dom.themeToggleBtn.addEventListener('click', () => {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    applyTheme(state.theme);
    saveStorage(STORAGE_KEYS.THEME, state.theme);
  });

  // Date navigation
  dom.prevDayBtn.addEventListener('click', () => shiftActiveDate(-1));
  dom.nextDayBtn.addEventListener('click', () => shiftActiveDate(1));
  dom.activeDateInput.addEventListener('change', (e) => {
    if (e.target.value) {
      state.activeDate = e.target.value;
      renderAll();
    }
  });

  dom.jumpProfileBtn.addEventListener('click', () => {
    dom.profileSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    dom.profileAge.focus();
  });

  // Weight input & slider
  dom.foodWeightInput.addEventListener('input', (e) => {
    const raw = parseFloat(e.target.value);
    if (Number.isNaN(raw) || raw < 0) {
      state.weightGrams = 0;
    } else {
      state.weightGrams = state.weightUnit === 'oz' ? ozToGrams(raw) : raw;
    }
    syncWeightSlider();
    renderInspector();
  });

  dom.foodWeightSlider.addEventListener('input', (e) => {
    state.weightGrams = Number(e.target.value) || 0;
    syncWeightInput();
    renderInspector();
  });

  dom.weightMinusBtn.addEventListener('click', () => adjustWeight(-10));
  dom.weightPlusBtn.addEventListener('click', () => adjustWeight(10));

  dom.unitGramsBtn.addEventListener('click', () => setWeightUnit('g'));
  dom.unitOzBtn.addEventListener('click', () => setWeightUnit('oz'));

  // Meal slot selector
  dom.mealChips.forEach((chip) => {
    chip.addEventListener('click', () => {
      state.selectedMeal = chip.dataset.meal;
      dom.mealChips.forEach((c) => c.classList.toggle('active', c === chip));
      renderInspector();
    });
  });

  // Add to meal log
  dom.addToLogBtn.addEventListener('click', logSelectedFood);

  // Search & Filters
  dom.foodSearchInput.addEventListener('input', (e) => {
    state.searchQuery = e.target.value.trim();
    renderCatalog();
  });

  dom.foodSearchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && state.searchQuery.length >= 2) {
      const matches = getFilteredFoods();
      if (matches.length === 0) {
        searchOpenFoodFacts(state.searchQuery);
      }
    }
  });

  dom.onlineSearchBtn.addEventListener('click', () => {
    const q = state.searchQuery || dom.foodSearchInput.value.trim();
    if (!q || q.length < 2) {
      showToast('Type a food name first to search the global database.');
      dom.foodSearchInput.focus();
      return;
    }
    searchOpenFoodFacts(q);
  });

  dom.scopeTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      state.scopeFilter = tab.dataset.scope;
      dom.scopeTabs.forEach((t) => {
        const active = t === tab;
        t.classList.toggle('active', active);
        t.setAttribute('aria-selected', String(active));
      });
      renderCatalog();
    });
  });

  dom.cuisinePillsRow.addEventListener('click', (e) => {
    const pill = e.target.closest('.cuisine-pill');
    if (!pill) return;
    state.cuisineFilter = pill.dataset.cuisine;
    dom.cuisinePillsRow.querySelectorAll('.cuisine-pill').forEach((p) => {
      p.classList.toggle('active', p === pill);
    });
    renderCatalog();
  });

  // Profile Unit Toggle
  dom.profileMetricBtn.addEventListener('click', () => setProfileUnitSystem('metric'));
  dom.profileImperialBtn.addEventListener('click', () => setProfileUnitSystem('imperial'));

  // Gender Toggle
  dom.genderButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.profile.gender = btn.dataset.gender;
      saveProfileAndRender();
    });
  });

  // Profile Numeric Inputs
  dom.profileAge.addEventListener('input', () => {
    const v = Number(dom.profileAge.value);
    if (v >= 13 && v <= 100) {
      state.profile.age = v;
      saveProfileAndRender();
    }
  });

  dom.profileHeightCm.addEventListener('input', () => {
    const v = Number(dom.profileHeightCm.value);
    if (v >= 100 && v <= 240) {
      state.profile.heightCm = v;
      saveProfileAndRender();
    }
  });

  const handleImperialHeight = () => {
    const ft = Number(dom.profileHeightFt.value) || 0;
    const inches = Number(dom.profileHeightIn.value) || 0;
    const cm = ftInToCm(ft, inches);
    if (cm >= 100 && cm <= 240) {
      state.profile.heightCm = cm;
      saveProfileAndRender();
    }
  };
  dom.profileHeightFt.addEventListener('input', handleImperialHeight);
  dom.profileHeightIn.addEventListener('input', handleImperialHeight);

  dom.profileWeightKg.addEventListener('input', () => {
    const v = Number(dom.profileWeightKg.value);
    if (v >= 30 && v <= 250) {
      state.profile.weightKg = v;
      saveProfileAndRender();
    }
  });

  dom.profileWeightLbs.addEventListener('input', () => {
    const lbs = Number(dom.profileWeightLbs.value);
    if (lbs >= 66 && lbs <= 550) {
      state.profile.weightKg = lbsToKg(lbs);
      saveProfileAndRender();
    }
  });

  dom.profileActivity.addEventListener('click', () => {
    const isOpen = !dom.profileActivityMenu.classList.contains('hidden');
    setActivityMenuOpen(!isOpen);
  });

  dom.profileActivityMenu.addEventListener('click', (e) => {
    const opt = e.target.closest('[data-activity-id]');
    if (!opt) return;
    state.profile.activityId = opt.dataset.activityId;
    setActivityMenuOpen(false);
    syncProfileInputsFromState();
    saveProfileAndRender();
    dom.profileActivity.focus();
  });

  document.addEventListener('click', (e) => {
    if (!dom.activityDropdownWrap.contains(e.target)) {
      setActivityMenuOpen(false);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !dom.profileActivityMenu.classList.contains('hidden')) {
      setActivityMenuOpen(false);
      dom.profileActivity.focus();
    }
  });

  dom.goalSelectorGrid.addEventListener('click', (e) => {
    const btn = e.target.closest('.goal-btn');
    if (!btn) return;
    state.profile.goalId = btn.dataset.goal;
    saveProfileAndRender();
  });

  // Export & Import JSON Backup
  dom.exportDataBtn.addEventListener('click', exportBackupJson);
  dom.importDataBtn.addEventListener('click', () => dom.importDataInput.click());
  dom.importDataInput.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (file) importBackupJson(file);
    e.target.value = '';
  });

  // Clear day
  dom.clearDayBtn.addEventListener('click', () => {
    const entries = getDayEntries(state.activeDate);
    if (entries.length === 0) return;
    state.logsByDate[state.activeDate] = [];
    saveJson(STORAGE_KEYS.LOGS, state.logsByDate);
    renderAll();
    showToast(`Cleared all logged foods for ${formatFriendlyDate(state.activeDate)}.`);
  });

  // Custom Food Modal
  dom.openCustomFoodBtn.addEventListener('click', openCustomModal);
  dom.closeCustomModalBtn.addEventListener('click', closeCustomModal);
  dom.cancelCustomModalBtn.addEventListener('click', closeCustomModal);
  dom.customFoodModal.addEventListener('click', (e) => {
    if (e.target === dom.customFoodModal) closeCustomModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !dom.customFoodModal.classList.contains('hidden')) {
      closeCustomModal();
    }
  });

  dom.customFoodForm.addEventListener('submit', handleCreateCustomFood);
}

// =========================================================================
// Data Helpers
// =========================================================================
function getAllFoods() {
  return [...state.customFoods, ...BUILTIN_FOODS, ...state.onlineFoods];
}

function getSelectedFood() {
  return getAllFoods().find((f) => f.id === state.selectedFoodId) || BUILTIN_FOODS[0];
}

function getDayEntries(dateStr) {
  return state.logsByDate[dateStr] || [];
}

function getFilteredFoods() {
  const q = state.searchQuery.toLowerCase();
  const all = getAllFoods();

  return all.filter((food) => {
    if (state.scopeFilter === 'local' && food.scope !== 'local') return false;
    if (state.scopeFilter === 'international' && food.scope !== 'international') return false;
    if (state.scopeFilter === 'custom' && !food.isCustom) return false;
    if (state.scopeFilter === 'high-protein' && food.per100g.protein < 15) return false;

    if (state.cuisineFilter !== 'All' && food.cuisine !== state.cuisineFilter) {
      return false;
    }

    if (!q) return true;
    const haystack = [
      food.name,
      food.localName || '',
      food.cuisine,
      food.category || '',
      ...(food.tags || []),
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

// =========================================================================
// Actions
// =========================================================================
function selectFood(foodId) {
  const food = getAllFoods().find((f) => f.id === foodId);
  if (!food) return;
  state.selectedFoodId = food.id;
  state.weightGrams = food.defaultGrams || 100;
  syncWeightInput();
  syncWeightSlider();
  renderInspector();
  renderCatalog();
}

function setWeightUnit(unit) {
  state.weightUnit = unit;
  dom.unitGramsBtn.classList.toggle('active', unit === 'g');
  dom.unitOzBtn.classList.toggle('active', unit === 'oz');
  dom.weightMinusBtn.textContent = unit === 'oz' ? '−1' : '−10';
  dom.weightPlusBtn.textContent = unit === 'oz' ? '+1' : '+10';
  syncWeightInput();
  renderInspector();
}

function adjustWeight(deltaGramsOrOz) {
  if (state.weightUnit === 'oz') {
    const deltaOz = deltaGramsOrOz > 0 ? 1 : -1;
    const nextOz = Math.max(0.5, gramsToOz(state.weightGrams) + deltaOz);
    state.weightGrams = ozToGrams(nextOz);
  } else {
    state.weightGrams = Math.max(5, Math.round(state.weightGrams + deltaGramsOrOz));
  }
  syncWeightInput();
  syncWeightSlider();
  renderInspector();
}

function syncWeightInput() {
  if (state.weightUnit === 'oz') {
    dom.foodWeightInput.step = '0.5';
    dom.foodWeightInput.value = String(gramsToOz(state.weightGrams));
  } else {
    dom.foodWeightInput.step = '1';
    dom.foodWeightInput.value = String(Math.round(state.weightGrams));
  }
}

function syncWeightSlider() {
  const sliderMax = Math.max(600, Math.ceil(state.weightGrams / 100) * 100);
  dom.foodWeightSlider.max = String(sliderMax);
  dom.foodWeightSlider.value = String(Math.min(sliderMax, Math.round(state.weightGrams)));
}

function logSelectedFood() {
  const food = getSelectedFood();
  const grams = Math.max(1, Math.round(state.weightGrams));
  const macros = calculateFoodMacros(food, grams);

  const entry = {
    entryId: `log_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    foodId: food.id,
    name: food.name,
    localName: food.localName || '',
    scope: food.scope,
    cuisine: food.cuisine,
    meal: state.selectedMeal,
    weightGrams: grams,
    per100g: { ...food.per100g },
    macros,
    loggedAt: new Date().toISOString(),
  };

  if (!state.logsByDate[state.activeDate]) {
    state.logsByDate[state.activeDate] = [];
  }
  state.logsByDate[state.activeDate].push(entry);
  saveJson(STORAGE_KEYS.LOGS, state.logsByDate);

  renderDashboard();
  renderMealLog();
  renderWeeklyChart();

  const mealLabel = MEAL_SLOTS.find((m) => m.id === state.selectedMeal)?.label || 'Meal';
  showToast(`Logged ${grams}g ${food.name} (${macros.calories} kcal, ${macros.protein}g P) to ${mealLabel}`);
}

function updateLogEntryWeight(entryId, newGrams) {
  const entries = getDayEntries(state.activeDate);
  const item = entries.find((e) => e.entryId === entryId);
  if (!item) return;

  const grams = Math.max(1, Math.min(5000, Math.round(Number(newGrams) || 1)));
  item.weightGrams = grams;
  item.macros = calculateFoodMacros({ per100g: item.per100g }, grams);
  saveJson(STORAGE_KEYS.LOGS, state.logsByDate);

  renderDashboard();
  renderMealLog();
  renderWeeklyChart();
}

function removeLogEntry(entryId) {
  const entries = getDayEntries(state.activeDate);
  state.logsByDate[state.activeDate] = entries.filter((e) => e.entryId !== entryId);
  saveJson(STORAGE_KEYS.LOGS, state.logsByDate);
  renderDashboard();
  renderMealLog();
  renderWeeklyChart();
}

function setProfileUnitSystem(system) {
  state.profile.unitSystem = system;
  syncProfileInputsFromState();
  saveProfileAndRender();
}

function syncProfileInputsFromState() {
  const isImperial = state.profile.unitSystem === 'imperial';
  dom.profileMetricBtn.classList.toggle('active', !isImperial);
  dom.profileImperialBtn.classList.toggle('active', isImperial);

  dom.heightMetricGroup.classList.toggle('hidden', isImperial);
  dom.heightImperialGroup.classList.toggle('hidden', !isImperial);
  dom.weightMetricGroup.classList.toggle('hidden', isImperial);
  dom.weightImperialGroup.classList.toggle('hidden', !isImperial);

  dom.profileAge.value = String(state.profile.age);
  dom.profileHeightCm.value = String(Math.round(state.profile.heightCm));
  const { feet, inches } = cmToFtIn(state.profile.heightCm);
  dom.profileHeightFt.value = String(feet);
  dom.profileHeightIn.value = String(inches);

  dom.profileWeightKg.value = String(state.profile.weightKg);
  dom.profileWeightLbs.value = String(Math.round(kgToLbs(state.profile.weightKg)));
  renderActivityDropdownSelection();
}

function setActivityMenuOpen(open) {
  dom.profileActivityMenu.classList.toggle('hidden', !open);
  dom.profileActivity.setAttribute('aria-expanded', String(open));
}

function renderActivityDropdownSelection() {
  const active =
    ACTIVITY_LEVELS.find((a) => a.id === state.profile.activityId) || ACTIVITY_LEVELS[2];
  dom.profileActivityText.innerHTML = `
    <span class="custom-select-main">${escapeHtml(active.label)}</span>
    <span class="custom-select-meta">${escapeHtml(active.description)}</span>
    <span class="custom-select-mult mono-num">×${active.multiplier}</span>
  `;
  dom.profileActivityMenu.querySelectorAll('[data-activity-id]').forEach((opt) => {
    const selected = opt.dataset.activityId === active.id;
    opt.classList.toggle('selected', selected);
    opt.setAttribute('aria-selected', String(selected));
  });
}

function saveProfileAndRender() {
  saveJson(STORAGE_KEYS.PROFILE, state.profile);
  renderProfileResults();
  renderDashboard();
  renderInspector();
  renderWeeklyChart();
}

function shiftActiveDate(deltaDays) {
  const [y, m, d] = state.activeDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d + deltaDays);
  state.activeDate = toIsoDate(dt);
  renderAll();
}

// =========================================================================
// Custom Food Modal
// =========================================================================
function openCustomModal() {
  dom.customFoodModal.classList.remove('hidden');
  dom.cfName.focus();
}

function closeCustomModal() {
  dom.customFoodModal.classList.add('hidden');
  dom.customFoodForm.reset();
  dom.cfCuisine.value = 'Filipino';
  dom.cfDefaultGrams.value = '150';
}

function handleCreateCustomFood(e) {
  e.preventDefault();
  const name = dom.cfName.value.trim();
  if (!name) return;

  const newFood = {
    id: `custom_${Date.now()}`,
    name,
    localName: dom.cfLocalName.value.trim(),
    scope: dom.cfScope.value === 'local' ? 'local' : 'international',
    cuisine: dom.cfCuisine.value.trim() || 'Custom',
    category: 'Custom Food',
    isCustom: true,
    defaultGrams: Math.max(1, Number(dom.cfDefaultGrams.value) || 100),
    servings: [
      { label: 'Default serving', grams: Math.max(1, Number(dom.cfDefaultGrams.value) || 100) },
      { label: '100g', grams: 100 },
    ],
    per100g: {
      calories: Math.max(0, Number(dom.cfCalories.value) || 0),
      protein: Math.max(0, Number(dom.cfProtein.value) || 0),
      carbs: Math.max(0, Number(dom.cfCarbs.value) || 0),
      fat: Math.max(0, Number(dom.cfFat.value) || 0),
      fiber: Math.max(0, Number(dom.cfFiber.value) || 0),
      sugar: Math.max(0, Number(dom.cfSugar.value) || 0),
      satFat: Math.max(0, Number(dom.cfSatFat.value) || 0),
      sodium: Math.max(0, Number(dom.cfSodium.value) || 0),
      cholesterol: 0,
    },
    tags: ['custom'],
  };

  state.customFoods.unshift(newFood);
  saveJson(STORAGE_KEYS.CUSTOM_FOODS, state.customFoods);
  closeCustomModal();

  state.selectedFoodId = newFood.id;
  state.weightGrams = newFood.defaultGrams;
  syncWeightInput();
  syncWeightSlider();
  renderAll();
  showToast(`Added custom food "${newFood.name}" to your database.`);
}

function deleteCustomFood(foodId) {
  state.customFoods = state.customFoods.filter((f) => f.id !== foodId);
  saveJson(STORAGE_KEYS.CUSTOM_FOODS, state.customFoods);
  if (state.selectedFoodId === foodId) {
    state.selectedFoodId = BUILTIN_FOODS[0].id;
    state.weightGrams = BUILTIN_FOODS[0].defaultGrams;
    syncWeightInput();
    syncWeightSlider();
  }
  renderAll();
  showToast('Custom food removed.');
}

// =========================================================================
// Optional Open Food Facts Live Search
// =========================================================================
async function searchOpenFoodFacts(query) {
  dom.onlineSearchStatus.textContent = `Searching Open Food Facts global database for "${query}"...`;
  dom.onlineSearchStatus.classList.remove('hidden');

  try {
    const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(
      query
    )}&search_simple=1&action=process&json=1&page_size=12&fields=code,product_name,brands,countries_tags,nutriments`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();

    const mapped = (data.products || [])
      .filter((p) => p.product_name && p.nutriments && p.nutriments['energy-kcal_100g'] != null)
      .slice(0, 8)
      .map((p) => {
        const n = p.nutriments;
        const isPh = (p.countries_tags || []).some((c) => c.includes('philippines'));
        return {
          id: `off_${p.code || Math.random().toString(36).slice(2)}`,
          name: p.product_name.trim(),
          localName: p.brands ? `${p.brands} · Open Food Facts` : 'Open Food Facts',
          scope: isPh ? 'local' : 'international',
          cuisine: isPh ? 'Filipino' : 'American & Western',
          category: 'Global API Result',
          defaultGrams: 100,
          servings: [
            { label: '100g', grams: 100 },
            { label: '150g', grams: 150 },
          ],
          per100g: {
            calories: Math.round(Number(n['energy-kcal_100g']) || 0),
            protein: round1(Number(n.proteins_100g) || 0),
            carbs: round1(Number(n.carbohydrates_100g) || 0),
            fat: round1(Number(n.fat_100g) || 0),
            fiber: round1(Number(n.fiber_100g) || 0),
            sugar: round1(Number(n.sugars_100g) || 0),
            satFat: round1(Number(n['saturated-fat_100g']) || 0),
            sodium: Math.round((Number(n.sodium_100g) || 0) * 1000),
            cholesterol: 0,
          },
          tags: ['global-api', query.toLowerCase()],
        };
      });

    state.onlineFoods = mapped;
    state.scopeFilter = 'all';
    state.cuisineFilter = 'All';
    dom.scopeTabs.forEach((t) => {
      const active = t.dataset.scope === 'all';
      t.classList.toggle('active', active);
      t.setAttribute('aria-selected', String(active));
    });
    dom.cuisinePillsRow.querySelectorAll('.cuisine-pill').forEach((p) => {
      p.classList.toggle('active', p.dataset.cuisine === 'All');
    });

    if (mapped.length > 0) {
      dom.onlineSearchStatus.textContent = `Found ${mapped.length} live items from Open Food Facts for "${query}". Click any card to inspect its macros.`;
    } else {
      dom.onlineSearchStatus.textContent = `No online macro records found for "${query}". Try creating a Custom Food instead.`;
    }
    renderCatalog();
  } catch {
    dom.onlineSearchStatus.textContent =
      'Global API is unavailable right now (offline or blocked). You can still browse all built-in local & international foods or add a Custom Food.';
  }
}

// =========================================================================
// Rendering
// =========================================================================
function renderAll() {
  dom.activeDateInput.value = state.activeDate;
  dom.dateFriendlyLabel.textContent = formatFriendlyDate(state.activeDate);

  syncWeightInput();
  syncWeightSlider();

  renderProfileResults();
  renderDashboard();
  renderInspector();
  renderCatalog();
  renderMealLog();
  renderWeeklyChart();
}

function renderProfileResults() {
  const targets = calculateUserTargets(state.profile);

  // Sync gender & goal active states
  dom.genderButtons.forEach((btn) => {
    const active = btn.dataset.gender === state.profile.gender;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-checked', String(active));
  });

  dom.goalSelectorGrid.querySelectorAll('.goal-btn').forEach((btn) => {
    const active = btn.dataset.goal === state.profile.goalId;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-checked', String(active));
  });

  // Update result box
  dom.resCalories.textContent = formatInt(targets.calories);
  if (targets.calorieDelta === 0) {
    dom.resCalDelta.textContent = 'Matches maintenance TDEE';
  } else if (targets.calorieDelta > 0) {
    dom.resCalDelta.textContent = `+${formatInt(targets.calorieDelta)} kcal surplus`;
  } else {
    dom.resCalDelta.textContent = `${formatInt(targets.calorieDelta)} kcal deficit`;
  }

  dom.resProtein.textContent = String(targets.protein);
  dom.resProteinRatio.textContent = `${targets.proteinPerKg} g / kg body wt`;
  dom.resCarbs.textContent = `${targets.carbs}g`;
  dom.resCarbsPct.textContent = `${targets.macroSplit.carbsPct}%`;
  dom.resFat.textContent = `${targets.fat}g`;
  dom.resFatPct.textContent = `${targets.macroSplit.fatPct}%`;
  dom.resFiber.textContent = `${targets.fiber}g`;
  dom.resBmi.textContent = String(targets.bmi);
  dom.resBmiCat.textContent = targets.bmiCategory.label;

  const floorNote = targets.safetyFloorApplied
    ? ' Safe minimum daily calorie floor applied.'
    : '';
  const adjNote = targets.usedAdjustedWeight
    ? ' Protein scaled using adjusted lean reference weight.'
    : '';

  dom.formulaNote.textContent = `Mifflin-St Jeor BMR ${formatInt(targets.bmr)} kcal × ${
    targets.activity.multiplier
  } = ${formatInt(targets.tdee)} kcal TDEE. Protein (${targets.macroSplit.proteinPct}% kcal) accounts for weight, gender, age (${
    state.profile.age
  }y), activity & goal.${floorNote}${adjNote}`;

  dom.topbarTargetPill.textContent = `${formatInt(targets.calories)} kcal · ${targets.protein}g P`;
}

function renderDashboard() {
  const targets = calculateUserTargets(state.profile);
  const entries = getDayEntries(state.activeDate);
  const totals = sumMacros(entries);

  // Calorie Ring
  const ratio = targets.calories > 0 ? totals.calories / targets.calories : 0;
  const clampedRatio = Math.min(1, Math.max(0, ratio));
  dom.calorieRingFill.style.strokeDashoffset = String(
    RING_CIRCUMFERENCE * (1 - clampedRatio)
  );
  const isOver = totals.calories > targets.calories;
  dom.calorieRingFill.classList.toggle('is-over', isOver);

  dom.calConsumedValue.textContent = formatInt(totals.calories);
  const diff = targets.calories - totals.calories;
  if (diff >= 0) {
    dom.calRemainingText.textContent = `${formatInt(diff)} left`;
    dom.calRemainingText.classList.remove('is-over');
  } else {
    dom.calRemainingText.textContent = `${formatInt(Math.abs(diff))} over`;
    dom.calRemainingText.classList.add('is-over');
  }

  dom.activeGoalBadge.textContent = targets.goal.label;
  dom.calTargetValue.textContent = formatInt(targets.calories);

  const genderLabel = state.profile.gender === 'female' ? 'Female' : 'Male';
  const heightLabel =
    state.profile.unitSystem === 'imperial'
      ? (() => {
          const { feet, inches } = cmToFtIn(state.profile.heightCm);
          return `${feet}'${inches}"`;
        })()
      : `${Math.round(state.profile.heightCm)} cm`;
  const weightLabel =
    state.profile.unitSystem === 'imperial'
      ? `${Math.round(kgToLbs(state.profile.weightKg))} lb`
      : `${state.profile.weightKg} kg`;

  dom.profileSummaryLine.textContent = `${genderLabel} · ${state.profile.age}y · ${heightLabel} · ${weightLabel} · ${targets.activity.shortLabel}`;
  dom.dashBmrValue.textContent = formatInt(targets.bmr);
  dom.dashTdeeValue.textContent = formatInt(targets.tdee);
  dom.dashBmiValue.textContent = String(targets.bmi);
  dom.dashWaterValue.textContent = `${targets.waterLiters} L`;
  dom.proteinRateBadge.textContent = `${targets.proteinPerKg} g/kg protein`;

  // Macro Progress Bars
  updateMacroBar(totals.protein, targets.protein, dom.protConsumed, dom.protTarget, dom.protPct, dom.protBar, 'protein');
  updateMacroBar(totals.carbs, targets.carbs, dom.carbsConsumed, dom.carbsTarget, dom.carbsPct, dom.carbsBar, 'limit');
  updateMacroBar(totals.fat, targets.fat, dom.fatConsumed, dom.fatTarget, dom.fatPct, dom.fatBar, 'limit');

  // Micros
  dom.fiberConsumed.textContent = String(totals.fiber);
  dom.fiberTarget.textContent = String(targets.fiber);
  dom.netCarbsConsumed.textContent = String(totals.netCarbs);
  dom.sugarConsumed.textContent = String(totals.sugar);
  dom.sugarLimit.textContent = String(targets.sugarLimit);
  dom.satFatConsumed.textContent = String(totals.satFat);
  dom.sodiumConsumed.textContent = formatInt(totals.sodium);
  dom.cholConsumed.textContent = formatInt(totals.cholesterol);
}

function updateMacroBar(consumed, target, valEl, targetEl, pctEl, barEl, mode) {
  const pct = target > 0 ? Math.round((consumed / target) * 100) : 0;
  valEl.textContent = String(consumed);
  targetEl.textContent = String(target);
  pctEl.textContent = `${pct}%`;
  pctEl.classList.toggle('is-hit', mode === 'protein' && pct >= 100);
  pctEl.classList.toggle('is-over', mode === 'limit' && pct > 100);
  barEl.style.width = `${Math.min(100, pct)}%`;
}

function renderInspector() {
  const food = getSelectedFood();
  const targets = calculateUserTargets(state.profile);
  const macros = calculateFoodMacros(food, state.weightGrams);

  // Badges & Header
  dom.selectedFoodScopeBadge.textContent = food.isCustom
    ? 'CUSTOM'
    : food.scope === 'local'
    ? 'LOCAL'
    : 'INTERNATIONAL';
  dom.selectedFoodScopeBadge.className = `scope-badge ${
    food.isCustom
      ? 'scope-custom'
      : food.scope === 'local'
      ? 'scope-local'
      : 'scope-international'
  }`;

  dom.selectedFoodCuisineBadge.textContent = food.cuisine;
  dom.selectedFoodCategory.textContent = food.category || '';
  dom.selectedFoodName.textContent = food.name;

  const aliasPrefix = food.localName ? `${food.localName} · ` : '';
  dom.selectedFoodLocalName.textContent = `${aliasPrefix}Per 100g: ${food.per100g.calories} kcal · ${food.per100g.protein}g P · ${food.per100g.carbs}g C · ${food.per100g.fat}g F`;

  // Scaled Calories & Macros
  dom.calcCalories.textContent = formatInt(macros.calories);
  const calDailyPct =
    targets.calories > 0 ? Math.round((macros.calories / targets.calories) * 100) : 0;
  dom.calcCalPctDaily.textContent = `${calDailyPct}% of daily goal`;

  dom.calcProtein.textContent = String(macros.protein);
  dom.calcProteinEnergyPct.textContent = `${macros.energySplit.proteinPct}% kcal`;
  const protDailyPct =
    targets.protein > 0 ? Math.round((macros.protein / targets.protein) * 100) : 0;
  dom.calcProteinDailyPct.textContent = `${protDailyPct}% of daily protein`;

  dom.calcCarbs.textContent = String(macros.carbs);
  dom.calcCarbsEnergyPct.textContent = `${macros.energySplit.carbsPct}% kcal`;
  dom.calcNetCarbsNote.textContent = `Net ${macros.netCarbs}g · Fiber ${macros.fiber}g`;

  dom.calcFat.textContent = String(macros.fat);
  dom.calcFatEnergyPct.textContent = `${macros.energySplit.fatPct}% kcal`;
  dom.calcSatFatNote.textContent = `Sat. Fat ${macros.satFat}g`;

  // Split bar
  dom.splitBarProtein.style.width = `${macros.energySplit.proteinPct}%`;
  dom.splitBarCarbs.style.width = `${macros.energySplit.carbsPct}%`;
  dom.splitBarFat.style.width = `${macros.energySplit.fatPct}%`;

  // Secondary nutrients
  dom.calcFiber.textContent = `${macros.fiber}g`;
  dom.calcSugar.textContent = `${macros.sugar}g`;
  dom.calcSodium.textContent = `${formatInt(macros.sodium)}mg`;
  dom.calcCholesterol.textContent = `${formatInt(macros.cholesterol)}mg`;

  // Quick portion presets (food-specific + standard gram weights)
  const presets = [];
  const seenGrams = new Set();
  for (const s of food.servings || []) {
    if (!seenGrams.has(s.grams)) {
      presets.push({ label: `${s.label} (${s.grams}g)`, grams: s.grams });
      seenGrams.add(s.grams);
    }
  }
  for (const g of [50, 100, 150, 200, 250]) {
    if (!seenGrams.has(g) && presets.length < 6) {
      presets.push({ label: `${g}g`, grams: g });
      seenGrams.add(g);
    }
  }

  dom.quickPortionsRow.innerHTML = presets
    .map(
      (p) => `
      <button
        type="button"
        class="portion-chip ${Math.round(state.weightGrams) === p.grams ? 'active' : ''}"
        data-grams="${p.grams}"
      >
        ${escapeHtml(p.label)}
      </button>`
    )
    .join('');

  dom.quickPortionsRow.querySelectorAll('.portion-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.weightGrams = Number(btn.dataset.grams) || 100;
      syncWeightInput();
      syncWeightSlider();
      renderInspector();
    });
  });

  // Log button text
  const mealLabel = MEAL_SLOTS.find((m) => m.id === state.selectedMeal)?.label || 'Meal';
  dom.logBtnWeight.textContent =
    state.weightUnit === 'oz'
      ? `${gramsToOz(state.weightGrams)} oz`
      : `${Math.round(state.weightGrams)}g`;
  dom.logBtnMeal.textContent = mealLabel;
}

function renderCatalog() {
  const foods = getFilteredFoods();
  dom.catalogCountBadge.textContent = `${foods.length} ${foods.length === 1 ? 'food' : 'foods'}`;

  if (foods.length === 0) {
    dom.foodCatalogList.innerHTML = `
      <div class="empty-state">
        No matching foods in this filter. Try clearing filters, clicking <strong>Global API</strong>, or creating a <strong>Custom Food</strong>.
      </div>`;
    return;
  }

  dom.foodCatalogList.innerHTML = foods
    .map((food) => {
      const isSelected = food.id === state.selectedFoodId;
      const badgeClass = food.isCustom
        ? 'scope-custom'
        : food.scope === 'local'
        ? 'scope-local'
        : 'scope-international';
      const badgeText = food.isCustom
        ? 'CUSTOM'
        : food.scope === 'local'
        ? 'LOCAL'
        : 'INTL';

      return `
        <div
          class="food-card ${isSelected ? 'selected' : ''}"
          role="option"
          tabindex="0"
          aria-selected="${isSelected}"
          data-food-id="${escapeHtml(food.id)}"
        >
          <div class="food-card-top">
            <span class="scope-badge ${badgeClass}">${badgeText}</span>
            <span class="cuisine-badge">${escapeHtml(food.cuisine)}</span>
            ${
              food.isCustom
                ? `<button type="button" class="food-card-delete" data-delete-custom="${escapeHtml(
                    food.id
                  )}" aria-label="Delete custom food ${escapeHtml(food.name)}">Remove</button>`
                : ''
            }
          </div>
          <div class="food-card-name">${escapeHtml(food.name)}</div>
          <div class="food-card-alias">${escapeHtml(food.localName || food.category || 'Per 100g')}</div>
          <div class="food-card-macros mono-num">
            <span class="food-card-kcal">${food.per100g.calories} kcal</span>
            <span>P ${food.per100g.protein}g · C ${food.per100g.carbs}g · F ${food.per100g.fat}g</span>
          </div>
        </div>`;
    })
    .join('');

  dom.foodCatalogList.querySelectorAll('.food-card').forEach((card) => {
    card.addEventListener('click', (e) => {
      const delBtn = e.target.closest('[data-delete-custom]');
      if (delBtn) {
        e.stopPropagation();
        deleteCustomFood(delBtn.dataset.deleteCustom);
        return;
      }
      selectFood(card.dataset.foodId);
    });

    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        selectFood(card.dataset.foodId);
      }
    });
  });
}

function renderMealLog() {
  const entries = getDayEntries(state.activeDate);

  dom.mealLogContainer.innerHTML = MEAL_SLOTS.map((slot) => {
    const slotItems = entries.filter((e) => e.meal === slot.id);
    const subtotals = sumMacros(slotItems);

    const itemsHtml =
      slotItems.length === 0
        ? `<div class="meal-empty-row">No foods logged for ${slot.label.toLowerCase()} yet.</div>`
        : slotItems
            .map(
              (item) => `
          <div class="log-item" data-entry-id="${escapeHtml(item.entryId)}">
            <div class="log-item-info">
              <div class="log-item-name">${escapeHtml(item.name)}</div>
              <div class="log-item-meta mono-num">
                <span>${item.macros.calories} kcal</span>
                <span>P ${item.macros.protein}g</span>
                <span>C ${item.macros.carbs}g</span>
                <span>F ${item.macros.fat}g</span>
              </div>
            </div>
            <div class="log-item-controls">
              <input
                type="number"
                class="log-weight-input"
                min="1"
                max="5000"
                value="${item.weightGrams}"
                data-edit-weight="${escapeHtml(item.entryId)}"
                aria-label="Edit weight in grams for ${escapeHtml(item.name)}"
              />
              <span class="log-weight-unit">g</span>
              <button
                type="button"
                class="log-remove-btn"
                data-remove-entry="${escapeHtml(item.entryId)}"
                aria-label="Remove ${escapeHtml(item.name)}"
                title="Remove item"
              >
                <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
                  <path d="M4 4L12 12M12 4L4 12" />
                </svg>
              </button>
            </div>
          </div>`
            )
            .join('');

    return `
      <div class="meal-group">
        <div class="meal-group-head">
          <span class="meal-group-title">${slot.label}</span>
          <span class="meal-group-totals mono-num">${subtotals.calories} kcal · ${subtotals.protein}g P</span>
        </div>
        <div class="meal-items-list">${itemsHtml}</div>
      </div>`;
  }).join('');

  // Bind inline edit & delete
  dom.mealLogContainer.querySelectorAll('[data-edit-weight]').forEach((input) => {
    input.addEventListener('change', () => {
      updateLogEntryWeight(input.dataset.editWeight, input.value);
    });
  });

  dom.mealLogContainer.querySelectorAll('[data-remove-entry]').forEach((btn) => {
    btn.addEventListener('click', () => {
      removeLogEntry(btn.dataset.removeEntry);
    });
  });
}

function renderWeeklyChart() {
  const targets = calculateUserTargets(state.profile);
  const [y, m, d] = state.activeDate.split('-').map(Number);

  const days = [];
  let sumKcal = 0;
  let loggedDays = 0;

  for (let offset = -6; offset <= 0; offset++) {
    const dt = new Date(y, m - 1, d + offset);
    const iso = toIsoDate(dt);
    const totals = sumMacros(getDayEntries(iso));
    if (totals.calories > 0) {
      sumKcal += totals.calories;
      loggedDays++;
    }
    days.push({
      iso,
      shortDay: dt.toLocaleDateString('en-US', { weekday: 'short' }),
      calories: totals.calories,
    });
  }

  const avg = loggedDays > 0 ? Math.round(sumKcal / loggedDays) : 0;
  dom.weeklyAvgLabel.textContent = `Avg: ${formatInt(avg)} kcal`;

  const maxScale = Math.max(targets.calories * 1.15, ...days.map((day) => day.calories), 1);

  dom.weeklyBarChart.innerHTML = days
    .map((day) => {
      const pct = Math.min(100, Math.round((day.calories / maxScale) * 100));
      const isOver = day.calories > targets.calories;
      const isActive = day.iso === state.activeDate;
      return `
        <div class="week-col ${isActive ? 'is-active' : ''}" data-jump-date="${day.iso}" title="${day.iso}: ${formatInt(day.calories)} kcal">
          <span class="week-kcal-tip mono-num">${day.calories > 0 ? day.calories : '–'}</span>
          <div class="week-bar-track">
            <div class="week-bar-fill ${isOver ? 'is-over' : ''}" style="height: ${pct}%"></div>
          </div>
          <span class="week-day-label">${day.shortDay}</span>
        </div>`;
    })
    .join('');

  dom.weeklyBarChart.querySelectorAll('[data-jump-date]').forEach((col) => {
    col.addEventListener('click', () => {
      state.activeDate = col.dataset.jumpDate;
      renderAll();
    });
  });
}

// =========================================================================
// Utilities
// =========================================================================
function exportBackupJson() {
  const payload = {
    app: 'MacroAtlas',
    version: 1,
    exportedAt: new Date().toISOString(),
    profile: state.profile,
    logsByDate: state.logsByDate,
    customFoods: state.customFoods,
    theme: state.theme,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `macroatlas-backup-${getTodayIso()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  showToast('Backup downloaded! Save this JSON file to transfer or restore your data.');
}

async function importBackupJson(file) {
  try {
    const text = await file.text();
    const data = JSON.parse(text);
    if (!data || typeof data !== 'object' || (!data.profile && !data.logsByDate && !data.customFoods)) {
      throw new Error('Invalid backup structure');
    }

    if (data.profile && typeof data.profile === 'object') {
      state.profile = { ...DEFAULT_PROFILE, ...data.profile };
      saveJson(STORAGE_KEYS.PROFILE, state.profile);
    }
    if (data.logsByDate && typeof data.logsByDate === 'object') {
      state.logsByDate = { ...state.logsByDate, ...data.logsByDate };
      saveJson(STORAGE_KEYS.LOGS, state.logsByDate);
    }
    if (Array.isArray(data.customFoods)) {
      const existingIds = new Set(state.customFoods.map((f) => f.id));
      const merged = [...state.customFoods];
      for (const cf of data.customFoods) {
        if (cf && cf.id && !existingIds.has(cf.id)) {
          merged.push(cf);
        }
      }
      state.customFoods = merged;
      saveJson(STORAGE_KEYS.CUSTOM_FOODS, state.customFoods);
    }
    if (data.theme === 'light' || data.theme === 'dark') {
      state.theme = data.theme;
      applyTheme(state.theme);
      saveStorage(STORAGE_KEYS.THEME, state.theme);
    }

    syncProfileInputsFromState();
    renderAll();
    showToast('Backup restored! Your profile, custom foods, and meal history are loaded.');
  } catch {
    showToast('Could not import file. Please select a valid MacroAtlas JSON backup.');
  }
}

function applyTheme(theme) {
  dom.html.setAttribute('data-theme', theme);
  const isDark = theme === 'dark';
  dom.themeIconMoon.classList.toggle('hidden', isDark);
  dom.themeIconSun.classList.toggle('hidden', !isDark);
  if (dom.themeColorMeta) {
    dom.themeColorMeta.setAttribute('content', isDark ? '#141b18' : '#0f766e');
  }
}

function showToast(message) {
  dom.toast.textContent = message;
  dom.toast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    dom.toast.classList.add('hidden');
  }, 3000);
}

function getTodayIso() {
  return toIsoDate(new Date());
}

function toIsoDate(dt) {
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatFriendlyDate(iso) {
  const today = getTodayIso();
  if (iso === today) return 'Today';
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatInt(n) {
  return Math.round(Number(n) || 0).toLocaleString('en-US');
}

function round1(n) {
  return Math.round((n + Number.EPSILON) * 10) / 10;
}

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (Array.isArray(fallback)) {
      return Array.isArray(parsed) ? parsed : fallback;
    }
    return parsed && typeof parsed === 'object' ? { ...fallback, ...parsed } : fallback;
  } catch {
    return fallback;
  }
}

function saveJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}

function loadStorage(key, fallback) {
  try {
    return localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
}

function saveStorage(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // ignore
  }
}

init();
