import type {
  ChapterDefinition,
  LeanUpgradeId,
  LiveStation,
  ShiftTelemetry,
} from '../types/game';

export type UpgradeLevels = Record<LeanUpgradeId, number>;

export const EMPTY_UPGRADES: UpgradeLevels = {
  speed_boost_1: 0,
  shadow_board_5s: 0,
  kanban_supermarket: 0,
  poka_yoke_sensor: 0,
  smed_quick_clamp: 0,
  heijunka_leveler: 0,
  spc_six_sigma: 0,
  unlock_microwave_line: 0,
  extra_worker_team: 0,
};

export function createStationsForChapter(
  chapter: ChapterDefinition,
  upgrades: UpgradeLevels
): LiveStation[] {
  const speedLvl = 1 + (upgrades.speed_boost_1 ?? 0);
  const dualLine =
    chapter.applianceMode === 'mixed' || (upgrades.unlock_microwave_line ?? 0) > 0;

  const coolerStations: LiveStation[] = [
    {
      id: 'C1',
      code: 'C1',
      line: 'cooler',
      slotIndex: 0,
      name: { ar: 'تجهيز الخزان', en: 'Tank Prep' },
      position: [-4.6, 0, -5.5],
      baseProcessSec: 3.8,
      speedLevel: speedLvl,
      progress: 0.2,
      queueCount: 1,
      jammed: false,
      jamTimer: 0,
      isBottleneck: false,
    },
    {
      id: 'C2',
      code: 'C2',
      line: 'cooler',
      slotIndex: 1,
      name: { ar: 'الموتور والمروحة', en: 'Motor & Fan' },
      position: [-4.6, 0, 0],
      baseProcessSec: 5.2, // Natural bottleneck!
      speedLevel: speedLvl,
      progress: 0.5,
      queueCount: 3,
      jammed: false,
      jamTimer: 0,
      isBottleneck: true,
    },
    {
      id: 'C3',
      code: 'C3',
      line: 'cooler',
      slotIndex: 2,
      name: { ar: 'الألواح والاختبار', en: 'Pads & Test' },
      position: [-4.6, 0, 5.5],
      baseProcessSec: 4.1,
      speedLevel: speedLvl,
      progress: 0.1,
      queueCount: 1,
      jammed: false,
      jamTimer: 0,
      isBottleneck: false,
    },
  ];

  const microwaveStations: LiveStation[] = [
    {
      id: 'M1',
      code: 'M1',
      line: 'microwave',
      slotIndex: 0,
      name: { ar: 'تجويف الصاج', en: 'Cavity Press' },
      position: [4.6, 0, -5.5],
      baseProcessSec: 4.0,
      speedLevel: speedLvl,
      progress: 0.3,
      queueCount: 1,
      jammed: false,
      jamTimer: 0,
      isBottleneck: false,
    },
    {
      id: 'M2',
      code: 'M2',
      line: 'microwave',
      slotIndex: 1,
      name: { ar: 'الماجنترون والباب', en: 'Magnetron & Door' },
      position: [4.6, 0, 0],
      baseProcessSec: 5.5, // Natural bottleneck!
      speedLevel: speedLvl,
      progress: 0.4,
      queueCount: 3,
      jammed: false,
      jamTimer: 0,
      isBottleneck: true,
    },
    {
      id: 'M3',
      code: 'M3',
      line: 'microwave',
      slotIndex: 2,
      name: { ar: 'فحص السلامة', en: 'Hi-Pot Safety' },
      position: [4.6, 0, 5.5],
      baseProcessSec: 4.2,
      speedLevel: speedLvl,
      progress: 0.1,
      queueCount: 1,
      jammed: false,
      jamTimer: 0,
      isBottleneck: false,
    },
  ];

  if (dualLine) return [...coolerStations, ...microwaveStations];
  if (chapter.applianceMode === 'microwave') return microwaveStations;
  return coolerStations;
}

