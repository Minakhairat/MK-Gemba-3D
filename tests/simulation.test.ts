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

test('Takt Time calculation matches industrial engineering formula', () => {
  assert.equal(computeTaktTime(25200, 560), 45);
  assert.equal(computeTaktTime(28800, 600), 48);
});

test('Mission 01 (Desert Cooler 5S) fails baseline and passes after 5S + Shadow Board', () => {
  const m1 = BUILTIN_MISSIONS[0];
  const elements = buildInitialStationElements(m1);

  const baseline = evaluateFactorySimulation({
    mission: m1,
    stationElements: elements,
    clearedClutterIds: [],
    installedKaizenIds: [],
    collectedEvidenceIds: [],
    fiveWhysSolvedCount: 0,
  });

  assert.equal(baseline.bottleneckStationId, 'ST-C2');
  assert.ok(baseline.bottleneckCycleTimeSec > baseline.taktTimeSec);
  assert.equal(baseline.allWinConditionsMet, false);

  const improved = evaluateFactorySimulation({
    mission: m1,
    stationElements: elements,
    clearedClutterIds: m1.clutterItems.map((c) => c.id),
    installedKaizenIds: ['install_shadow_board_c2'],
    collectedEvidenceIds: ['ev_oil_leak_c2'],
    fiveWhysSolvedCount: 0,
  });

  assert.ok(improved.bottleneckCycleTimeSec <= 45, `Expected CT <= 45, got ${improved.bottleneckCycleTimeSec}`);
  assert.ok(improved.oee >= 0.78, `Expected OEE >= 0.78, got ${improved.oee}`);
  assert.equal(improved.allWinConditionsMet, true);
  assert.ok(improved.leadTimeDays < baseline.leadTimeDays);
});

test('Mission 02 (Microwave Bottleneck) detects Local Optimization Trap and passes after Yamazumi + 5 Whys + Poka-Yoke', () => {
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

  assert.equal(baseline.bottleneckStationId, 'ST-M4');
  assert.equal(baseline.bottleneckCycleTimeSec, 68);
  assert.equal(isLocalOptimizationMove(m2.stations, baseline, 'ST-M1'), true);
  assert.equal(isLocalOptimizationMove(m2.stations, baseline, 'ST-M4'), false);

  // Rebalance 2 elements off ST-M4 (m4_e3 -> ST-M3, m4_e4 -> ST-M5)
  const rebalanced = {
    ...elements,
    'ST-M4': elements['ST-M4'].filter((e) => e.id !== 'm4_e3' && e.id !== 'm4_e4'),
    'ST-M3': [...elements['ST-M3'], elements['ST-M4'].find((e) => e.id === 'm4_e3')!],
    'ST-M5': [...elements['ST-M5'], elements['ST-M4'].find((e) => e.id === 'm4_e4')!],
  };

  const improved = evaluateFactorySimulation({
    mission: m2,
    stationElements: rebalanced,
    clearedClutterIds: [],
    installedKaizenIds: ['install_poka_yoke_m4'],
    collectedEvidenceIds: ['ev_m4_interview', 'ev_m4_gasket_bin', 'ev_m4_maint_log'],
    fiveWhysSolvedCount: 3,
  });

  assert.ok(improved.bottleneckCycleTimeSec <= 45, `Expected CT <= 45, got ${improved.bottleneckCycleTimeSec}`);
  assert.ok(improved.qualityFpy >= 0.96, `Expected FPY >= 0.96, got ${improved.qualityFpy}`);
  assert.equal(improved.allWinConditionsMet, true);
});

test('Custom .gemba.json template passes validation and rejects malformed JSON', () => {
  const tpl = createSampleMissionTemplate();
  const ok = validateCustomMission(tpl);
  assert.equal(ok.valid, true);
  assert.equal(ok.mission?.isCustom, true);

  const bad = validateCustomMission({ schemaVersion: '2.0' });
  assert.equal(bad.valid, false);
});
