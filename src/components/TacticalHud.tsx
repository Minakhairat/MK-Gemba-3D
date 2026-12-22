import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Crosshair,
  Eye,
  Flag,
  LayoutDashboard,
  Radio,
  Tag,
  Timer,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import { pickText, TRANSLATIONS } from '../i18n/translations';
import { useGameStore } from '../store/useGameStore';
import type { MobileControlState } from '../three/FactoryScene3D';
import type { MissionObjective, MissionSchema, TacticalToolId } from '../types/mission';
import { MkBrandLogo } from './MkBrandLogo';

interface TacticalHudProps {
  mission: MissionSchema;
  mobileInputRef: React.MutableRefObject<MobileControlState>;
}

const TOOL_ORDER: { id: TacticalToolId; num: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'laser_scanner', num: '1', icon: Crosshair },
  { id: 'ar_spaghetti', num: '2', icon: Eye },
  { id: 'stopwatch', num: '3', icon: Timer },
  { id: 'red_tag_5s', num: '4', icon: Tag },
  { id: 'kaizen_build', num: '5', icon: Wrench },
];

export const TacticalHud: React.FC<TacticalHudProps> = ({ mission, mobileInputRef }) => {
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
    pointerLocked,
    setWarRoomOpen,
    finishShiftAndEvaluate,
    returnToHub,
  } = useGameStore();

  const t = TRANSLATIONS[language];
  const [touchMode, setTouchMode] = useState(false);
  const joyOrigin = useRef<{ x: number; y: number } | null>(null);
  const lookLast = useRef<{ x: number; y: number } | null>(null);
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    if (isTouch) setTouchMode(true);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => clearToast(), 3800);
    return () => clearTimeout(id);
  }, [toast, clearToast]);

  if (!metrics) return null;

  // Evaluate each tactical objective dynamically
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
        // True once all non-waste tasks are balanced so bottleneck <= Takt + any remaining kaizen waste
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

  // Compute compass heading (0..360) and distance to primary bottleneck station
  const headingDeg = (((-playerPose.yaw * 180) / Math.PI) % 360 + 360) % 360;
  const primaryStation =
    mission.stations.find((s) => s.id === metrics.bottleneckStationId) ?? mission.stations[0];
  const dx = primaryStation.position[0] - playerPose.x;
  const dz = primaryStation.position[2] - playerPose.z;
  const distToBottleneck = Math.round(Math.hypot(dx, dz));
  const bearingToTarget = ((Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360;
  let relBearing = ((bearingToTarget - headingDeg + 540) % 360) - 180; // -180..180
  relBearing = Math.max(-75, Math.min(75, relBearing));

  const remainingTags = Math.max(0, mission.shiftConfig.redTagAmmo - clearedClutterIds.length);
  const allObjectivesDone = mission.objectives.every(isObjectiveDone);

  // Radar helper: convert factory (x, z) to radar SVG (0..120)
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
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-2.5 sm:p-4 select-none pt-safe pb-safe">
      {/* TOP TACTICAL BAR (Radar Left | Compass Center | MK Brand + Objectives Right) */}
      <div className="flex items-start justify-between gap-2" dir="ltr">
        {/* Top-Left: Call of Duty Circular Tactical Radar Minimap + SQDCP */}
        <div className="flex flex-col gap-2 pointer-events-auto">
          <div className="flex items-center gap-2">
            {/* Circular Radar */}
            <div className="relative h-24 w-24 sm:h-28 sm:w-28 rounded-full mk-glass-dark border-2 border-slate-700/90 shadow-xl overflow-hidden shrink-0">
              <svg viewBox="0 0 120 120" className="h-full w-full">
                {/* Radar rings & crosshair */}
                <circle cx="60" cy="60" r="54" fill="none" stroke="rgba(148,163,184,0.16)" strokeWidth="1" />
                <circle cx="60" cy="60" r="32" fill="none" stroke="rgba(148,163,184,0.14)" strokeWidth="1" />
                <line x1="60" y1="4" x2="60" y2="116" stroke="rgba(148,163,184,0.12)" strokeWidth="1" />
                <line x1="4" y1="60" x2="116" y2="60" stroke="rgba(148,163,184,0.12)" strokeWidth="1" />

                {/* Left Cooler Conveyor & Right Microwave Conveyor */}
                <rect x="36" y="20" width="7" height="80" rx="2" fill="rgba(148,163,184,0.32)" />
                <rect x="77" y="20" width="7" height="80" rx="2" fill="rgba(148,163,184,0.32)" />

                {/* Stations */}
                {mission.stations.map((st) => {
                  const pt = toRadar(st.position[0], st.position[2]);
                  const met = metrics.stations.find((s) => s.stationId === st.id);
                  const alert = Boolean(met?.exceedsTakt);
                  return (
                    <g key={st.id}>
                      {alert && (
                        <circle cx={pt.rx} cy={pt.ry} r="7" fill="rgba(220,38,38,0.35)" />
                      )}
                      <circle
                        cx={pt.rx}
                        cy={pt.ry}
                        r={alert ? 3.8 : 2.8}
                        fill={alert ? '#EF4444' : '#10B981'}
                      />
                    </g>
                  );
                })}

                {/* Uncleared 5S Clutter Dots */}
                {mission.clutterItems.map((cl) => {
                  if (clearedClutterIds.includes(cl.id)) return null;
                  const pt = toRadar(cl.position[0], cl.position[2]);
                  return <circle key={cl.id} cx={pt.rx} cy={pt.ry} r="2.6" fill="#F59E0B" />;
                })}

                {/* Uncollected Field Evidence Pings */}
                {mission.evidenceCards.map((ev) => {
                  if (!ev.worldPosition || collectedEvidenceIds.includes(ev.id)) return null;
                  const pt = toRadar(ev.worldPosition[0], ev.worldPosition[2]);
                  return <circle key={ev.id} cx={pt.rx} cy={pt.ry} r="3" fill="#38BDF8" />;
                })}

                {/* Player FOV Arrow */}
                <g transform={`translate(${playerRadar.rx}, ${playerRadar.ry}) rotate(${headingDeg})`}>
                  <polygon points="0,-9 -6,6 0,3 6,6" fill="#FFFFFF" />
                  <path d="M0,-2 L-12,-22 L12,-22 Z" fill="rgba(220,38,38,0.22)" />
                </g>
              </svg>
              <div className="absolute bottom-1 inset-x-0 text-center font-mono-tabular text-[9px] text-slate-400">
                GEMBA RADAR
              </div>
            </div>

            {/* Compact SQDCP + Utility Buttons */}
            <div className="flex flex-col gap-1.5">
              <div className="mk-glass rounded-lg px-2 py-1 flex items-center gap-1.5">
                {(['safety', 'quality', 'delivery', 'cost', 'people'] as const).map((k, idx) => (
                  <div key={k} className="flex items-center gap-1">
                    <span className="font-mono-tabular text-[10px] font-bold text-slate-300">
                      {['S', 'Q', 'D', 'C', 'P'][idx]}
                    </span>
                    <span className={`h-2 w-2 rounded-full ${sqdcpColors[metrics.sqdcp[k]]}`} />
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={toggleLanguage}
                  className="mk-glass rounded-md px-2 py-1 text-[11px] font-bold text-white hover:border-red-500 cursor-pointer"
                >
                  {language === 'ar' ? 'EN' : 'عربي'}
                </button>
                <button
                  onClick={toggleMute}
                  className="mk-glass rounded-md p-1.5 text-slate-200 hover:text-white cursor-pointer"
                  title={soundMuted ? t.controls.soundOff : t.controls.soundOn}
                >
                  {soundMuted ? <VolumeX className="h-3.5 w-3.5 text-red-400" /> : <Volume2 className="h-3.5 w-3.5" />}
                </button>
                <button
                  onClick={returnToHub}
                  className="mk-glass rounded-md px-2 py-1 text-[11px] font-semibold text-slate-300 hover:text-white cursor-pointer"
                >
                  {t.backToHub}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Top-Center: Call of Duty Tactical Compass Strip */}
        <div className="hidden md:flex flex-col items-center gap-1.5">
          <div className="relative w-76 h-12 mk-glass-dark rounded-lg px-3 pt-1.5 pb-1 flex flex-col justify-between font-mono-tabular text-[11px] text-slate-400 overflow-hidden">
            <div className="flex items-center justify-between w-full leading-none">
              <span>NW</span>
              <span>330</span>
              <span className="text-white font-bold">N</span>
              <span>030</span>
              <span>NE</span>
            </div>
            {/* Dynamic Objective Waypoint Pin on Lower Track */}
            <div className="relative h-4 w-full">
              <div
                className="absolute top-0 -translate-x-1/2 flex items-center gap-1 transition-all duration-100"
                style={{ left: `${50 + (relBearing / 75) * 40}%` }}
              >
                <div className="h-2 w-2 rotate-45 bg-red-600 border border-white shrink-0" />
                <span className="text-[10px] font-bold text-red-400 whitespace-nowrap">
                  {distToBottleneck}
                  {t.kpi.meters}
                </span>
              </div>
            </div>
          </div>

          {/* Live KPI Telemetry Pill */}
          <div className="mk-glass rounded-lg px-3 py-1 flex items-center gap-3 font-mono-tabular text-xs">
            <span className={metrics.oee >= mission.winConditions.minOee ? 'text-emerald-400 font-bold' : 'text-red-400 font-bold'}>
              OEE: {Math.round(metrics.oee * 100)}%
            </span>
            <span className="text-slate-600">|</span>
            <span className="text-slate-200">
              {t.kpi.takt}: {metrics.taktTimeSec}{t.kpi.secUnit}
            </span>
            <span className="text-slate-600">|</span>
            <span className={metrics.bottleneckCycleTimeSec <= metrics.taktTimeSec ? 'text-emerald-400 font-bold' : 'text-amber-400 font-bold'}>
              {t.kpi.cycle}: {metrics.bottleneckCycleTimeSec}{t.kpi.secUnit}
            </span>
            <span className="text-slate-600">|</span>
            <span className="text-slate-300">WIP: {metrics.totalWip}</span>
          </div>
        </div>

        {/* Top-Right: MK Gemba 3D Logo + Tactical Objectives Checklist */}
        <div className="flex flex-col items-end gap-2 max-w-[230px] sm:max-w-[280px]" dir={language === 'ar' ? 'rtl' : 'ltr'}>
          <div className="mk-glass rounded-xl px-3 py-2 pointer-events-auto">
            <MkBrandLogo compact />
          </div>

          <div className="mk-glass-dark rounded-xl p-2.5 sm:p-3 w-full space-y-1.5 border-s-2 border-s-red-600">
            <div className="text-[11px] font-extrabold text-red-400 uppercase tracking-wide flex items-center justify-between">
              <span>{t.tacticalObjectives}</span>
              <span className="font-mono-tabular text-slate-400">
                {mission.objectives.filter(isObjectiveDone).length}/{mission.objectives.length}
              </span>
            </div>
            <ul className="space-y-1">
              {mission.objectives.map((obj) => {
                const done = isObjectiveDone(obj);
                return (
                  <li
                    key={obj.id}
                    className={`flex items-start gap-1.5 text-[11px] leading-snug ${
                      done ? 'text-emerald-400 line-through opacity-80' : 'text-slate-200 font-medium'
                    }`}
                  >
                    {done ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5 text-emerald-400" />
                    ) : (
                      <Circle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-red-500" />
                    )}
                    <span>{pickText(obj.title, language)}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>

      {/* CENTER TACTICAL CROSSHAIR + LOCK-ON TELEMETRY + TOAST */}
      <div className="relative flex-1 flex items-center justify-center">
        {/* Precision FPS Crosshair */}
        <div className="relative flex items-center justify-center">
          <div
            className={`h-6 w-6 rounded-full border transition-all duration-100 flex items-center justify-center ${
              aimTarget?.isAlert
                ? 'border-red-500 scale-125'
                : aimTarget
                  ? 'border-emerald-400 scale-110'
                  : 'border-white/45'
            }`}
          >
            <div
              className={`h-1.5 w-1.5 rounded-full ${
                aimTarget?.isAlert ? 'bg-red-500' : aimTarget ? 'bg-emerald-400' : 'bg-white/80'
              }`}
            />
          </div>

          {/* Target Lock-On Holographic Callout */}
          {aimTarget && (
            <div className="absolute bottom-9 whitespace-nowrap mk-glass-dark rounded-lg px-3 py-2 border border-red-500/60 shadow-xl text-center">
              <div className="text-xs font-extrabold text-white flex items-center justify-center gap-2">
                <span>{aimTarget.title}</span>
                <span className="font-mono-tabular text-[10px] text-slate-400">
                  {aimTarget.distance}{t.kpi.meters}
                </span>
              </div>
              <div className={`text-[11px] font-mono-tabular mt-0.5 ${aimTarget.isAlert ? 'text-red-400 font-bold' : 'text-slate-300'}`}>
                {aimTarget.subtitle}
              </div>
              <div className="mt-1 inline-block rounded bg-red-600/25 border border-red-500/50 px-2 py-0.5 text-[10px] font-bold text-red-200">
                {aimTarget.actionHint}
              </div>
            </div>
          )}
        </div>

        {/* Active Stopwatch Readout Floating Badge */}
        {stopwatchReading && activeTool === 'stopwatch' && (
          <div className="absolute top-4 mk-glass-dark rounded-xl border border-amber-500/50 px-4 py-2 font-mono-tabular text-center">
            <div className="text-[10px] text-amber-400 font-bold">TIME STUDY // {stopwatchReading.stationCode}</div>
            <div className="text-xl font-extrabold text-white">
              00:{String(Math.round(stopwatchReading.sec)).padStart(2, '0')}.0
            </div>
            <div className="text-[10px] text-slate-400">
              TAKT: {stopwatchReading.takt}s
            </div>
          </div>
        )}

        {/* Toast Feedback Banner */}
        {toast && (
          <div
            className={`absolute top-2 rounded-lg px-4 py-2 text-xs font-bold shadow-xl border ${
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

        {/* Desktop Pointer Lock Hint */}
        {!touchMode && !pointerLocked && (
          <div className="absolute bottom-3 mk-glass rounded-full px-3.5 py-1 text-[11px] text-slate-300">
            {t.controls.desktopHint}
          </div>
        )}
      </div>

      {/* MOBILE PWA TOUCH CONTROLS OVERLAY (Virtual Joystick + Look Pad + Fire Button) */}
      {touchMode && (
        <div className="pointer-events-none fixed inset-x-0 bottom-24 z-30 flex items-end justify-between px-4" dir="ltr">
          {/* Left Virtual Joystick */}
          <div
            className="pointer-events-auto relative h-28 w-28 rounded-full bg-slate-900/60 border-2 border-slate-500/50 flex items-center justify-center touch-none"
            onTouchStart={(e) => {
              const touch = e.touches[0];
              joyOrigin.current = { x: touch.clientX, y: touch.clientY };
            }}
            onTouchMove={(e) => {
              if (!joyOrigin.current) return;
              const touch = e.touches[0];
              const maxD = 42;
              const dxJ = Math.max(-maxD, Math.min(maxD, touch.clientX - joyOrigin.current.x));
              const dyJ = Math.max(-maxD, Math.min(maxD, touch.clientY - joyOrigin.current.y));
              setJoyKnob({ x: dxJ, y: dyJ });
              mobileInputRef.current.moveX = dxJ / maxD;
              mobileInputRef.current.moveY = -dyJ / maxD;
            }}
            onTouchEnd={() => {
              joyOrigin.current = null;
              setJoyKnob({ x: 0, y: 0 });
              mobileInputRef.current.moveX = 0;
              mobileInputRef.current.moveY = 0;
            }}
          >
            <div
              className="h-11 w-11 rounded-full bg-red-600/85 border-2 border-white shadow-lg"
              style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
            />
          </div>

          {/* Right Look Pad + Primary Tactical Trigger Button */}
          <div className="flex flex-col items-end gap-2">
            <div
              className="pointer-events-auto h-24 w-32 rounded-xl bg-slate-900/35 border border-slate-600/40 flex items-center justify-center text-[10px] text-slate-300 touch-none"
              onTouchStart={(e) => {
                const touch = e.touches[0];
                lookLast.current = { x: touch.clientX, y: touch.clientY };
              }}
              onTouchMove={(e) => {
                if (!lookLast.current) return;
                const touch = e.touches[0];
                mobileInputRef.current.lookDeltaX += touch.clientX - lookLast.current.x;
                mobileInputRef.current.lookDeltaY += touch.clientY - lookLast.current.y;
                lookLast.current = { x: touch.clientX, y: touch.clientY };
              }}
              onTouchEnd={() => {
                lookLast.current = null;
              }}
            >
              {language === 'ar' ? 'اسحب للنظر' : 'DRAG LOOK'}
            </div>
            <button
              onTouchStart={(e) => {
                e.preventDefault();
                mobileInputRef.current.triggerAction = true;
              }}
              onClick={() => {
                mobileInputRef.current.triggerAction = true;
              }}
              className="pointer-events-auto h-14 px-5 rounded-full bg-red-600 active:bg-red-500 border-2 border-red-300 text-xs font-extrabold text-white shadow-xl"
            >
              {t.controls.interactBtn}
            </button>
          </div>
        </div>
      )}

      {/* BOTTOM TACTICAL BAR (Radio Comms Left | 5-Slot Toolbelt Center | Ammo/Action Right) */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-end justify-between gap-2.5" dir="ltr">
        {/* Bottom-Left: CoD-Style Squad Radio Comms */}
        <div className="hidden sm:flex items-center gap-3 mk-glass-dark rounded-xl px-3.5 py-2.5 max-w-sm border-l-2 border-l-emerald-500" dir={language === 'ar' ? 'rtl' : 'ltr'}>
          <div className="flex items-center gap-0.5 h-6 shrink-0">
            {[0, 120, 240, 80, 180].map((delay, i) => (
              <span
                key={i}
                className="w-1 rounded-full bg-emerald-400 wave-bar"
                style={{ animationDelay: `${delay}ms` }}
              />
            ))}
          </div>
          <div className="min-w-0">
            <div className="text-[10px] font-bold text-emerald-400 flex items-center gap-1">
              <Radio className="h-3 w-3" />
              <span>{activeRadio ? pickText(activeRadio.sender, language) : t.radioComms}</span>
            </div>
            <p className="text-[11px] text-slate-200 leading-snug line-clamp-3 mt-0.5">
              {activeRadio ? pickText(activeRadio.text, language) : t.controls.desktopHint}
            </p>
          </div>
        </div>

        {/* Bottom-Center: 5-Slot Tactical Engineering Loadout Bar */}
        <div className="pointer-events-auto flex items-center justify-center gap-1.5 mk-glass-dark rounded-xl p-1.5 mx-auto">
          {TOOL_ORDER.map(({ id, num, icon: Icon }) => {
            const active = activeTool === id || (id === 'ar_spaghetti' && arSpaghettiActive);
            return (
              <button
                key={id}
                id={`tool-slot-${id}`}
                onClick={() => setActiveTool(id)}
                className={`relative flex flex-col items-center justify-center rounded-lg px-2.5 sm:px-3 py-1.5 min-w-[54px] sm:min-w-[68px] transition cursor-pointer ${
                  active
                    ? 'bg-red-600 text-white shadow-md shadow-red-900/50'
                    : 'bg-slate-900/70 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <span className="absolute top-0.5 right-1 font-mono-tabular text-[9px] opacity-70">{num}</span>
                <Icon className="h-4 w-4" />
                <span className="text-[10px] font-bold mt-0.5 truncate max-w-[62px]">
                  {t.tools[id].short}
                </span>
              </button>
            );
          })}
        </div>

        {/* Bottom-Right: Ammo-Style Gear Counter + War Room & Complete Shift CTAs */}
        <div className="pointer-events-auto flex items-center justify-between sm:justify-end gap-2">
          <div className="mk-glass-dark rounded-xl px-3 py-1.5 flex items-center gap-3 font-mono-tabular">
            <div className="text-right">
              <div className="text-[9px] text-slate-400">5S TAGS</div>
              <div className="text-base font-extrabold text-white leading-none">
                {String(remainingTags).padStart(2, '0')}
                <span className="text-xs text-slate-500">/{mission.shiftConfig.redTagAmmo}</span>
              </div>
            </div>
            <div className="h-7 w-px bg-slate-700" />
            <div className="text-right">
              <div className="text-[9px] text-slate-400">OEE</div>
              <div className={`text-base font-extrabold leading-none ${metrics.oee >= mission.winConditions.minOee ? 'text-emerald-400' : 'text-red-400'}`}>
                {Math.round(metrics.oee * 100)}%
              </div>
            </div>
          </div>

          <button
            id="btn-open-war-room"
            onClick={() => setWarRoomOpen(true)}
            className="flex items-center gap-1.5 rounded-xl border border-slate-600 bg-[#0F172A] hover:border-red-500 px-3 py-2.5 text-xs font-bold text-white shadow-lg cursor-pointer"
          >
            <LayoutDashboard className="h-4 w-4 text-red-400" />
            <span className="hidden sm:inline">{t.openWarRoom}</span>
          </button>

          <button
            id="btn-finish-shift"
            onClick={finishShiftAndEvaluate}
            className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-extrabold shadow-lg transition cursor-pointer ${
              allObjectivesDone || metrics.allWinConditionsMet
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white animate-pulse'
                : 'bg-red-600/90 hover:bg-red-500 text-white'
            }`}
          >
            <Flag className="h-4 w-4" />
            <span>{t.completeShift}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
