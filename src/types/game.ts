export type Language = 'ar' | 'en';

export interface LocalizedText {
  ar: string;
  en: string;
}

export type ApplianceKind = 'cooler' | 'microwave';

export type LeanUpgradeId =
  | 'speed_boost_1'
  | 'shadow_board_5s'
  | 'kanban_supermarket'
  | 'poka_yoke_sensor'
  | 'smed_quick_clamp'
  | 'heijunka_leveler'
  | 'spc_six_sigma'
  | 'unlock_microwave_line'
  | 'extra_worker_team';

export interface UpgradeDefinition {
  id: LeanUpgradeId;
  code: string;
  icon: 'zap' | 'shield' | 'layers' | 'wrench' | 'boxes' | 'activity' | 'users' | 'cpu' | 'sparkles';
  costEgp: number;
  maxLevel: number;
  name: LocalizedText;
  funBenefit: LocalizedText;
  leanPrinciple: LocalizedText;
  /** Physical 3D prop spawned in factory when purchased */
  prop3d: 'shadow_board' | 'kanban_rack' | 'poka_yoke' | 'smed_cart' | 'heijunka_board' | 'spc_gauge' | 'microwave_line' | 'worker_boost' | 'turbo';
}

export interface ChapterDefinition {
  id: string;
  number: number;
  code: string;
  title: LocalizedText;
  tagline: LocalizedText;
  applianceMode: 'cooler' | 'microwave' | 'mixed';
  durationSec: number; // Fast, thrilling 75s - 135s shifts!
  orderTargetUnits: number;
  unitPriceEgp: number;
  startingCashBonusEgp: number;
  /** Crisis frequencies (seconds between spawns) */
  jamIntervalSec: number;
  defectChance: number; // 0..1 chance a produced unit is visibly defective (glowing red)
  clutterIntervalSec: number;
  hasSmedSwitchAtProgress?: number; // e.g., 0.5 triggers a mid-shift SMED Pit-Stop Mini-Game!
  featuredPrinciple: LocalizedText;
  ahaInsight: LocalizedText;
  recommendedUpgrade?: LeanUpgradeId;
  isEndless?: boolean;
}

export interface LiveStation {
  id: string;
  code: string;
  line: ApplianceKind;
  slotIndex: number; // 0, 1, 2 along line
  name: LocalizedText;
  position: [number, number, number];
  baseProcessSec: number;
  speedLevel: number; // 1..4
  progress: number; // 0..1 current unit processing
  queueCount: number; // WIP waiting before this station
  jammed: boolean;
  jamTimer: number;
  /** High-level bottleneck indicator */
  isBottleneck: boolean;
}

export interface MovingProduct {
  id: string;
  kind: ApplianceKind;
  /** Progress from 0 (start of belt) to 1 (reaches delivery truck) */
  progress: number;
  isDefective: boolean;
  intercepted: boolean;
  speed: number;
}

export interface FloorHazard {
  id: string;
  kind: 'clutter' | 'oil_leak';
  position: [number, number, number];
  stationId: string;
  spawnedAt: number;
}

export interface FloatingFeedback {
  id: string;
  text: string;
  tone: 'cash' | 'combo' | 'warn' | 'lean';
  xPct: number;
  yPct: number;
  createdAt: number;
}

export type ActiveMiniGame =
  | {
      type: 'repair_timing';
      stationId: string;
      stationCode: string;
      difficulty: number;
    }
  | {
      type: 'smed_pitstop';
      totalBolts: number;
      timeLimitSec: number;
    };

export interface ShiftTelemetry {
  taktTimeSec: number;
  effectiveCycleSec: number;
  oee: number; // 0..1
  availability: number;
  performance: number;
  qualityFpy: number;
  wipTotal: number;
  leadTimeSec: number;
}
