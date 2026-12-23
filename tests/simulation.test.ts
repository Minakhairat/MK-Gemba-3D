import assert from 'node:assert/strict';
import test from 'node:test';
import { CHAPTERS } from '../src/data/chapters.ts';
import { LEAN_SYSTEMS } from '../src/data/leanSystems.ts';
import { UPGRADES } from '../src/data/upgrades.ts';
import {
  calculateStarRating,
  computeShiftTelemetry,
  createStationsForChapter,
  EMPTY_UPGRADES,
  getEffectiveDefectChance,
  getEffectiveSpeedMultiplier,
  getUnitProfitMultiplier,
} from '../src/engine/tycoonSim.ts';

test('All 12 chapters, 9 Lean upgrades, and 10 Lean Passport systems are properly configured', () => {
  assert.equal(CHAPTERS.length, 12);
  assert.equal(UPGRADES.length, 9);
  assert.equal(LEAN_SYSTEMS.length, 10);
  const chapterIds = new Set(CHAPTERS.map((c) => c.id));
  for (const sys of LEAN_SYSTEMS) {
    assert.ok(chapterIds.has(sys.practiceChapterId), `Missing practice chapter for ${sys.id}`);
  }
  for (let i = 0; i < CHAPTERS.length; i++) {
    assert.equal(CHAPTERS[i].number, i + 1);
    assert.ok(CHAPTERS[i].durationSec >= 60);
    assert.ok(CHAPTERS[i].orderTargetUnits >= 10);
  }
});

test('Lean upgrades visibly accelerate speed, raise profit margin, and cut defect rates', () => {
  const baseSpeed = getEffectiveSpeedMultiplier(EMPTY_UPGRADES, 0);
  const messySpeed = getEffectiveSpeedMultiplier(EMPTY_UPGRADES, 3);
  assert.ok(messySpeed < baseSpeed, 'Floor 5S clutter must slow down production');

  const upgraded = {
    ...EMPTY_UPGRADES,
    speed_boost_1: 2,
    shadow_board_5s: 1,
    kanban_supermarket: 1,
    spc_six_sigma: 1,
  };
  assert.ok(getEffectiveSpeedMultiplier(upgraded, 0) > baseSpeed * 1.6);
  assert.equal(getUnitProfitMultiplier(upgraded), 1.5);
  assert.ok(getEffectiveDefectChance(0.32, upgraded) < 0.1);
});

test('Unlocking Microwave Line expands factory from 3 stations to 6 dual-line stations', () => {
  const ch1 = CHAPTERS[0];
  const singleLine = createStationsForChapter(ch1, EMPTY_UPGRADES);
  assert.equal(singleLine.length, 3);

  const dualLine = createStationsForChapter(ch1, {
    ...EMPTY_UPGRADES,
    unlock_microwave_line: 1,
  });
  assert.equal(dualLine.length, 6);
});

test('Shift telemetry accurately computes Takt Time, OEE, and Star ratings', () => {
  const ch1 = CHAPTERS[0];
  const stations = createStationsForChapter(ch1, {
    ...EMPTY_UPGRADES,
    speed_boost_1: 2,
    shadow_board_5s: 1,
  });
  const tel = computeShiftTelemetry({
    chapter: ch1,
    stations,
    upgrades: { ...EMPTY_UPGRADES, speed_boost_1: 2, shadow_board_5s: 1 },
    activeHazardCount: 0,
    goodShipped: 10,
    defectsShipped: 0,
    jammedSecondsTotal: 2,
    elapsedSec: 50,
  });

  assert.equal(tel.taktTimeSec, 7.5);
  assert.ok(tel.oee > 0.85);
  assert.equal(tel.qualityFpy, 1);
  assert.equal(
    calculateStarRating({
      shipped: 10,
      target: 10,
      defectsShipped: 0,
      timeRemainingSec: 25,
      durationSec: 75,
    }),
    3
  );
  assert.equal(
    calculateStarRating({
      shipped: 8,
      target: 10,
      defectsShipped: 0,
      timeRemainingSec: 0,
      durationSec: 75,
    }),
    0
  );
});
