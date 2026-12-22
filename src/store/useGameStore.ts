import { create } from 'zustand';
import { BUILTIN_MISSIONS, validateCustomMission } from '../data/missions';
import { tacticalAudio } from '../engine/audio';
import {
  buildInitialStationElements,
  evaluateFactorySimulation,
  isLocalOptimizationMove,
  type FactoryMetrics,
} from '../engine/simulation';
import type {
  CompetencyKey,
  Language,
  MissionSchema,
  RadioMessage,
  TacticalToolId,
  WorkElement,
} from '../types/mission';

const STORAGE_KEY_PROGRESS = 'mk_gemba_3d_progress_v1';
const STORAGE_KEY_CUSTOM_MISSIONS = 'mk_gemba_3d_custom_missions_v1';

interface SavedProgress {
  completedMissionIds: string[];
  competencies: Record<CompetencyKey, number>;
  language: Language;
}

function loadSavedProgress(): SavedProgress {
  const defaults: SavedProgress = {
    completedMissionIds: [],
    competencies: {
      lean: 24,
      flow_toc: 18,
      root_cause: 16,
      six_sigma: 14,
      mrp_planning: 12,
    },
    language: 'ar',
  };
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_PROGRESS);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<SavedProgress>;
    return {
      completedMissionIds: Array.isArray(parsed.completedMissionIds) ? parsed.completedMissionIds : [],
      competencies: { ...defaults.competencies, ...(parsed.competencies ?? {}) },
      language: parsed.language === 'en' ? 'en' : 'ar',
    };
  } catch {
    return defaults;
  }
}

function loadCustomMissions(): MissionSchema[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_CUSTOM_MISSIONS);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    const valid: MissionSchema[] = [];
    for (const item of arr) {
      const check = validateCustomMission(item);
      if (check.valid && check.mission) valid.push(check.mission);
    }
    return valid;
  } catch {
    return [];
  }
}

function saveProgress(data: SavedProgress) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY_PROGRESS, JSON.stringify(data));
  } catch {
    // Ignore quota errors
  }
}

export interface AimTargetInfo {
  id: string;
  kind: 'station' | 'operator' | 'clutter' | 'evidence' | 'kaizen';
  title: string;
  subtitle: string;
  actionHint: string;
  distance: number;
  isAlert?: boolean;
}

export interface PlayerPose {
  x: number;
  z: number;
  yaw: number;
}

export interface GameStoreState {
  screen: 'hub' | 'briefing' | 'playing';
  language: Language;
  soundMuted: boolean;
  missions: MissionSchema[];
  completedMissionIds: string[];
  competencies: Record<CompetencyKey, number>;

  // Active mission state
  activeMissionId: string | null;
  stationElements: Record<string, WorkElement[]>;
  baselineMetrics: FactoryMetrics | null;
  metrics: FactoryMetrics | null;
  activeTool: TacticalToolId;
  arSpaghettiActive: boolean;
  scannedStationIds: string[];
  timedStationIds: string[];
  stopwatchReading: { stationCode: string; sec: number; takt: number } | null;
  clearedClutterIds: string[];
  collectedEvidenceIds: string[];
  installedKaizenIds: string[];
  fiveWhysSolvedCount: number;
  operatorTrustByStation: Record<string, number>;
  localOptTrapTriggered: boolean;
  activeRadio: RadioMessage | null;
  toast: { text: string; tone: 'info' | 'success' | 'warn' | 'error' } | null;

  // Modals & 3D HUD bridge
  warRoomOpen: boolean;
  warRoomTab: 'yamazumi' | 'vsm' | 'root_cause';
  activeInterviewStationId: string | null;
  debriefOpen: boolean;
  pointerLocked: boolean;
  playerPose: PlayerPose;
  aimTarget: AimTargetInfo | null;
  hitmarker: { tone: 'crimson' | 'emerald' | 'amber'; ts: number } | null;

