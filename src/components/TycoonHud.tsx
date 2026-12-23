import React from 'react';
import {
  AlertOctagon,
  BarChart3,
  Camera,
  Flame,
  Home,
  Maximize2,
  ShoppingBag,
  Sparkles,
  Timer,
  Truck,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import { CHAPTERS } from '../data/chapters';
import { UPGRADES } from '../data/upgrades';
import { useTycoonStore } from '../store/useTycoonStore';
import { requestNativeLandscapeLock } from './LandscapeViewport';
import { MkBrandLogo } from './MkBrandLogo';

export const TycoonHud: React.FC = () => {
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
    goToMenu,
    cash,
    upgrades,
    activeChapterId,
    customChapters,
    timeRemainingSec,
    shippedGoodUnits,
    combo,
    fineFlashTs,
    stations,
    products,
    hazards,
    popups,
    telemetry,
    tapStation,
    tapProduct,
    tapHazard,
  } = useTycoonStore();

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
        <div className="pointer-events-none absolute inset-0 border-8 border-red-600/80 bg-red-600/15 transition-opacity" />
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

      {/* TOP BAR: Brand + Order Progress/Timer + Cash & Quick Buttons */}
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
            <div className="w-28 sm:w-44">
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

        {/* Right: Cash + Combo + Shop + Controls */}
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
            className="relative flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-2.5 sm:px-3 py-1.5 text-xs font-extrabold text-white shadow-lg cursor-pointer"
          >
            <ShoppingBag className="h-4 w-4" />
            <span className="hidden sm:inline">{language === 'ar' ? 'المتجر' : 'Shop'}</span>
            {canAffordAny && (
              <span className="absolute -top-1 -right-1 h-3 w-3 rounded-full bg-amber-400 border-2 border-slate-950 animate-ping" />
            )}
          </button>

          <button
            id="btn-hud-cam"
            onClick={toggleCameraMode}
            className="mk-glass rounded-lg px-2 py-1.5 text-[11px] font-bold text-slate-200 hover:border-red-500 flex items-center gap-1 cursor-pointer"
            title="Switch Camera"
          >
            <Camera className="h-3.5 w-3.5 text-red-400" />
            <span className="hidden lg:inline">
              {cameraMode === 'orbit'
                ? language === 'ar' ? 'جولة Gemba' : 'Gemba Cam'
                : language === 'ar' ? 'منظور علوي' : 'Orbit Cam'}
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
            title="Pro Lean Analytics"
          >
            <BarChart3 className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">Pro OEE</span>
          </button>

          <button
            onClick={toggleLanguage}
            className="mk-glass rounded-lg px-2 py-1.5 text-[11px] font-bold text-white cursor-pointer"
          >
            {language === 'ar' ? 'EN' : 'عربي'}
          </button>

          <button
            onClick={toggleMute}
            className="mk-glass rounded-lg p-1.5 text-slate-200 cursor-pointer"
          >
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

      {/* OPTIONAL PRO ENGINEERING TELEMETRY DRAWER (Zero clutter unless toggled!) */}
      {proModeOpen && (
        <div
          dir="ltr"
          className="pointer-events-auto self-center mk-glass-dark rounded-xl border border-sky-500/40 px-4 py-2 flex flex-wrap items-center justify-center gap-3 font-mono-tabular text-[11px] shadow-xl"
        >
          <span className="text-sky-400 font-extrabold">PRO LEAN METRICS:</span>
          <span>OEE: <b className="text-emerald-400">{Math.round(telemetry.oee * 100)}%</b></span>
          <span>A: <b>{Math.round(telemetry.availability * 100)}%</b></span>
          <span>P: <b>{Math.round(telemetry.performance * 100)}%</b></span>
          <span>Q(FPY): <b>{Math.round(telemetry.qualityFpy * 100)}%</b></span>
          <span>Takt: <b className="text-red-400">{telemetry.taktTimeSec}s</b></span>
          <span>CT: <b className="text-amber-300">{telemetry.effectiveCycleSec}s</b></span>
          <span>WIP: <b>{telemetry.wipTotal}</b></span>
          <span>LeadTime: <b>{telemetry.leadTimeSec}s</b></span>
        </div>
      )}

      {/* BOTTOM LIVE CRISIS ACTION BAR (1-Tap Emergency Intercepts + Helpful Hint) */}
      <div className="relative z-20 flex items-end justify-between gap-2 flex-wrap">
        {/* Quick Emergency Crisis Action Chips */}
        <div className="pointer-events-auto flex items-center gap-2 flex-wrap">
          {defectiveProducts.length > 0 && (
            <button
              id="btn-quick-defect"
              onClick={() => tapProduct(defectiveProducts[0].id)}
              className="rounded-xl bg-red-600 hover:bg-red-500 active:scale-95 border-2 border-red-200 px-3.5 py-2 text-xs font-black text-white shadow-xl flex items-center gap-1.5 animate-bounce cursor-pointer"
            >
              <AlertOctagon className="h-4 w-4" />
              <span>
                {language === 'ar'
                  ? `إيقاف جهاز معيب! (${defectiveProducts.length})`
                  : `STOP DEFECT! (${defectiveProducts.length})`}
              </span>
            </button>
          )}

          {jammedStations.map((st) => (
            <button
              key={st.id}
              id={`btn-quick-repair-${st.id}`}
              onClick={() => tapStation(st.id)}
              className="rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-95 border-2 border-yellow-200 px-3.5 py-2 text-xs font-black text-slate-950 shadow-xl flex items-center gap-1.5 animate-pulse cursor-pointer"
            >
              <Wrench className="h-4 w-4" />
              <span>
                {language === 'ar' ? `إصلاح عطل ${st.code}!` : `REPAIR ${st.code}!`}
              </span>
            </button>
          ))}

          {hazards.length > 0 && (
            <button
              id="btn-quick-5s"
              onClick={() => tapHazard(hazards[0].id)}
              className="rounded-xl bg-sky-600 hover:bg-sky-500 active:scale-95 border border-sky-300 px-3 py-2 text-xs font-extrabold text-white shadow-lg flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="h-4 w-4" />
              <span>
                {language === 'ar'
                  ? `تنظيف 5S (${hazards.length})`
                  : `5S SWEEP (${hazards.length})`}
              </span>
            </button>
          )}
        </div>

        {/* Minimal Friendly Play Hint */}
        <div className="mk-glass rounded-full px-3 py-1 text-[10px] sm:text-[11px] text-slate-200 font-medium">
          {language === 'ar'
            ? 'اضغط على الماكينات لتسريعها أو إصلاحها • اصطد الأجهزة الحمراء قبل الشاحنة!'
            : 'Tap machines to boost or repair • Catch red faulty units before the truck!'}
        </div>
      </div>
    </div>
  );
};
