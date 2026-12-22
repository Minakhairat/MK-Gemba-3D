import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Factory,
  Lock,
  Play,
  ShieldCheck,
  Upload,
  WifiOff,
} from 'lucide-react';
import { createSampleMissionTemplate } from '../data/missions';
import { PLANTS } from '../data/plants';
import { pickText, TRANSLATIONS } from '../i18n/translations';
import { useGameStore } from '../store/useGameStore';
import type { CompetencyKey, PlantId } from '../types/mission';
import { MkBrandLogo } from './MkBrandLogo';

interface CareerHubProps {
  canInstallPwa: boolean;
  onInstallPwa: () => void;
}

const RADAR_KEYS: CompetencyKey[] = ['lean', 'flow_toc', 'root_cause', 'six_sigma', 'mrp_planning'];

export const CareerHub: React.FC<CareerHubProps> = ({ canInstallPwa, onInstallPwa }) => {
  const {
    language,
    toggleLanguage,
    missions,
    completedMissionIds,
    competencies,
    selectMissionForBriefing,
    importCustomMissionJson,
  } = useGameStore();

  const t = TRANSLATIONS[language];
  const [selectedPlantId, setSelectedPlantId] = useState<PlantId>('desert_cooler_plant');
  const [importFeedback, setImportFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectedPlant = PLANTS.find((p) => p.id === selectedPlantId) ?? PLANTS[0];
  const plantMissions = missions.filter((m) => m.plantId === selectedPlantId);
  const totalPlanned = PLANTS.reduce((acc, p) => acc + p.plannedMissionCount, 0);

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = importCustomMissionJson(parsed);
      if (res.ok) {
        setImportFeedback({ ok: true, msg: t.importSuccess });
        if (parsed.plantId) setSelectedPlantId(parsed.plantId as PlantId);
      } else {
        setImportFeedback({ ok: false, msg: `${t.importError} (${res.error ?? ''})` });
      }
    } catch {
      setImportFeedback({ ok: false, msg: t.importError });
    }
    e.target.value = '';
  };

  const handleExportTemplate = () => {
    const template = createSampleMissionTemplate();
    const blob = new Blob([JSON.stringify(template, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sample-mission.gemba.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  // Compute SVG Radar Polygon points
  const cx = 110;
  const cy = 110;
  const maxR = 76;
  const radarPoints = RADAR_KEYS.map((key, idx) => {
    const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / RADAR_KEYS.length;
    const ratio = Math.max(0.15, Math.min(1, (competencies[key] ?? 15) / 100));
    return `${(cx + Math.cos(angle) * maxR * ratio).toFixed(1)},${(cy + Math.sin(angle) * maxR * ratio).toFixed(1)}`;
  }).join(' ');

  return (
    <div className="h-full w-full bg-[#080C14] text-slate-100 flex flex-col overflow-hidden">
      {/* Top MK Tech Enterprise Bar */}
      <header className="shrink-0 border-b border-slate-800/90 bg-[#0F172A]/95 px-4 sm:px-6 py-3 flex items-center justify-between gap-3 pt-safe">
        <MkBrandLogo subtitle={t.tagline} />

        <div className="flex items-center gap-2 sm:gap-3 flex-wrap justify-end">
          <div className="hidden md:flex items-center gap-1.5 rounded-md bg-emerald-500/10 border border-emerald-500/30 px-2.5 py-1 text-xs font-semibold text-emerald-400">
            <WifiOff className="h-3.5 w-3.5" />
            <span>{t.pwaReady}</span>
          </div>

          {canInstallPwa && (
            <button
              id="btn-install-pwa"
              onClick={onInstallPwa}
              className="flex items-center gap-1.5 rounded-md bg-red-600 hover:bg-red-500 px-3 py-1.5 text-xs font-bold text-white transition cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{t.installApp}</span>
            </button>
          )}

          <button
            id="btn-lang-toggle"
            onClick={toggleLanguage}
            className="flex items-center rounded-md border border-slate-700 bg-slate-900/90 overflow-hidden text-xs font-bold cursor-pointer"
          >
            <span className={`px-2.5 py-1.5 transition ${language === 'ar' ? 'bg-red-600 text-white' : 'text-slate-400'}`}>
              عربي
            </span>
            <span className={`px-2.5 py-1.5 transition ${language === 'en' ? 'bg-red-600 text-white' : 'text-slate-400'}`}>
              EN
            </span>
          </button>
        </div>
      </header>

      {/* Main Responsive Grid */}
      <main className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="mx-auto max-w-7xl grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Plants Sidebar (5 Expandable Home Appliance Plants) */}
          <section className="lg:col-span-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold tracking-wide text-slate-200 flex items-center gap-2">
                <Factory className="h-4 w-4 text-red-500" />
                {t.plantsHeader}
              </h2>
              <span className="font-mono-tabular text-xs text-slate-400">
                {completedMissionIds.length} / {totalPlanned}+
              </span>
            </div>

            <div className="space-y-2.5">
              {PLANTS.map((plant) => {
                const pMissions = missions.filter((m) => m.plantId === plant.id);
                const doneCount = pMissions.filter((m) => completedMissionIds.includes(m.id)).length;
                const pct = Math.min(100, Math.round((doneCount / Math.max(1, plant.plannedMissionCount)) * 100));
                const active = plant.id === selectedPlantId;

                return (
                  <button
                    key={plant.id}
                    id={`plant-btn-${plant.id}`}
                    onClick={() => setSelectedPlantId(plant.id)}
                    className={`w-full text-start rounded-xl p-3.5 transition border cursor-pointer ${
                      active
                        ? 'bg-[#0F172A] border-red-600 shadow-lg shadow-red-950/30'
                        : 'bg-[#0C1322] border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`font-mono-tabular text-xs font-bold px-2 py-0.5 rounded ${
                            active ? 'bg-red-600 text-white' : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {plant.code}
                        </span>
                        <span className="font-bold text-sm text-white">
                          {pickText(plant.name, language)}
                        </span>
                      </div>
                      <span className="font-mono-tabular text-xs text-slate-400">
                        {pMissions.length > 0
                          ? `${pMissions.length} ${language === 'ar' ? 'جاهزة' : 'live'}`
                          : `${plant.plannedMissionCount} ${language === 'ar' ? 'مهمة' : 'ops'}`}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
                      {pickText(plant.subtitle, language)}
                    </p>
                    <div className="mt-2.5 h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-red-600 transition-all duration-500"
                        style={{ width: `${Math.max(pMissions.length > 0 ? 12 : 0, pct)}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Center Tactical Factory Blueprint + Missions List */}
          <section className="lg:col-span-5 space-y-4">
            <div className="rounded-xl border border-slate-800 bg-[#0D1526] p-4 sm:p-5">
              <div className="flex items-start justify-between gap-2 mb-3">
                <div>
                  <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-red-400 font-bold">
                    MK TECH // {t.industryBadge}
                  </div>
                  <h1 className="text-lg sm:text-xl font-extrabold text-white mt-0.5">
                    {pickText(selectedPlant.name, language)}
                  </h1>
                </div>
                <span className="rounded-md bg-slate-900 border border-slate-700 px-2.5 py-1 text-[11px] font-mono-tabular text-slate-300">
                  {selectedPlant.code}
                </span>
              </div>

              {/* Clean Isometric Operational Schematic SVG */}
              <div className="relative rounded-lg bg-[#080C14] border border-slate-800/90 p-3 mb-4 overflow-hidden">
                <svg viewBox="0 0 460 170" className="w-full h-36 sm:h-40" fill="none">
                  {/* Isometric Factory Base */}
                  <polygon points="230,12 430,82 230,156 30,82" fill="#0F172A" stroke="#334155" strokeWidth="1.5" />
                  {/* Desert Cooler Line */}
                  <path d="M105,65 L230,110" stroke="#94A3B8" strokeWidth="5" strokeLinecap="round" />
                  <circle cx="135" cy="76" r="6" fill="#10B981" />
                  <circle cx="175" cy="90" r="8" fill="#DC2626" />
                  <circle cx="175" cy="90" r="14" stroke="#DC2626" strokeOpacity="0.45" strokeWidth="2" />
                  {/* Microwave Line */}
                  <path d="M235,42 L355,86" stroke="#94A3B8" strokeWidth="5" strokeLinecap="round" />
                  <circle cx="275" cy="56" r="6" fill="#10B981" />
                  <circle cx="318" cy="72" r="8" fill="#DC2626" />
                  <circle cx="318" cy="72" r="15" stroke="#DC2626" strokeOpacity="0.45" strokeWidth="2" />
                  {/* Labels */}
                  <text x="115" y="144" textAnchor="middle" fill="#94A3B8" fontSize="10" fontFamily="monospace">
                    COOLER LINE 65L
                  </text>
                  <text x="345" y="42" textAnchor="middle" fill="#94A3B8" fontSize="10" fontFamily="monospace">
                    MICROWAVE LINE
                  </text>
                </svg>
                <div className="flex items-center justify-between text-[11px] font-mono-tabular text-slate-400 border-t border-slate-800/80 pt-2">
                  <span>SECTOR: NILE HOME APPLIANCES</span>
                  <span className="text-red-400 font-bold">LIVE GEMBA READY</span>
                </div>
              </div>

              {/* Playable Missions in Selected Plant */}
              <div className="space-y-3">
                {plantMissions.map((m) => {
                  const done = completedMissionIds.includes(m.id);
                  return (
                    <div
                      key={m.id}
                      className="rounded-xl border border-slate-700/80 bg-[#0F172A] p-4 hover:border-red-500/70 transition"
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <div className="flex items-center gap-2">
                          <span className="font-mono-tabular text-xs font-bold px-2 py-0.5 rounded bg-red-600/20 text-red-400 border border-red-600/40">
                            {m.code}
                          </span>
                          <span className="text-[11px] text-slate-400 font-semibold">
                            {t.difficulty[m.difficulty]} • {m.estimatedMinutes} {t.kpi.min}
                          </span>
                        </div>
                        {done ? (
                          <span className="flex items-center gap-1 text-xs font-bold text-emerald-400">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {t.completedBadge}
                          </span>
                        ) : (
                          <span className="text-[11px] font-bold text-amber-400">
                            {m.isCustom ? t.customBadge : t.activeBadge}
                          </span>
                        )}
                      </div>

                      <h3 className="font-bold text-base text-white">{pickText(m.title, language)}</h3>
                      <p className="text-xs text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                        {pickText(m.briefingSummary, language)}
                      </p>

                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {m.principles.slice(0, 4).map((p) => (
                          <span
                            key={p}
                            className="text-[10px] font-mono-tabular px-2 py-0.5 rounded bg-slate-800/90 text-slate-300 border border-slate-700/60"
                          >
                            {p}
                          </span>
                        ))}
                      </div>

                      <button
                        id={`launch-mission-${m.id}`}
                        onClick={() => selectMissionForBriefing(m.id)}
                        className="mt-4 w-full flex items-center justify-center gap-2 rounded-lg bg-red-600 hover:bg-red-500 active:scale-[0.99] py-2.5 text-sm font-bold text-white shadow-lg shadow-red-950/40 transition cursor-pointer"
                      >
                        <Play className="h-4 w-4 fill-current" />
                        <span>{t.launchBriefing}</span>
                      </button>
                    </div>
                  );
                })}

                {/* Upcoming Expansion Roadmap Preview */}
                {selectedPlant.roadmapPreview.map((item, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-dashed border-slate-800 bg-[#0A101D] p-3.5 flex items-center justify-between gap-3 opacity-75"
                  >
                    <div className="flex items-center gap-2.5">
                      <Lock className="h-4 w-4 text-slate-500 shrink-0" />
                      <div>
                        <div className="text-xs font-bold text-slate-300">{pickText(item, language)}</div>
                        <div className="text-[11px] text-slate-500">{t.lockedMission}</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Right Column: Competency Radar + Custom .JSON Mission Importer */}
          <section className="lg:col-span-3 space-y-4">
            <div className="rounded-xl border border-slate-800 bg-[#0D1526] p-4">
              <h2 className="text-sm font-bold text-white flex items-center gap-2 mb-2">
                <ShieldCheck className="h-4 w-4 text-red-500" />
                {t.competencyRadar}
              </h2>

              <svg viewBox="-36 -14 292 248" className="w-full max-w-[260px] mx-auto">
                {[0.33, 0.66, 1].map((scale) => {
                  const ring = RADAR_KEYS.map((_, idx) => {
                    const a = -Math.PI / 2 + (idx * 2 * Math.PI) / RADAR_KEYS.length;
                    return `${(cx + Math.cos(a) * maxR * scale).toFixed(1)},${(cy + Math.sin(a) * maxR * scale).toFixed(1)}`;
                  }).join(' ');
                  return (
                    <polygon
                      key={scale}
                      points={ring}
                      fill="none"
                      stroke="#334155"
                      strokeWidth="1"
                    />
                  );
                })}
                {RADAR_KEYS.map((key, idx) => {
                  const a = -Math.PI / 2 + (idx * 2 * Math.PI) / RADAR_KEYS.length;
                  const x2 = cx + Math.cos(a) * maxR;
                  const y2 = cy + Math.sin(a) * maxR;
                  const lx = cx + Math.cos(a) * (maxR + 20);
                  const ly = cy + Math.sin(a) * (maxR + 16);
                  return (
                    <g key={key}>
                      <line x1={cx} y1={cy} x2={x2} y2={y2} stroke="#1E293B" strokeWidth="1" />
                      <text
                        x={lx}
                        y={ly}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fill="#CBD5E1"
                        fontSize="9"
                        fontWeight="600"
                      >
                        {t.competencies[key]}
                      </text>
                    </g>
                  );
                })}
                <polygon
                  points={radarPoints}
                  fill="rgba(220, 38, 38, 0.34)"
                  stroke="#EF4444"
                  strokeWidth="2"
                />
              </svg>

              <div className="grid grid-cols-2 gap-2 mt-2 pt-2 border-t border-slate-800 text-xs">
                {RADAR_KEYS.map((key) => (
                  <div key={key} className="flex items-center justify-between bg-slate-900/70 rounded px-2 py-1">
                    <span className="text-slate-400 truncate">{t.competencies[key]}</span>
                    <span className="font-mono-tabular font-bold text-white">{competencies[key]}%</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Extensible .gemba.json Mission Loader */}
            <div className="rounded-xl border border-slate-800 bg-[#0D1526] p-4 space-y-2.5">
              <div className="text-xs font-bold text-white">
                {language === 'ar' ? 'نظام المهمات المفتوح (.gemba.json)' : 'Extensible Mission Engine (.gemba.json)'}
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                {language === 'ar'
                  ? 'أضف عشرات المهمات الجديدة لمصانع الأجهزة المنزلية أو مصنعك الحقيقي بملفات JSON بدون تعديل الكود.'
                  : 'Add unlimited new Home Appliance or real-factory scenarios via pure JSON mission packs.'}
              </p>

              <input
                ref={fileInputRef}
                type="file"
                accept=".json"
                onChange={handleImportFile}
                className="hidden"
              />

              <button
                id="btn-import-mission"
                onClick={() => fileInputRef.current?.click()}
                className="w-full flex items-center justify-center gap-2 rounded-lg border border-red-600/60 bg-red-600/10 hover:bg-red-600/20 py-2 text-xs font-bold text-red-400 transition cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{t.importMission}</span>
              </button>

              <button
                id="btn-export-template"
                onClick={handleExportTemplate}
                className="w-full flex items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 py-2 text-xs font-semibold text-slate-300 transition cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{t.exportTemplate}</span>
              </button>

              {importFeedback && (
                <div
                  className={`rounded-md p-2 text-[11px] font-semibold ${
                    importFeedback.ok
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      : 'bg-red-500/15 text-red-300 border border-red-500/30'
                  }`}
                >
                  {importFeedback.msg}
                </div>
              )}
            </div>
          </section>
        </div>
      </main>

      {/* Footer */}
      <footer className="shrink-0 border-t border-slate-800/80 bg-[#0A0F1C] px-4 py-2 text-center text-[11px] text-slate-500 pb-safe">
        {t.copyright}
      </footer>
    </div>
  );
};
