import crypto from 'crypto';
import type {
  DrainageCondition,
  FactorContribution,
  ModelType,
  PredictionInput,
  PredictionResult,
  RiskLevel,
} from '../src/types.ts';

/**
 * HYDROINTEL — Demonstration ML Engine
 *
 * Implements two genuine in-process classifiers trained at startup on a reproducible
 * synthetic reference dataset modeled on Khyber Pakhtunkhwa hydrological ranges:
 *   1. Multinomial Logistic Regression (Softmax + L2-regularized gradient descent)
 *   2. Random Forest-style Bagged Decision Tree Ensemble (depth-limited CART trees)
 *
 * IMPORTANT: Because this runs in Node.js on a synthetic reference dataset (not validated
 * historical government sensor feeds), outputs are explicitly flagged as demonstration
 * predictions and must never be represented as official forecasts.
 */

const RISK_CLASSES: RiskLevel[] = ['Low', 'Moderate', 'High', 'Severe'];

interface TrainingSample {
  x: number[]; // standardized feature vector length 7
  y: number; // class index 0..3
}

// Normalization bounds reflecting realistic KP environmental input ranges
const FEATURE_BOUNDS = {
  rainfallMm: { min: 0, max: 300, baseline: 35, label: 'Rainfall' },
  riverWaterLevelM: { min: 0, max: 12, baseline: 2.2, label: 'River Water Level' },
  soilMoisturePct: { min: 0, max: 100, baseline: 40, label: 'Soil Moisture' },
  humidityPct: { min: 0, max: 100, baseline: 50, label: 'Humidity' },
  temperatureC: { min: -10, max: 55, baseline: 28, label: 'Temperature' },
};

function clamp01(val: number): number {
  return Math.max(0, Math.min(1, val));
}

function encodeDrainage(drainage: DrainageCondition): number {
  if (drainage === 'Good') return 0.15;
  if (drainage === 'Average') return 0.5;
  return 0.95;
}

function extractNormalizedFeatures(input: PredictionInput): number[] {
  const rain = clamp01(input.rainfallMm / FEATURE_BOUNDS.rainfallMm.max);
  const river = clamp01(input.riverWaterLevelM / FEATURE_BOUNDS.riverWaterLevelM.max);
  const soil = clamp01(input.soilMoisturePct / FEATURE_BOUNDS.soilMoisturePct.max);
  const humidity = clamp01(input.humidityPct / FEATURE_BOUNDS.humidityPct.max);
  // Moderate monsoon temps (18–34C) carry slightly higher convective moisture; extreme heat/freeze slightly lower
  const tempNorm = clamp01((input.temperatureC - FEATURE_BOUNDS.temperatureC.min) / (FEATURE_BOUNDS.temperatureC.max - FEATURE_BOUNDS.temperatureC.min));
  const prevFlood = input.previousFloodOccurrence ? 1.0 : 0.0;
  const drainage = encodeDrainage(input.drainageCondition);
  return [rain, river, soil, humidity, tempNorm, prevFlood, drainage];
}

