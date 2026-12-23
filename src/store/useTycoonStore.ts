import { create } from 'zustand';
import { CHAPTERS } from '../data/chapters';
import { UPGRADES } from '../data/upgrades';
import { arcadeAudio } from '../engine/audio';
import {
  calculateStarRating,
  computeShiftTelemetry,
  createStationsForChapter,
  EMPTY_UPGRADES,
  getEffectiveDefectChance,
  getEffectiveSpeedMultiplier,
  getUnitProfitMultiplier,
  type UpgradeLevels,
} from '../engine/tycoonSim';
import type {
  ActiveMiniGame,
  ChapterDefinition,
  FloatingFeedback,
  FloorHazard,
  Language,
  LeanUpgradeId,
  LiveStation,
  MovingProduct,
  ShiftTelemetry,
} from '../types/game';

const STORAGE_KEY = 'mk_gemba_tycoon_v1';

interface PersistedSave {
  cash: number;
  upgrades: UpgradeLevels;
  chapterStars: Record<string, number>;
  language: Language;
  totalUnitsShipped: number;
}

function loadSave(): PersistedSave {
  const fallback: PersistedSave = {
    cash: 2600,
    upgrades: { ...EMPTY_UPGRADES },
    chapterStars: {},
    language: 'ar',
    totalUnitsShipped: 0,
  };
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const p = JSON.parse(raw) as Partial<PersistedSave>;
    return {
      cash: typeof p.cash === 'number' ? p.cash : fallback.cash,
      upgrades: { ...EMPTY_UPGRADES, ...(p.upgrades ?? {}) },
      chapterStars: p.chapterStars ?? {},
      language: p.language === 'en' ? 'en' : 'ar',
      totalUnitsShipped: typeof p.totalUnitsShipped === 'number' ? p.totalUnitsShipped : 0,
    };
  } catch {
    return fallback;
  }
}

function persistSave(s: PersistedSave) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {
    // Ignore quota errors
  }
}

function applyDocLang(lang: Language) {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
}

const initialSave = loadSave();
applyDocLang(initialSave.language);

export type CameraMode = 'orbit' | 'gemba_fp';

export interface TycoonStoreState {
  screen: 'menu' | 'playing';
  language: Language;
  muted: boolean;
  cameraMode: CameraMode;
  proModeOpen: boolean;
  shopOpen: boolean;

  // Persistent Tycoon Empire State
  cash: number;
  upgrades: UpgradeLevels;
  chapterStars: Record<string, number>;
  totalUnitsShipped: number;
  customChapters: ChapterDefinition[];

  // Live Shift Runtime
  activeChapterId: string;
  shiftPhase: 'ready' | 'running' | 'paused' | 'victory' | 'timeup';
  timeRemainingSec: number;
  elapsedSec: number;
  shippedGoodUnits: number;
  defectsShipped: number;
  defectsIntercepted: number;
  hazardsCleared: number;
  jamsRepaired: number;
  shiftCashEarned: number;
  combo: number;
  maxCombo: number;
  jammedSecondsTotal: number;
  smedTriggeredThisShift: boolean;
  fineFlashTs: number;

  stations: LiveStation[];
  products: MovingProduct[];
  hazards: FloorHazard[];
  popups: FloatingFeedback[];
  activeMiniGame: ActiveMiniGame | null;
  telemetry: ShiftTelemetry;

  // Internal spawn timers
  nextJamTimer: number;
  nextHazardTimer: number;

  // Actions
  toggleLanguage: () => void;
  toggleMute: () => void;
  toggleCameraMode: () => void;
  setProModeOpen: (open: boolean) => void;
  setShopOpen: (open: boolean) => void;
  startChapter: (chapterId: string) => void;
  goToMenu: () => void;
  buyUpgrade: (upgradeId: LeanUpgradeId) => boolean;
  resetProgress: () => void;
  importCustomChapter: (raw: unknown) => { ok: boolean; error?: string };

