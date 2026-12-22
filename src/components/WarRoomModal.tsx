import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  BarChart3,
  CheckCircle2,
  FileSearch,
  GitBranch,
  Lock,
  ShieldAlert,
  X,
} from 'lucide-react';
import { pickText, TRANSLATIONS } from '../i18n/translations';
import { useGameStore } from '../store/useGameStore';
import type { MissionSchema } from '../types/mission';
import { MkBrandLogo } from './MkBrandLogo';

interface WarRoomModalProps {
  mission: MissionSchema;
}

export const WarRoomModal: React.FC<WarRoomModalProps> = ({ mission }) => {
  const {
    language,
    toggleLanguage,
    warRoomOpen,
    warRoomTab,
    setWarRoomOpen,
    metrics,
    stationElements,
    installedKaizenIds,
    collectedEvidenceIds,
    fiveWhysSolvedCount,
    localOptTrapTriggered,
    moveWorkElement,
    solveFiveWhyStep,
  } = useGameStore();

  const [whyFeedback, setWhyFeedback] = useState<Record<number, { ok: boolean; text: string }>>({});
  const [selectedElement, setSelectedElement] = useState<{ stationId: string; elementId: string } | null>(null);

  if (!warRoomOpen || !metrics) return null;
  const t = TRANSLATIONS[language];
  const installedSet = new Set(installedKaizenIds);

  const maxChartSec = Math.max(
    metrics.taktTimeSec + 15,
    ...metrics.stations.map((s) => s.cycleTimeSec + 6)
  );
  const taktLinePct = (metrics.taktTimeSec / maxChartSec) * 100;

  return (
    <div className="absolute inset-0 z-50 flex flex-col bg-[#080C14]/95 backdrop-blur-md text-slate-100 overflow-hidden">
      {/* Top MK War-Room Header */}
      <header className="shrink-0 border-b border-slate-800 bg-[#0F172A] px-4 sm:px-6 py-3 flex items-center justify-between gap-3 pt-safe">
        <div className="flex items-center gap-3">
          <MkBrandLogo subtitle={pickText(mission.title, language)} />
        </div>

        {/* PDCA Step Progress */}
        <div className="hidden lg:flex items-center gap-2 text-xs font-bold">
          {t.warRoom.pdcaSteps.map((step, idx) => (
            <React.Fragment key={step}>
              <span
                className={`px-2.5 py-1 rounded-md border ${
                  idx === 2
                    ? 'bg-red-600/20 border-red-500 text-red-400'
                    : idx < 2
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                      : 'bg-slate-900 border-slate-700 text-slate-400'
                }`}
              >
                {step}
              </span>
              {idx < 3 && <span className="text-slate-600">→</span>}
            </React.Fragment>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={toggleLanguage}
            className="rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-bold text-slate-200 cursor-pointer"
          >
            {language === 'ar' ? 'EN' : 'عربي'}
          </button>
          <button
            id="btn-close-war-room"
            onClick={() => setWarRoomOpen(false)}
            className="flex items-center gap-1.5 rounded-lg bg-red-600 hover:bg-red-500 px-3.5 py-1.5 text-xs font-bold text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
            <span>{t.backToFactory}</span>
          </button>
        </div>
      </header>

      {/* Navigation Tabs */}
      <div className="shrink-0 border-b border-slate-800 bg-[#0B1220] px-4 sm:px-6 py-2 flex items-center gap-2 overflow-x-auto">
        {[
          { id: 'yamazumi' as const, icon: BarChart3, label: t.warRoom.tabYamazumi },
          { id: 'vsm' as const, icon: GitBranch, label: t.warRoom.tabVsm },
          { id: 'root_cause' as const, icon: FileSearch, label: `${t.warRoom.tabRootCause} (${collectedEvidenceIds.length}/${mission.evidenceCards.length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            id={`warroom-tab-${tab.id}`}
            onClick={() => setWarRoomOpen(true, tab.id)}
            className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold whitespace-nowrap transition cursor-pointer ${
              warRoomTab === tab.id
                ? 'bg-red-600 text-white'
                : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
            }`}
          >
            <tab.icon className="h-4 w-4" />
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="mx-auto max-w-6xl space-y-5">
          {/* TAB 1: YAMAZUMI LINE BALANCER */}
          {warRoomTab === 'yamazumi' && (
            <div className="space-y-4">
              {/* Header KPI Summary */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs sm:text-sm text-slate-300">{t.warRoom.yamazumiHint}</p>
                <div className="flex items-center gap-2.5 font-mono-tabular text-xs">
                  <span className="rounded-md bg-slate-900 border border-slate-700 px-2.5 py-1 text-emerald-400 font-bold">
                    {t.kpi.efficiency}: {Math.round(metrics.lineEfficiency * 100)}%
                  </span>
                  <span
                    className={`rounded-md border px-2.5 py-1 font-bold ${
                      metrics.bottleneckCycleTimeSec <= metrics.taktTimeSec
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                        : 'bg-red-600/20 border-red-500/60 text-red-300'
                    }`}
                  >
                    {t.kpi.cycle}: {metrics.bottleneckCycleTimeSec}{t.kpi.secUnit} / {t.kpi.takt}: {metrics.taktTimeSec}{t.kpi.secUnit}
                  </span>
                </div>
              </div>

              {/* Theory of Constraints Local Optimization Trap Alert */}
              {localOptTrapTriggered && (
                <div className="rounded-xl border border-amber-500/50 bg-amber-950/40 p-3.5 flex items-start gap-3">
                  <AlertTriangle className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-extrabold text-amber-300">{t.warRoom.localOptWarningTitle}</div>
                    <p className="text-xs text-amber-200/90 mt-0.5 leading-relaxed">
                      {t.warRoom.localOptWarningBody}
                    </p>
                  </div>
                </div>
              )}

              {/* Interactive Yamazumi Chart */}
              <div className="rounded-xl border border-slate-800 bg-[#0D1526] p-4 sm:p-5">
                <div className="relative h-64 sm:h-72 flex items-end justify-around gap-2 sm:gap-4 pt-8 pb-2 border-b border-slate-700">
                  {/* Dashed Crimson Takt Time Line */}
                  <div
                    className="pointer-events-none absolute inset-x-0 border-t-2 border-dashed border-red-500 z-10 flex justify-end"
                    style={{ bottom: `${taktLinePct}%` }}
                  >
                    <span className="-mt-6 rounded bg-red-600 px-2 py-0.5 font-mono-tabular text-[11px] font-bold text-white shadow">
                      {t.kpi.takt}: {metrics.taktTimeSec}{t.kpi.secUnit}
                    </span>
                  </div>

                  {metrics.stations.map((st) => {
                    const cfg = mission.stations.find((s) => s.id === st.stationId)!;
                    const vaPct = (st.vaSec / maxChartSec) * 100;
                    const nvaPct = (st.nvaSec / maxChartSec) * 100;
                    const wastePct = ((st.wasteSec + st.clutterPenaltySec) / maxChartSec) * 100;
                    return (
                      <div key={st.stationId} className="flex flex-col items-center h-full justify-end flex-1 max-w-[140px]">
                        <div
                          className={`relative z-20 rounded bg-[#0D1526]/90 px-1.5 py-0.5 font-mono-tabular text-xs font-extrabold mb-1 ${
                            st.exceedsTakt ? 'text-red-400' : 'text-emerald-400'
                          }`}
                        >
                          {st.cycleTimeSec}{t.kpi.secUnit}
                        </div>
                        <div
                          className={`w-full rounded-t-md overflow-hidden flex flex-col-reverse border transition-all duration-300 ${
                            st.exceedsTakt ? 'border-red-500 shadow-lg shadow-red-900/40' : 'border-slate-700'
                          }`}
                          style={{ height: `${Math.min(100, vaPct + nvaPct + wastePct)}%` }}
                        >
                          <div className="bg-emerald-600/85 w-full" style={{ flex: st.vaSec || 0.01 }} />
                          {st.nvaSec > 0 && <div className="bg-sky-600/85 w-full" style={{ flex: st.nvaSec }} />}
                          {st.wasteSec + st.clutterPenaltySec > 0 && (
                            <div className="bg-red-600/90 w-full" style={{ flex: st.wasteSec + st.clutterPenaltySec }} />
                          )}
                        </div>
                        <div className="mt-2 text-center">
                          <div className="font-mono-tabular text-xs font-bold text-white">{cfg.code}</div>
                          <div className="text-[10px] text-slate-400 line-clamp-1">{pickText(cfg.name, language)}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Interactive Work-Element Reassignment Grid */}
                <div className="mt-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {mission.stations.map((cfg) => {
                    const stMet = metrics.stations.find((s) => s.stationId === cfg.id)!;
                    const elements = stationElements[cfg.id] ?? cfg.elements;
                    return (
                      <div
                        key={cfg.id}
                        className={`rounded-xl border p-3 space-y-2 ${
                          stMet.exceedsTakt
                            ? 'border-red-600/60 bg-red-950/15'
                            : 'border-slate-800 bg-slate-900/70'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono-tabular text-xs font-extrabold text-white">
                            {cfg.code} — {pickText(cfg.name, language)}
                          </span>
                          <span className={`font-mono-tabular text-xs font-bold ${stMet.exceedsTakt ? 'text-red-400' : 'text-emerald-400'}`}>
                            {stMet.cycleTimeSec}{t.kpi.secUnit}
                          </span>
                        </div>

                        <div className="space-y-1.5">
                          {elements.map((el) => {
                            const eliminated = Boolean(el.eliminatedByActionId && installedSet.has(el.eliminatedByActionId));
                            const isSelected = selectedElement?.elementId === el.id;
                            return (
                              <div
                                key={el.id}
                                className={`rounded-lg border p-2 text-xs transition ${
                                  eliminated
                                    ? 'border-emerald-500/30 bg-emerald-950/20 line-through opacity-60'
                                    : isSelected
                                      ? 'border-red-500 bg-red-600/20'
                                      : 'border-slate-700/70 bg-slate-950/60'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-slate-200 font-medium">{pickText(el.label, language)}</span>
                                  <span className="font-mono-tabular font-bold text-slate-300 shrink-0">
                                    {el.durationSec}{t.kpi.secUnit}
                                  </span>
                                </div>
                                {!eliminated && el.movable && (
                                  <div className="mt-1.5 flex flex-wrap items-center gap-1">
                                    <span className="text-[10px] text-slate-400 flex items-center gap-1">
                                      <ArrowRightLeft className="h-3 w-3" />
                                      {t.warRoom.moveToStation}
                                    </span>
                                    {mission.stations
                                      .filter((target) => target.id !== cfg.id)
                                      .map((target) => (
                                        <button
                                          key={target.id}
                                          id={`move-${el.id}-to-${target.id}`}
                                          onClick={() => {
                                            setSelectedElement({ stationId: cfg.id, elementId: el.id });
                                            moveWorkElement(cfg.id, target.id, el.id);
                                          }}
                                          className="rounded bg-slate-800 hover:bg-red-600 px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold text-slate-200 hover:text-white transition cursor-pointer"
                                        >
                                          {target.code}
                                        </button>
                                      ))}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: VALUE STREAM MAP (VSM) & OEE BREAKDOWN */}
          {warRoomTab === 'vsm' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* OEE Breakdown */}
              <div className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#0D1526] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-extrabold text-white">OEE = A × P × Q</h2>
                  <span className={`font-mono-tabular text-2xl font-extrabold ${metrics.oee >= mission.winConditions.minOee ? 'text-emerald-400' : 'text-red-400'}`}>
                    {Math.round(metrics.oee * 100)}%
                  </span>
                </div>

                {[
                  { label: t.warRoom.availability, val: metrics.availability, color: 'bg-sky-500' },
                  { label: t.warRoom.performance, val: metrics.performance, color: 'bg-amber-500' },
                  { label: t.warRoom.quality, val: metrics.qualityFpy, color: 'bg-emerald-500' },
                ].map((row) => (
                  <div key={row.label} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-300 font-semibold">{row.label}</span>
                      <span className="font-mono-tabular font-bold text-white">{(row.val * 100).toFixed(1)}%</span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-slate-800 overflow-hidden">
                      <div className={`h-full ${row.color} transition-all duration-500`} style={{ width: `${Math.round(row.val * 100)}%` }} />
                    </div>
                  </div>
                ))}

                <div className="rounded-lg bg-slate-900 border border-slate-800 p-3 text-xs space-y-1">
                  <div className="font-bold text-red-400">{t.warRoom.littlesLaw}</div>
                  <div className="font-mono-tabular text-slate-300">
                    Lead Time = WIP ({metrics.totalWip}) / Throughput ({metrics.throughputPerShift} {t.kpi.units})
                  </div>
                </div>
              </div>

              {/* VSM Process Flow */}
              <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#0D1526] p-5 space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div className="rounded-lg bg-slate-900 border border-slate-800 p-3">
                    <div className="text-[11px] text-slate-400">{t.kpi.leadTime}</div>
                    <div className="font-mono-tabular text-xl font-extrabold text-amber-400">
                      {metrics.leadTimeDays} {t.kpi.days}
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-900 border border-slate-800 p-3">
                    <div className="text-[11px] text-slate-400">{t.kpi.vaTime}</div>
                    <div className="font-mono-tabular text-xl font-extrabold text-emerald-400">
                      {(metrics.totalVaSec / 60).toFixed(1)} {t.kpi.min}
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-900 border border-slate-800 p-3">
                    <div className="text-[11px] text-slate-400">{t.kpi.throughput}</div>
                    <div className="font-mono-tabular text-xl font-extrabold text-white">
                      {metrics.throughputPerShift} / {metrics.demandUnits}
                    </div>
                  </div>
                </div>

                {/* VSM Station Boxes */}
                <div className="flex items-center gap-2 overflow-x-auto pb-2">
                  {metrics.stations.map((st, idx) => {
                    const cfg = mission.stations.find((s) => s.id === st.stationId)!;
                    return (
                      <React.Fragment key={st.stationId}>
                        <div
                          className={`min-w-[125px] rounded-lg border p-2.5 text-xs ${
                            st.exceedsTakt
                              ? 'border-red-500 bg-red-950/30'
                              : 'border-slate-700 bg-slate-900'
                          }`}
                        >
                          <div className="font-mono-tabular font-bold text-white">{cfg.code}</div>
                          <div className="text-[10px] text-slate-400 truncate">{pickText(cfg.name, language)}</div>
                          <div className="mt-2 font-mono-tabular text-[11px] space-y-0.5">
                            <div>CT: <b className={st.exceedsTakt ? 'text-red-400' : 'text-emerald-400'}>{st.cycleTimeSec}s</b></div>
                            <div>WIP: <b className="text-amber-300">{st.wip}</b></div>
                            <div>FPY: <b>{((1 - st.defectRate) * 100).toFixed(1)}%</b></div>
                          </div>
                        </div>
                        {idx < metrics.stations.length - 1 && (
                          <span className="text-slate-400 font-bold text-base shrink-0">
                            {language === 'ar' ? '←' : '→'}
                          </span>
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: ROOT CAUSE INVESTIGATION (5 WHYS & EVIDENCE BOARD) */}
          {warRoomTab === 'root_cause' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Evidence Cards Column */}
              <div className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#0D1526] p-4 space-y-3">
                <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
                  <FileSearch className="h-4 w-4 text-red-500" />
                  {t.warRoom.evidenceBoard}
                </h2>

                {mission.evidenceCards.length === 0 ? (
                  <p className="text-xs text-slate-400">{t.warRoom.noEvidenceYet}</p>
                ) : (
                  <div className="space-y-2.5">
                    {mission.evidenceCards.map((ev) => {
                      const unlocked = collectedEvidenceIds.includes(ev.id);
                      return (
                        <div
                          key={ev.id}
                          className={`rounded-xl border p-3 transition ${
                            unlocked
                              ? 'border-emerald-500/40 bg-slate-900'
                              : 'border-dashed border-slate-700 bg-slate-950/60 opacity-65'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span className="font-mono-tabular text-xs font-bold text-red-400">{ev.code}</span>
                            {unlocked ? (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300">
                                {pickText(ev.metricBadge, language)}
                              </span>
                            ) : (
                              <span className="flex items-center gap-1 text-[10px] text-slate-400">
                                <Lock className="h-3 w-3" />
                                {pickText(ev.sourceLabel, language)}
                              </span>
                            )}
                          </div>
                          <div className="text-xs font-bold text-white">
                            {unlocked ? pickText(ev.title, language) : '???'}
                          </div>
                          <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                            {unlocked
                              ? pickText(ev.summary, language)
                              : `${t.warRoom.evidenceLocked} ${pickText(ev.sourceLabel, language)}`}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Interactive 5 Whys Diagnostic Chain */}
              <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#0D1526] p-4 space-y-3">
                <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4 text-red-500" />
                  {t.warRoom.tabRootCause}
                </h2>

                {mission.fiveWhys.length === 0 ? (
                  <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/30 p-4 text-xs text-emerald-300 font-semibold">
                    {language === 'ar'
                      ? 'هذه العملية تركز على تطبيق 5S وSpaghetti AR مباشرة في أرض المصنع — لا تتطلب سلسلة 5 Whys.'
                      : 'This operation focuses on direct 5S & Spaghetti AR floor execution — no 5 Whys required.'}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {mission.fiveWhys.map((step) => {
                      const prevSolved = step.level === 1 || fiveWhysSolvedCount >= step.level - 1;
                      const solved = fiveWhysSolvedCount >= step.level;
                      const hasEvidence = !step.requiredEvidenceId || collectedEvidenceIds.includes(step.requiredEvidenceId);
                      const reqCard = mission.evidenceCards.find((e) => e.id === step.requiredEvidenceId);
                      const fb = whyFeedback[step.level];

                      return (
                        <div
                          key={step.level}
                          className={`rounded-xl border p-3.5 space-y-2 ${
                            solved
                              ? 'border-emerald-500/50 bg-emerald-950/15'
                              : prevSolved && hasEvidence
                                ? 'border-red-600/50 bg-slate-900'
                                : 'border-slate-800 bg-slate-950/60 opacity-60'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-extrabold text-white">
                              {pickText(step.prompt, language)}
                            </span>
                            {solved && <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />}
                          </div>

                          {!hasEvidence && reqCard ? (
                            <div className="flex items-center gap-2 text-[11px] text-amber-400 font-semibold">
                              <Lock className="h-3.5 w-3.5" />
                              <span>
                                {t.warRoom.evidenceLocked} ({reqCard.code} — {pickText(reqCard.sourceLabel, language)})
                              </span>
                            </div>
                          ) : prevSolved ? (
                            <div className="space-y-1.5">
                              {step.choices.map((ch) => (
                                <button
                                  key={ch.id}
                                  id={`why-${step.level}-${ch.id}`}
                                  disabled={solved}
                                  onClick={() => {
                                    const res = solveFiveWhyStep(step.level, ch.id);
                                    setWhyFeedback((prev) => ({
                                      ...prev,
                                      [step.level]: { ok: res.correct, text: res.feedback },
                                    }));
                                  }}
                                  className={`w-full text-start rounded-lg border p-2.5 text-xs font-medium transition cursor-pointer ${
                                    solved && ch.isCorrect
                                      ? 'border-emerald-500 bg-emerald-600/20 text-emerald-200'
                                      : 'border-slate-700 bg-slate-800/70 hover:border-red-500 text-slate-100'
                                  }`}
                                >
                                  {pickText(ch.text, language)}
                                </button>
                              ))}
                              {fb && (
                                <div className={`text-[11px] font-bold pt-1 ${fb.ok ? 'text-emerald-400' : 'text-red-400'}`}>
                                  {fb.text}
                                </div>
                              )}
                            </div>
                          ) : null}
                        </div>
                      );
                    })}

                    {fiveWhysSolvedCount >= mission.fiveWhys.length && (
                      <div className="rounded-xl border border-emerald-500 bg-emerald-500/15 p-3.5 text-xs font-extrabold text-emerald-300 flex items-center gap-2">
                        <CheckCircle2 className="h-5 w-5 shrink-0" />
                        <span>{t.warRoom.rootCauseConfirmed}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
