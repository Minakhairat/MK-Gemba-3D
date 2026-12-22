import React, { useState } from 'react';
import { CheckCircle2, HeartHandshake, MessageSquare, X } from 'lucide-react';
import { pickText, TRANSLATIONS } from '../i18n/translations';
import { useGameStore } from '../store/useGameStore';
import type { MissionSchema } from '../types/mission';

interface OperatorDialogueModalProps {
  mission: MissionSchema;
}

export const OperatorDialogueModal: React.FC<OperatorDialogueModalProps> = ({ mission }) => {
  const {
    language,
    activeInterviewStationId,
    setActiveInterviewStation,
    operatorTrustByStation,
    answerInterviewOption,
  } = useGameStore();

  const [lastReply, setLastReply] = useState<string | null>(null);
  const [unlockedFlag, setUnlockedFlag] = useState(false);

  if (!activeInterviewStationId) return null;
  const iv = mission.interviews.find((i) => i.stationId === activeInterviewStationId);
  if (!iv) return null;

  const t = TRANSLATIONS[language];
  const trust = operatorTrustByStation[activeInterviewStationId] ?? iv.initialTrust;

  const handleSelectOption = (optionId: string) => {
    const res = answerInterviewOption(activeInterviewStationId, optionId);
    setLastReply(res.reply);
    if (res.unlockedEvidence) {
      setUnlockedFlag(true);
    }
  };

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-3 overflow-y-auto">
      <div className="w-full max-w-xl rounded-2xl border border-slate-700 bg-[#0F172A] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 bg-[#0B1120] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-lg bg-red-600/20 border border-red-600/40 flex items-center justify-center text-red-400">
              <MessageSquare className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs font-bold text-red-400">{t.interview.title}</div>
              <div className="text-sm font-extrabold text-white">{pickText(iv.operatorName, language)}</div>
            </div>
          </div>
          <button
            onClick={() => setActiveInterviewStation(null)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {/* Trust Meter */}
          <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-3">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="flex items-center gap-1.5 font-semibold text-slate-300">
                <HeartHandshake className="h-4 w-4 text-emerald-400" />
                {t.interview.trustLabel}
              </span>
              <span
                className={`font-mono-tabular font-bold ${
                  trust >= 70 ? 'text-emerald-400' : trust >= 40 ? 'text-amber-400' : 'text-red-400'
                }`}
              >
                {trust}%
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-all duration-500 ${
                  trust >= 70 ? 'bg-emerald-500' : trust >= 40 ? 'bg-amber-500' : 'bg-red-600'
                }`}
                style={{ width: `${trust}%` }}
              />
            </div>
            <p className="text-[11px] text-slate-400 mt-2">{t.interview.respectHint}</p>
          </div>

          {/* Operator Speech Bubble */}
          <div className="rounded-xl border border-slate-700/80 bg-slate-900 p-4 text-sm text-slate-100 leading-relaxed">
            “{lastReply ?? pickText(iv.openingLine, language)}”
          </div>

          {unlockedFlag && (
            <div className="flex items-center gap-2 rounded-lg bg-emerald-500/15 border border-emerald-500/40 px-3 py-2 text-xs font-bold text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{t.interview.evidenceUnlocked}</span>
            </div>
          )}

          {/* Dialogue Choices */}
          <div className="space-y-2">
            {iv.options.map((opt) => (
              <button
                key={opt.id}
                id={`interview-opt-${opt.id}`}
                onClick={() => handleSelectOption(opt.id)}
                className="w-full text-start rounded-xl border border-slate-700 bg-slate-800/70 hover:bg-slate-800 hover:border-red-500/70 p-3 text-xs sm:text-sm font-medium text-white transition cursor-pointer"
              >
                {pickText(opt.text, language)}
              </button>
            ))}
          </div>

          <button
            onClick={() => setActiveInterviewStation(null)}
            className="w-full rounded-lg bg-slate-800 hover:bg-slate-700 py-2.5 text-xs font-bold text-slate-200 cursor-pointer"
          >
            {t.interview.close}
          </button>
        </div>
      </div>
    </div>
  );
};
