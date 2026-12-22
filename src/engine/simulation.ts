import type { MissionSchema, StationConfig, WorkElement } from '../types/mission';

export interface SimulationStateInput {
  mission: MissionSchema;
  /** Map of stationId -> active WorkElement list (allows Yamazumi drag/reassignment) */
  stationElements: Record<string, WorkElement[]>;
  clearedClutterIds: string[];
  installedKaizenIds: string[];
  collectedEvidenceIds: string[];
  fiveWhysSolvedCount: number;
}

export interface StationMetrics {
  stationId: string;
  code: string;
  vaSec: number;
  nvaSec: number;
  wasteSec: number;
  clutterPenaltySec: number;
  cycleTimeSec: number;
  utilization: number;
  defectRate: number;
  availability: number;
  wip: number;
  isBottleneck: boolean;
  exceedsTakt: boolean;
}

export interface FactoryMetrics {
  taktTimeSec: number;
  bottleneckStationId: string;
  bottleneckCycleTimeSec: number;
  totalWorkContentSec: number;
  totalVaSec: number;
  lineEfficiency: number; // 0..1
  availability: number; // 0..1
  performance: number; // 0..1
  qualityFpy: number; // 0..1
  oee: number; // 0..1
  throughputPerShift: number;
  demandUnits: number;
  totalWip: number;
  leadTimeDays: number; // Little's Law derived
  remainingBudgetEgp: number;
  spentBudgetEgp: number;
  stations: StationMetrics[];
  allWinConditionsMet: boolean;
  grade: 'S' | 'A' | 'B' | 'C';
  sqdcp: {
    safety: 'green' | 'amber' | 'red';
    quality: 'green' | 'amber' | 'red';
    delivery: 'green' | 'amber' | 'red';
    cost: 'green' | 'amber' | 'red';
    people: 'green' | 'amber' | 'red';
  };
}

export function computeTaktTime(availableSeconds: number, customerDemandUnits: number): number {
  if (customerDemandUnits <= 0) return 60;
  return Number((availableSeconds / customerDemandUnits).toFixed(1));
}

export function buildInitialStationElements(mission: MissionSchema): Record<string, WorkElement[]> {
  const map: Record<string, WorkElement[]> = {};
  for (const st of mission.stations) {
    map[st.id] = st.elements.map((el) => ({ ...el }));
  }
  return map;
}

/**
 * Computes real-time Lean & Discrete-Event factory KPIs from the current player state.
 * Enforces Theory of Constraints (throughput is governed strictly by the Bottleneck CT)
 * and Little's Law (Lead Time scales with WIP / Throughput).
 */
