import React from 'react';
import { Award, CheckCircle2, Play, RotateCcw, XCircle } from 'lucide-react';
import { pickText, TRANSLATIONS } from '../i18n/translations';
import { useGameStore } from '../store/useGameStore';
import type { MissionSchema } from '../types/mission';

interface MissionDebriefModalProps {
  mission: MissionSchema;
}

export const MissionDebriefModal: React.FC<MissionDebriefModalProps> = ({ mission }) => {
  const {
    language,
    debriefOpen,
    setDebriefOpen,
    baselineMetrics,
    metrics,
    missions,
    selectMissionForBriefing,
    returnToHub,
  } = useGameStore();

  if (!debriefOpen || !metrics || !baselineMetrics) return null;
  const t = TRANSLATIONS[language];
  const won = metrics.allWinConditionsMet;
  const nextMission = missions.find((m) => m.order === mission.order + 1);

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-3 overflow-y-auto">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-700 bg-[#0F172A] shadow-2xl overflow-hidden">
        {/* Top Banner */}
        <div
          className={`px-6 py-4 flex items-center justify-between border-b ${
            won
              ? 'bg-emerald-950/50 border-emerald-500/40'
              : 'bg-red-950/50 border-red-500/40'
          }`}
        >
          <div className="flex items-center gap-3">
            {won ? (
              <CheckCircle2 className="h-8 w-8 text-emerald-400 shrink-0" />
            ) : (
              <XCircle className="h-8 w-8 text-red-400 shrink-0" />
            )}
            <div>
              <div className="text-[11px] font-mono-tabular uppercase text-slate-400">
                {t.debrief.title}
              </div>
              <h2 className="text-lg sm:text-xl font-extrabold text-white">
                {won ? t.debrief.victory : t.debrief.needsWork}
              </h2>
            </div>
          </div>

          <div className="text-center rounded-xl bg-slate-900/90 border border-slate-700 px-4 py-1.5">
            <div className="text-[10px] text-slate-400">{t.debrief.rank}</div>
            <div
              className={`font-mono-tabular text-2xl font-black ${
                metrics.grade === 'S' || metrics.grade === 'A'
                  ? 'text-emerald-400'
                  : metrics.grade === 'B'
                    ? 'text-amber-400'
                    : 'text-red-400'
              }`}
            >
              {metrics.grade}
            </div>
          </div>
        </div>

        {/* Before vs After KPI Comparison */}
        <div className="p-6 space-y-5">
          <div className="overflow-hidden rounded-xl border border-slate-800">
            <table className="w-full text-xs sm:text-sm">
              <thead className="bg-slate-900/90 text-slate-400">
                <tr>
                  <th className="py-2.5 px-3 text-start">KPI</th>
                  <th className="py-2.5 px-3 text-center">{t.debrief.before}</th>
                  <th className="py-2.5 px-3 text-center">{t.debrief.after}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 font-mono-tabular">
                <tr>
                  <td className="py-2.5 px-3 font-sans font-semibold text-slate-200">{t.kpi.cycle} ({t.kpi.takt}: {metrics.taktTimeSec}s)</td>
                  <td className="py-2.5 px-3 text-center text-red-400">{baselineMetrics.bottleneckCycleTimeSec}s</td>
                  <td className={`py-2.5 px-3 text-center font-bold ${metrics.bottleneckCycleTimeSec <= metrics.taktTimeSec ? 'text-emerald-400' : 'text-amber-400'}`}>
                    {metrics.bottleneckCycleTimeSec}s
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-3 font-sans font-semibold text-slate-200">OEE</td>
                  <td className="py-2.5 px-3 text-center text-slate-400">{Math.round(baselineMetrics.oee * 100)}%</td>
                  <td className={`py-2.5 px-3 text-center font-bold ${metrics.oee >= mission.winConditions.minOee ? 'text-emerald-400' : 'text-amber-400'}`}>
                    {Math.round(metrics.oee * 100)}%
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 px-3 font-sans font-semibold text-slate-200">{t.kpi.fpy}</td>
                  <td className="py-2.5 px-3 text-center text-slate-400">{(baselineMetrics.qualityFpy * 100).toFixed(1)}%</td>
                  <td className="py-2.5 px-3 text-center font-bold text-emerald-400">{(metrics.qualityFpy * 100).toFixed(1)}%</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-3 font-sans font-semibold text-slate-200">{t.kpi.leadTime} (Little’s Law)</td>
                  <td className="py-2.5 px-3 text-center text-slate-400">{baselineMetrics.leadTimeDays} {t.kpi.days}</td>
                  <td className="py-2.5 px-3 text-center font-bold text-emerald-400">{metrics.leadTimeDays} {t.kpi.days}</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Industrial Engineering Lesson Learned */}
          <div className="rounded-xl border border-slate-700 bg-slate-900/90 p-4 flex items-start gap-3">
            <Award className="h-5 w-5 text-red-500 shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-extrabold text-red-400">{t.debrief.lessonTitle}</div>
              <p className="text-xs sm:text-sm text-slate-200 mt-1 leading-relaxed">
                {pickText(mission.debriefLesson, language)}
              </p>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-end gap-2.5">
            {!won && (
              <button
                onClick={() => setDebriefOpen(false)}
                className="flex items-center gap-2 rounded-lg bg-red-600 hover:bg-red-500 px-4 py-2.5 text-xs font-bold text-white cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                <span>{t.debrief.retry}</span>
              </button>
            )}
            <button
              onClick={returnToHub}
              className="rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 px-4 py-2.5 text-xs font-bold text-slate-200 cursor-pointer"
            >
              {t.debrief.backHub}
            </button>
            {won && nextMission && (
              <button
                id="btn-next-mission"
                onClick={() => selectMissionForBriefing(nextMission.id)}
                className="flex items-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-5 py-2.5 text-xs font-extrabold text-white shadow-lg cursor-pointer"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>{t.debrief.nextMission}: {nextMission.code}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
