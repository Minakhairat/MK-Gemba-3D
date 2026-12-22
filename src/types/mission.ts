export type Language = 'ar' | 'en';

export type LocalizedText = {
  ar: string;
  en: string;
};

export type PlantId =
  | 'desert_cooler_plant'
  | 'microwave_plant'
  | 'mixed_model_plant'
  | 'warehouse_mrp_hub'
  | 'crisis_six_sigma_lab';

export type ApplianceType = 'desert_cooler' | 'microwave' | 'mixed';

export type TacticalToolId =
  | 'laser_scanner'
  | 'ar_spaghetti'
  | 'stopwatch'
  | 'red_tag_5s'
  | 'kaizen_build';

export type CompetencyKey =
  | 'lean'
  | 'flow_toc'
  | 'root_cause'
  | 'six_sigma'
  | 'mrp_planning';

export interface WorkElement {
  id: string;
  label: LocalizedText;
  durationSec: number;
  category: 'va' | 'nva_necessary' | 'waste';
  movable: boolean;
  /** Optional prerequisite tool/action before this waste element can be eliminated */
  eliminatedByActionId?: string;
}

export interface StationConfig {
  id: string;
  code: string;
  name: LocalizedText;
  line: 'cooler' | 'microwave';
  position: [number, number, number];
  /** Operator position relative to factory floor */
  operatorPosition: [number, number, number];
  operatorName: LocalizedText;
  elements: WorkElement[];
  baseDefectRate: number; // 0..1
  baseAvailability: number; // 0..1
  wipBefore: number;
  isPrimaryBottleneck?: boolean;
  hasAndonAlert?: boolean;
  /** Can install Poka-Yoke or Shadow Board here */
  kaizenSlot?: {
    actionId: string;
    type:
      | 'shadow_board'
      | 'poka_yoke'
      | 'smed_cart'
      | 'kanban_rack'
      | 'heijunka_board'
      | 'spc_gauge';
    label: LocalizedText;
    description: LocalizedText;
    costEgp: number;
    timeReductionSec: number;
    defectReduction: number; // e.g., 0.08 reduces 8% defect rate
    availabilityBoost?: number;
    requiresRootCause?: boolean;
  };
}

export interface ClutterItemConfig {
  id: string;
  kind: 'excess_wip' | 'unlabeled_crates' | 'broken_pallet' | 'oil_leak';
  label: LocalizedText;
  wasteType: LocalizedText;
  position: [number, number, number];
  size: [number, number, number];
  /** Time saved on nearby station when cleared (seconds) */
  motionSavingSec: number;
  targetStationId: string;
  /** Optional evidence unlocked when inspected/cleaned (e.g. Shine reveals oil leak) */
  unlocksEvidenceId?: string;
}

export interface EvidenceCard {
  id: string;
  code: string;
  title: LocalizedText;
  sourceLabel: LocalizedText;
  summary: LocalizedText;
  metricBadge: LocalizedText;
  sourceType: 'operator' | 'defect_bin' | 'maintenance_log' | 'oil_leak';
  /** 3D interactive point if inspectable directly on the floor */
  worldPosition?: [number, number, number];
}

export interface DialogueOption {
  id: string;
  text: LocalizedText;
  style: 'lean_respect' | 'blame' | 'neutral';
  trustDelta: number;
  reply: LocalizedText;
  unlocksEvidenceId?: string;
}

export interface OperatorInterviewConfig {
  stationId: string;
  operatorName: LocalizedText;
  role: LocalizedText;
  openingLine: LocalizedText;
  initialTrust: number; // 0..100
  options: DialogueOption[];
}

export interface FiveWhysStep {
  level: 1 | 2 | 3 | 4 | 5;
  prompt: LocalizedText;
  requiredEvidenceId?: string;
  choices: {
    id: string;
    text: LocalizedText;
    isCorrect: boolean;
    feedback: LocalizedText;
  }[];
}

export interface MissionObjective {
  id: string;
  title: LocalizedText;
  hint: LocalizedText;
  type:
    | 'scan_station'
    | 'toggle_ar_spaghetti'
    | 'measure_stopwatch'
    | 'clear_all_5s'
    | 'collect_evidence'
    | 'solve_5whys'
    | 'balance_line'
    | 'install_kaizen';
  targetId?: string;
  targetCount?: number;
}

export interface RadioMessage {
  id: string;
  sender: LocalizedText;
  text: LocalizedText;
  trigger: 'deploy' | 'bottleneck_found' | '5s_done' | 'root_cause_done' | 'kaizen_installed' | 'local_opt_trap';
}

/**
 * Extensible `.gemba.json` Mission Package Schema.
 * New missions (Mission 03 .. Mission 100+) can be authored as pure JSON
 * and imported directly in MK Gemba 3D with zero engine code changes.
 */
export interface MissionSchema {
  schemaVersion: '1.0';
  id: string;
  order: number;
  code: string;
  plantId: PlantId;
  appliance: ApplianceType;
  difficulty: 'cadet' | 'engineer' | 'master';
  estimatedMinutes: number;
  title: LocalizedText;
  classification: LocalizedText;
  briefingSummary: LocalizedText;
  principles: string[];
  competencyRewards: Partial<Record<CompetencyKey, number>>;
  shiftConfig: {
    availableSeconds: number;
    customerDemandUnits: number;
    budgetEgp: number;
    redTagAmmo: number;
    baselineLeadTimeDays: number;
  };
  playerSpawn: {
    position: [number, number, number];
    yawRad: number;
  };
  spaghettiPaths: {
    id: string;
    label: LocalizedText;
    points: [number, number, number][];
    color: 'crimson' | 'amber';
  }[];
  stations: StationConfig[];
  clutterItems: ClutterItemConfig[];
  evidenceCards: EvidenceCard[];
  interviews: OperatorInterviewConfig[];
  fiveWhys: FiveWhysStep[];
  objectives: MissionObjective[];
  radioComms: RadioMessage[];
  winConditions: {
    maxCycleTimeSec: number; // Must be <= Takt Time
    minOee: number; // 0..1
    minLineEfficiency: number; // 0..1
    minFirstPassYield: number; // 0..1
    require5sCleared: boolean;
    requireRootCauseSolved: boolean;
    requiredKaizenActionIds: string[];
  };
  debriefLesson: LocalizedText;
  isCustom?: boolean;
}

export interface PlantDefinition {
  id: PlantId;
  code: string;
  name: LocalizedText;
  subtitle: LocalizedText;
  plannedMissionCount: number;
  accentColor: string;
  roadmapPreview: LocalizedText[];
}