  // Actions
  setLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
  toggleMute: () => void;
  selectMissionForBriefing: (missionId: string) => void;
  deployToActiveMission: () => void;
  returnToHub: () => void;
  importCustomMissionJson: (raw: unknown) => { ok: boolean; error?: string };

  setActiveTool: (tool: TacticalToolId) => void;
  toggleArSpaghetti: () => void;
  setWarRoomOpen: (open: boolean, tab?: 'yamazumi' | 'vsm' | 'root_cause') => void;
  setActiveInterviewStation: (stationId: string | null) => void;
  setDebriefOpen: (open: boolean) => void;
  setPointerLocked: (locked: boolean) => void;
  setPlayerPose: (pose: PlayerPose) => void;
  setAimTarget: (target: AimTargetInfo | null) => void;
  triggerHitmarker: (tone: 'crimson' | 'emerald' | 'amber') => void;
  clearToast: () => void;

  // Gameplay Interactions
  scanStation: (stationId: string) => void;
  measureStationStopwatch: (stationId: string) => void;
  clearClutterItem: (clutterId: string) => void;
  collectFieldEvidence: (evidenceId: string) => void;
  answerInterviewOption: (stationId: string, optionId: string) => { reply: string; trust: number; unlockedEvidence?: string };
  solveFiveWhyStep: (level: number, choiceId: string) => { correct: boolean; feedback: string };
  moveWorkElement: (fromStationId: string, toStationId: string, elementId: string) => void;
  installKaizenAtStation: (stationId: string) => void;
  finishShiftAndEvaluate: () => void;
}

const initialProgress = loadSavedProgress();
const initialMissions = [...BUILTIN_MISSIONS, ...loadCustomMissions()];

function applyDocumentLanguage(lang: Language) {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
}
applyDocumentLanguage(initialProgress.language);

