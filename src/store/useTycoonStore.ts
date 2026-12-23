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
  LeanSystemId,
  LeanUpgradeId,
  LiveStation,
  MovingProduct,
  PendingBuildPad,
  ShiftTelemetry,
} from '../types/game';

const STORAGE_KEY = 'mk_gemba_tycoon_v1_1';

export type LeanXpMap = Record<LeanSystemId, number>;

export const EMPTY_LEAN_XP: LeanXpMap = {
  five_s_wastes: 0,
  takt_flow: 0,
  toc_yamazumi: 0,
  jidoka_andon: 0,
  poka_yoke: 0,
  smed: 0,
  tpm: 0,
  kanban_pull: 0,
  five_whys_rc: 0,
  six_sigma_spc: 0,
};

interface PersistedSave {
  cash: number;
  upgrades: UpgradeLevels;
  leanXp: LeanXpMap;
  chapterStars: Record<string, number>;
  language: Language;
  totalUnitsShipped: number;
}

function loadSave(): PersistedSave {
  const fallback: PersistedSave = {
    cash: 2600,
    upgrades: { ...EMPTY_UPGRADES },
    leanXp: { ...EMPTY_LEAN_XP },
    chapterStars: {},
    language: 'ar',
    totalUnitsShipped: 0,
  };
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY) || window.localStorage.getItem('mk_gemba_tycoon_v1');
    if (!raw) return fallback;
    const p = JSON.parse(raw) as Partial<PersistedSave>;
    return {
      cash: typeof p.cash === 'number' ? p.cash : fallback.cash,
      upgrades: { ...EMPTY_UPGRADES, ...(p.upgrades ?? {}) },
      leanXp: { ...EMPTY_LEAN_XP, ...(p.leanXp ?? {}) },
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

const UPGRADE_WORLD_POS: Record<LeanUpgradeId, [number, number, number]> = {
  speed_boost_1: [-4.6, 0, -2.6],
  shadow_board_5s: [-7.4, 0, -2.5],
  kanban_supermarket: [-7.2, 0, 2.8],
  poka_yoke_sensor: [-4.6, 0, 8.6],
  smed_quick_clamp: [7.2, 0, -4.5],
  heijunka_leveler: [0, 0, -8.5],
  spc_six_sigma: [7.2, 0, 2.5],
  unlock_microwave_line: [4.6, 0, -2.0],
  extra_worker_team: [0, 0, 2.2],
};

export type CameraMode = 'engineer_fp' | 'drone_orbit';

export interface TycoonStoreState {
  screen: 'menu' | 'playing';
  language: Language;
  muted: boolean;
  /** Default is 'engineer_fp' — Engineer STANDING ON THE FACTORY FLOOR! */
  cameraMode: CameraMode;
  proModeOpen: boolean;
  shopOpen: boolean;
  passportOpen: boolean;

  // Persistent Empire & Learning State
  cash: number;
  upgrades: UpgradeLevels;
  leanXp: LeanXpMap;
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

  // Proactive Shift Lean Buffs (earned by applying Lean mini-games on the floor!)
  yamazumiApplied: boolean;
  kanbanTuned: boolean;
  fiveWhysSolved: boolean;
  spcCalibrated: boolean;

  stations: LiveStation[];
  products: MovingProduct[];
  hazards: FloorHazard[];
  pendingBuildPads: PendingBuildPad[];
  popups: FloatingFeedback[];
  activeMiniGame: ActiveMiniGame | null;
  telemetry: ShiftTelemetry;

  /** Optional world target to smoothly steer/walk the grounded engineer toward */
  focusTargetPos: [number, number, number] | null;

  nextJamTimer: number;
  nextHazardTimer: number;

  // Actions
  toggleLanguage: () => void;
  toggleMute: () => void;
  toggleCameraMode: () => void;
  setProModeOpen: (open: boolean) => void;
  setShopOpen: (open: boolean) => void;
  setPassportOpen: (open: boolean) => void;
  startChapter: (chapterId: string) => void;
  goToMenu: () => void;
  buyUpgrade: (upgradeId: LeanUpgradeId) => boolean;
  installBuildPad: (padId: string) => void;
  importCustomChapter: (raw: unknown) => { ok: boolean; error?: string };
  clearFocusTarget: () => void;

  // Gameplay & Lean Application Mini-Games
  tickShift: (dt: number) => void;
  tapStation: (stationId: string) => void;
  tapProduct: (productId: string) => void;
  tapHazard: (hazardId: string) => void;
  boostStationTap: (stationId: string) => void;
  launchLeanMiniGame: (kind: 'yamazumi_balance' | 'kanban_tuner' | 'five_whys_detective' | 'spc_outlier') => void;
  closeMiniGame: () => void;
  completeRepairMiniGame: (perfect: boolean) => void;
  completeSmedMiniGame: (secondsSaved: number) => void;
  completeYamazumiMiniGame: () => void;
  completeKanbanMiniGame: (optimal: boolean) => void;
  completeFiveWhysMiniGame: () => void;
  completeSpcMiniGame: (tamperedCount: number) => void;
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
      yPct: yPct ?? 24 + Math.random() * 24,
      createdAt: Date.now(),
    };
    set((s) => ({ popups: [...s.popups.slice(-7), item] }));
  };

  const awardLeanXp = (system: LeanSystemId, amount: number) => {
    set((s) => ({
      leanXp: {
        ...s.leanXp,
        [system]: Math.min(100, (s.leanXp[system] ?? 0) + amount),
      },
    }));
  };

  const saveNow = () => {
    const s = get();
    persistSave({
      cash: s.cash,
      upgrades: s.upgrades,
      leanXp: s.leanXp,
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
    cameraMode: 'engineer_fp', // DEFAULT: Engineer standing on the factory floor!
    proModeOpen: false,
    shopOpen: false,
    passportOpen: false,

    cash: initialSave.cash,
    upgrades: initialSave.upgrades,
    leanXp: initialSave.leanXp,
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

    yamazumiApplied: false,
    kanbanTuned: false,
    fiveWhysSolved: false,
    spcCalibrated: false,

    stations: initialStations,
    products: [],
    hazards: [],
    pendingBuildPads: [],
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
    focusTargetPos: null,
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
      set((s) => ({ cameraMode: s.cameraMode === 'engineer_fp' ? 'drone_orbit' : 'engineer_fp' }));
    },

    setProModeOpen: (open) => {
      arcadeAudio.playClick();
      set({ proModeOpen: open });
    },

    setShopOpen: (open) => {
      arcadeAudio.playClick();
      set({ shopOpen: open, passportOpen: open ? false : get().passportOpen });
    },

    setPassportOpen: (open) => {
      arcadeAudio.playClick();
      set({ passportOpen: open, shopOpen: open ? false : get().shopOpen });
    },

    clearFocusTarget: () => set({ focusTargetPos: null }),

    startChapter: (chapterId) => {
      const all = getAllChapters(get().customChapters);
      const ch = all.find((c) => c.id === chapterId) ?? CHAPTERS[0];
      const stations = createStationsForChapter(ch, get().upgrades);
      arcadeAudio.playClick();

      const startHazards: FloorHazard[] =
        ch.clutterIntervalSec <= 16
          ? [
              {
                id: uid('haz'),
                kind: 'clutter',
                position: [-1.4, 0, 3.2],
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
        passportOpen: false,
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
        yamazumiApplied: false,
        kanbanTuned: false,
        fiveWhysSolved: false,
        spcCalibrated: false,
        stations,
        products: [],
        hazards: startHazards,
        popups: [],
        focusTargetPos: null,
        nextJamTimer: Math.max(7, ch.jamIntervalSec * 0.6),
        nextHazardTimer: Math.max(6, ch.clutterIntervalSec * 0.6),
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
      set({ screen: 'menu', shopOpen: false, passportOpen: false, activeMiniGame: null, shiftPhase: 'ready' });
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

      // Award corresponding Lean Passport XP!
      const xpMap: Partial<Record<LeanUpgradeId, LeanSystemId>> = {
        shadow_board_5s: 'five_s_wastes',
        poka_yoke_sensor: 'poka_yoke',
        smed_quick_clamp: 'smed',
        kanban_supermarket: 'kanban_pull',
        spc_six_sigma: 'six_sigma_spc',
        speed_boost_1: 'toc_yamazumi',
        extra_worker_team: 'tpm',
        heijunka_leveler: 'takt_flow',
      };
      const sysId = xpMap[upgradeId];
      if (sysId) awardLeanXp(sysId, 20);

      // If currently playing on the floor, spawn a glowing 3D Build Hologram Pad to snap-install!
      const pos = UPGRADE_WORLD_POS[upgradeId] ?? [0, 0, 0];
      const nextPads =
        get().screen === 'playing'
          ? [
              ...get().pendingBuildPads.filter((p) => p.upgradeId !== upgradeId),
              { id: uid('pad'), upgradeId, label: def.name, position: pos },
            ]
          : get().pendingBuildPads;

      arcadeAudio.playUpgradeBuy();
      set((s) => ({
        cash: s.cash - price,
        upgrades: nextUpgrades,
        stations: nextStations,
        pendingBuildPads: nextPads,
        shopOpen: s.screen === 'playing' ? false : s.shopOpen,
        focusTargetPos: s.screen === 'playing' ? pos : null,
      }));
      saveNow();
      pushPopup(
        get().language === 'ar'
          ? get().screen === 'playing'
            ? `اضغط الهولوجرام المضيء لتثبيت ${def.code}!`
            : `ترقية! ${def.code} ✓`
          : get().screen === 'playing'
            ? `Tap glowing hologram to snap ${def.code}!`
            : `UPGRADED! ${def.code} ✓`,
        'lean',
        50,
        24
      );
      return true;
    },

    installBuildPad: (padId) => {
      const pad = get().pendingBuildPads.find((p) => p.id === padId);
      if (!pad) return;
      arcadeAudio.playVictory();
      const bonus = 350;
      set((s) => ({
        pendingBuildPads: s.pendingBuildPads.filter((p) => p.id !== padId),
        cash: s.cash + bonus,
        shiftCashEarned: s.shiftCashEarned + bonus,
        combo: s.combo + 1,
        maxCombo: Math.max(s.maxCombo, s.combo + 1),
      }));
      pushPopup(
        get().language === 'ar' ? `تم التثبيت الميداني! +${bonus} ج.م` : `INSTALLED ON FLOOR! +${bonus}`,
        'lean',
        50,
        28
      );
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
      if (s.screen !== 'playing' || s.shiftPhase !== 'running' || s.activeMiniGame || s.shopOpen || s.passportOpen) {
        return;
      }

      const chapter = getActiveChapter();
      const clampedDt = Math.min(0.08, dt);
      const nextElapsed = s.elapsedSec + clampedDt;
      const nextRemaining = Math.max(0, s.timeRemainingSec - clampedDt);

      // Factor in proactive floor Lean Mini-Game buffs!
      const yamazumiMult = s.yamazumiApplied ? 1.28 : 1.0;
      const kanbanBuffMult = s.kanbanTuned ? 1.18 : 1.0;
      const speedMult = getEffectiveSpeedMultiplier(s.upgrades, s.hazards.length) * yamazumiMult;
      const profitMult = getUnitProfitMultiplier(s.upgrades) * kanbanBuffMult;
      const heijunkaBoost = (s.upgrades.heijunka_leveler ?? 0) > 0 ? 1.5 : 1.0;
      const kanbanOwned = (s.upgrades.kanban_supermarket ?? 0) > 0 || s.kanbanTuned;
      const pokaOwned = (s.upgrades.poka_yoke_sensor ?? 0) > 0;

      let cashDelta = 0;
      let shippedGoodDelta = 0;
      let defectsShippedDelta = 0;
      let defectsInterceptedDelta = 0;
      let jammedSecDelta = 0;
      let combo = s.combo;
      let maxCombo = s.maxCombo;
      let fineFlashTs = s.fineFlashTs;

      const spawnedProducts: MovingProduct[] = [];
      const nextStations = s.stations.map((st) => ({ ...st }));

      for (const st of nextStations) {
        if (st.jammed) {
          st.jamTimer += clampedDt;
          jammedSecDelta += clampedDt;
          continue;
        }
        const rate = speedMult / st.baseProcessSec;
        st.progress += rate * clampedDt;

        if (st.isBottleneck && !kanbanOwned) {
          st.queueCount = Math.min(8, Math.max(2, Math.round(2 + st.jamTimer * 0.5 + s.hazards.length)));
        } else if (kanbanOwned) {
          st.queueCount = Math.min(2, st.queueCount);
        }

        if (st.progress >= 1.0) {
          st.progress -= 1.0;
          if (st.slotIndex === 2) {
            let effDefectChance = getEffectiveDefectChance(chapter.defectChance, s.upgrades);
            if (s.fiveWhysSolved) effDefectChance *= 0.45;
            if (s.spcCalibrated) effDefectChance *= 0.4;
            const isDefective = Math.random() < effDefectChance;

            if (isDefective && pokaOwned && Math.random() < 0.8) {
              defectsInterceptedDelta += 1;
              const savedBonus = 320;
              cashDelta += savedBonus;
              awardLeanXp('poka_yoke', 5);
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
                speed: isDefective ? 0.14 : 0.21,
              });
            }
          }
        }
      }

      const survivingProducts: MovingProduct[] = [];
      for (const p of [...s.products, ...spawnedProducts]) {
        if (p.intercepted) continue;
        const nextP = { ...p, progress: p.progress + p.speed * clampedDt };
        if (nextP.progress >= 1.0) {
          if (nextP.isDefective) {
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

      // Crisis Spawners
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
          const spotX = (Math.random() - 0.5) * 3.8;
          const spotZ = (Math.random() - 0.5) * 9.5;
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

      let nextPhase: TycoonStoreState['shiftPhase'] = s.shiftPhase;
      let bonusCash = 0;
      const nextStarsMap = { ...s.chapterStars };

      if (nextGoodShipped >= chapter.orderTargetUnits) {
        nextPhase = 'victory';
        bonusCash = Math.round(nextRemaining * 35) + chapter.startingCashBonusEgp;
        const stars = calculateStarRating({
          shipped: nextGoodShipped,
          target: chapter.orderTargetUnits,
          defectsShipped: nextDefectsShipped,
          timeRemainingSec: nextRemaining,
          durationSec: chapter.durationSec,
        });
        nextStarsMap[chapter.id] = Math.max(nextStarsMap[chapter.id] ?? 0, stars);
        awardLeanXp('takt_flow', 18);
        arcadeAudio.playVictory();
      } else if (nextRemaining <= 0) {
        nextPhase = 'timeup';
        arcadeAudio.playFinePenalty();
      }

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

      // Guide grounded engineer smoothly toward tapped station
      set({ focusTargetPos: st.position });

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
        awardLeanXp('jidoka_andon', 12);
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
            ? `أندون Jidoka ✓ +${reward} ج.م (x${nextCombo})`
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
      awardLeanXp('five_s_wastes', 10);
      set({
        hazards: s.hazards.filter((h) => h.id !== hazardId),
        cash: s.cash + reward,
        shiftCashEarned: s.shiftCashEarned + reward,
        hazardsCleared: s.hazardsCleared + 1,
        combo: nextCombo,
        maxCombo: Math.max(s.maxCombo, nextCombo),
        focusTargetPos: haz.position,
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

    launchLeanMiniGame: (kind) => {
      const s = get();
      if (s.shiftPhase !== 'running' || s.activeMiniGame) return;
      arcadeAudio.playClick();
      const ch = getActiveChapter();
      if (kind === 'yamazumi_balance') {
        set({ activeMiniGame: { type: 'yamazumi_balance', taktSec: 45 } });
      } else if (kind === 'kanban_tuner') {
        set({ activeMiniGame: { type: 'kanban_tuner', idealCards: 4 } });
      } else if (kind === 'five_whys_detective') {
        set({
          activeMiniGame: {
            type: 'five_whys_detective',
            appliance: ch.applianceMode === 'microwave' ? 'microwave' : 'cooler',
          },
        });
      } else if (kind === 'spc_outlier') {
        set({ activeMiniGame: { type: 'spc_outlier', targetOutliers: 3 } });
      }
    },

    closeMiniGame: () => set({ activeMiniGame: null }),

    completeRepairMiniGame: (perfect) => {
      const s = get();
      const mg = s.activeMiniGame;
      if (!mg || mg.type !== 'repair_timing') return;

      const nextCombo = perfect ? s.combo + 1 : s.combo;
      const bonus = perfect ? 550 : 200;
      arcadeAudio.playCashDing(nextCombo);
      awardLeanXp('tpm', perfect ? 15 : 6);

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
            ? `إصلاح TPM مثالي! +${bonus} ج.م (x${nextCombo})`
            : `PERFECT TPM FIX! +${bonus} (x${nextCombo})`
          : s.language === 'ar'
            ? `تم الإصلاح +${bonus} ج.م`
            : `REPAIRED +${bonus}`,
        perfect ? 'combo' : 'cash',
        50,
        30
      );
      saveNow();
    },

    completeSmedMiniGame: (secondsSaved) => {
      const s = get();
      const bonus = Math.max(400, Math.round(secondsSaved * 190));
      const nextCombo = s.combo + 2;
      arcadeAudio.playUpgradeBuy();
      awardLeanXp('smed', 22);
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
      saveNow();
    },

    completeYamazumiMiniGame: () => {
      const s = get();
      const bonus = 900;
      const nextCombo = s.combo + 2;
      arcadeAudio.playVictory();
      awardLeanXp('toc_yamazumi', 25);
      set({
        activeMiniGame: null,
        yamazumiApplied: true,
        cash: s.cash + bonus,
        shiftCashEarned: s.shiftCashEarned + bonus,
        combo: nextCombo,
        maxCombo: Math.max(s.maxCombo, nextCombo),
      });
      pushPopup(
        s.language === 'ar'
          ? `موازنة Yamazumi! سرعة +28% و +${bonus} ج.م`
          : `YAMAZUMI BALANCED! +28% Speed & +${bonus}`,
        'lean',
        50,
        26
      );
      saveNow();
    },

    completeKanbanMiniGame: (optimal) => {
      const s = get();
      const bonus = optimal ? 850 : 300;
      const nextCombo = optimal ? s.combo + 2 : s.combo + 1;
      arcadeAudio.playUpgradeBuy();
      awardLeanXp('kanban_pull', optimal ? 25 : 10);
      set({
        activeMiniGame: null,
        kanbanTuned: true,
        cash: s.cash + bonus,
        shiftCashEarned: s.shiftCashEarned + bonus,
        combo: nextCombo,
        maxCombo: Math.max(s.maxCombo, nextCombo),
      });
      pushPopup(
        s.language === 'ar'
          ? `سحب Kanban مثالي! أرباح +18% و +${bonus} ج.م`
          : `KANBAN PULL LOCKED! +18% Profit & +${bonus}`,
        'lean',
        50,
        26
      );
      saveNow();
    },

    completeFiveWhysMiniGame: () => {
      const s = get();
      const bonus = 1100;
      const nextCombo = s.combo + 2;
      arcadeAudio.playVictory();
      awardLeanXp('five_whys_rc', 28);
      set({
        activeMiniGame: null,
        fiveWhysSolved: true,
        cash: s.cash + bonus,
        shiftCashEarned: s.shiftCashEarned + bonus,
        combo: nextCombo,
        maxCombo: Math.max(s.maxCombo, nextCombo),
      });
      pushPopup(
        s.language === 'ar'
          ? `5 Whys ✓ العيوب انخفضت 55% و +${bonus} ج.م`
          : `5 WHYS CRACKED! -55% Defects & +${bonus}`,
        'lean',
        50,
        26
      );
      saveNow();
    },

    completeSpcMiniGame: (tamperedCount) => {
      const s = get();
      const bonus = tamperedCount === 0 ? 1200 : 500;
      const nextCombo = tamperedCount === 0 ? s.combo + 2 : s.combo + 1;
      arcadeAudio.playVictory();
      awardLeanXp('six_sigma_spc', tamperedCount === 0 ? 30 : 12);
      set({
        activeMiniGame: null,
        spcCalibrated: true,
        cash: s.cash + bonus,
        shiftCashEarned: s.shiftCashEarned + bonus,
        combo: nextCombo,
        maxCombo: Math.max(s.maxCombo, nextCombo),
      });
      pushPopup(
        s.language === 'ar'
          ? `Six Sigma SPC ✓ جودة 99%+ و +${bonus} ج.م`
          : `SIX SIGMA SPC ✓ 99%+ FPY & +${bonus}`,
        'lean',
        50,
        26
      );
      saveNow();
    },
  };
});
