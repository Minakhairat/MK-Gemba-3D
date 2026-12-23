export type Language = 'ar' | 'en';

export interface LocalizedText {
  ar: string;
  en: string;
}

export type ApplianceKind = 'cooler' | 'microwave';

export type LeanSystemId =
  | 'five_s_wastes'
  | 'takt_flow'
  | 'toc_yamazumi'
  | 'jidoka_andon'
  | 'poka_yoke'
  | 'smed'
  | 'tpm'
  | 'kanban_pull'
  | 'five_whys_rc'
  | 'six_sigma_spc';

export interface LeanSystemDefinition {
  id: LeanSystemId;
  code: string;
  name: LocalizedText;
  simpleSummary: LocalizedText;
  engineeringFormula: string;
  applianceExample: LocalizedText;
  howToApplyInGame: LocalizedText;
  practiceChapterId: string;
}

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
  prop3d:
    | 'shadow_board'
    | 'kanban_rack'
    | 'poka_yoke'
    | 'smed_cart'
    | 'heijunka_board'
    | 'spc_gauge'
    | 'microwave_line'
    | 'worker_boost'
    | 'turbo';
}

export interface ChapterDefinition {
  id: string;
  number: number;
  code: string;
  title: LocalizedText;
  tagline: LocalizedText;
  applianceMode: 'cooler' | 'microwave' | 'mixed';
  durationSec: number;
  orderTargetUnits: number;
  unitPriceEgp: number;
  startingCashBonusEgp: number;
  jamIntervalSec: number;
  defectChance: number;
  clutterIntervalSec: number;
  hasSmedSwitchAtProgress?: number;
  featuredPrinciple: LocalizedText;
  ahaInsight: LocalizedText;
  recommendedUpgrade?: LeanUpgradeId;
  isEndless?: boolean;
}

export interface LiveStation {
  id: string;
  code: string;
  line: ApplianceKind;
  slotIndex: number;
  name: LocalizedText;
  position: [number, number, number];
  baseProcessSec: number;
  speedLevel: number;
  progress: number;
  queueCount: number;
  jammed: boolean;
  jamTimer: number;
  isBottleneck: boolean;
}

export interface MovingProduct {
  id: string;
  kind: ApplianceKind;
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

export interface PendingBuildPad {
  id: string;
  upgradeId: LeanUpgradeId;
  label: LocalizedText;
  position: [number, number, number];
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
    }
  | {
      type: 'yamazumi_balance';
      taktSec: number;
    }
  | {
      type: 'kanban_tuner';
      idealCards: number;
    }
  | {
      type: 'five_whys_detective';
      appliance: ApplianceKind;
    }
  | {
      type: 'spc_outlier';
      targetOutliers: number;
    };

export interface ShiftTelemetry {
  taktTimeSec: number;
  effectiveCycleSec: number;
  oee: number;
  availability: number;
  performance: number;
  qualityFpy: number;
  wipTotal: number;
  leadTimeSec: number;
}
