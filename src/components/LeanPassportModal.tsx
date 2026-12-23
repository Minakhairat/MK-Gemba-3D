import React, { useState } from 'react';
import { Award, BookOpen, CheckCircle2, Play, X } from 'lucide-react';
import { LEAN_SYSTEMS } from '../data/leanSystems';
import { useTycoonStore } from '../store/useTycoonStore';

export const LeanPassportModal: React.FC = () => {
  const { language, passportOpen, setPassportOpen, leanXp, startChapter } = useTycoonStore();
  const [selectedId, setSelectedId] = useState(LEAN_SYSTEMS[0].id);

  if (!passportOpen) return null;

  const avgMastery = Math.round(
    LEAN_SYSTEMS.reduce((sum, sys) => sum + (leanXp[sys.id] ?? 0), 0) / LEAN_SYSTEMS.length
  );
  const selected = LEAN_SYSTEMS.find((s) => s.id === selectedId) ?? LEAN_SYSTEMS[0];

  return (
    <div className="absolute inset-0 z-50 flex flex-col bg-[#080C14]/96 backdrop-blur-md text-slate-100 overflow-hidden">
      {/* Header */}
      <header className="shrink-0 border-b border-slate-800 bg-[#0F172A] px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-lg bg-red-600/20 border border-red-500/50 flex items-center justify-center text-red-400">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <div className="text-[10px] font-mono-tabular text-red-400 font-bold uppercase">
              MK TECH // LEAN MASTERY PASSPORT (10 SYSTEMS)
            </div>
            <h2 className="text-base sm:text-lg font-extrabold text-white">
              {language === 'ar'
                ? 'جواز إتقان أنظمة اللين — تعلّم وطبّق بنفسك'
                : 'Lean Systems Mastery Passport — Learn & Apply'}
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-emerald-500/15 border border-emerald-500/40 px-3 py-1 font-mono-tabular text-xs font-black text-emerald-300 flex items-center gap-1.5">
            <Award className="h-4 w-4" />
            <span>{avgMastery}%</span>
          </div>
          <button
            id="btn-close-passport"
            onClick={() => setPassportOpen(false)}
            className="rounded-lg bg-red-600 hover:bg-red-500 p-2 text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main Split View: 10 Systems Grid + Selected Deep-Dive Card */}
      <main className="flex-1 overflow-y-auto p-4 sm:p-5">
        <div className="mx-auto max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* 10 Lean Systems List */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {LEAN_SYSTEMS.map((sys) => {
              const xp = leanXp[sys.id] ?? 0;
              const active = sys.id === selected.id;
              return (
                <button
                  key={sys.id}
                  id={`passport-sys-${sys.id}`}
                  onClick={() => setSelectedId(sys.id)}
                  className={`text-start rounded-xl border p-3 transition cursor-pointer ${
                    active
                      ? 'border-red-500 bg-[#121D35] shadow-lg'
                      : 'border-slate-800 bg-[#0D1526] hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span dir="ltr" className="font-mono-tabular text-[10px] font-black px-2 py-0.5 rounded bg-red-600/20 text-red-400 border border-red-500/35">
                      {sys.code}
                    </span>
                    <span className={`font-mono-tabular text-xs font-bold flex items-center gap-1 ${xp >= 50 ? 'text-emerald-400' : 'text-slate-400'}`}>
                      {xp >= 100 && <CheckCircle2 className="h-3.5 w-3.5" />}
                      {xp}%
                    </span>
                  </div>
                  <div className="text-xs sm:text-sm font-extrabold text-white leading-snug">
                    {language === 'ar' ? sys.name.ar : sys.name.en}
                  </div>
                  <div className="mt-2 h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-500 ${xp >= 60 ? 'bg-emerald-500' : 'bg-red-600'}`}
                      style={{ width: `${Math.max(4, xp)}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          {/* Selected System Card (Bite-Sized Simple + Formula + Appliance Example + Practice Button!) */}
          <div className="lg:col-span-5 rounded-2xl border border-slate-700 bg-[#0F172A] p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3.5">
              <div className="flex items-center justify-between">
                <span className="font-mono-tabular text-xs font-black px-2.5 py-1 rounded bg-red-600 text-white">
                  {selected.code}
                </span>
                <span className="font-mono-tabular text-xs font-bold text-emerald-400">
                  {language === 'ar' ? 'مستوى الإتقان:' : 'Mastery:'} {leanXp[selected.id] ?? 0}%
                </span>
              </div>

              <h3 className="text-lg font-black text-white">
                {language === 'ar' ? selected.name.ar : selected.name.en}
              </h3>

              <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-3">
                <div className="text-[11px] font-bold text-amber-400 mb-1">
                  {language === 'ar' ? 'ببساطة (لكل الفئات):' : 'In Plain Words:'}
                </div>
                <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                  {language === 'ar' ? selected.simpleSummary.ar : selected.simpleSummary.en}
                </p>
              </div>

              <div className="rounded-xl bg-slate-950 border border-sky-500/35 p-3" dir="ltr">
                <div className="text-[10px] font-mono-tabular font-bold text-sky-400 mb-1">
                  ENGINEERING FORMULA / MODEL
                </div>
                <div className="font-mono-tabular text-xs sm:text-sm font-bold text-white">
                  {selected.engineeringFormula}
                </div>
              </div>

              <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3">
                <div className="text-[11px] font-bold text-emerald-400 mb-1">
                  {language === 'ar' ? 'مثال في مصنع المبرد والميكروويف:' : 'Home Appliance Factory Example:'}
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {language === 'ar' ? selected.applianceExample.ar : selected.applianceExample.en}
                </p>
              </div>

              <div className="rounded-xl bg-red-950/25 border border-red-500/35 p-3">
                <div className="text-[11px] font-bold text-red-400 mb-1">
                  {language === 'ar' ? 'كيف تطبّقه عملياً في اللعبة:' : 'How You Apply It In-Game:'}
                </div>
                <p className="text-xs text-slate-200 leading-relaxed">
                  {language === 'ar' ? selected.howToApplyInGame.ar : selected.howToApplyInGame.en}
                </p>
              </div>
            </div>

            <button
              id="btn-passport-practice"
              onClick={() => startChapter(selected.practiceChapterId)}
              className="w-full rounded-xl bg-red-600 hover:bg-red-500 py-3 text-sm font-black text-white shadow-lg flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>{language === 'ar' ? 'انزل أرض المصنع وطبّقه الآن!' : 'DEPLOY & APPLY ON FLOOR!'}</span>
            </button>
          </div>
        </div>
      </main>
    </div>
  );
};
