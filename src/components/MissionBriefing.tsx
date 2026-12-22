import React from 'react';
import { ArrowLeft, ArrowRight, Crosshair, Radio, ShieldAlert, Timer, Wrench } from 'lucide-react';
import { computeTaktTime } from '../engine/simulation';
import { pickText, TRANSLATIONS } from '../i18n/translations';
import { useGameStore } from '../store/useGameStore';
import type { MissionSchema } from '../types/mission';
import { requestNativeLandscapeLock } from './LandscapeViewport';
import { MkBrandLogo } from './MkBrandLogo';

interface MissionBriefingProps {
  mission: MissionSchema;
}

export const MissionBriefing: React.FC<MissionBriefingProps> = ({ mission }) => {
  const { language, toggleLanguage, deployToActiveMission, returnToHub } = useGameStore();
  const t = TRANSLATIONS[language];
  const takt = computeTaktTime(
    mission.shiftConfig.availableSeconds,
    mission.shiftConfig.customerDemandUnits
  );

  const BackArrow = language === 'ar' ? ArrowRight : ArrowLeft;

  const handleDeploy = () => {
    const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    if (isTouch) {
      void requestNativeLandscapeLock();
    }
    deployToActiveMission();
  };

  return (
    <div className="h-full w-full bg-[#070B12] text-slate-100 flex flex-col overflow-hidden relative">
      {/* Subtle tactical scanline */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden opacity-30">
        <div className="tactical-scanline h-24 w-full" />
      </div>

      {/* Header */}
      <header className="relative z-10 shrink-0 border-b border-slate-800 bg-[#0F172A]/90 px-4 sm:px-6 py-3 flex items-center justify-between gap-3 pt-safe">
        <div className="flex items-center gap-3">
          <button
            id="btn-briefing-back"
            onClick={returnToHub}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-200 cursor-pointer"
          >
            <BackArrow className="h-4 w-4" />
            <span>{t.backToHub}</span>
          </button>
          <MkBrandLogo compact />
        </div>

        <button
          onClick={toggleLanguage}
          className="flex items-center rounded-md border border-slate-700 bg-slate-900 overflow-hidden text-xs font-bold cursor-pointer"
        >
          <span className={`px-2.5 py-1.5 ${language === 'ar' ? 'bg-red-600 text-white' : 'text-slate-400'}`}>عربي</span>
          <span className={`px-2.5 py-1.5 ${language === 'en' ? 'bg-red-600 text-white' : 'text-slate-400'}`}>EN</span>
        </button>
      </header>

      {/* Briefing Body */}
      <main className="relative z-10 flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="mx-auto max-w-6xl space-y-5">
          {/* Operation Title Banner */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 border-b border-slate-800 pb-4">
            <div>
              <div className="inline-flex items-center gap-2 rounded bg-red-600/15 border border-red-600/40 px-2.5 py-1 text-xs font-bold text-red-400 mb-2">
                <ShieldAlert className="h-3.5 w-3.5" />
                <span>{pickText(mission.classification, language)}</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                {pickText(mission.title, language)}
              </h1>
            </div>
            <div className="font-mono-tabular text-xs text-slate-400">
              MISSION BRIEFING // {mission.code} // MK GEMBA OPS
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Right/Start Column: Sitrep & Field KPIs */}
            <div className="lg:col-span-4 space-y-4">
              <div className="rounded-xl border border-slate-800 bg-[#0F172A]/90 p-4 space-y-3">
                <h2 className="text-xs font-bold uppercase tracking-wider text-red-400 flex items-center gap-2">
                  <Radio className="h-4 w-4" />
                  {t.missionIntel}
                </h2>
                <p className="text-sm text-slate-300 leading-relaxed">
                  {pickText(mission.briefingSummary, language)}
                </p>

                <div className="grid grid-cols-2 gap-2.5 pt-2">
                  <div className="rounded-lg bg-slate-900/90 border border-slate-800 p-2.5">
                    <div className="text-[11px] text-slate-400">{t.kpi.demand}</div>
                    <div className="font-mono-tabular text-lg font-extrabold text-white">
                      {mission.shiftConfig.customerDemandUnits}{' '}
                      <span className="text-xs font-normal text-slate-400">{t.kpi.units}</span>
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-900/90 border border-red-600/40 p-2.5">
                    <div className="text-[11px] text-red-400">{t.kpi.takt}</div>
                    <div className="font-mono-tabular text-lg font-extrabold text-red-400">
                      {takt}
                      <span className="text-xs font-normal"> {t.kpi.secUnit}</span>
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-900/90 border border-slate-800 p-2.5">
                    <div className="text-[11px] text-slate-400">{t.kpi.budget}</div>
                    <div className="font-mono-tabular text-base font-bold text-emerald-400">
                      {mission.shiftConfig.budgetEgp.toLocaleString()} {t.kpi.egp}
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-900/90 border border-slate-800 p-2.5">
                    <div className="text-[11px] text-slate-400">{t.kpi.leadTime}</div>
                    <div className="font-mono-tabular text-base font-bold text-amber-400">
                      {mission.shiftConfig.baselineLeadTimeDays} {t.kpi.days}
                    </div>
                  </div>
                </div>
              </div>

              {/* Objectives Preview */}
              <div className="rounded-xl border border-slate-800 bg-[#0F172A]/85 p-4 space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  {t.tacticalObjectives}
                </h3>
                <ul className="space-y-1.5 text-xs text-slate-300">
                  {mission.objectives.map((obj, idx) => (
                    <li key={obj.id} className="flex items-start gap-2">
                      <span className="font-mono-tabular text-red-400 font-bold">0{idx + 1}.</span>
                      <span>{pickText(obj.title, language)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Center: Holographic Tactical Factory Wireframe */}
            <div className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#0A1120] p-4 flex flex-col justify-between">
              <div className="flex items-center justify-between text-[11px] font-mono-tabular text-slate-400 mb-2">
                <span>HOLOGRAPHIC FLOOR SCHEMATIC</span>
                <span className="text-red-400">THREAT ZONES ACTIVE</span>
              </div>

              <svg viewBox="0 0 460 280" className="w-full h-64 sm:h-72 my-auto" fill="none">
                {/* Isometric Factory Floor */}
                <polygon points="230,20 435,115 230,255 25,115" fill="#0F172A" stroke="#38BDF8" strokeOpacity="0.45" strokeWidth="1.5" />
                <line x1="230" y1="20" x2="230" y2="255" stroke="#38BDF8" strokeOpacity="0.12" strokeDasharray="4 4" />
                <line x1="25" y1="115" x2="435" y2="115" stroke="#38BDF8" strokeOpacity="0.12" strokeDasharray="4 4" />

                {/* Left Line (Desert Cooler) */}
                <path d="M95,105 L205,175" stroke="#38BDF8" strokeWidth="7" strokeOpacity="0.45" strokeLinecap="round" />
                {/* Right Line (Microwave) */}
                <path d="M255,75 L365,145" stroke="#38BDF8" strokeWidth="7" strokeOpacity="0.45" strokeLinecap="round" />

                {/* Pulsing Threat Zone */}
                {mission.appliance === 'desert_cooler' ? (
                  <g>
                    <circle cx="152" cy="140" r="24" fill="#DC2626" fillOpacity="0.22" stroke="#EF4444" strokeWidth="2" />
                    <circle cx="152" cy="140" r="7" fill="#EF4444" />
                    <line x1="152" y1="140" x2="110" y2="62" stroke="#EF4444" strokeWidth="1.5" />
                    <rect x="26" y="40" width="160" height="28" rx="4" fill="#7F1D1D" stroke="#EF4444" />
                    <text x="106" y="58" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="bold">
                      {language === 'ar' ? 'ST-C2 — فوضى واختناق' : 'ST-C2 — 5S & BOTTLENECK'}
                    </text>
                  </g>
                ) : (
                  <g>
                    <circle cx="318" cy="115" r="26" fill="#DC2626" fillOpacity="0.24" stroke="#EF4444" strokeWidth="2" />
                    <circle cx="318" cy="115" r="7" fill="#EF4444" />
                    <line x1="318" y1="115" x2="295" y2="52" stroke="#EF4444" strokeWidth="1.5" />
                    <rect x="210" y="28" width="188" height="28" rx="4" fill="#7F1D1D" stroke="#EF4444" />
                    <text x="304" y="46" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="bold">
                      {language === 'ar' ? 'ST-M4 — اختناق 68ث + عيوب' : 'ST-M4 — 68s BOTTLENECK'}
                    </text>
                  </g>
                )}

                <text x="86" y="218" fill="#94A3B8" fontSize="10" fontFamily="monospace">
                  DESERT AIR COOLER BAY
                </text>
                <text x="275" y="218" fill="#94A3B8" fontSize="10" fontFamily="monospace">
                  MICROWAVE ASSEMBLY BAY
                </text>
              </svg>

              <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-800/90">
                {mission.principles.map((pr) => (
                  <span
                    key={pr}
                    className="text-[11px] font-mono-tabular px-2 py-0.5 rounded bg-slate-900 text-slate-300 border border-slate-700"
                  >
                    {pr}
                  </span>
                ))}
              </div>
            </div>

            {/* Left/End Column: Tactical Gear Loadout + Deploy CTA */}
            <div className="lg:col-span-3 flex flex-col justify-between gap-4">
              <div className="rounded-xl border border-slate-800 bg-[#0F172A]/90 p-4 space-y-2.5">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  {t.tacticalLoadout}
                </h2>

                {[
                  { key: '1', icon: Crosshair, name: t.tools.laser_scanner.name, hint: t.tools.laser_scanner.hint },
                  { key: '2', icon: Radio, name: t.tools.ar_spaghetti.name, hint: t.tools.ar_spaghetti.hint },
                  { key: '3', icon: Timer, name: t.tools.stopwatch.name, hint: t.tools.stopwatch.hint },
                  { key: '4/5', icon: Wrench, name: t.tools.kaizen_build.name, hint: t.tools.red_tag_5s.hint },
                ].map((gear) => (
                  <div
                    key={gear.key}
                    className="rounded-lg border border-slate-800 bg-slate-900/80 p-2.5 flex items-start gap-2.5"
                  >
                    <div className="h-8 w-8 shrink-0 rounded bg-red-600/15 border border-red-600/30 flex items-center justify-center text-red-400">
                      <gear.icon className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-white flex items-center gap-1.5">
                        <span className="font-mono-tabular text-[10px] text-red-400">[{gear.key}]</span>
                        <span>{gear.name}</span>
                      </div>
                      <p className="text-[11px] text-slate-400 leading-snug mt-0.5">{gear.hint}</p>
                    </div>
                  </div>
                ))}
              </div>

              <button
                id="btn-deploy-to-gemba"
                onClick={handleDeploy}
                className="w-full rounded-xl bg-red-600 hover:bg-red-500 active:scale-[0.98] py-4 px-5 text-base font-extrabold text-white shadow-xl shadow-red-950/60 border border-red-400/30 transition flex flex-col items-center justify-center gap-0.5 cursor-pointer"
              >
                <span>{t.deployToGemba}</span>
                <span className="font-mono-tabular text-[10px] tracking-widest opacity-85">
                  DEPLOY TO 3D FACTORY FLOOR &gt;&gt;&gt;
                </span>
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
