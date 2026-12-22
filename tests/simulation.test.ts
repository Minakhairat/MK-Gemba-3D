import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BUILTIN_MISSIONS,
  createSampleMissionTemplate,
  validateCustomMission,
} from '../src/data/missions/index.ts';
import {
  buildInitialStationElements,
  computeTaktTime,
  evaluateFactorySimulation,
  isLocalOptimizationMove,
} from '../src/engine/simulation.ts';
import type { WorkElement } from '../src/types/mission.ts';

test('Registry includes all 12 playable Home Appliance operations across all 5 plants', () => {
  assert.equal(BUILTIN_MISSIONS.length, 12);
  const plantIds = new Set(BUILTIN_MISSIONS.map((m) => m.plantId));
  assert.equal(plantIds.size, 5);
});

test('Takt Time calculation matches industrial engineering formula', () => {
  assert.equal(computeTaktTime(25200, 560), 45);
  assert.equal(computeTaktTime(25200, 600), 42);
  assert.equal(computeTaktTime(25200, 630), 40);
});

/**
 * Helper: automatically simulates greedy Yamazumi rebalancing by moving movable
 * elements off the bottleneck station onto the lightest stations.
 */
function autoRebalanceForTest(elementsByStation: Record<string, WorkElement[]>, bottleneckId: string) {
  const copy: Record<string, WorkElement[]> = {};
  for (const [k, v] of Object.entries(elementsByStation)) {
    copy[k] = [...v];
  }
  const bn = copy[bottleneckId] ?? [];
  const movable = bn.filter((e) => e.movable && e.category !== 'waste');
  const otherIds = Object.keys(copy).filter((id) => id !== bottleneckId);
  if (otherIds.length === 0) return copy;

  for (const el of movable) {
    // Pick currently lightest non-bottleneck station
    otherIds.sort(
      (a, b) =>
        copy[a].reduce((s, e) => s + e.durationSec, 0) -
        copy[b].reduce((s, e) => s + e.durationSec, 0)
    );
    const dest = otherIds[0];
    copy[bottleneckId] = copy[bottleneckId].filter((e) => e.id !== el.id);
    copy[dest].push(el);
  }
  return copy;
}

test('Every single one of the 12 built-in operations fails baseline and passes after full Lean execution', () => {
  for (const mission of BUILTIN_MISSIONS) {
    const initialElements = buildInitialStationElements(mission);

    // 1. Baseline must NOT already satisfy win conditions
    const baseline = evaluateFactorySimulation({
      mission,
      stationElements: initialElements,
      clearedClutterIds: [],
      installedKaizenIds: [],
      collectedEvidenceIds: [],
      fiveWhysSolvedCount: 0,
    });
    assert.equal(
      baseline.allWinConditionsMet,
      false,
      `${mission.code} (${mission.id}) should NOT pass at baseline`
    );

    // 2. Apply full Lean intervention (5S + Evidence + 5 Whys + Yamazumi + Kaizen)
    const needsBalance = mission.objectives.some((o) => o.type === 'balance_line');
    const elementsAfter = needsBalance
      ? autoRebalanceForTest(initialElements, baseline.bottleneckStationId)
      : initialElements;

    const improved = evaluateFactorySimulation({
      mission,
      stationElements: elementsAfter,
      clearedClutterIds: mission.clutterItems.map((c) => c.id),
      installedKaizenIds: mission.winConditions.requiredKaizenActionIds,
      collectedEvidenceIds: mission.evidenceCards.map((e) => e.id),
      fiveWhysSolvedCount: mission.fiveWhys.length,
    });

    assert.ok(
      improved.bottleneckCycleTimeSec <= mission.winConditions.maxCycleTimeSec,
      `${mission.code}: expected CT <= ${mission.winConditions.maxCycleTimeSec}, got ${improved.bottleneckCycleTimeSec}`
    );
    assert.ok(
      improved.oee >= mission.winConditions.minOee,
      `${mission.code}: expected OEE >= ${mission.winConditions.minOee}, got ${improved.oee}`
    );
    assert.ok(
      improved.lineEfficiency >= mission.winConditions.minLineEfficiency,
      `${mission.code}: expected LineEff >= ${mission.winConditions.minLineEfficiency}, got ${improved.lineEfficiency}`
    );
    assert.ok(
      improved.qualityFpy >= mission.winConditions.minFirstPassYield,
      `${mission.code}: expected FPY >= ${mission.winConditions.minFirstPassYield}, got ${improved.qualityFpy}`
    );
    assert.equal(
      improved.allWinConditionsMet,
      true,
      `${mission.code} (${mission.id}) failed win condition check after full Lean execution`
    );
  }
});

test('Theory of Constraints Local Optimization Trap triggers on non-bottleneck moves', () => {
  const m2 = BUILTIN_MISSIONS[1];
  const elements = buildInitialStationElements(m2);
  const baseline = evaluateFactorySimulation({
    mission: m2,
    stationElements: elements,
    clearedClutterIds: [],
    installedKaizenIds: [],
    collectedEvidenceIds: [],
    fiveWhysSolvedCount: 0,
  });
  assert.equal(isLocalOptimizationMove(m2.stations, baseline, 'ST-M1'), true);
  assert.equal(isLocalOptimizationMove(m2.stations, baseline, 'ST-M4'), false);
});

test('Custom .gemba.json template passes validation and rejects malformed JSON', () => {
  const tpl = createSampleMissionTemplate();
  const ok = validateCustomMission(tpl);
  assert.equal(ok.valid, true);
  assert.equal(ok.mission?.isCustom, true);

  const bad = validateCustomMission({ schemaVersion: '2.0' });
  assert.equal(bad.valid, false);
});