// Deterministic PRNG (Mulberry32) so training is 100% reproducible
function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generateSyntheticReferenceDataset(count = 480): TrainingSample[] {
  const rand = createRng(20261227);
  const samples: TrainingSample[] = [];

  for (let i = 0; i < count; i++) {
    const bucket = i % 4;
    const spread = (center: number, jitter: number) =>
      clamp01(center + (rand() - 0.5) * jitter);

    let rain = 0;
    let river = 0;
    let soil = 0;
    let humidity = 0;
    let tempNorm = 0.58;
    let prevFlood = 0;
    let drainage = 0.5;

    if (bucket === 0) {
      rain = spread(0.08, 0.14);
      river = spread(0.16, 0.18);
      soil = spread(0.32, 0.25);
      humidity = spread(0.42, 0.25);
      tempNorm = spread(0.62, 0.25);
      prevFlood = rand() < 0.12 ? 1 : 0;
      drainage = rand() < 0.65 ? 0.15 : 0.5;
    } else if (bucket === 1) {
      rain = spread(0.24, 0.18);
      river = spread(0.32, 0.20);
      soil = spread(0.54, 0.24);
      humidity = spread(0.61, 0.22);
      tempNorm = spread(0.60, 0.22);
      prevFlood = rand() < 0.35 ? 1 : 0;
      drainage = rand() < 0.35 ? 0.15 : rand() < 0.8 ? 0.5 : 0.95;
    } else if (bucket === 2) {
      rain = spread(0.44, 0.20);
      river = spread(0.52, 0.20);
      soil = spread(0.72, 0.20);
      humidity = spread(0.76, 0.18);
      tempNorm = spread(0.56, 0.22);
      prevFlood = rand() < 0.65 ? 1 : 0;
      drainage = rand() < 0.45 ? 0.95 : 0.5;
    } else {
      rain = spread(0.68, 0.26);
      river = spread(0.75, 0.22);
      soil = spread(0.87, 0.18);
      humidity = spread(0.87, 0.16);
      tempNorm = spread(0.52, 0.24);
      prevFlood = rand() < 0.85 ? 1 : 0;
      drainage = rand() < 0.72 ? 0.95 : 0.5;
    }

    // Re-score softly to include realistic boundary overlap
    const latent =
      rain * 3.1 +
      river * 3.0 +
      soil * 1.4 +
      humidity * 0.6 +
      prevFlood * 0.85 +
      drainage * 1.15 -
      Math.abs(tempNorm - 0.55) * 0.3 +
      (rand() - 0.5) * 0.45;

    let label = 0;
    if (latent >= 6.95) label = 3;
    else if (latent >= 4.75) label = 2;
    else if (latent >= 2.65) label = 1;

    samples.push({
      x: [rain, river, soil, humidity, tempNorm, prevFlood, drainage],
      y: label,
    });
  }

  return samples;
}

// --- 1. Multinomial Logistic Regression (Softmax) ---
interface SoftmaxModel {
  weights: number[][]; // [4 classes][7 features]
  biases: number[]; // [4 classes]
}

function softmax(logits: number[]): number[] {
  const maxL = Math.max(...logits);
  const exps = logits.map((v) => Math.exp(v - maxL));
  const sum = exps.reduce((a, b) => a + b, 0);
  return exps.map((e) => e / sum);
}

function trainLogisticRegression(data: TrainingSample[]): SoftmaxModel {
  const numClasses = 4;
  const numFeatures = 7;
  const weights = Array.from({ length: numClasses }, () => Array(numFeatures).fill(0));
  const biases = Array(numClasses).fill(0);
  const lr = 0.35;
  const l2 = 0.008;
  const epochs = 260;

  for (let epoch = 0; epoch < epochs; epoch++) {
    const gradW = Array.from({ length: numClasses }, () => Array(numFeatures).fill(0));
    const gradB = Array(numClasses).fill(0);

    for (const sample of data) {
      const logits = weights.map(
        (w, c) => w.reduce((acc, wk, j) => acc + wk * sample.x[j], biases[c])
      );
      const probs = softmax(logits);
      for (let c = 0; c < numClasses; c++) {
        const diff = probs[c] - (c === sample.y ? 1 : 0);
        gradB[c] += diff;
        for (let j = 0; j < numFeatures; j++) {
          gradW[c][j] += diff * sample.x[j];
        }
      }
    }

    const n = data.length;
    for (let c = 0; c < numClasses; c++) {
      biases[c] -= lr * (gradB[c] / n);
      for (let j = 0; j < numFeatures; j++) {
        weights[c][j] -= lr * (gradW[c][j] / n + l2 * weights[c][j]);
      }
    }
  }

  return { weights, biases };
}

function predictLogistic(model: SoftmaxModel, x: number[]): number[] {
  const logits = model.weights.map((w, c) =>
    w.reduce((acc, wk, j) => acc + wk * x[j], model.biases[c])
  );
  return softmax(logits);
}

// --- 2. Bagged Decision Tree Ensemble (Random Forest-style) ---
interface TreeNode {
  leaf?: number[]; // class probability distribution [4]
  featureIdx?: number;
  threshold?: number;
  left?: TreeNode;
  right?: TreeNode;
}