export function getEffectiveSpeedMultiplier(
  upgrades: UpgradeLevels,
  activeHazardCount: number
): number {
  const turbo = 1 + (upgrades.speed_boost_1 ?? 0) * 0.25;
  const fiveS = (upgrades.shadow_board_5s ?? 0) > 0 ? 1.18 : 1.0;
  const crew = 1 + (upgrades.extra_worker_team ?? 0) * 0.14;
  const hazardDrag = Math.max(0.45, 1 - activeHazardCount * 0.16);
  return turbo * fiveS * crew * hazardDrag;
}

export function getUnitProfitMultiplier(upgrades: UpgradeLevels): number {
  let mult = 1.0;
  if ((upgrades.kanban_supermarket ?? 0) > 0) mult += 0.2;
  if ((upgrades.spc_six_sigma ?? 0) > 0) mult += 0.3;
  return Number(mult.toFixed(2));
}

export function getEffectiveDefectChance(
  baseChance: number,
  upgrades: UpgradeLevels
): number {
  let chance = baseChance;
  if ((upgrades.spc_six_sigma ?? 0) > 0) chance *= 0.25;
  return Math.max(0.02, Math.min(0.65, chance));
}

export function computeShiftTelemetry(params: {
  chapter: ChapterDefinition;
  stations: LiveStation[];
  upgrades: UpgradeLevels;
  activeHazardCount: number;
  goodShipped: number;
  defectsShipped: number;
  jammedSecondsTotal: number;
  elapsedSec: number;
}): ShiftTelemetry {
  const {
    chapter,
    stations,
    upgrades,
    activeHazardCount,
    goodShipped,
    defectsShipped,
    jammedSecondsTotal,
    elapsedSec,
  } = params;

  const taktTimeSec = Number((chapter.durationSec / Math.max(1, chapter.orderTargetUnits)).toFixed(1));
  const speedMult = getEffectiveSpeedMultiplier(upgrades, activeHazardCount);
  const linesCount = stations.some((s) => s.line === 'cooler') && stations.some((s) => s.line === 'microwave') ? 2 : 1;

  const slowestStationBase = Math.max(...stations.map((s) => s.baseProcessSec), 3.5);
  const effectiveCycleSec = Number((slowestStationBase / (speedMult * linesCount)).toFixed(1));

  const denomTime = Math.max(10, elapsedSec);
  const availability = Number(Math.max(0.45, Math.min(0.99, 1 - jammedSecondsTotal / (denomTime * Math.max(1, stations.length * 0.6)))).toFixed(3));
  const performance = Number(Math.min(1.0, taktTimeSec / Math.max(1.2, effectiveCycleSec)).toFixed(3));
  const totalOut = goodShipped + defectsShipped;
  const qualityFpy = totalOut > 0 ? Number((goodShipped / totalOut).toFixed(3)) : 0.98;
  const oee = Number((availability * performance * qualityFpy).toFixed(3));

  const wipTotal = stations.reduce((acc, s) => acc + s.queueCount, 0);
  const throughputPerSec = 1 / Math.max(1, effectiveCycleSec);
  const leadTimeSec = Number((wipTotal / throughputPerSec).toFixed(1));

  return {
    taktTimeSec,
    effectiveCycleSec,
    oee,
    availability,
    performance,
    qualityFpy,
    wipTotal,
    leadTimeSec,
  };
}

export function calculateStarRating(params: {
  shipped: number;
  target: number;
  defectsShipped: number;
  timeRemainingSec: number;
  durationSec: number;
}): 0 | 1 | 2 | 3 {
  const { shipped, target, defectsShipped, timeRemainingSec, durationSec } = params;
  if (shipped < target) return 0;
  if (defectsShipped === 0 && timeRemainingSec >= durationSec * 0.15) return 3;
  if (defectsShipped <= 1) return 2;
  return 1;
}
