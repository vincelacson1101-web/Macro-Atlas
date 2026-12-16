/**
 * MacroAtlas Nutrition Science Engine
 * - Mifflin-St Jeor BMR calculation
 * - TDEE based on activity multiplier
 * - Goal-adjusted daily calories with evidence-based safety floors
 * - Weight, gender, age, and goal-aware protein targets (with BMI adjustment for obesity)
 * - Carbohydrate, fat, fiber, sodium, and hydration targets
 * - Food weight scaling & macro energy split calculations
 */

export const ACTIVITY_LEVELS = [
  {
    id: 'sedentary',
    label: 'Sedentary',
    shortLabel: 'Sedentary',
    multiplier: 1.2,
    description: 'Desk job, little to no structured exercise',
    proteinBonus: 0.0,
  },
  {
    id: 'light',
    label: 'Lightly Active',
    shortLabel: 'Light (1-3d)',
    multiplier: 1.375,
    description: 'Light exercise or sports 1–3 days/week',
    proteinBonus: 0.1,
  },
  {
    id: 'moderate',
    label: 'Moderately Active',
    shortLabel: 'Moderate (3-5d)',
    multiplier: 1.55,
    description: 'Moderate training 3–5 days/week',
    proteinBonus: 0.2,
  },
  {
    id: 'active',
    label: 'Very Active',
    shortLabel: 'Very Active (6-7d)',
    multiplier: 1.725,
    description: 'Hard training or physical job 6–7 days/week',
    proteinBonus: 0.3,
  },
  {
    id: 'athlete',
    label: 'Extra Active / Athlete',
    shortLabel: 'Athlete',
    multiplier: 1.9,
    description: 'Twice-daily training or intense physical labor',
    proteinBonus: 0.4,
  },
];

export const FITNESS_GOALS = [
  {
    id: 'cut',
    label: 'Fat Loss (Cut)',
    shortLabel: 'Cut',
    calorieDelta: -500,
    caloriePct: -0.2,
    baseProteinPerKg: 1.9,
    fatPct: 0.25,
    description: 'Deficit for steady fat loss with high protein to preserve lean mass',
  },
  {
    id: 'mild_cut',
    label: 'Mild Fat Loss',
    shortLabel: 'Mild Cut',
    calorieDelta: -300,
    caloriePct: -0.12,
    baseProteinPerKg: 1.8,
    fatPct: 0.26,
    description: 'Gentle deficit for sustainable recomposition',
  },
  {
    id: 'maintain',
    label: 'Maintain Weight',
    shortLabel: 'Maintain',
    calorieDelta: 0,
    caloriePct: 0,
    baseProteinPerKg: 1.5,
    fatPct: 0.28,
    description: 'Match energy expenditure with balanced daily macros',
  },
  {
    id: 'lean_bulk',
    label: 'Lean Muscle Gain',
    shortLabel: 'Lean Bulk',
    calorieDelta: 250,
    caloriePct: 0.1,
    baseProteinPerKg: 1.75,
    fatPct: 0.25,
    description: 'Controlled surplus to build muscle with minimal fat gain',
  },
  {
    id: 'bulk',
    label: 'Muscle Bulk',
    shortLabel: 'Bulk',
    calorieDelta: 450,
    caloriePct: 0.18,
    baseProteinPerKg: 1.85,
    fatPct: 0.25,
    description: 'Higher caloric surplus for strength & mass gain',
  },
];

export const DEFAULT_PROFILE = {
  gender: 'male', // 'male' | 'female'
  age: 26,
  heightCm: 172,
  weightKg: 70,
  activityId: 'moderate',
  goalId: 'maintain',
  unitSystem: 'metric', // 'metric' | 'imperial'
};

/**
 * Compute personalized daily calories, protein, carbs, fat, fiber, BMI, and water targets.
 */
