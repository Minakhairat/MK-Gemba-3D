import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertOctagon,
  BarChart3,
  BookOpen,
  Boxes,
  Camera,
  CheckCircle2,
  Flame,
  Hammer,
  Home,
  Maximize2,
  Search,
  ShoppingBag,
  Sparkles,
  Timer,
  Truck,
  Volume2,
  VolumeX,
  Wrench,
  Zap,
} from 'lucide-react';
import { CHAPTERS } from '../data/chapters';
import { UPGRADES } from '../data/upgrades';
import { useTycoonStore } from '../store/useTycoonStore';
import type { FloorMoveInput } from '../three/TycoonFactory3D';
import { requestNativeLandscapeLock } from './LandscapeViewport';
import { MkBrandLogo } from './MkBrandLogo';

interface TycoonHudProps {
  isRotated90: boolean;
  moveInputRef: React.MutableRefObject<FloorMoveInput>;
}

export const TycoonHud: React.FC<TycoonHudProps> = ({ isRotated90, moveInputRef }) => {
  const {
    language,
    toggleLanguage,
    muted,
    toggleMute,
    cameraMode,
    toggleCameraMode,
    proModeOpen,
    setProModeOpen,
    setShopOpen,
    setPassportOpen,
    goToMenu,
    cash,
    upgrades,
    activeChapterId,
    customChapters,
    timeRemainingSec,
    shippedGoodUnits,
    combo,
    fineFlashTs,
    yamazumiApplied,
    kanbanTuned,
    fiveWhysSolved,
    spcCalibrated,
    stations,
    products,
    hazards,
    pendingBuildPads,
    popups,
    telemetry,
    tapStation,
    tapProduct,
    tapHazard,
    installBuildPad,
    launchLeanMiniGame,
  } = useTycoonStore();

  const [touchMode, setTouchMode] = useState(false);
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  const [isSprinting, setIsSprinting] = useState(false);
  const joyId = useRef<number | null>(null);
  const joyOrigin = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    if (isTouch) setTouchMode(true);
  }, []);

  const chapter = [...CHAPTERS, ...customChapters].find((c) => c.id === activeChapterId) ?? CHAPTERS[0];
  const progressPct = Math.min(100, Math.round((shippedGoodUnits / Math.max(1, chapter.orderTargetUnits)) * 100));
  const mins = Math.floor(timeRemainingSec / 60);
  const secs = Math.floor(timeRemainingSec % 60);
  const lowTime = timeRemainingSec <= 15;

  const canAffordAny = UPGRADES.some((u) => {
    const lvl = upgrades[u.id] ?? 0;
    if (lvl >= u.maxLevel) return false;
    return cash >= Math.round(u.costEgp * Math.pow(1.45, lvl));
  });

  const jammedStations = stations.filter((s) => s.jammed);
  const defectiveProducts = products.filter((p) => p.isDefective && !p.intercepted);
  const showFineVignette = Date.now() - fineFlashTs < 420;

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-2 sm:p-3.5 select-none overflow-hidden">
      {/* Red Fine Flash Vignette */}
      {showFineVignette && (
        <div className="pointer-events-none absolute inset-0 border-8 border-red-600/80 bg-red-600/15" />
      )}

      {/* Subtle Grounded FPS Center Dot when on the factory floor */}
      {cameraMode === 'engineer_fp' && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="h-2.5 w-2.5 rounded-full border border-white/60 bg-red-500/70 shadow" />
        </div>
      )}

      {/* Floating Arcade Cash & Combo Popups */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden z-30">
        {popups.map((p) => (
          <div
            key={p.id}
            style={{ left: `${p.xPct}%`, top: `${p.yPct}%` }}
            className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full px-3 py-1 font-mono-tabular text-xs sm:text-sm font-black shadow-xl border animate-bounce ${
              p.tone === 'cash'
                ? 'bg-emerald-600/95 border-emerald-300 text-white'
                : p.tone === 'combo'
                  ? 'bg-amber-500/95 border-yellow-200 text-slate-950'
                  : p.tone === 'lean'
                    ? 'bg-sky-600/95 border-sky-200 text-white'
                    : 'bg-red-600/95 border-red-200 text-white'
            }`}
          >
            {p.text}
          </div>
        ))}
      </div>

      {/* TOP BAR */}
      <div className="relative z-20 flex items-center justify-between gap-2 flex-wrap" dir="ltr">
        {/* Left: Home + Brand */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            id="btn-hud-home"
            onClick={goToMenu}
            className="mk-glass rounded-lg p-2 text-slate-200 hover:border-red-500 cursor-pointer"
            title={language === 'ar' ? 'القائمة' : 'Menu'}
          >
            <Home className="h-4 w-4" />
          </button>
          <div className="hidden md:block mk-glass rounded-xl px-2.5 py-1">
            <MkBrandLogo compact />
          </div>
        </div>

        {/* Center: Live Truck Order Progress + Countdown Clock */}
        <div className="flex items-center gap-2 mk-glass-dark rounded-xl px-3 py-1.5 shadow-xl border border-slate-700/90">
          <div className="flex items-center gap-1.5">
            <Truck className="h-4 w-4 text-red-500 shrink-0" />
            <div className="w-26 sm:w-40">
              <div className="flex items-center justify-between text-[10px] font-bold">
                <span className="text-slate-300">{chapter.code}</span>
                <span className="font-mono-tabular text-white">
                  {shippedGoodUnits} / {chapter.orderTargetUnits}
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden mt-0.5">
                <div
                  className="h-full bg-gradient-to-r from-red-600 to-emerald-500 transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          </div>

          <div className="h-7 w-px bg-slate-700" />

          <div
            className={`flex items-center gap-1 font-mono-tabular text-sm sm:text-base font-black ${
              lowTime ? 'text-red-400 animate-pulse' : 'text-white'
            }`}
          >
            <Timer className="h-4 w-4" />
            <span>
              {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
            </span>
          </div>
        </div>

        {/* Right: Cash + Combo + Shop + Passport + Camera + Pro */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          {combo > 1 && (
            <div className="rounded-lg bg-amber-500 px-2 py-1 text-xs font-black text-slate-950 flex items-center gap-1 shadow-lg animate-pulse">
              <Flame className="h-3.5 w-3.5 fill-current" />
              <span>x{combo}</span>
            </div>
          )}

          <div className="mk-glass rounded-xl px-2.5 py-1.5 font-mono-tabular text-xs sm:text-sm font-black text-emerald-400">
            {cash.toLocaleString()} <span className="text-[10px]">{language === 'ar' ? 'ج.م' : 'EGP'}</span>
          </div>

          <button
            id="btn-hud-shop"
            onClick={() => setShopOpen(true)}
            className="relative flex items-center gap-1 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-2.5 py-1.5 text-xs font-extrabold text-white shadow-lg cursor-pointer"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{language === 'ar' ? 'المتجر' : 'Shop'}</span>
            {canAffordAny && (
              <span className="absolute -top-1 -right-1 h-3 w-3 rounded-full bg-amber-400 border-2 border-slate-950 animate-ping" />
            )}
          </button>

          <button
            id="btn-hud-passport"
            onClick={() => setPassportOpen(true)}
            className="mk-glass rounded-lg px-2 py-1.5 text-[11px] font-bold text-amber-300 hover:border-amber-400 flex items-center gap-1 cursor-pointer"
            title="Lean Mastery Passport"
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">{language === 'ar' ? 'أنظمة اللين' : 'Lean Guide'}</span>
          </button>

          <button
            id="btn-hud-cam"
            onClick={toggleCameraMode}
            className="mk-glass rounded-lg px-2 py-1.5 text-[11px] font-bold text-slate-200 hover:border-red-500 flex items-center gap-1 cursor-pointer"
          >
            <Camera className="h-3.5 w-3.5 text-red-400" />
            <span className="hidden lg:inline">
              {cameraMode === 'engineer_fp'
                ? language === 'ar' ? 'منظور علوي' : 'Drone View'
                : language === 'ar' ? 'الوقوف بالأرض' : 'Floor View'}
            </span>
          </button>

          <button
            id="btn-hud-pro"
            onClick={() => setProModeOpen(!proModeOpen)}
            className={`rounded-lg px-2 py-1.5 text-[11px] font-bold flex items-center gap-1 border cursor-pointer ${
              proModeOpen
                ? 'bg-sky-600 border-sky-400 text-white'
                : 'mk-glass text-slate-200 hover:border-sky-400'
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">Pro OEE</span>
          </button>

          <button
            onClick={toggleLanguage}
            className="mk-glass rounded-lg px-2 py-1.5 text-[11px] font-bold text-white cursor-pointer"
          >
            {language === 'ar' ? 'EN' : 'عربي'}
          </button>

          <button onClick={toggleMute} className="mk-glass rounded-lg p-1.5 text-slate-200 cursor-pointer">
            {muted ? <VolumeX className="h-3.5 w-3.5 text-red-400" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>

          <button
            onClick={() => void requestNativeLandscapeLock()}
            className="sm:hidden mk-glass rounded-lg p-1.5 text-red-400 cursor-pointer"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* OPTIONAL PRO LEAN TELEMETRY DRAWER */}
      {proModeOpen && (
        <div
          dir="ltr"
          className="pointer-events-auto self-center mk-glass-dark rounded-xl border border-sky-500/40 px-4 py-1.5 flex flex-wrap items-center justify-center gap-3 font-mono-tabular text-[11px] shadow-xl"
        >
          <span className="text-sky-400 font-extrabold">PRO LEAN METRICS:</span>
          <span>OEE: <b className="text-emerald-400">{Math.round(telemetry.oee * 100)}%</b></span>
          <span>A: <b>{Math.round(telemetry.availability * 100)}%</b></span>
          <span>P: <b>{Math.round(telemetry.performance * 100)}%</b></span>
          <span>Q: <b>{Math.round(telemetry.qualityFpy * 100)}%</b></span>
          <span>Takt: <b className="text-red-400">{telemetry.taktTimeSec}s</b></span>
          <span>CT: <b className="text-amber-300">{telemetry.effectiveCycleSec}s</b></span>
          <span>WIP: <b>{telemetry.wipTotal}</b></span>
          <span>Lead: <b>{telemetry.leadTimeSec}s</b></span>
        </div>
      )}

      {/* MOBILE GROUNDED WALK JOYSTICK (Only on Touch Devices while Standing on Floor!) */}
      {touchMode && cameraMode === 'engineer_fp' && (
        <div className="pointer-events-none absolute left-4 bottom-18 z-30" dir="ltr">
          <div
            className={`pointer-events-auto relative h-24 w-24 rounded-full bg-slate-950/55 border-2 flex items-center justify-center touch-none ${
              isSprinting ? 'border-red-500 shadow-[0_0_14px_rgba(220,38,38,0.5)]' : 'border-slate-500/50'
            }`}
            onTouchStart={(e) => {
              if (joyId.current !== null) return;
              const t = e.changedTouches[0];
              joyId.current = t.identifier;
              joyOrigin.current = { x: t.clientX, y: t.clientY };
            }}
            onTouchMove={(e) => {
              if (joyId.current === null || !joyOrigin.current) return;
              for (let i = 0; i < e.changedTouches.length; i++) {
                const t = e.changedTouches[i];
                if (t.identifier === joyId.current) {
                  const maxD = 38;
                  const rawDx = t.clientX - joyOrigin.current.x;
                  const rawDy = t.clientY - joyOrigin.current.y;
                  const dx = isRotated90 ? rawDy : rawDx;
                  const dy = isRotated90 ? -rawDx : rawDy;
                  const dist = Math.hypot(dx, dy);
                  const cl = Math.min(maxD, dist);
                  const ang = Math.atan2(dy, dx);
                  const kx = Math.cos(ang) * cl;
                  const ky = Math.sin(ang) * cl;
                  setJoyKnob({ x: kx, y: ky });
                  const mx = kx / maxD;
                  const my = -ky / maxD;
                  const sp = dist > maxD * 0.82 && my > 0.35;
                  setIsSprinting(sp);
                  moveInputRef.current.moveX = mx;
                  moveInputRef.current.moveY = my;
                  moveInputRef.current.sprint = sp;
                  break;
                }
              }
            }}
            onTouchEnd={(e) => {
              for (let i = 0; i < e.changedTouches.length; i++) {
                if (e.changedTouches[i].identifier === joyId.current) {
                  joyId.current = null;
                  joyOrigin.current = null;
                  setJoyKnob({ x: 0, y: 0 });
                  setIsSprinting(false);
                  moveInputRef.current.moveX = 0;
                  moveInputRef.current.moveY = 0;
                  moveInputRef.current.sprint = false;
                  break;
                }
              }
            }}
          >
            {isSprinting && <Zap className="absolute -top-4 h-3.5 w-3.5 text-red-400 animate-pulse" />}
            <div
              className="h-10 w-10 rounded-full bg-red-600/90 border-2 border-white shadow-lg"
              style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
            />
          </div>
        </div>
      )}

      {/* BOTTOM BAR: Emergency Crisis Buttons + Interactive Lean Application Triggers */}
      <div className="relative z-20 flex items-end justify-between gap-2 flex-wrap">
        {/* Live Crises + Pending 3D Hologram Snap */}
        <div className="pointer-events-auto flex items-center gap-1.5 flex-wrap">
          {pendingBuildPads.map((pad) => (
            <button
              key={pad.id}
              id={`btn-snap-pad-${pad.upgradeId}`}
              onClick={() => installBuildPad(pad.id)}
              className="rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-95 border-2 border-emerald-200 px-3 py-1.5 text-xs font-black text-white shadow-xl flex items-center gap-1.5 animate-bounce cursor-pointer"
            >
              <Hammer className="h-4 w-4" />
              <span>
                {language === 'ar' ? `ثبّت ${pad.label.ar}` : `SNAP ${pad.label.en}`}
              </span>
            </button>
          ))}

          {defectiveProducts.length > 0 && (
            <button
              id="btn-quick-defect"
              onClick={() => tapProduct(defectiveProducts[0].id)}
              className="rounded-xl bg-red-600 hover:bg-red-500 active:scale-95 border-2 border-red-200 px-3 py-1.5 text-xs font-black text-white shadow-xl flex items-center gap-1.5 animate-bounce cursor-pointer"
            >
              <AlertOctagon className="h-4 w-4" />
              <span>{language === 'ar' ? `أندون: جهاز معيب (${defectiveProducts.length})` : `STOP DEFECT (${defectiveProducts.length})`}</span>
            </button>
          )}

          {jammedStations.map((st) => (
            <button
              key={st.id}
              id={`btn-quick-repair-${st.id}`}
              onClick={() => tapStation(st.id)}
              className="rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-95 border-2 border-yellow-200 px-3 py-1.5 text-xs font-black text-slate-950 shadow-xl flex items-center gap-1.5 animate-pulse cursor-pointer"
            >
              <Wrench className="h-4 w-4" />
              <span>{language === 'ar' ? `إصلاح ${st.code}` : `FIX ${st.code}`}</span>
            </button>
          ))}

          {hazards.length > 0 && (
            <button
              id="btn-quick-5s"
              onClick={() => tapHazard(hazards[0].id)}
              className="rounded-xl bg-sky-600 hover:bg-sky-500 active:scale-95 border border-sky-300 px-2.5 py-1.5 text-xs font-extrabold text-white shadow-lg flex items-center gap-1 cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{language === 'ar' ? `5S (${hazards.length})` : `5S (${hazards.length})`}</span>
            </button>
          )}
        </div>

        {/* PROACTIVE LEAN APPLICATION TRIGGERS (Apply Yamazumi / Kanban / 5 Whys / SPC Live!) */}
        <div className="pointer-events-auto flex items-center gap-1.5 mk-glass-dark rounded-xl p-1 border border-slate-700/80 flex-wrap">
          {[
            {
              id: 'yamazumi_balance' as const,
              done: yamazumiApplied,
              icon: BarChart3,
              ar: 'موازنة Yamazumi',
              en: 'Yamazumi',
            },
            {
              id: 'kanban_tuner' as const,
              done: kanbanTuned,
              icon: Boxes,
              ar: 'ضبط Kanban',
              en: 'Kanban',
            },
            {
              id: 'five_whys_detective' as const,
              done: fiveWhysSolved,
              icon: Search,
              ar: 'تحقيق 5 Whys',
              en: '5 Whys',
            },
            {
              id: 'spc_outlier' as const,
              done: spcCalibrated,
              icon: Activity,
              ar: 'معايرة SPC',
              en: 'SPC 6σ',
            },
          ].map((act) => (
            <button
              key={act.id}
              id={`btn-apply-${act.id}`}
              disabled={act.done}
              onClick={() => launchLeanMiniGame(act.id)}
              className={`rounded-lg px-2.5 py-1.5 text-[11px] font-extrabold flex items-center gap-1 transition ${
                act.done
                  ? 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/40 cursor-default'
                  : 'bg-slate-900 hover:bg-red-600 text-slate-100 border border-slate-700 hover:border-red-400 cursor-pointer'
              }`}
            >
              {act.done ? <CheckCircle2 className="h-3.5 w-3.5" /> : <act.icon className="h-3.5 w-3.5 text-red-400" />}
              <span>{language === 'ar' ? act.ar : act.en}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