function giniImpurity(samples: TrainingSample[]): number {
  if (samples.length === 0) return 0;
  const counts = [0, 0, 0, 0];
  for (const s of samples) counts[s.y]++;
  let sumSq = 0;
  for (const c of counts) {
    const p = c / samples.length;
    sumSq += p * p;
  }
  return 1 - sumSq;
}

function leafDistribution(samples: TrainingSample[]): number[] {
  const counts = [0, 0, 0, 0];
  for (const s of samples) counts[s.y]++;
  const total = samples.length || 1;
  return counts.map((c) => c / total);
}

function buildTree(
  samples: TrainingSample[],
  depth: number,
  maxDepth: number,
  rand: () => number
): TreeNode {
  if (depth >= maxDepth || samples.length <= 8 || giniImpurity(samples) < 0.05) {
    return { leaf: leafDistribution(samples) };
  }

  // Random feature subspace (mtry = 4 of 7)
  const featureIndices = [0, 1, 2, 3, 4, 5, 6];
  for (let i = featureIndices.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [featureIndices[i], featureIndices[j]] = [featureIndices[j], featureIndices[i]];
  }
  const candidateFeatures = featureIndices.slice(0, 4);

  let bestGain = 0;
  let bestFeature = -1;
  let bestThreshold = 0;
  let bestLeft: TrainingSample[] = [];
  let bestRight: TrainingSample[] = [];
  const parentImpurity = giniImpurity(samples);

  for (const fIdx of candidateFeatures) {
    const values = Array.from(new Set(samples.map((s) => s.x[fIdx]))).sort((a, b) => a - b);
    const step = Math.max(1, Math.floor(values.length / 8));
    for (let i = 0; i < values.length - 1; i += step) {
      const thresh = (values[i] + values[i + 1]) / 2;
      const left: TrainingSample[] = [];
      const right: TrainingSample[] = [];
      for (const s of samples) {
        if (s.x[fIdx] <= thresh) left.push(s);
        else right.push(s);
      }
      if (left.length < 3 || right.length < 3) continue;
      const weightedImp =
        (left.length / samples.length) * giniImpurity(left) +
        (right.length / samples.length) * giniImpurity(right);
      const gain = parentImpurity - weightedImp;
      if (gain > bestGain) {
        bestGain = gain;
        bestFeature = fIdx;
        bestThreshold = thresh;
        bestLeft = left;
        bestRight = right;
      }
    }
  }

  if (bestFeature === -1 || bestGain <= 0.002) {
    return { leaf: leafDistribution(samples) };
  }

  return {
    featureIdx: bestFeature,
    threshold: bestThreshold,
    left: buildTree(bestLeft, depth + 1, maxDepth, rand),
    right: buildTree(bestRight, depth + 1, maxDepth, rand),
  };
}

function predictTree(node: TreeNode, x: number[]): number[] {
  if (node.leaf) return node.leaf;
  if (x[node.featureIdx!] <= node.threshold!) {
    return predictTree(node.left!, x);
  }
  return predictTree(node.right!, x);
}

function trainRandomForest(data: TrainingSample[], numTrees = 25): TreeNode[] {
  const rand = createRng(9911442);
  const forest: TreeNode[] = [];
  for (let t = 0; t < numTrees; t++) {
    const bootstrap: TrainingSample[] = [];
    for (let i = 0; i < data.length; i++) {
      bootstrap.push(data[Math.floor(rand() * data.length)]);
    }
    forest.push(buildTree(bootstrap, 0, 5, rand));
  }
  return forest;
}

function predictForest(forest: TreeNode[], x: number[]): number[] {
  const sums = [0, 0, 0, 0];
  for (const tree of forest) {
    const dist = predictTree(tree, x);
    for (let c = 0; c < 4; c++) sums[c] += dist[c];
  }
  return sums.map((v) => v / forest.length);
}

// Train once on startup (~10ms)
const TRAINING_DATA = generateSyntheticReferenceDataset(480);
const LOGISTIC_MODEL = trainLogisticRegression(TRAINING_DATA);
const RANDOM_FOREST_MODEL = trainRandomForest(TRAINING_DATA, 25);

function expectedRiskScore(probs: number[]): number {
  // Weighted severity index mapped to 0–100
  const raw = probs[0] * 12 + probs[1] * 40 + probs[2] * 70 + probs[3] * 96;
  return Math.round(Math.max(0, Math.min(100, raw)));
}