export function calculateUserTargets(profile) {
  const gender = profile.gender === 'female' ? 'female' : 'male';
  const age = clampNumber(Number(profile.age) || 26, 13, 100);
  const heightCm = clampNumber(Number(profile.heightCm) || 170, 100, 240);
  const weightKg = clampNumber(Number(profile.weightKg) || 70, 30, 250);

  const activity =
    ACTIVITY_LEVELS.find((a) => a.id === profile.activityId) || ACTIVITY_LEVELS[2];
  const goal =
    FITNESS_GOALS.find((g) => g.id === profile.goalId) || FITNESS_GOALS[2];

  // 1. Mifflin-St Jeor BMR
  const bmrRaw =
    gender === 'male'
      ? 10 * weightKg + 6.25 * heightCm - 5 * age + 5
      : 10 * weightKg + 6.25 * heightCm - 5 * age - 161;
  const bmr = Math.max(900, Math.round(bmrRaw));

  // 2. TDEE
  const tdee = Math.round(bmr * activity.multiplier);

  // 3. Goal-adjusted Target Calories
  // Blend percentage and fixed delta so smaller/larger bodies stay proportional
  let targetCalories = tdee;
  if (goal.id === 'cut') {
    targetCalories = Math.round(tdee - Math.min(550, Math.max(350, tdee * 0.2)));
  } else if (goal.id === 'mild_cut') {
    targetCalories = Math.round(tdee - Math.min(350, Math.max(200, tdee * 0.12)));
  } else if (goal.id === 'lean_bulk') {
    targetCalories = Math.round(tdee + Math.min(300, Math.max(200, tdee * 0.1)));
  } else if (goal.id === 'bulk') {
    targetCalories = Math.round(tdee + Math.min(500, Math.max(350, tdee * 0.18)));
  }

  // Clinical minimum calorie safety floor
  const minSafeCalories = gender === 'female' ? 1200 : 1500;
  const safetyFloorApplied = targetCalories < minSafeCalories;
  targetCalories = Math.max(minSafeCalories, targetCalories);

  // 4. BMI & Reference Weight for Protein Calculation
  const heightM = heightCm / 100;
  const bmi = Number((weightKg / (heightM * heightM)).toFixed(1));
  const bmiCategory = getBmiCategory(bmi);

  // If BMI > 30, use Adjusted Body Weight (based on Devine ideal weight) so protein isn't overstated
  const heightInches = heightCm / 2.54;
  const inchesOver5Ft = Math.max(0, heightInches - 60);
  const idealWeightKg =
    gender === 'male' ? 50 + 2.3 * inchesOver5Ft : 45.5 + 2.3 * inchesOver5Ft;
  const effectiveWeightKg =
    bmi > 30 ? idealWeightKg + 0.4 * (weightKg - idealWeightKg) : weightKg;

  // 5. Evidence-based Protein Target (depends on weight, gender, age, activity, goal)
  // - Slight gender lean-mass adjustment (-0.08 g/kg for female average body composition difference)
  // - Older adults (50+) benefit from +0.15 g/kg to counter age-related anabolic resistance
  // - Teens/young adults under 20 get +0.05 g/kg for growth
  let proteinPerKg = goal.baseProteinPerKg + activity.proteinBonus;
  if (gender === 'female') {
    proteinPerKg -= 0.08;
  }
  if (age >= 60) {
    proteinPerKg += 0.2;
  } else if (age >= 50) {
    proteinPerKg += 0.12;
  } else if (age < 20) {
    proteinPerKg += 0.05;
  }
  proteinPerKg = clampNumber(Number(proteinPerKg.toFixed(2)), 1.1, 2.35);

  let proteinGrams = Math.round(effectiveWeightKg * proteinPerKg);
  // Ensure protein stays within healthy 15%–40% of total daily calories
  const maxProteinGrams = Math.round((targetCalories * 0.4) / 4);
  const minProteinGrams = Math.round((targetCalories * 0.15) / 4);
  proteinGrams = clampNumber(proteinGrams, minProteinGrams, maxProteinGrams);

  const proteinCalories = proteinGrams * 4;

  // 6. Fat Target (~25–28% of calories, minimum 0.6 g/kg for hormone health)
  const fatFromPct = Math.round((targetCalories * goal.fatPct) / 9);
  const minFatGrams = Math.round(effectiveWeightKg * 0.6);
  const fatGrams = Math.max(minFatGrams, fatFromPct);
  const fatCalories = fatGrams * 9;

  // 7. Carbohydrate Target (remaining calories)
  const remainingCalories = Math.max(200, targetCalories - proteinCalories - fatCalories);
  const carbsGrams = Math.round(remainingCalories / 4);

  // 8. Fiber, Sodium, Sugar & Water Targets
  // IOM fiber guideline: 14g per 1000 kcal
  const fiberGrams = Math.max(22, Math.round((targetCalories / 1000) * 14));
  const sugarLimitGrams = Math.round((targetCalories * 0.1) / 4); // WHO <10% free sugars
  const sodiumLimitMg = 2300; // AHA/WHO daily upper guideline
  // Hydration: ~35 ml per kg + activity boost
  const waterLiters = Number(
    (
      (weightKg * 0.033) +
      (activity.multiplier > 1.375 ? (activity.multiplier - 1.2) * 1.1 : 0)
    ).toFixed(1)
  );

  // Macro percentages of total calories
  const totalMacroCals = proteinGrams * 4 + carbsGrams * 4 + fatGrams * 9;
  const macroSplit = {
    proteinPct: Math.round(((proteinGrams * 4) / totalMacroCals) * 100),
    carbsPct: Math.round(((carbsGrams * 4) / totalMacroCals) * 100),
    fatPct: Math.round(((fatGrams * 9) / totalMacroCals) * 100),
  };
  // Normalize rounding so percentages sum to 100
  const pctDiff = 100 - (macroSplit.proteinPct + macroSplit.carbsPct + macroSplit.fatPct);
  macroSplit.carbsPct += pctDiff;

  return {
    bmr,
    tdee,
    calories: targetCalories,
    calorieDelta: targetCalories - tdee,
    safetyFloorApplied,
    protein: proteinGrams,
    proteinPerKg: Number((proteinGrams / weightKg).toFixed(2)),
    carbs: carbsGrams,
    fat: fatGrams,
    fiber: fiberGrams,
    sugarLimit: sugarLimitGrams,
    sodiumLimit: sodiumLimitMg,
    waterLiters,
    bmi,
    bmiCategory,
    macroSplit,
    activity,
    goal,
    usedAdjustedWeight: bmi > 30,
  };
}