  // Real-time game loop & player arcade interactions
  tickShift: (dt: number) => void;
  tapStation: (stationId: string) => void;
  tapProduct: (productId: string) => void;
  tapHazard: (hazardId: string) => void;
  completeRepairMiniGame: (perfect: boolean) => void;
  completeSmedMiniGame: (secondsSaved: number) => void;
  boostStationTap: (stationId: string) => void;
}

function getAllChapters(customs: ChapterDefinition[]): ChapterDefinition[] {
  return [...CHAPTERS, ...customs];
}

const firstChapter = CHAPTERS[0];
const initialStations = createStationsForChapter(firstChapter, initialSave.upgrades);

let uidCounter = 1;
const uid = (prefix: string) => `${prefix}_${Date.now()}_${uidCounter++}`;

export const useTycoonStore = create<TycoonStoreState>((set, get) => {
  const pushPopup = (text: string, tone: FloatingFeedback['tone'], xPct?: number, yPct?: number) => {
    const item: FloatingFeedback = {
      id: uid('pop'),
      text,
      tone,
      xPct: xPct ?? 36 + Math.random() * 28,
      yPct: yPct ?? 26 + Math.random() * 24,
      createdAt: Date.now(),
    };
    set((s) => ({
      popups: [...s.popups.slice(-7), item],
    }));
  };

  const saveNow = () => {
    const s = get();
    persistSave({
      cash: s.cash,
      upgrades: s.upgrades,
      chapterStars: s.chapterStars,
      language: s.language,
      totalUnitsShipped: s.totalUnitsShipped,
    });
  };

  const getActiveChapter = (): ChapterDefinition => {
    const s = get();
    return getAllChapters(s.customChapters).find((c) => c.id === s.activeChapterId) ?? CHAPTERS[0];
  };

  return {
    screen: 'menu',
    language: initialSave.language,
    muted: false,
    cameraMode: 'orbit',
    proModeOpen: false,
    shopOpen: false,

    cash: initialSave.cash,
    upgrades: initialSave.upgrades,
    chapterStars: initialSave.chapterStars,
    totalUnitsShipped: initialSave.totalUnitsShipped,
    customChapters: [],

    activeChapterId: firstChapter.id,
    shiftPhase: 'ready',
    timeRemainingSec: firstChapter.durationSec,
    elapsedSec: 0,
    shippedGoodUnits: 0,
    defectsShipped: 0,
    defectsIntercepted: 0,
    hazardsCleared: 0,
    jamsRepaired: 0,
    shiftCashEarned: 0,
    combo: 1,
    maxCombo: 1,
    jammedSecondsTotal: 0,
    smedTriggeredThisShift: false,
    fineFlashTs: 0,

    stations: initialStations,
    products: [],
    hazards: [],
    popups: [],
    activeMiniGame: null,
    telemetry: computeShiftTelemetry({
      chapter: firstChapter,
      stations: initialStations,
      upgrades: initialSave.upgrades,
      activeHazardCount: 0,
      goodShipped: 0,
      defectsShipped: 0,
      jammedSecondsTotal: 0,
      elapsedSec: 1,
    }),
    nextJamTimer: 9,
    nextHazardTimer: 8,

    toggleLanguage: () => {
      const next: Language = get().language === 'ar' ? 'en' : 'ar';
      applyDocLang(next);
      set({ language: next });
      saveNow();
    },

    toggleMute: () => {
      const next = !get().muted;
      arcadeAudio.muted = next;
      set({ muted: next });
    },

    toggleCameraMode: () => {
      arcadeAudio.playClick();
      set((s) => ({ cameraMode: s.cameraMode === 'orbit' ? 'gemba_fp' : 'orbit' }));
    },

    setProModeOpen: (open) => {
      arcadeAudio.playClick();
      set({ proModeOpen: open });
    },

    setShopOpen: (open) => {
      arcadeAudio.playClick();
      set({ shopOpen: open });
    },

    startChapter: (chapterId) => {
      const all = getAllChapters(get().customChapters);
      const ch = all.find((c) => c.id === chapterId) ?? CHAPTERS[0];
      const stations = createStationsForChapter(ch, get().upgrades);
      arcadeAudio.playClick();

      // Pre-seed 1 visible hazard on 5S-heavy chapters so action starts in the first 3 seconds!
      const startHazards: FloorHazard[] =
        ch.clutterIntervalSec <= 14
          ? [
              {
                id: uid('haz'),
                kind: 'clutter',
                position: [-1.6, 0, 1.2],
                stationId: stations[0].id,
                spawnedAt: Date.now(),
              },
            ]
          : [];

      set({
        screen: 'playing',
        activeChapterId: ch.id,
        shiftPhase: 'running',
        shopOpen: false,
        activeMiniGame: null,
        timeRemainingSec: ch.durationSec,
        elapsedSec: 0,
        shippedGoodUnits: 0,
        defectsShipped: 0,
        defectsIntercepted: 0,
        hazardsCleared: 0,
        jamsRepaired: 0,
        shiftCashEarned: 0,
        combo: 1,
        maxCombo: 1,
        jammedSecondsTotal: 0,
        smedTriggeredThisShift: false,
        stations,
        products: [],
        hazards: startHazards,
        popups: [],
        nextJamTimer: Math.max(6, ch.jamIntervalSec * 0.55),
        nextHazardTimer: Math.max(5, ch.clutterIntervalSec * 0.55),
        telemetry: computeShiftTelemetry({
          chapter: ch,
          stations,
          upgrades: get().upgrades,
          activeHazardCount: startHazards.length,
          goodShipped: 0,
          defectsShipped: 0,
          jammedSecondsTotal: 0,
          elapsedSec: 1,
        }),
      });
    },

    goToMenu: () => {
      arcadeAudio.playClick();
      set({ screen: 'menu', shopOpen: false, activeMiniGame: null, shiftPhase: 'ready' });
    },

    buyUpgrade: (upgradeId) => {
      const def = UPGRADES.find((u) => u.id === upgradeId);
      if (!def) return false;
      const curLvl = get().upgrades[upgradeId] ?? 0;
      if (curLvl >= def.maxLevel) return false;
      const price = Math.round(def.costEgp * Math.pow(1.45, curLvl));
      if (get().cash < price) {
        arcadeAudio.playFinePenalty();
        return false;
      }

      const nextUpgrades: UpgradeLevels = { ...get().upgrades, [upgradeId]: curLvl + 1 };
      const ch = getActiveChapter();
      const nextStations =
        get().screen === 'playing'
          ? createStationsForChapter(ch, nextUpgrades).map((ns) => {
              const old = get().stations.find((os) => os.id === ns.id);
              return old ? { ...ns, progress: old.progress, queueCount: old.queueCount, jammed: old.jammed } : ns;
            })
          : get().stations;

      arcadeAudio.playUpgradeBuy();
      set((s) => ({
        cash: s.cash - price,
        upgrades: nextUpgrades,
        stations: nextStations,
      }));
      saveNow();
      pushPopup(
        get().language === 'ar' ? `ترقية! ${def.code} ✓` : `UPGRADED! ${def.code} ✓`,
        'lean',
        50,
        24
      );
      return true;
    },

    resetProgress: () => {
      set({
        cash: 2600,
        upgrades: { ...EMPTY_UPGRADES },
        chapterStars: {},
        totalUnitsShipped: 0,
      });
      saveNow();
    },

    importCustomChapter: (raw) => {
      if (!raw || typeof raw !== 'object') return { ok: false, error: 'Invalid JSON object' };
      const obj = raw as Partial<ChapterDefinition>;
      if (!obj.id || !obj.title || typeof obj.orderTargetUnits !== 'number' || typeof obj.durationSec !== 'number') {
        return { ok: false, error: 'Missing required fields (id, title, orderTargetUnits, durationSec)' };
      }
      const normalized: ChapterDefinition = {
        id: obj.id,
        number: obj.number ?? 13 + get().customChapters.length,
        code: obj.code ?? `CUSTOM-${get().customChapters.length + 1}`,
        title: obj.title,
        tagline: obj.tagline ?? { ar: 'فصل مخصص من استيراد .JSON', en: 'Custom imported .JSON chapter' },
        applianceMode: obj.applianceMode ?? 'mixed',
        durationSec: Math.max(40, obj.durationSec),
        orderTargetUnits: Math.max(5, obj.orderTargetUnits),
        unitPriceEgp: obj.unitPriceEgp ?? 600,
        startingCashBonusEgp: obj.startingCashBonusEgp ?? 1000,
        jamIntervalSec: obj.jamIntervalSec ?? 14,
        defectChance: obj.defectChance ?? 0.2,
        clutterIntervalSec: obj.clutterIntervalSec ?? 15,
        featuredPrinciple: obj.featuredPrinciple ?? { ar: 'مهمة مخصصة', en: 'Custom Challenge' },
        ahaInsight: obj.ahaInsight ?? { ar: 'أحسنت في إنهاء التحدي المخصص!', en: 'Great work completing the custom scenario!' },
      };
      set((s) => ({
        customChapters: [...s.customChapters.filter((c) => c.id !== normalized.id), normalized],
      }));
      arcadeAudio.playUpgradeBuy();
      return { ok: true };
    },

    tickShift: (dt) => {
      const s = get();
      if (s.screen !== 'playing' || s.shiftPhase !== 'running' || s.activeMiniGame || s.shopOpen) {
        return;
      }

      const chapter = getActiveChapter();
      const clampedDt = Math.min(0.08, dt);
      const nextElapsed = s.elapsedSec + clampedDt;
      const nextRemaining = Math.max(0, s.timeRemainingSec - clampedDt);

      const speedMult = getEffectiveSpeedMultiplier(s.upgrades, s.hazards.length);
      const profitMult = getUnitProfitMultiplier(s.upgrades);
      const heijunkaBoost = (s.upgrades.heijunka_leveler ?? 0) > 0 ? 1.5 : 1.0;
      const kanbanOwned = (s.upgrades.kanban_supermarket ?? 0) > 0;
      const pokaOwned = (s.upgrades.poka_yoke_sensor ?? 0) > 0;

      let cashDelta = 0;
      let shippedGoodDelta = 0;
      let defectsShippedDelta = 0;
      let defectsInterceptedDelta = 0;
      let jammedSecDelta = 0;
      let combo = s.combo;
      let maxCombo = s.maxCombo;
      let fineFlashTs = s.fineFlashTs;

      // 1. Advance stations & spawn finished units onto final delivery belt
      const spawnedProducts: MovingProduct[] = [];
      const nextStations = s.stations.map((st) => ({ ...st }));

      for (const st of nextStations) {
        if (st.jammed) {
          st.jamTimer += clampedDt;
          jammedSecDelta += clampedDt;
          continue;
        }
        // Check if upstream feeds or first station always has supply
        const rate = speedMult / st.baseProcessSec;
        st.progress += rate * clampedDt;

        // Visual WIP queue builds on bottleneck when Kanban isn't owned
        if (st.isBottleneck && !kanbanOwned) {
          st.queueCount = Math.min(8, Math.max(2, Math.round(2 + (st.jamTimer * 0.5) + s.hazards.length)));
        } else if (kanbanOwned) {
          st.queueCount = Math.min(2, st.queueCount);
        }

        if (st.progress >= 1.0) {
          st.progress -= 1.0;
          // Only final station on each line (slotIndex === 2) outputs a finished appliance onto the shipping belt
          if (st.slotIndex === 2) {
            const effDefectChance = getEffectiveDefectChance(chapter.defectChance, s.upgrades);
            const isDefective = Math.random() < effDefectChance;

            if (isDefective && pokaOwned && Math.random() < 0.8) {
              // Poka-Yoke Sensor automatically intercepts 80% of defects!
              defectsInterceptedDelta += 1;
              const savedBonus = 320;
              cashDelta += savedBonus;
              arcadeAudio.playDefectIntercept();
              pushPopup(
                s.language === 'ar' ? `Poka-Yoke التقط عيب! +${savedBonus}` : `Poka-Yoke Saved! +${savedBonus}`,
                'lean',
                58,
                34
              );
            } else {
              spawnedProducts.push({
                id: uid('prod'),
                kind: st.line,
                progress: 0,
                isDefective,
                intercepted: false,
                speed: isDefective ? 0.145 : 0.21, // Defective units give a fair ~6.8s window to spot & tap!
              });
            }
          }
        }
      }

      // 2. Move products along delivery conveyor toward Truck
      const survivingProducts: MovingProduct[] = [];
      for (const p of [...s.products, ...spawnedProducts]) {
        if (p.intercepted) continue;
        const nextP = { ...p, progress: p.progress + p.speed * clampedDt };
        if (nextP.progress >= 1.0) {
          if (nextP.isDefective) {
            // Slipped past player onto the delivery truck -> Customer Fine!
            defectsShippedDelta += 1;
            const fine = 850;
            cashDelta -= fine;
            combo = 1;
            fineFlashTs = Date.now();
            arcadeAudio.playFinePenalty();
            pushPopup(
              s.language === 'ar' ? `غرامة جهاز معيب! -${fine} ج.م` : `DEFECT SHIPPED! -${fine} EGP`,
              'warn',
              50,
              28
            );
          } else {
            // Good appliance loaded into truck -> CASH!
            shippedGoodDelta += 1;
            const comboFactor = 1 + Math.min(1.5, (combo - 1) * 0.12 * heijunkaBoost);
            const earned = Math.round(chapter.unitPriceEgp * profitMult * comboFactor);
            cashDelta += earned;
            arcadeAudio.playCashDing(combo);
            pushPopup(
              `+${earned} ${s.language === 'ar' ? 'ج.م' : 'EGP'}`,
              'cash',
              52 + (Math.random() - 0.5) * 18,
              32 + (Math.random() - 0.5) * 14
            );
          }
        } else {
          survivingProducts.push(nextP);
        }
      }

      // 3. Periodic Crisis Spawners (Machine Jams & 5S Floor Hazards)
      let nextJamTimer = s.nextJamTimer - clampedDt;
      if (nextJamTimer <= 0) {
        const jamResist =
          1 +
          (s.upgrades.extra_worker_team ?? 0) * 0.45 +
          ((s.upgrades.spc_six_sigma ?? 0) > 0 ? 0.6 : 0);
        nextJamTimer = chapter.jamIntervalSec * jamResist * (0.85 + Math.random() * 0.35);

        const unjammed = nextStations.filter((st) => !st.jammed);
        if (unjammed.length > 0 && nextStations.filter((st) => st.jammed).length < 2) {
          const target = unjammed[Math.floor(Math.random() * unjammed.length)];
          target.jammed = true;
          arcadeAudio.playJamAlarm();
          pushPopup(
            s.language === 'ar' ? `⚡ عطل في ${target.code}! اضغط للتصليح` : `⚡ ${target.code} JAMMED! Tap to fix`,
            'warn',
            44,
            22
          );
        }
      }

      let nextHazardTimer = s.nextHazardTimer - clampedDt;
      const nextHazards = [...s.hazards];
      if (nextHazardTimer <= 0) {
        const fiveSResist = (s.upgrades.shadow_board_5s ?? 0) > 0 ? 2.6 : 1.0;
        nextHazardTimer = chapter.clutterIntervalSec * fiveSResist * (0.8 + Math.random() * 0.4);
        if (nextHazards.length < 4) {
          const spotX = (Math.random() - 0.5) * 4.4;
          const spotZ = (Math.random() - 0.5) * 10.5;
          nextHazards.push({
            id: uid('haz'),
            kind: Math.random() < 0.38 ? 'oil_leak' : 'clutter',
            position: [spotX, 0, spotZ],
            stationId: nextStations[0].id,
            spawnedAt: Date.now(),
          });
        }
      }

      const nextGoodShipped = s.shippedGoodUnits + shippedGoodDelta;
      const nextDefectsShipped = s.defectsShipped + defectsShippedDelta;
      const nextCash = Math.max(0, s.cash + cashDelta);
      const nextShiftCash = s.shiftCashEarned + Math.max(0, cashDelta);

      // 4. Mid-Shift SMED Pit-Stop Mini-Game Trigger!
      let nextMiniGame: ActiveMiniGame | null = s.activeMiniGame;
      let smedTriggered = s.smedTriggeredThisShift;
      if (
        !smedTriggered &&
        chapter.hasSmedSwitchAtProgress &&
        nextGoodShipped >= Math.floor(chapter.orderTargetUnits * chapter.hasSmedSwitchAtProgress)
      ) {
        smedTriggered = true;
        const bolts = (s.upgrades.smed_quick_clamp ?? 0) > 0 ? 2 : 6;
        nextMiniGame = {
          type: 'smed_pitstop',
          totalBolts: bolts,
          timeLimitSec: 12,
        };
      }

      // 5. Check Victory or Time-Up
      let nextPhase: TycoonStoreState['shiftPhase'] = s.shiftPhase;
      let bonusCash = 0;
      const nextStarsMap = { ...s.chapterStars };

      if (nextGoodShipped >= chapter.orderTargetUnits) {
        nextPhase = 'victory';
        const speedBonus = Math.round(nextRemaining * 35) + chapter.startingCashBonusEgp;
        bonusCash = speedBonus;
        const stars = calculateStarRating({
          shipped: nextGoodShipped,
          target: chapter.orderTargetUnits,
          defectsShipped: nextDefectsShipped,
          timeRemainingSec: nextRemaining,
          durationSec: chapter.durationSec,
        });
        nextStarsMap[chapter.id] = Math.max(nextStarsMap[chapter.id] ?? 0, stars);
        arcadeAudio.playVictory();
      } else if (nextRemaining <= 0) {
        nextPhase = 'timeup';
        arcadeAudio.playFinePenalty();
      }

      // Clean expired popups (> 1.4s old)
      const now = Date.now();
      const freshPopups = get().popups.filter((p) => now - p.createdAt < 1400);

      const telemetry = computeShiftTelemetry({
        chapter,
        stations: nextStations,
        upgrades: s.upgrades,
        activeHazardCount: nextHazards.length,
        goodShipped: nextGoodShipped,
        defectsShipped: nextDefectsShipped,
        jammedSecondsTotal: s.jammedSecondsTotal + jammedSecDelta,
        elapsedSec: nextElapsed,
      });

      set({
        elapsedSec: nextElapsed,
        timeRemainingSec: nextRemaining,
        cash: nextCash + bonusCash,
        shiftCashEarned: nextShiftCash + bonusCash,
        shippedGoodUnits: nextGoodShipped,
        totalUnitsShipped: s.totalUnitsShipped + shippedGoodDelta,
        defectsShipped: nextDefectsShipped,
        defectsIntercepted: s.defectsIntercepted + defectsInterceptedDelta,
        jammedSecondsTotal: s.jammedSecondsTotal + jammedSecDelta,
        combo,
        maxCombo: Math.max(maxCombo, combo),
        fineFlashTs,
        stations: nextStations,
        products: survivingProducts,
        hazards: nextHazards,
        popups: freshPopups,
        nextJamTimer,
        nextHazardTimer,
        smedTriggeredThisShift: smedTriggered,
        activeMiniGame: nextPhase === 'running' ? nextMiniGame : null,
        shiftPhase: nextPhase,
        chapterStars: nextStarsMap,
        telemetry,
      });

      if (nextPhase === 'victory' || nextPhase === 'timeup') {
        saveNow();
      }
    },

    tapStation: (stationId) => {
      const s = get();
      if (s.shiftPhase !== 'running' || s.activeMiniGame) return;
      const st = s.stations.find((x) => x.id === stationId);
      if (!st) return;

      if (st.jammed) {
        arcadeAudio.playClick();
        set({
          activeMiniGame: {
            type: 'repair_timing',
            stationId: st.id,
            stationCode: st.code,
            difficulty: Math.min(3, 1 + Math.floor(getActiveChapter().number / 4)),
          },
        });
      } else {
        // Tactile Manual Turbo Boost Tap! Players can tap healthy stations to give an instant +22% speed kick!
        get().boostStationTap(stationId);
      }
    },

    boostStationTap: (stationId) => {
      const s = get();
      const nextStations = s.stations.map((st) =>
        st.id === stationId && !st.jammed
          ? { ...st, progress: Math.min(0.99, st.progress + 0.24) }
          : st
      );
      arcadeAudio.playClick();
      set({ stations: nextStations });
    },

    tapProduct: (productId) => {
      const s = get();
      if (s.shiftPhase !== 'running') return;
      const prod = s.products.find((p) => p.id === productId);
      if (!prod || prod.intercepted) return;

      if (prod.isDefective) {
        const nextCombo = s.combo + 1;
        const reward = Math.round(420 * (1 + Math.min(1.2, (nextCombo - 1) * 0.15)));
        arcadeAudio.playDefectIntercept();
        set({
          products: s.products.filter((p) => p.id !== productId),
          cash: s.cash + reward,
          shiftCashEarned: s.shiftCashEarned + reward,
          defectsIntercepted: s.defectsIntercepted + 1,
          combo: nextCombo,
          maxCombo: Math.max(s.maxCombo, nextCombo),
        });
        pushPopup(
          s.language === 'ar'
            ? `أندون ✓ +${reward} ج.م (x${nextCombo})`
            : `ANDON CATCH! +${reward} (x${nextCombo})`,
          'combo',
          50,
          36
        );
      }
    },

    tapHazard: (hazardId) => {
      const s = get();
      if (s.shiftPhase !== 'running') return;
      const haz = s.hazards.find((h) => h.id === hazardId);
      if (!haz) return;

      const nextCombo = s.combo + 1;
      const reward = Math.round(280 * (1 + Math.min(1.2, (nextCombo - 1) * 0.15)));
      arcadeAudio.playZapClean(nextCombo);
      set({
        hazards: s.hazards.filter((h) => h.id !== hazardId),
        cash: s.cash + reward,
        shiftCashEarned: s.shiftCashEarned + reward,
        hazardsCleared: s.hazardsCleared + 1,
        combo: nextCombo,
        maxCombo: Math.max(s.maxCombo, nextCombo),
      });
      pushPopup(
        s.language === 'ar'
          ? `5S تنظيف! +${reward} ج.م (x${nextCombo})`
          : `5S ZAP! +${reward} (x${nextCombo})`,
        'combo',
        46,
        42
      );
    },

    completeRepairMiniGame: (perfect) => {
      const s = get();
      const mg = s.activeMiniGame;
      if (!mg || mg.type !== 'repair_timing') return;

      const nextCombo = perfect ? s.combo + 1 : s.combo;
      const bonus = perfect ? 550 : 200;
      arcadeAudio.playCashDing(nextCombo);

      set({
        activeMiniGame: null,
        stations: s.stations.map((st) =>
          st.id === mg.stationId ? { ...st, jammed: false, jamTimer: 0 } : st
        ),
        cash: s.cash + bonus,
        shiftCashEarned: s.shiftCashEarned + bonus,
        jamsRepaired: s.jamsRepaired + 1,
        combo: nextCombo,
        maxCombo: Math.max(s.maxCombo, nextCombo),
      });
      pushPopup(
        perfect
          ? s.language === 'ar'
            ? `إصلاح مثالي TPM! +${bonus} ج.م (x${nextCombo})`
            : `PERFECT TPM FIX! +${bonus} (x${nextCombo})`
          : s.language === 'ar'
            ? `تم الإصلاح +${bonus} ج.م`
            : `REPAIRED +${bonus}`,
        perfect ? 'combo' : 'cash',
        50,
        30
      );
    },

    completeSmedMiniGame: (secondsSaved) => {
      const s = get();
      const bonus = Math.max(400, Math.round(secondsSaved * 190));
      const nextCombo = s.combo + 2;
      arcadeAudio.playUpgradeBuy();
      set({
        activeMiniGame: null,
        cash: s.cash + bonus,
        shiftCashEarned: s.shiftCashEarned + bonus,
        combo: nextCombo,
        maxCombo: Math.max(s.maxCombo, nextCombo),
      });
      pushPopup(
        s.language === 'ar'
          ? `SMED فورمولا 1! +${bonus} ج.م (x${nextCombo})`
          : `SMED PIT-STOP! +${bonus} (x${nextCombo})`,
        'lean',
        50,
        28
      );
    },
  };
});