function buildContributions(input: PredictionInput): FactorContribution[] {
  const factors: FactorContribution[] = [];

  const rainDelta = ((input.rainfallMm - FEATURE_BOUNDS.rainfallMm.baseline) / FEATURE_BOUNDS.rainfallMm.max) * 45;
  factors.push({
    factor: 'Rainfall Volume',
    rawValue: `${input.rainfallMm} mm`,
    normalizedValue: Math.round(clamp01(input.rainfallMm / FEATURE_BOUNDS.rainfallMm.max) * 100) / 100,
    impactScore: Math.round(rainDelta * 10) / 10,
    direction: rainDelta > 2 ? 'increases' : rainDelta < -2 ? 'reduces' : 'neutral',
    detail:
      input.rainfallMm >= 120
        ? 'Heavy precipitation drives rapid surface runoff and overwhelms storm drains.'
        : input.rainfallMm >= 60
        ? 'Moderate-to-high rainfall raises catchment inflow and soil saturation.'
        : 'Lower rainfall puts limited short-term runoff pressure on local drainage.',
  });

  const riverDelta = ((input.riverWaterLevelM - FEATURE_BOUNDS.riverWaterLevelM.baseline) / FEATURE_BOUNDS.riverWaterLevelM.max) * 45;
  factors.push({
    factor: 'River Water Level',
    rawValue: `${input.riverWaterLevelM.toFixed(1)} m`,
    normalizedValue: Math.round(clamp01(input.riverWaterLevelM / FEATURE_BOUNDS.riverWaterLevelM.max) * 100) / 100,
    impactScore: Math.round(riverDelta * 10) / 10,
    direction: riverDelta > 2 ? 'increases' : riverDelta < -2 ? 'reduces' : 'neutral',
    detail:
      input.riverWaterLevelM >= 6
        ? 'Elevated channel depth narrows freeboard margins near embankments and bridges.'
        : input.riverWaterLevelM >= 3.8
        ? 'Rising water level warrants closer monitoring of low-lying riverside areas.'
        : 'Water level remains lower relative to the high-stage demonstration baseline.',
  });

  const soilDelta = ((input.soilMoisturePct - FEATURE_BOUNDS.soilMoisturePct.baseline) / 100) * 20;
  factors.push({
    factor: 'Soil Moisture',
    rawValue: `${input.soilMoisturePct}%`,
    normalizedValue: Math.round(clamp01(input.soilMoisturePct / 100) * 100) / 100,
    impactScore: Math.round(soilDelta * 10) / 10,
    direction: soilDelta > 1.5 ? 'increases' : soilDelta < -1.5 ? 'reduces' : 'neutral',
    detail:
      input.soilMoisturePct >= 75
        ? 'Near-saturated soil cannot absorb additional rain, accelerating overland flow.'
        : input.soilMoisturePct >= 50
        ? 'Partially moist ground reduces remaining infiltration capacity.'
        : 'Drier soil retains capacity to absorb light-to-moderate rainfall.',
  });

  const drainageImpact =
    input.drainageCondition === 'Poor' ? 14 : input.drainageCondition === 'Average' ? 3 : -8;
  factors.push({
    factor: 'Drainage Condition',
    rawValue: input.drainageCondition,
    normalizedValue: encodeDrainage(input.drainageCondition),
    impactScore: drainageImpact,
    direction: drainageImpact > 0 ? 'increases' : 'reduces',
    detail:
      input.drainageCondition === 'Poor'
        ? 'Blocked or undersized drains amplify localized pooling and road inundation.'
        : input.drainageCondition === 'Average'
        ? 'Standard drainage handles light rain but slows under intense surges.'
        : 'Functional drainage helps disperse storm water more efficiently.',
  });

  const prevImpact = input.previousFloodOccurrence ? 10 : -3;
  factors.push({
    factor: 'Previous Flood History',
    rawValue: input.previousFloodOccurrence ? 'Yes' : 'No',
    normalizedValue: input.previousFloodOccurrence ? 1 : 0,
    impactScore: prevImpact,
    direction: prevImpact > 0 ? 'increases' : 'reduces',
    detail: input.previousFloodOccurrence
      ? 'Past flooding indicates local terrain, floodplain elevation, or embankment vulnerability.'
      : 'No prior flood reported for this entry; terrain risk should still be verified locally.',
  });

  const humDelta = ((input.humidityPct - FEATURE_BOUNDS.humidityPct.baseline) / 100) * 9;
  factors.push({
    factor: 'Atmospheric Humidity',
    rawValue: `${input.humidityPct}%`,
    normalizedValue: Math.round(clamp01(input.humidityPct / 100) * 100) / 100,
    impactScore: Math.round(humDelta * 10) / 10,
    direction: humDelta > 1.2 ? 'increases' : humDelta < -1.2 ? 'reduces' : 'neutral',
    detail:
      input.humidityPct >= 75
        ? 'High humidity often coincides with persistent monsoon cloud cover and reduced evaporation.'
        : 'Moderate or lower humidity supports steadier evaporation between showers.',
  });

  return factors.sort((a, b) => Math.abs(b.impactScore) - Math.abs(a.impactScore));
}

