import React from 'react';
import { Lightbulb, Play, RotateCcw, ShoppingBag, Star, Trophy } from 'lucide-react';
import { CHAPTERS } from '../data/chapters';
import { calculateStarRating } from '../engine/tycoonSim';
import { useTycoonStore } from '../store/useTycoonStore';

export const ShiftResultModal: React.FC = () => {
  const {
    language,
    shiftPhase,
    activeChapterId,
    customChapters,
    shippedGoodUnits,
    defectsShipped,
    timeRemainingSec,
    shiftCashEarned,
    maxCombo,
    telemetry,
    startChapter,
    setShopOpen,
    goToMenu,
  } = useTycoonStore();

  if (shiftPhase !== 'victory' && shiftPhase !== 'timeup') return null;

  const allChapters = [...CHAPTERS, ...customChapters];
  const chapter = allChapters.find((c) => c.id === activeChapterId) ?? CHAPTERS[0];
  const nextChapter = allChapters.find((c) => c.number === chapter.number + 1);
  const won = shiftPhase === 'victory';
  const stars = calculateStarRating({
    shipped: shippedGoodUnits,
    target: chapter.orderTargetUnits,
    defectsShipped,
    timeRemainingSec,
    durationSec: chapter.durationSec,
  });

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 overflow-y-auto">
      <div className="w-full max-w-lg rounded-2xl border border-slate-700 bg-[#0F172A] shadow-2xl overflow-hidden">
        {/* Top Celebration Header */}
        <div
          className={`px-5 py-4 text-center border-b ${
            won ? 'bg-emerald-950/50 border-emerald-500/40' : 'bg-red-950/50 border-red-500/40'
          }`}
        >
          <div className="flex items-center justify-center gap-2 mb-1">
            {[1, 2, 3].map((n) => (
              <Star
                key={n}
                className={`h-8 w-8 transition-transform ${
                  n <= stars ? 'text-amber-400 fill-amber-400 scale-110' : 'text-slate-700'
                }`}
              />
            ))}
          </div>
          <h2 className="text-xl font-black text-white flex items-center justify-center gap-2">
            {won && <Trophy className="h-5 w-5 text-amber-400" />}
            <span>
              {won
                ? language === 'ar'
                  ? 'انطلقت الشاحنة بنجاح!'
                  : 'SHIPMENT COMPLETE!'
                : language === 'ar'
                  ? 'انتهى وقت الشاحنة — لكن احتفظت بأرباحك!'
                  : 'TIME UP — YOU KEPT ALL EARNED CASH!'}
            </span>
          </h2>
          <p className="text-xs text-slate-300 mt-0.5">
            {language === 'ar' ? chapter.title.ar : chapter.title.en}
          </p>
        </div>

        {/* Crisp Stats Grid */}
        <div className="p-5 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center font-mono-tabular">
            <div className="rounded-xl bg-slate-900 border border-slate-800 p-2.5">
              <div className="text-[10px] text-slate-400">{language === 'ar' ? 'تم شحنه' : 'SHIPPED'}</div>
              <div className="text-base font-black text-white">
                {shippedGoodUnits}/{chapter.orderTargetUnits}
              </div>
            </div>
            <div className="rounded-xl bg-slate-900 border border-emerald-500/30 p-2.5">
              <div className="text-[10px] text-emerald-400">{language === 'ar' ? 'أرباح الوردية' : 'EARNED'}</div>
              <div className="text-base font-black text-emerald-300">+{shiftCashEarned.toLocaleString()}</div>
            </div>
            <div className="rounded-xl bg-slate-900 border border-slate-800 p-2.5">
              <div className="text-[10px] text-amber-400">MAX COMBO</div>
              <div className="text-base font-black text-amber-300">x{maxCombo}</div>
            </div>
            <div className="rounded-xl bg-slate-900 border border-slate-800 p-2.5">
              <div className="text-[10px] text-sky-400">OEE</div>
              <div className="text-base font-black text-sky-300">{Math.round(telemetry.oee * 100)}%</div>
            </div>
          </div>

          {/* Bite-sized "Aha! Lean Secret" Card (1 sentence, zero boredom!) */}
          <div className="rounded-xl border border-amber-500/35 bg-amber-950/20 p-3.5 flex items-start gap-2.5">
            <Lightbulb className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <div className="text-[11px] font-extrabold text-amber-300">
                {language === 'ar' ? chapter.featuredPrinciple.ar : chapter.featuredPrinciple.en}
              </div>
              <p className="text-xs text-slate-200 mt-0.5 leading-relaxed">
                {language === 'ar' ? chapter.ahaInsight.ar : chapter.ahaInsight.en}
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              id="btn-result-shop"
              onClick={() => setShopOpen(true)}
              className="rounded-xl border border-emerald-500/60 bg-emerald-600/20 hover:bg-emerald-600/30 py-2.5 text-xs font-extrabold text-emerald-300 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ShoppingBag className="h-4 w-4" />
              <span>{language === 'ar' ? 'تطوير المصنع (المتجر)' : 'Upgrade Factory'}</span>
            </button>

            {won && nextChapter ? (
              <button
                id="btn-result-next"
                onClick={() => startChapter(nextChapter.id)}
                className="rounded-xl bg-red-600 hover:bg-red-500 py-2.5 text-xs font-extrabold text-white shadow-lg flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>
                  {language === 'ar' ? `الفصل ${nextChapter.number}` : `Chapter ${nextChapter.number}`}
                </span>
              </button>
            ) : (
              <button
                id="btn-result-retry"
                onClick={() => startChapter(chapter.id)}
                className="rounded-xl bg-red-600 hover:bg-red-500 py-2.5 text-xs font-extrabold text-white shadow-lg flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                <span>{language === 'ar' ? 'إعادة الوردية' : 'Play Again'}</span>
              </button>
            )}
          </div>

          <button
            onClick={goToMenu}
            className="w-full rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 py-2 text-xs font-bold text-slate-300 cursor-pointer"
          >
            {language === 'ar' ? 'خريطة الفصول الـ 12' : 'All 12 Chapters Map'}
          </button>
        </div>
      </div>
    </div>
  );
};