/**
 * Scale a food's per-100g macros to any weight in grams.
 */
export function calculateFoodMacros(food, weightGrams) {
  const grams = Math.max(0, Number(weightGrams) || 0);
  const ratio = grams / 100;

  const calories = round1(food.per100g.calories * ratio);
  const protein = round1(food.per100g.protein * ratio);
  const carbs = round1(food.per100g.carbs * ratio);
  const fat = round1(food.per100g.fat * ratio);
  const fiber = round1((food.per100g.fiber || 0) * ratio);
  const sugar = round1((food.per100g.sugar || 0) * ratio);
  const satFat = round1((food.per100g.satFat || 0) * ratio);
  const sodium = Math.round((food.per100g.sodium || 0) * ratio);
  const cholesterol = Math.round((food.per100g.cholesterol || 0) * ratio);
  const netCarbs = round1(Math.max(0, carbs - fiber));

  // Caloric macro breakdown (Atwater factors: 4 / 4 / 9)
  const pCals = protein * 4;
  const cCals = carbs * 4;
  const fCals = fat * 9;
  const sumCals = pCals + cCals + fCals;

  let proteinPct = 0;
  let carbsPct = 0;
  let fatPct = 0;

  if (sumCals > 0) {
    proteinPct = Math.round((pCals / sumCals) * 100);
    carbsPct = Math.round((cCals / sumCals) * 100);
    fatPct = Math.max(0, 100 - proteinPct - carbsPct);
  }

  return {
    grams: round1(grams),
    calories: Math.round(calories),
    caloriesExact: calories,
    protein,
    carbs,
    fat,
    fiber,
    sugar,
    netCarbs,
    satFat,
    sodium,
    cholesterol,
    energySplit: {
      proteinPct,
      carbsPct,
      fatPct,
    },
  };
}

export function sumMacros(entries) {
  const totals = {
    calories: 0,
    protein: 0,
    carbs: 0,
    fat: 0,
    fiber: 0,
    sugar: 0,
    netCarbs: 0,
    satFat: 0,
    sodium: 0,
    cholesterol: 0,
    grams: 0,
  };

  for (const item of entries) {
    totals.calories += item.macros.calories;
    totals.protein += item.macros.protein;
    totals.carbs += item.macros.carbs;
    totals.fat += item.macros.fat;
    totals.fiber += item.macros.fiber;
    totals.sugar += item.macros.sugar;
    totals.netCarbs += item.macros.netCarbs;
    totals.satFat += item.macros.satFat;
    totals.sodium += item.macros.sodium;
    totals.cholesterol += item.macros.cholesterol;
    totals.grams += item.weightGrams;
  }

  return {
    calories: Math.round(totals.calories),
    protein: round1(totals.protein),
    carbs: round1(totals.carbs),
    fat: round1(totals.fat),
    fiber: round1(totals.fiber),
    sugar: round1(totals.sugar),
    netCarbs: round1(totals.netCarbs),
    satFat: round1(totals.satFat),
    sodium: Math.round(totals.sodium),
    cholesterol: Math.round(totals.cholesterol),
    grams: Math.round(totals.grams),
  };
}

export function getBmiCategory(bmi) {
  if (bmi < 18.5) return { label: 'Underweight', tone: 'info' };
  if (bmi < 25) return { label: 'Healthy', tone: 'good' };
  if (bmi < 30) return { label: 'Overweight', tone: 'warn' };
  return { label: 'Obese', tone: 'alert' };
}

export function cmToFtIn(cm) {
  const totalInches = cm / 2.54;
  const feet = Math.floor(totalInches / 12);
  const inches = Math.round(totalInches - feet * 12);
  if (inches === 12) return { feet: feet + 1, inches: 0 };
  return { feet, inches };
}

export function ftInToCm(feet, inches) {
  return Math.round(((Number(feet) || 0) * 12 + (Number(inches) || 0)) * 2.54);
}

export function kgToLbs(kg) {
  return round1(kg * 2.20462);
}

export function lbsToKg(lbs) {
  return round1((Number(lbs) || 0) / 2.20462);
}

export function ozToGrams(oz) {
  return round1((Number(oz) || 0) * 28.3495);
}

export function gramsToOz(g) {
  return round1((Number(g) || 0) / 28.3495);
}

function round1(val) {
  return Math.round((val + Number.EPSILON) * 10) / 10;
}

function clampNumber(val, min, max) {
  return Math.min(max, Math.max(min, val));
}