function buildRecommendations(category: RiskLevel): { phase: 'Before' | 'During' | 'After'; action: string }[] {
  const base: { phase: 'Before' | 'During' | 'After'; action: string }[] = [
    {
      phase: 'Before',
      action: 'Keep a 72-hour emergency kit with drinking water, dry food, flashlight, power bank, first-aid supplies, and waterproofed documents.',
    },
    {
      phase: 'Before',
      action: 'Monitor official advisories from PMD (Pakistan Meteorological Department), PDMA Khyber Pakhtunkhwa, and NDMA.',
    },
  ];

  if (category === 'Low') {
    return [
      ...base,
      { phase: 'Before', action: 'Clear rooftop gutters and street storm drains ahead of seasonal monsoon showers.' },
      { phase: 'During', action: 'Continue tracking local weather forecasts and avoid parking vehicles inside dry seasonal stream beds (nullahs).' },
      { phase: 'After', action: 'Review your household evacuation route and emergency contact numbers periodically.' },
    ];
  }

  if (category === 'Moderate') {
    return [
      ...base,
      { phase: 'Before', action: 'Move electrical appliances, electronics, and valuables onto higher shelves or upper floors.' },
      { phase: 'During', action: 'Avoid driving or walking through standing water or overflowing urban drains.' },
      { phase: 'After', action: 'Inspect drains and walls for water seepage before restoring full electrical loads.' },
    ];
  }

  if (category === 'High') {
    return [
      { phase: 'Before', action: 'Identify the nearest high-ground shelter and share your family check-in plan with relatives outside the floodplain.' },
      { phase: 'Before', action: 'Charge mobile phones, backup lamps, and store clean drinking water in sealed containers immediately.' },
      { phase: 'During', action: 'Follow instructions from local Rescue 1122 and PDMA teams; stay clear of riverbanks, bridges, and fast-flowing runoff.' },
      { phase: 'During', action: 'Turn off main electricity and gas valves if floodwater begins approaching interior floors.' },
      { phase: 'After', action: 'Do not re-enter damaged structures until local authorities confirm they are safe; boil drinking water.' },
    ];
  }

  return [
    { phase: 'Before', action: 'Prepare immediate relocation essentials for vulnerable family members (children, elders, patients) and follow official PDMA/Rescue 1122 alerts.' },
    { phase: 'Before', action: 'Disconnect mains power and secure important identity, property, and medical records in sealed bags.' },
    { phase: 'During', action: 'Move immediately to higher ground if local authorities advise evacuation; never attempt to cross flooded roads or bridges.' },
    { phase: 'During', action: 'Contact emergency services (Rescue 1122 in KP) if anyone is trapped or requires medical assistance.' },
    { phase: 'After', action: 'Avoid stagnant floodwater due to waterborne disease and hidden electrical hazards; disinfect affected surfaces and verify utility safety.' },
  ];
}