export function evaluateFactorySimulation(input: SimulationStateInput): FactoryMetrics {
  const {
    mission,
    stationElements,
    clearedClutterIds,
    installedKaizenIds,
    fiveWhysSolvedCount,
  } = input;

  const clearedSet = new Set(clearedClutterIds);
  const kaizenSet = new Set(installedKaizenIds);
  const taktTimeSec = computeTaktTime(
    mission.shiftConfig.availableSeconds,
    mission.shiftConfig.customerDemandUnits
  );

  // Calculate remaining motion penalty from uncleared 5S clutter per station
  const clutterPenaltyByStation: Record<string, number> = {};
  const clutterWipByStation: Record<string, number> = {};
  let hasUncleanedOilLeak = false;

  for (const item of mission.clutterItems) {
    if (!clearedSet.has(item.id)) {
      clutterPenaltyByStation[item.targetStationId] =
        (clutterPenaltyByStation[item.targetStationId] ?? 0) + item.motionSavingSec;
      if (item.kind === 'excess_wip') {
        clutterWipByStation[item.targetStationId] =
          (clutterWipByStation[item.targetStationId] ?? 0) + 6;
      }
      if (item.kind === 'oil_leak') {
        hasUncleanedOilLeak = true;
      }
    }
  }

  let spentBudgetEgp = 0;
  const rawStations: Omit<StationMetrics, 'isBottleneck' | 'utilization'>[] = [];

  for (const st of mission.stations) {
    const els = stationElements[st.id] ?? st.elements;
    const kaizenInstalled = st.kaizenSlot ? kaizenSet.has(st.kaizenSlot.actionId) : false;
    if (kaizenInstalled && st.kaizenSlot) {
      spentBudgetEgp += st.kaizenSlot.costEgp;
    }

    let vaSec = 0;
    let nvaSec = 0;
    let wasteSec = 0;

    for (const el of els) {
      if (el.eliminatedByActionId && kaizenSet.has(el.eliminatedByActionId)) {
        continue;
      }
      if (el.category === 'va') vaSec += el.durationSec;
      else if (el.category === 'nva_necessary') nvaSec += el.durationSec;
      else wasteSec += el.durationSec;
    }

    const clutterPenaltySec = clutterPenaltyByStation[st.id] ?? 0;
    const cycleTimeSec = Math.max(8, vaSec + nvaSec + wasteSec + clutterPenaltySec);

    const defectReduction = kaizenInstalled && st.kaizenSlot ? st.kaizenSlot.defectReduction : 0;
    const defectRate = Math.max(0.004, st.baseDefectRate - defectReduction);

    const availBoost = kaizenInstalled && st.kaizenSlot ? (st.kaizenSlot.availabilityBoost ?? 0) : 0;
    const oilPenalty = hasUncleanedOilLeak && st.isPrimaryBottleneck ? 0.06 : 0;
    const availability = Math.min(0.98, Math.max(0.55, st.baseAvailability + availBoost - oilPenalty));

    // WIP drops naturally once cycle time falls below Takt & excess clutter is cleared
    const overloadRatio = Math.max(0, (cycleTimeSec - taktTimeSec) / taktTimeSec);
    const dynamicWip =
      Math.max(1, Math.round(st.wipBefore * (cycleTimeSec <= taktTimeSec ? 0.28 : 0.65 + overloadRatio))) +
      (clutterWipByStation[st.id] ?? 0);

    rawStations.push({
      stationId: st.id,
      code: st.code,
      vaSec,
      nvaSec,
      wasteSec,
      clutterPenaltySec,
      cycleTimeSec,
      defectRate,
      availability,
      wip: dynamicWip,
      exceedsTakt: cycleTimeSec > taktTimeSec,
    });
  }

  // Bottleneck identification (Theory of Constraints)
  let bottleneck = rawStations[0];
  for (const s of rawStations) {
    if (s.cycleTimeSec > bottleneck.cycleTimeSec) {
      bottleneck = s;
    }
  }

  const stations: StationMetrics[] = rawStations.map((s) => ({
    ...s,
    isBottleneck: s.stationId === bottleneck.stationId,
    utilization: Number((s.cycleTimeSec / bottleneck.cycleTimeSec).toFixed(3)),
  }));

  const totalWorkContentSec = stations.reduce((acc, s) => acc + s.cycleTimeSec, 0);
  const totalVaSec = stations.reduce((acc, s) => acc + s.vaSec, 0);
  const lineEfficiency =
    stations.length > 0
      ? Number((totalWorkContentSec / (stations.length * bottleneck.cycleTimeSec)).toFixed(3))
      : 0;

  // Compound First Pass Yield (FPY) across all stations in series
  const qualityFpy = Number(
    stations.reduce((acc, s) => acc * (1 - s.defectRate), 1).toFixed(4)
  );

  // Availability governed by bottleneck & minimum line uptime
  const avgAvailability =
    stations.reduce((acc, s) => acc + s.availability, 0) / Math.max(1, stations.length);
  const availability = Number(((bottleneck.availability * 0.65 + avgAvailability * 0.35)).toFixed(3));

  // Performance relative to Takt Time
  const performance = Number(Math.min(1.0, taktTimeSec / bottleneck.cycleTimeSec).toFixed(3));

  // OEE = Availability × Performance × Quality
  const oee = Number((availability * performance * qualityFpy).toFixed(3));

  // Throughput per shift (good units)
  const effectiveAvailableSec = mission.shiftConfig.availableSeconds * availability;
  const rawUnits = Math.floor(effectiveAvailableSec / bottleneck.cycleTimeSec);
  const throughputPerShift = Math.round(rawUnits * qualityFpy);

  const totalWip = stations.reduce((acc, s) => acc + s.wip, 0);

  // Little's Law: Lead Time scales proportionally with WIP / Throughput relative to baseline
  const baselineThroughputRatio = Math.max(0.35, throughputPerShift / mission.shiftConfig.customerDemandUnits);
  const baselineWipSum = mission.stations.reduce((acc, s) => acc + s.wipBefore, 0) || 20;
  const wipRatio = totalWip / baselineWipSum;
  const leadTimeDays = Number(
    Math.max(0.6, mission.shiftConfig.baselineLeadTimeDays * wipRatio / baselineThroughputRatio).toFixed(1)
  );

  const remainingBudgetEgp = mission.shiftConfig.budgetEgp - spentBudgetEgp;

  // Evaluate Win Conditions
  const wc = mission.winConditions;
  const all5sDone =
    !wc.require5sCleared || clearedClutterIds.length >= mission.clutterItems.length;
  const rootCauseDone =
    !wc.requireRootCauseSolved ||
    mission.fiveWhys.length === 0 ||
    fiveWhysSolvedCount >= mission.fiveWhys.length;
  const allKaizenDone = wc.requiredKaizenActionIds.every((id) => kaizenSet.has(id));

  const allWinConditionsMet =
    bottleneck.cycleTimeSec <= wc.maxCycleTimeSec &&
    oee >= wc.minOee &&
    lineEfficiency >= wc.minLineEfficiency &&
    qualityFpy >= wc.minFirstPassYield &&
    all5sDone &&
    rootCauseDone &&
    allKaizenDone;

  let grade: 'S' | 'A' | 'B' | 'C' = 'C';
  if (allWinConditionsMet && oee >= 0.84 && lineEfficiency >= 0.86) grade = 'S';
  else if (allWinConditionsMet) grade = 'A';
  else if (bottleneck.cycleTimeSec <= taktTimeSec + 6 || oee >= 0.7) grade = 'B';

  const sqdcp = {
    safety: hasUncleanedOilLeak ? 'red' : clearedClutterIds.length >= mission.clutterItems.length ? 'green' : 'amber',
    quality: qualityFpy >= 0.96 ? 'green' : qualityFpy >= 0.9 ? 'amber' : 'red',
    delivery: bottleneck.cycleTimeSec <= taktTimeSec ? 'green' : bottleneck.cycleTimeSec <= taktTimeSec + 10 ? 'amber' : 'red',
    cost: remainingBudgetEgp >= 0 && totalWip <= 18 ? 'green' : remainingBudgetEgp >= 0 ? 'amber' : 'red',
    people: lineEfficiency >= 0.82 ? 'green' : lineEfficiency >= 0.7 ? 'amber' : 'red',
  } as const;

  return {
    taktTimeSec,
    bottleneckStationId: bottleneck.stationId,
    bottleneckCycleTimeSec: bottleneck.cycleTimeSec,
    totalWorkContentSec,
    totalVaSec,
    lineEfficiency,
    availability,
    performance,
    qualityFpy,
    oee,
    throughputPerShift,
    demandUnits: mission.shiftConfig.customerDemandUnits,
    totalWip,
    leadTimeDays,
    remainingBudgetEgp,
    spentBudgetEgp,
    stations,
    allWinConditionsMet,
    grade,
    sqdcp,
  };
}

/**
 * Checks whether moving a work element out of `fromStationId` triggers the
 * Theory of Constraints "Local Optimization Trap" (optimizing a non-bottleneck).
 */
export function isLocalOptimizationMove(
  stations: StationConfig[],
  currentMetrics: FactoryMetrics,
  fromStationId: string
): boolean {
  if (stations.length < 2) return false;
  return (
    fromStationId !== currentMetrics.bottleneckStationId &&
    currentMetrics.bottleneckCycleTimeSec > currentMetrics.taktTimeSec
  );
}
