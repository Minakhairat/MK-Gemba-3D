import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Crosshair,
  Eye,
  Flag,
  LayoutDashboard,
  Maximize2,
  Radio,
  Tag,
  Timer,
  Volume2,
  VolumeX,
  Wrench,
  Zap,
} from 'lucide-react';
import { pickText, TRANSLATIONS } from '../i18n/translations';
import { useGameStore } from '../store/useGameStore';
import type { MobileControlState } from '../three/FactoryScene3D';
import type { MissionObjective, MissionSchema, TacticalToolId } from '../types/mission';
import { requestNativeLandscapeLock } from './LandscapeViewport';
import { MkBrandLogo } from './MkBrandLogo';

interface TacticalHudProps {
  mission: MissionSchema;
  mobileInputRef: React.MutableRefObject<MobileControlState>;
  isRotated90: boolean;
}

const TOOL_ORDER: { id: TacticalToolId; num: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'laser_scanner', num: '1', icon: Crosshair },
  { id: 'ar_spaghetti', num: '2', icon: Eye },
  { id: 'stopwatch', num: '3', icon: Timer },
  { id: 'red_tag_5s', num: '4', icon: Tag },
  { id: 'kaizen_build', num: '5', icon: Wrench },
];

export const TacticalHud: React.FC<TacticalHudProps> = ({ mission, mobileInputRef, isRotated90 }) => {
  const {
    language,
    toggleLanguage,
    soundMuted,
    toggleMute,
    metrics,
    activeTool,
    setActiveTool,
    arSpaghettiActive,
    timedStationIds,
    stopwatchReading,
    clearedClutterIds,
    collectedEvidenceIds,
    installedKaizenIds,
    fiveWhysSolvedCount,
    activeRadio,
    toast,
    clearToast,
    playerPose,
    aimTarget,
    hitmarker,
    pointerLocked,
    setWarRoomOpen,
    finishShiftAndEvaluate,
    returnToHub,
  } = useGameStore();

  const t = TRANSLATIONS[language];
  const [touchMode, setTouchMode] = useState(false);
  const [objectivesCollapsed, setObjectivesCollapsed] = useState(false);
  const [deployBannerVisible, setDeployBannerVisible] = useState(true);
  const [showHitmarker, setShowHitmarker] = useState(false);
  const [adsActive, setAdsActive] = useState(false);
  const [isSprintingTouch, setIsSprintingTouch] = useState(false);

  const joyTouchId = useRef<number | null>(null);
  const joyOrigin = useRef<{ x: number; y: number } | null>(null);
  const lookTouchId = useRef<number | null>(null);
  const lookLast = useRef<{ x: number; y: number } | null>(null);
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    if (isTouch) {
      setTouchMode(true);
    }
  }, []);

  // Cinematic 1.2s tactical deploy overlay
  useEffect(() => {
    setDeployBannerVisible(true);
    const id = setTimeout(() => setDeployBannerVisible(false), 1250);
    return () => clearTimeout(id);
  }, [mission.id]);

  // Crisp CoD-style 220ms Hitmarker flash
  useEffect(() => {
    if (!hitmarker) return;
    setShowHitmarker(true);
    const id = setTimeout(() => setShowHitmarker(false), 220);
    return () => clearTimeout(id);
  }, [hitmarker]);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => clearToast(), 3600);
    return () => clearTimeout(id);
  }, [toast, clearToast]);

  if (!metrics) return null;

  /**
   * Maps screen-space touch delta to game-space delta, accounting for forced +90deg CSS rotation.
   */
  const mapDelta = (rawDx: number, rawDy: number) => {
    if (!isRotated90) return { dx: rawDx, dy: rawDy };
    return { dx: rawDy, dy: -rawDx };
  };

  const isObjectiveDone = (obj: MissionObjective): boolean => {
    switch (obj.type) {
      case 'toggle_ar_spaghetti':
        return arSpaghettiActive;
      case 'measure_stopwatch':
        return obj.targetId ? timedStationIds.includes(obj.targetId) : timedStationIds.length > 0;
      case 'clear_all_5s':
        return clearedClutterIds.length >= (obj.targetCount ?? mission.clutterItems.length);
      case 'collect_evidence':
        return collectedEvidenceIds.length >= (obj.targetCount ?? mission.evidenceCards.length);
      case 'solve_5whys':
        return mission.fiveWhys.length === 0 || fiveWhysSolvedCount >= mission.fiveWhys.length;
      case 'balance_line': {
        const primary = mission.stations.find((s) => s.isPrimaryBottleneck);
        const stMet = metrics.stations.find((s) => s.stationId === primary?.id);
        if (!stMet) return metrics.bottleneckCycleTimeSec <= metrics.taktTimeSec;
        return stMet.vaSec + stMet.nvaSec <= metrics.taktTimeSec;
      }
      case 'install_kaizen':
        return obj.targetId ? installedKaizenIds.includes(obj.targetId) : installedKaizenIds.length > 0;
      default:
        return false;
    }
  };

  const headingDeg = (((-playerPose.yaw * 180) / Math.PI) % 360 + 360) % 360;
  const primaryStation =
    mission.stations.find((s) => s.id === metrics.bottleneckStationId) ?? mission.stations[0];
  const dx = primaryStation.position[0] - playerPose.x;
  const dz = primaryStation.position[2] - playerPose.z;
  const distToBottleneck = Math.round(Math.hypot(dx, dz));
  const bearingToTarget = ((Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360;
  let relBearing = ((bearingToTarget - headingDeg + 540) % 360) - 180;
  relBearing = Math.max(-75, Math.min(75, relBearing));

  const remainingTags = Math.max(0, mission.shiftConfig.redTagAmmo - clearedClutterIds.length);
  const allObjectivesDone = mission.objectives.every(isObjectiveDone);

  const toRadar = (wx: number, wz: number) => ({
    rx: 60 + (wx / 16) * 50,
    ry: 60 + (wz / 18) * 50,
  });
  const playerRadar = toRadar(playerPose.x, playerPose.z);

  const sqdcpColors = {
    green: 'bg-emerald-500',
    amber: 'bg-amber-400',
    red: 'bg-red-600 animate-pulse',
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-2 sm:p-3.5 select-none pt-safe pb-safe overflow-hidden">
      {/* FULL RIGHT-HALF TOUCH CAMERA LOOK SURFACE (CoD Mobile Style!) */}
      {touchMode && (
        <div
          className="pointer-events-auto absolute top-14 bottom-16 right-0 w-[56%] z-10 touch-none"
          onTouchStart={(e) => {
            if (lookTouchId.current !== null) return;
            const touch = e.changedTouches[0];
            lookTouchId.current = touch.identifier;
            lookLast.current = { x: touch.clientX, y: touch.clientY };
          }}
          onTouchMove={(e) => {
            if (lookTouchId.current === null || !lookLast.current) return;
            for (let i = 0; i < e.changedTouches.length; i++) {
              const touch = e.changedTouches[i];
              if (touch.identifier === lookTouchId.current) {
                const { dx: lx, dy: ly } = mapDelta(
                  touch.clientX - lookLast.current.x,
                  touch.clientY - lookLast.current.y
                );
                mobileInputRef.current.lookDeltaX += lx;
                mobileInputRef.current.lookDeltaY += ly;
                lookLast.current = { x: touch.clientX, y: touch.clientY };
                break;
              }
            }
          }}
          onTouchEnd={(e) => {
            for (let i = 0; i < e.changedTouches.length; i++) {
              if (e.changedTouches[i].identifier === lookTouchId.current) {
                lookTouchId.current = null;
                lookLast.current = null;
                break;
              }
            }
          }}
        />
      )}

      {/* CINEMATIC OPERATION DEPLOYMENT SPLASH */}
      {deployBannerVisible && (
        <div className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center bg-[#080C14]/55 backdrop-blur-[2px] transition-opacity duration-500">
          <div className="border-y-2 border-red-600 bg-[#0F172A]/90 px-8 py-4 text-center shadow-2xl">
            <div className="font-mono-tabular text-[11px] tracking-[0.28em] text-red-400 font-bold">
              MK GEMBA OPS // {mission.code} // SECTOR LIVE
            </div>
            <div className="text-lg sm:text-2xl font-extrabold text-white mt-1">
              {pickText(mission.title, language)}
            </div>
          </div>
        </div>
      )}

      {/* TOP TACTICAL BAR */}
      <div className="relative z-20 flex items-start justify-between gap-2" dir="ltr">
        {/* Top-Left: Circular Radar + SQDCP + Quick Controls */}
        <div className="flex items-start gap-2 pointer-events-auto">
          <div className="relative h-20 w-20 sm:h-26 sm:w-26 rounded-full mk-glass-dark border-2 border-slate-700/90 shadow-xl overflow-hidden shrink-0">
            <svg viewBox="0 0 120 120" className="h-full w-full">
              <circle cx="60" cy="60" r="54" fill="none" stroke="rgba(148,163,184,0.16)" strokeWidth="1" />
              <circle cx="60" cy="60" r="32" fill="none" stroke="rgba(148,163,184,0.14)" strokeWidth="1" />
              <line x1="60" y1="4" x2="60" y2="116" stroke="rgba(148,163,184,0.12)" strokeWidth="1" />
              <line x1="4" y1="60" x2="116" y2="60" stroke="rgba(148,163,184,0.12)" strokeWidth="1" />
              <rect x="36" y="20" width="7" height="80" rx="2" fill="rgba(148,163,184,0.34)" />
              <rect x="77" y="20" width="7" height="80" rx="2" fill="rgba(148,163,184,0.34)" />
              {mission.stations.map((st) => {
                const pt = toRadar(st.position[0], st.position[2]);
                const met = metrics.stations.find((s) => s.stationId === st.id);
                const alert = Boolean(met?.exceedsTakt);
                return (
                  <g key={st.id}>
                    {alert && <circle cx={pt.rx} cy={pt.ry} r="7.5" fill="rgba(220,38,38,0.35)" />}
                    <circle cx={pt.rx} cy={pt.ry} r={alert ? 4 : 2.8} fill={alert ? '#EF4444' : '#10B981'} />
                  </g>
                );
              })}
              {mission.clutterItems.map((cl) => {
                if (clearedClutterIds.includes(cl.id)) return null;
                const pt = toRadar(cl.position[0], cl.position[2]);
                return <circle key={cl.id} cx={pt.rx} cy={pt.ry} r="2.8" fill="#F59E0B" />;
              })}
              {mission.evidenceCards.map((ev) => {
                if (!ev.worldPosition || collectedEvidenceIds.includes(ev.id)) return null;
                const pt = toRadar(ev.worldPosition[0], ev.worldPosition[2]);
                return <circle key={ev.id} cx={pt.rx} cy={pt.ry} r="3.2" fill="#38BDF8" />;
              })}
              <g transform={`translate(${playerRadar.rx}, ${playerRadar.ry}) rotate(${headingDeg})`}>
                <polygon points="0,-9 -6,6 0,3 6,6" fill="#FFFFFF" />
                <path d="M0,-2 L-13,-24 L13,-24 Z" fill="rgba(220,38,38,0.25)" />
              </g>
            </svg>
          </div>

          <div className="flex flex-col gap-1">
            <div className="mk-glass rounded-lg px-2 py-1 flex items-center gap-1.5">
              {(['safety', 'quality', 'delivery', 'cost', 'people'] as const).map((k, idx) => (
                <div key={k} className="flex items-center gap-0.5">
                  <span className="font-mono-tabular text-[9px] font-bold text-slate-300">
                    {['S', 'Q', 'D', 'C', 'P'][idx]}
                  </span>
                  <span className={`h-2 w-2 rounded-full ${sqdcpColors[metrics.sqdcp[k]]}`} />
                </div>
              ))}
            </div>
            <div className="flex items-center gap-1 flex-wrap">
              <button
                onClick={toggleLanguage}
                className="mk-glass rounded-md px-2 py-1 text-[10px] font-bold text-white hover:border-red-500 cursor-pointer"
              >
                {language === 'ar' ? 'EN' : 'عربي'}
              </button>
              <button
                onClick={toggleMute}
                className="mk-glass rounded-md p-1 text-slate-200 hover:text-white cursor-pointer"
                title={soundMuted ? t.controls.soundOff : t.controls.soundOn}
              >
                {soundMuted ? <VolumeX className="h-3.5 w-3.5 text-red-400" /> : <Volume2 className="h-3.5 w-3.5" />}
              </button>
              {touchMode && (
                <button
                  onClick={() => void requestNativeLandscapeLock()}
                  className="mk-glass rounded-md p-1 text-slate-200 hover:text-white cursor-pointer"
                  title="Fullscreen Landscape"
                >
                  <Maximize2 className="h-3.5 w-3.5 text-red-400" />
                </button>
              )}
              <button
                onClick={returnToHub}
                className="mk-glass rounded-md px-2 py-1 text-[10px] font-semibold text-slate-300 hover:text-white cursor-pointer"
              >
                {t.backToHub}
              </button>
            </div>
          </div>
        </div>

        {/* Top-Center: Tactical Compass + Live KPI Strip */}
        <div className="flex flex-col items-center gap-1">
          <div className="relative w-56 sm:w-76 h-11 mk-glass-dark rounded-lg px-3 pt-1 pb-0.5 flex flex-col justify-between font-mono-tabular text-[10px] text-slate-400 overflow-hidden">
            <div className="flex items-center justify-between w-full leading-none">
              <span>NW</span>
              <span>330</span>
              <span className="text-white font-bold">N</span>
              <span>030</span>
              <span>NE</span>
            </div>
            <div className="relative h-4 w-full">
              <div
                className="absolute top-0 -translate-x-1/2 flex items-center gap-1 transition-all duration-100"
                style={{ left: `${50 + (relBearing / 75) * 40}%` }}
              >
                <div className="h-2 w-2 rotate-45 bg-red-600 border border-white shrink-0" />
                <span className="text-[10px] font-bold text-red-400 whitespace-nowrap">
                  {distToBottleneck}{t.kpi.meters}
                </span>
              </div>
            </div>
          </div>

          <div className="mk-glass rounded-lg px-2.5 py-0.5 flex items-center gap-2 font-mono-tabular text-[11px]">
            <span className={metrics.oee >= mission.winConditions.minOee ? 'text-emerald-400 font-bold' : 'text-red-400 font-bold'}>
              OEE:{Math.round(metrics.oee * 100)}%
            </span>
            <span className="text-slate-600">|</span>
            <span className="text-slate-200">
              {t.kpi.takt}:{metrics.taktTimeSec}{t.kpi.secUnit}
            </span>
            <span className="text-slate-600">|</span>
            <span className={metrics.bottleneckCycleTimeSec <= metrics.taktTimeSec ? 'text-emerald-400 font-bold' : 'text-amber-400 font-bold'}>
              CT:{metrics.bottleneckCycleTimeSec}{t.kpi.secUnit}
            </span>
            <span className="hidden sm:inline text-slate-600">|</span>
            <span className="hidden sm:inline text-slate-300">WIP:{metrics.totalWip}</span>
          </div>
        </div>

        {/* Top-Right: MK Logo + Collapsible Tactical Objectives */}
        <div className="flex flex-col items-end gap-1.5 max-w-[205px] sm:max-w-[265px]" dir={language === 'ar' ? 'rtl' : 'ltr'}>
          <div className="hidden sm:block mk-glass rounded-xl px-2.5 py-1.5 pointer-events-auto">
            <MkBrandLogo compact />
          </div>

          <div className="pointer-events-auto mk-glass-dark rounded-xl p-2 sm:p-2.5 w-full border-s-2 border-s-red-600">
            <button
              onClick={() => setObjectivesCollapsed((v) => !v)}
              className="w-full text-[10px] sm:text-[11px] font-extrabold text-red-400 uppercase tracking-wide flex items-center justify-between gap-2 cursor-pointer"
            >
              <span>{t.tacticalObjectives}</span>
              <span className="flex items-center gap-1 font-mono-tabular text-slate-300">
                {mission.objectives.filter(isObjectiveDone).length}/{mission.objectives.length}
                {objectivesCollapsed ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
              </span>
            </button>

            {!objectivesCollapsed && (
              <ul className="mt-1.5 space-y-1 max-h-32 overflow-y-auto">
                {mission.objectives.map((obj) => {
                  const done = isObjectiveDone(obj);
                  return (
                    <li
                      key={obj.id}
                      className={`flex items-start gap-1.5 text-[10px] sm:text-[11px] leading-snug ${
                        done ? 'text-emerald-400 line-through opacity-75' : 'text-slate-100 font-medium'
                      }`}
                    >
                      {done ? (
                        <CheckCircle2 className="h-3 w-3 shrink-0 mt-0.5 text-emerald-400" />
                      ) : (
                        <Circle className="h-3 w-3 shrink-0 mt-0.5 text-red-500" />
                      )}
                      <span>{pickText(obj.title, language)}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>

      {/* CENTER TACTICAL CROSSHAIR + CoD HITMARKER + LOCK-ON CALLOUT */}
      <div className="relative z-20 flex-1 flex items-center justify-center pointer-events-none">
        <div className="relative flex items-center justify-center">
          {/* Dynamic FPS Reticle */}
          <div
            className={`h-7 w-7 rounded-full border transition-all duration-100 flex items-center justify-center ${
              aimTarget?.isAlert
                ? 'border-red-500 scale-125 shadow-[0_0_12px_rgba(239,68,68,0.6)]'
                : aimTarget
                  ? 'border-emerald-400 scale-110'
                  : 'border-white/45'
            }`}
          >
            <div
              className={`h-1.5 w-1.5 rounded-full ${
                aimTarget?.isAlert ? 'bg-red-500' : aimTarget ? 'bg-emerald-400' : 'bg-white/85'
              }`}
            />
          </div>

          {/* Call of Duty Diagonal Hitmarker X-Flash */}
          {showHitmarker && hitmarker && (
            <svg
              viewBox="0 0 40 40"
              className={`absolute h-10 w-10 ${
                hitmarker.tone === 'emerald'
                  ? 'text-emerald-400'
                  : hitmarker.tone === 'crimson'
                    ? 'text-red-500'
                    : 'text-amber-300'
              }`}
            >
              <line x1="6" y1="6" x2="14" y2="14" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
              <line x1="34" y1="6" x2="26" y2="14" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
              <line x1="6" y1="34" x2="14" y2="26" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
              <line x1="34" y1="34" x2="26" y2="26" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
            </svg>
          )}

          {/* Target Lock-On Holographic Telemetry Card */}
          {aimTarget && (
            <div className="absolute bottom-10 whitespace-nowrap mk-glass-dark rounded-lg px-3 py-1.5 border border-red-500/60 shadow-xl text-center">
              <div className="text-xs font-extrabold text-white flex items-center justify-center gap-2">
                <span>{aimTarget.title}</span>
                <span className="font-mono-tabular text-[10px] text-slate-400">
                  {aimTarget.distance}{t.kpi.meters}
                </span>
              </div>
              <div className={`text-[10px] font-mono-tabular mt-0.5 ${aimTarget.isAlert ? 'text-red-400 font-bold' : 'text-slate-300'}`}>
                {aimTarget.subtitle}
              </div>
              <div className="mt-1 inline-block rounded bg-red-600/25 border border-red-500/50 px-2 py-0.5 text-[10px] font-bold text-red-200">
                {aimTarget.actionHint}
              </div>
            </div>
          )}
        </div>

        {/* Active Stopwatch Readout */}
        {stopwatchReading && activeTool === 'stopwatch' && (
          <div className="absolute top-3 mk-glass-dark rounded-xl border border-amber-500/50 px-3.5 py-1.5 font-mono-tabular text-center">
            <div className="text-[9px] text-amber-400 font-bold">TIME STUDY // {stopwatchReading.stationCode}</div>
            <div className="text-lg font-extrabold text-white">
              00:{String(Math.round(stopwatchReading.sec)).padStart(2, '0')}.0
            </div>
          </div>
        )}

        {/* Toast Notification */}
        {toast && (
          <div
            className={`absolute top-1 rounded-lg px-3.5 py-1.5 text-xs font-bold shadow-xl border ${
              toast.tone === 'success'
                ? 'bg-emerald-950/90 border-emerald-500/60 text-emerald-200'
                : toast.tone === 'error'
                  ? 'bg-red-950/90 border-red-500/70 text-red-200'
                  : toast.tone === 'warn'
                    ? 'bg-amber-950/90 border-amber-500/60 text-amber-200'
                    : 'bg-slate-900/90 border-slate-600 text-slate-100'
            }`}
          >
            {toast.text}
          </div>
        )}

        {/* Desktop Controls Hint */}
        {!touchMode && !pointerLocked && (
          <div className="absolute bottom-2 mk-glass rounded-full px-3.5 py-1 text-[10px] text-slate-300">
            {t.controls.desktopHint} • {language === 'ar' ? 'Shift للجري • كليك يمين تقريب' : 'Shift Sprint • Right-Click Zoom'}
          </div>
        )}
      </div>

      {/* CALL OF DUTY MOBILE PRO TOUCH CONTROLS (Left Joystick w/ Sprint + Right Fire & ADS Cluster) */}
      {touchMode && (
        <div className="pointer-events-none absolute inset-x-0 bottom-16 z-30 flex items-end justify-between px-4" dir="ltr">
          {/* Left Smooth Virtual Joystick with Auto-Sprint Ring */}
          <div
            className={`pointer-events-auto relative h-28 w-28 rounded-full bg-slate-950/55 border-2 flex items-center justify-center touch-none transition ${
              isSprintingTouch ? 'border-red-500 shadow-[0_0_16px_rgba(220,38,38,0.5)]' : 'border-slate-500/50'
            }`}
            onTouchStart={(e) => {
              if (joyTouchId.current !== null) return;
              const touch = e.changedTouches[0];
              joyTouchId.current = touch.identifier;
              joyOrigin.current = { x: touch.clientX, y: touch.clientY };
            }}
            onTouchMove={(e) => {
              if (joyTouchId.current === null || !joyOrigin.current) return;
              for (let i = 0; i < e.changedTouches.length; i++) {
                const touch = e.changedTouches[i];
                if (touch.identifier === joyTouchId.current) {
                  const maxD = 44;
                  const { dx: rawX, dy: rawY } = mapDelta(
                    touch.clientX - joyOrigin.current.x,
                    touch.clientY - joyOrigin.current.y
                  );
                  const dist = Math.hypot(rawX, rawY);
                  const clamped = Math.min(maxD, dist);
                  const angle = Math.atan2(rawY, rawX);
                  const kx = Math.cos(angle) * clamped;
                  const ky = Math.sin(angle) * clamped;
                  setJoyKnob({ x: kx, y: ky });
                  const mx = kx / maxD;
                  const my = -ky / maxD;
                  const sprint = dist > maxD * 0.82 && my > 0.35;
                  setIsSprintingTouch(sprint);
                  mobileInputRef.current.moveX = mx;
                  mobileInputRef.current.moveY = my;
                  mobileInputRef.current.sprint = sprint;
                  break;
                }
              }
            }}
            onTouchEnd={(e) => {
              for (let i = 0; i < e.changedTouches.length; i++) {
                if (e.changedTouches[i].identifier === joyTouchId.current) {
                  joyTouchId.current = null;
                  joyOrigin.current = null;
                  setJoyKnob({ x: 0, y: 0 });
                  setIsSprintingTouch(false);
                  mobileInputRef.current.moveX = 0;
                  mobileInputRef.current.moveY = 0;
                  mobileInputRef.current.sprint = false;
                  break;
                }
              }
            }}
          >
            {isSprintingTouch && (
              <Zap className="absolute -top-5 h-4 w-4 text-red-400 animate-pulse" />
            )}
            <div
              className="h-11 w-11 rounded-full bg-red-600/90 border-2 border-white shadow-lg"
              style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
            />
          </div>

          {/* Right CoD-Mobile Tactical Action Cluster (ADS Zoom + Big Fire/Scan Trigger) */}
          <div className="pointer-events-auto flex items-center gap-2.5">
            <button
              onClick={() => {
                const next = !adsActive;
                setAdsActive(next);
                mobileInputRef.current.ads = next;
              }}
              className={`h-11 w-11 rounded-full border-2 flex items-center justify-center shadow-lg transition ${
                adsActive
                  ? 'bg-amber-500 border-white text-slate-950'
                  : 'bg-slate-900/75 border-slate-500 text-slate-200'
              }`}
              title="Zoom / ADS"
            >
              <Crosshair className="h-5 w-5" />
            </button>

            <button
              onTouchStart={(e) => {
                e.preventDefault();
                mobileInputRef.current.triggerAction = true;
              }}
              onClick={() => {
                mobileInputRef.current.triggerAction = true;
              }}
              className="h-16 w-16 rounded-full bg-red-600 active:scale-95 border-2 border-red-200 text-[11px] font-extrabold text-white shadow-2xl shadow-red-950/80 flex flex-col items-center justify-center leading-tight"
            >
              <span>{language === 'ar' ? 'تنفيذ' : 'FIRE'}</span>
              <span className="text-[9px] opacity-85">{language === 'ar' ? 'فحص' : 'SCAN'}</span>
            </button>
          </div>
        </div>
      )}

      {/* BOTTOM TACTICAL BAR */}
      <div className="relative z-20 flex items-end justify-between gap-2" dir="ltr">
        {/* Bottom-Left: CoD Radio Comms */}
        <div
          className="hidden md:flex items-center gap-2.5 mk-glass-dark rounded-xl px-3 py-2 max-w-sm border-l-2 border-l-emerald-500"
          dir={language === 'ar' ? 'rtl' : 'ltr'}
        >
          <div className="flex items-center gap-0.5 h-5 shrink-0">
            {[0, 120, 240, 80, 180].map((delay, i) => (
              <span key={i} className="w-1 rounded-full bg-emerald-400 wave-bar" style={{ animationDelay: `${delay}ms` }} />
            ))}
          </div>
          <div className="min-w-0">
            <div className="text-[10px] font-bold text-emerald-400 flex items-center gap-1">
              <Radio className="h-3 w-3" />
              <span>{activeRadio ? pickText(activeRadio.sender, language) : t.radioComms}</span>
            </div>
            <p className="text-[11px] text-slate-200 leading-snug line-clamp-2 mt-0.5">
              {activeRadio ? pickText(activeRadio.text, language) : t.controls.desktopHint}
            </p>
          </div>
        </div>

        {/* Bottom-Center: Compact 5-Slot Tactical Loadout */}
        <div className="pointer-events-auto flex items-center justify-center gap-1 mk-glass-dark rounded-xl p-1 mx-auto">
          {TOOL_ORDER.map(({ id, num, icon: Icon }) => {
            const active = activeTool === id || (id === 'ar_spaghetti' && arSpaghettiActive);
            return (
              <button
                key={id}
                id={`tool-slot-${id}`}
                onClick={() => setActiveTool(id)}
                className={`relative flex flex-col items-center justify-center rounded-lg px-2 sm:px-3 py-1 min-w-[48px] sm:min-w-[66px] transition cursor-pointer ${
                  active
                    ? 'bg-red-600 text-white shadow-md shadow-red-900/50'
                    : 'bg-slate-900/70 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <span className="absolute top-0.5 right-1 font-mono-tabular text-[8px] opacity-70">{num}</span>
                <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                <span className="text-[9px] sm:text-[10px] font-bold mt-0.5 truncate max-w-[56px]">
                  {t.tools[id].short}
                </span>
              </button>
            );
          })}
        </div>

        {/* Bottom-Right: Ammo Counter + War Room + Complete Shift */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          <div className="hidden lg:flex mk-glass-dark rounded-xl px-2.5 py-1.5 items-center gap-2.5 font-mono-tabular">
            <div className="text-right">
              <div className="text-[8px] text-slate-400">5S TAGS</div>
              <div className="text-sm font-extrabold text-white leading-none">
                {String(remainingTags).padStart(2, '0')}
                <span className="text-[10px] text-slate-500">/{mission.shiftConfig.redTagAmmo}</span>
              </div>
            </div>
            <div className="h-6 w-px bg-slate-700" />
            <div className="text-right">
              <div className="text-[8px] text-slate-400">OEE</div>
              <div className={`text-sm font-extrabold leading-none ${metrics.oee >= mission.winConditions.minOee ? 'text-emerald-400' : 'text-red-400'}`}>
                {Math.round(metrics.oee * 100)}%
              </div>
            </div>
          </div>

          <button
            id="btn-open-war-room"
            onClick={() => setWarRoomOpen(true)}
            className="flex items-center gap-1.5 rounded-xl border border-slate-600 bg-[#0F172A] hover:border-red-500 px-2.5 sm:px-3 py-2 text-[11px] font-bold text-white shadow-lg cursor-pointer"
          >
            <LayoutDashboard className="h-4 w-4 text-red-400" />
            <span>{language === 'ar' ? 'التحليل' : 'War Room'}</span>
          </button>

          <button
            id="btn-finish-shift"
            onClick={finishShiftAndEvaluate}
            className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-[11px] font-extrabold shadow-lg transition cursor-pointer ${
              allObjectivesDone || metrics.allWinConditionsMet
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white animate-pulse'
                : 'bg-red-600/90 hover:bg-red-500 text-white'
            }`}
          >
            <Flag className="h-3.5 w-3.5" />
            <span>{language === 'ar' ? 'إنهاء' : 'Finish'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