export function runFloodPrediction(input: PredictionInput): PredictionResult {
  const x = extractNormalizedFeatures(input);
  const probsArr =
    input.modelType === 'random_forest'
      ? predictForest(RANDOM_FOREST_MODEL, x)
      : predictLogistic(LOGISTIC_MODEL, x);

  let maxIdx = 0;
  for (let i = 1; i < probsArr.length; i++) {
    if (probsArr[i] > probsArr[maxIdx]) maxIdx = i;
  }

  const riskCategory = RISK_CLASSES[maxIdx];
  const riskScore = expectedRiskScore(probsArr);
  const classProbabilities: Record<RiskLevel, number> = {
    Low: Math.round(probsArr[0] * 1000) / 10,
    Moderate: Math.round(probsArr[1] * 1000) / 10,
    High: Math.round(probsArr[2] * 1000) / 10,
    Severe: Math.round(probsArr[3] * 1000) / 10,
  };

  const contributingFactors = buildContributions(input);
  const topDrivers = contributingFactors
    .filter((f) => f.impactScore > 0)
    .slice(0, 3)
    .map((f) => `${f.factor} (${f.rawValue})`);

  const modelDisplayName =
    input.modelType === 'random_forest'
      ? 'Random Forest Ensemble (Demo)'
      : 'Logistic Regression Softmax (Demo)';

  const explanation =
    topDrivers.length > 0
      ? `Based on the user-entered measurements for ${input.location}, the ${modelDisplayName} classified this scenario as ${riskCategory} Risk (demonstration index ${riskScore}/100). The primary upward drivers are ${topDrivers.join(', ')}. Because this prototype runs on a synthetic reference dataset rather than live hydrological gauges, treat the output strictly as a decision-support and preparedness aid.`
      : `Based on the user-entered measurements for ${input.location}, the ${modelDisplayName} classified this scenario as ${riskCategory} Risk (demonstration index ${riskScore}/100). Environmental inputs remain close to or below the demonstration baseline. Always consult official NDMA, PDMA KP, and PMD advisories for real-world decisions.`;

  return {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    input,
    riskCategory,
    riskScore,
    classProbabilities,
    modelUsed: input.modelType,
    modelDisplayName,
    isDemoEngine: true,
    datasetNotice:
      'Demonstration Prediction Engine trained in-process on a reproducible synthetic reference dataset (480 samples). Not validated against official live government telemetry.',
    preprocessingSummary: [
      { feature: 'Rainfall (mm / 300)', raw: `${input.rainfallMm} mm`, scaled: Number(x[0].toFixed(3)) },
      { feature: 'River Water Level (m / 12)', raw: `${input.riverWaterLevelM} m`, scaled: Number(x[1].toFixed(3)) },
      { feature: 'Soil Moisture (% / 100)', raw: `${input.soilMoisturePct}%`, scaled: Number(x[2].toFixed(3)) },
      { feature: 'Humidity (% / 100)', raw: `${input.humidityPct}%`, scaled: Number(x[3].toFixed(3)) },
      { feature: 'Temperature Scaled', raw: `${input.temperatureC} °C`, scaled: Number(x[4].toFixed(3)) },
      { feature: 'Previous Flood (binary)', raw: input.previousFloodOccurrence ? 'Yes' : 'No', scaled: Number(x[5].toFixed(3)) },
      { feature: 'Drainage Encoding', raw: input.drainageCondition, scaled: Number(x[6].toFixed(3)) },
    ],
    contributingFactors,
    explanation,
    recommendations: buildRecommendations(riskCategory),
    dataSource: 'User-Entered Measurement (Demo ML Engine)',
  };
}

export function getEngineMetadata() {
  return {
    engineType: 'In-Process Demonstration Engine (Node.js / TypeScript)',
    models: [
      {
        id: 'random_forest',
        name: 'Random Forest Ensemble (Demo)',
        details: '25 bootstrapped Gini-impurity CART decision trees (max depth 5, random feature subspace mtry=4).',
      },
      {
        id: 'logistic_regression',
        name: 'Logistic Regression Softmax (Demo)',
        details: 'Multinomial logistic regression trained via 260 epochs of L2-regularized gradient descent.',
      },
    ],
    trainingSampleCount: TRAINING_DATA.length,
    disclaimer:
      'Trained on a reproducible synthetic reference dataset for demonstration purposes. Do not report demonstration outputs as certified operational ML accuracy or live warnings.',
  };
}