export const useGameStore = create<GameStoreState>((set, get) => {
  const getActiveMission = (): MissionSchema | null => {
    const id = get().activeMissionId;
    return get().missions.find((m) => m.id === id) ?? null;
  };

  const recomputeMetrics = (overrides?: Partial<GameStoreState>): FactoryMetrics | null => {
    const state = { ...get(), ...(overrides ?? {}) };
    const mission = state.missions.find((m) => m.id === state.activeMissionId);
    if (!mission) return null;
    return evaluateFactorySimulation({
      mission,
      stationElements: state.stationElements,
      clearedClutterIds: state.clearedClutterIds,
      installedKaizenIds: state.installedKaizenIds,
      collectedEvidenceIds: state.collectedEvidenceIds,
      fiveWhysSolvedCount: state.fiveWhysSolvedCount,
    });
  };

  const triggerRadio = (mission: MissionSchema, trigger: RadioMessage['trigger']) => {
    const msg = mission.radioComms.find((r) => r.trigger === trigger);
    if (msg) {
      tacticalAudio.playRadioSquelch();
      set({ activeRadio: msg });
    }
  };

  const showToast = (text: string, tone: 'info' | 'success' | 'warn' | 'error' = 'info') => {
    set({ toast: { text, tone } });
  };

  return {
    screen: 'hub',
    language: initialProgress.language,
    soundMuted: false,
    missions: initialMissions,
    completedMissionIds: initialProgress.completedMissionIds,
    competencies: initialProgress.competencies,

    activeMissionId: BUILTIN_MISSIONS[0].id,
    stationElements: {},
    baselineMetrics: null,
    metrics: null,
    activeTool: 'laser_scanner',
    arSpaghettiActive: false,
    scannedStationIds: [],
    timedStationIds: [],
    stopwatchReading: null,
    clearedClutterIds: [],
    collectedEvidenceIds: [],
    installedKaizenIds: [],
    fiveWhysSolvedCount: 0,
    operatorTrustByStation: {},
    localOptTrapTriggered: false,
    activeRadio: null,
    toast: null,

    warRoomOpen: false,
    warRoomTab: 'yamazumi',
    activeInterviewStationId: null,
    debriefOpen: false,
    pointerLocked: false,
    playerPose: { x: 0, z: 13.5, yaw: 0 },
    aimTarget: null,
    hitmarker: null,

    setLanguage: (lang) => {
      applyDocumentLanguage(lang);
      set({ language: lang });
      saveProgress({
        completedMissionIds: get().completedMissionIds,
        competencies: get().competencies,
        language: lang,
      });
    },

    toggleLanguage: () => {
      const next: Language = get().language === 'ar' ? 'en' : 'ar';
      get().setLanguage(next);
    },

    toggleMute: () => {
      const next = !get().soundMuted;
      tacticalAudio.muted = next;
      set({ soundMuted: next });
    },

    selectMissionForBriefing: (missionId) => {
      tacticalAudio.playToolSwitch();
      set({
        activeMissionId: missionId,
        screen: 'briefing',
        warRoomOpen: false,
        activeInterviewStationId: null,
        debriefOpen: false,
      });
    },

    deployToActiveMission: () => {
      const mission = getActiveMission();
      if (!mission) return;
      const stationElements = buildInitialStationElements(mission);
      const initialTrust: Record<string, number> = {};
      for (const iv of mission.interviews) {
        initialTrust[iv.stationId] = iv.initialTrust;
      }

      const baseline = evaluateFactorySimulation({
        mission,
        stationElements,
        clearedClutterIds: [],
        installedKaizenIds: [],
        collectedEvidenceIds: [],
        fiveWhysSolvedCount: 0,
      });

      set({
        screen: 'playing',
        stationElements,
        baselineMetrics: baseline,
        metrics: baseline,
        activeTool: 'laser_scanner',
        arSpaghettiActive: false,
        scannedStationIds: [],
        timedStationIds: [],
        stopwatchReading: null,
        clearedClutterIds: [],
        collectedEvidenceIds: [],
        installedKaizenIds: [],
        fiveWhysSolvedCount: 0,
        operatorTrustByStation: initialTrust,
        localOptTrapTriggered: false,
        warRoomOpen: false,
        activeInterviewStationId: null,
        debriefOpen: false,
        playerPose: {
          x: mission.playerSpawn.position[0],
          z: mission.playerSpawn.position[2],
          yaw: mission.playerSpawn.yawRad,
        },
        aimTarget: null,
        toast: null,
      });
      triggerRadio(mission, 'deploy');
    },

    returnToHub: () => {
      if (typeof document !== 'undefined' && document.pointerLockElement) {
        document.exitPointerLock();
      }
      set({
        screen: 'hub',
        warRoomOpen: false,
        activeInterviewStationId: null,
        debriefOpen: false,
        pointerLocked: false,
      });
    },

    importCustomMissionJson: (raw) => {
      const result = validateCustomMission(raw);
      if (!result.valid || !result.mission) {
        return { ok: false, error: result.error };
      }
      const existing = get().missions.filter((m) => m.id !== result.mission!.id);
      const updated = [...existing, result.mission];
      set({ missions: updated });
      try {
        const customs = updated.filter((m) => m.isCustom);
        window.localStorage.setItem(STORAGE_KEY_CUSTOM_MISSIONS, JSON.stringify(customs));
      } catch {
        // Ignore storage error
      }
      tacticalAudio.playKaizenInstall();
      return { ok: true };
    },

    setActiveTool: (tool) => {
      tacticalAudio.playToolSwitch();
      if (tool === 'ar_spaghetti') {
        set({ activeTool: tool, arSpaghettiActive: true });
      } else {
        set({ activeTool: tool });
      }
    },

    toggleArSpaghetti: () => {
      tacticalAudio.playToolSwitch();
      const next = !get().arSpaghettiActive;
      set({ arSpaghettiActive: next });
    },

    setWarRoomOpen: (open, tab) => {
      if (open && typeof document !== 'undefined' && document.pointerLockElement) {
        document.exitPointerLock();
      }
      tacticalAudio.playToolSwitch();
      set((s) => ({
        warRoomOpen: open,
        warRoomTab: tab ?? s.warRoomTab,
        activeInterviewStationId: open ? null : s.activeInterviewStationId,
      }));
    },

    setActiveInterviewStation: (stationId) => {
      if (stationId && typeof document !== 'undefined' && document.pointerLockElement) {
        document.exitPointerLock();
      }
      set({ activeInterviewStationId: stationId });
    },

    setDebriefOpen: (open) => {
      if (open && typeof document !== 'undefined' && document.pointerLockElement) {
        document.exitPointerLock();
      }
      set({ debriefOpen: open });
    },

    setPointerLocked: (locked) => set({ pointerLocked: locked }),
    setPlayerPose: (pose) => set({ playerPose: pose }),
    setAimTarget: (target) => set({ aimTarget: target }),
    triggerHitmarker: (tone) => set({ hitmarker: { tone, ts: Date.now() } }),
    clearToast: () => set({ toast: null }),

    scanStation: (stationId) => {
      const mission = getActiveMission();
      const metrics = get().metrics;
      if (!mission || !metrics) return;
      tacticalAudio.playLaserScan();
      const st = metrics.stations.find((s) => s.stationId === stationId);
      const cfg = mission.stations.find((s) => s.id === stationId);
      if (!st || !cfg) return;
      const scanned = get().scannedStationIds.includes(stationId)
        ? get().scannedStationIds
        : [...get().scannedStationIds, stationId];
      set({ scannedStationIds: scanned });
      const lang = get().language;
      const status = st.exceedsTakt
        ? lang === 'ar'
          ? 'عنق زجاجة!'
          : 'BOTTLENECK!'
        : lang === 'ar'
          ? 'تحت التاكت'
          : 'Under Takt';
      showToast(
        `${cfg.code} (${lang === 'ar' ? cfg.name.ar : cfg.name.en}) — CT: ${st.cycleTimeSec}s | ${status}`,
        st.exceedsTakt ? 'warn' : 'info'
      );
    },

    measureStationStopwatch: (stationId) => {
      const mission = getActiveMission();
      const metrics = get().metrics;
      if (!mission || !metrics) return;
      tacticalAudio.playStopwatchTick();
      const st = metrics.stations.find((s) => s.stationId === stationId);
      const cfg = mission.stations.find((s) => s.id === stationId);
      if (!st || !cfg) return;
      const timed = get().timedStationIds.includes(stationId)
        ? get().timedStationIds
        : [...get().timedStationIds, stationId];
      set({
        timedStationIds: timed,
        stopwatchReading: {
          stationCode: cfg.code,
          sec: st.cycleTimeSec,
          takt: metrics.taktTimeSec,
        },
      });
      const lang = get().language;
      showToast(
        lang === 'ar'
          ? `تم تسجيل الزمن: ${cfg.code} = ${st.cycleTimeSec} ثانية (التاكت: ${metrics.taktTimeSec}ث)`
          : `Time Study Recorded: ${cfg.code} = ${st.cycleTimeSec}s (Takt: ${metrics.taktTimeSec}s)`,
        st.exceedsTakt ? 'warn' : 'success'
      );
    },

    clearClutterItem: (clutterId) => {
      const mission = getActiveMission();
      if (!mission) return;
      if (get().clearedClutterIds.includes(clutterId)) return;
      const item = mission.clutterItems.find((c) => c.id === clutterId);
      if (!item) return;

      tacticalAudio.playRedTagFire();
      const clearedClutterIds = [...get().clearedClutterIds, clutterId];
      let collectedEvidenceIds = get().collectedEvidenceIds;
      if (item.unlocksEvidenceId && !collectedEvidenceIds.includes(item.unlocksEvidenceId)) {
        collectedEvidenceIds = [...collectedEvidenceIds, item.unlocksEvidenceId];
      }

      const nextMetrics = recomputeMetrics({ clearedClutterIds, collectedEvidenceIds });
      set({ clearedClutterIds, collectedEvidenceIds, metrics: nextMetrics });

      const lang = get().language;
      showToast(
        lang === 'ar'
          ? `تم وسْم وإزالة: ${item.label.ar} ${item.motionSavingSec > 0 ? `(-${item.motionSavingSec}ث هدر)` : ''}`
          : `5S Red-Tagged & Cleared: ${item.label.en} ${item.motionSavingSec > 0 ? `(-${item.motionSavingSec}s waste)` : ''}`,
        'success'
      );

      if (clearedClutterIds.length >= mission.clutterItems.length) {
        triggerRadio(mission, '5s_done');
      }
    },

    collectFieldEvidence: (evidenceId) => {
      const mission = getActiveMission();
      if (!mission) return;
      const card = mission.evidenceCards.find((e) => e.id === evidenceId);
      if (!card) return;
      tacticalAudio.playLaserScan();
      if (get().collectedEvidenceIds.includes(evidenceId)) {
        showToast(
          get().language === 'ar'
            ? `الدليل ${card.code} محفوظ بالفعل في غرفة التحليل`
            : `Evidence ${card.code} already logged in War Room`,
          'info'
        );
        return;
      }
      const collectedEvidenceIds = [...get().collectedEvidenceIds, evidenceId];
      set({ collectedEvidenceIds });
      showToast(
        get().language === 'ar'
          ? `تم التقاط دليل ميداني جديد: ${card.title.ar}`
          : `Field Evidence Logged: ${card.title.en}`,
        'success'
      );
    },

    answerInterviewOption: (stationId, optionId) => {
      const mission = getActiveMission();
      const lang = get().language;
      if (!mission) return { reply: '', trust: 50 };
      const iv = mission.interviews.find((i) => i.stationId === stationId);
      const opt = iv?.options.find((o) => o.id === optionId);
      if (!iv || !opt) return { reply: '', trust: 50 };

      const currentTrust = get().operatorTrustByStation[stationId] ?? iv.initialTrust;
      const nextTrust = Math.max(0, Math.min(100, currentTrust + opt.trustDelta));
      const operatorTrustByStation = { ...get().operatorTrustByStation, [stationId]: nextTrust };

      let collectedEvidenceIds = get().collectedEvidenceIds;
      let unlockedEvidence: string | undefined;
      if (opt.unlocksEvidenceId && !collectedEvidenceIds.includes(opt.unlocksEvidenceId)) {
        collectedEvidenceIds = [...collectedEvidenceIds, opt.unlocksEvidenceId];
        unlockedEvidence = opt.unlocksEvidenceId;
        tacticalAudio.playKaizenInstall();
      } else if (opt.style === 'blame') {
        tacticalAudio.playAlertError();
      } else {
        tacticalAudio.playLaserScan();
      }

      set({ operatorTrustByStation, collectedEvidenceIds });
      return {
        reply: lang === 'ar' ? opt.reply.ar : opt.reply.en,
        trust: nextTrust,
        unlockedEvidence,
      };
    },

    solveFiveWhyStep: (level, choiceId) => {
      const mission = getActiveMission();
      const lang = get().language;
      if (!mission) return { correct: false, feedback: '' };
      const step = mission.fiveWhys.find((w) => w.level === level);
      const choice = step?.choices.find((c) => c.id === choiceId);
      if (!step || !choice) return { correct: false, feedback: '' };

      if (choice.isCorrect) {
        tacticalAudio.playKaizenInstall();
        const nextCount = Math.max(get().fiveWhysSolvedCount, level);
        const nextMetrics = recomputeMetrics({ fiveWhysSolvedCount: nextCount });
        set({ fiveWhysSolvedCount: nextCount, metrics: nextMetrics });
        if (nextCount >= mission.fiveWhys.length) {
          triggerRadio(mission, 'root_cause_done');
        }
      } else {
        tacticalAudio.playAlertError();
      }

      return {
        correct: choice.isCorrect,
        feedback: lang === 'ar' ? choice.feedback.ar : choice.feedback.en,
      };
    },

    moveWorkElement: (fromStationId, toStationId, elementId) => {
      const mission = getActiveMission();
      const currentMetrics = get().metrics;
      if (!mission || !currentMetrics || fromStationId === toStationId) return;

      const fromList = get().stationElements[fromStationId] ?? [];
      const toList = get().stationElements[toStationId] ?? [];
      const element = fromList.find((e) => e.id === elementId);
      if (!element || !element.movable) return;

      const trap = isLocalOptimizationMove(mission.stations, currentMetrics, fromStationId);

      const nextElements: Record<string, WorkElement[]> = {
        ...get().stationElements,
        [fromStationId]: fromList.filter((e) => e.id !== elementId),
        [toStationId]: [...toList, element],
      };

      const nextMetrics = recomputeMetrics({ stationElements: nextElements });
      set({
        stationElements: nextElements,
        metrics: nextMetrics,
        localOptTrapTriggered: trap || get().localOptTrapTriggered,
      });

      if (trap) {
        tacticalAudio.playAlertError();
        triggerRadio(mission, 'local_opt_trap');
      } else {
        tacticalAudio.playToolSwitch();
      }
    },

    installKaizenAtStation: (stationId) => {
      const mission = getActiveMission();
      const lang = get().language;
      if (!mission) return;
      const st = mission.stations.find((s) => s.id === stationId);
      const slot = st?.kaizenSlot;
      if (!slot) return;

      if (get().installedKaizenIds.includes(slot.actionId)) {
        showToast(lang === 'ar' ? 'تم تثبيت هذا الحل الهندسي بالفعل!' : 'Countermeasure already installed!', 'info');
        return;
      }

      if (
        slot.requiresRootCause &&
        mission.fiveWhys.length > 0 &&
        get().fiveWhysSolvedCount < mission.fiveWhys.length
      ) {
        tacticalAudio.playAlertError();
        showToast(
          lang === 'ar'
            ? 'مرفوض! أثبت السبب الجذري أولاً في لوحة 5 Whys (اضغط Tab) قبل الصرف على التركيب!'
            : 'Blocked! Verify Root Cause in War Room 5 Whys [Tab] before installing!',
          'error'
        );
        return;
      }

      const installedKaizenIds = [...get().installedKaizenIds, slot.actionId];
      const nextMetrics = recomputeMetrics({ installedKaizenIds });
      set({ installedKaizenIds, metrics: nextMetrics });
      tacticalAudio.playKaizenInstall();

      showToast(
        lang === 'ar'
          ? `تم التثبيت بنجاح: ${slot.label.ar} (-${slot.timeReductionSec}ث)`
          : `Installed: ${slot.label.en} (-${slot.timeReductionSec}s)`,
        'success'
      );
      triggerRadio(mission, 'kaizen_installed');
    },

    finishShiftAndEvaluate: () => {
      const mission = getActiveMission();
      const metrics = get().metrics;
      if (!mission || !metrics) return;

      if (typeof document !== 'undefined' && document.pointerLockElement) {
        document.exitPointerLock();
      }

      if (metrics.allWinConditionsMet) {
        tacticalAudio.playVictory();
        const alreadyDone = get().completedMissionIds.includes(mission.id);
        const completedMissionIds = alreadyDone
          ? get().completedMissionIds
          : [...get().completedMissionIds, mission.id];

        const competencies = { ...get().competencies };
        if (!alreadyDone) {
          for (const [key, delta] of Object.entries(mission.competencyRewards)) {
            const k = key as CompetencyKey;
            competencies[k] = Math.min(100, (competencies[k] ?? 0) + (delta ?? 0));
          }
        }
        set({ completedMissionIds, competencies, debriefOpen: true });
        saveProgress({
          completedMissionIds,
          competencies,
          language: get().language,
        });
      } else {
        tacticalAudio.playAlertError();
        set({ debriefOpen: true });
      }
    },
  };
});
