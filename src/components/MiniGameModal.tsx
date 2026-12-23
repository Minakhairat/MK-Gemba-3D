import React, { useEffect, useRef, useState } from 'react';
import { Flame, Timer, Wrench, Zap } from 'lucide-react';
import { arcadeAudio } from '../engine/audio';
import { useTycoonStore } from '../store/useTycoonStore';

export const MiniGameModal: React.FC = () => {
  const { language, activeMiniGame, completeRepairMiniGame, completeSmedMiniGame } = useTycoonStore();

  // Repair Timing Needle State (0..100)
  const [needlePos, setNeedlePos] = useState(10);
  const needleRef = useRef(10);
  const dirRef = useRef(1);

  // SMED Pit-Stop State
  const [boltIndex, setBoltIndex] = useState(0);
  const [smedTimeLeft, setSmedTimeLeft] = useState(12);
  const smedDoneRef = useRef(false);

  // Animate Repair Timing Bar
  useEffect(() => {
    if (!activeMiniGame || activeMiniGame.type !== 'repair_timing') return;
    needleRef.current = 12;
    dirRef.current = 1;
    let raf = 0;
    let last = performance.now();
    const speed = 115 + activeMiniGame.difficulty * 26;

    const step = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      let next = needleRef.current + dirRef.current * speed * dt;
      if (next >= 98) {
        next = 98;
        dirRef.current = -1;
      } else if (next <= 2) {
        next = 2;
        dirRef.current = 1;
      }
      needleRef.current = next;
      setNeedlePos(next);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);

    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'KeyE') {
        e.preventDefault();
        const perfect = needleRef.current >= 36 && needleRef.current <= 64;
        completeRepairMiniGame(perfect);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKey);
    };
  }, [activeMiniGame, completeRepairMiniGame]);

  // Animate SMED Pit-Stop Countdown
  useEffect(() => {
    if (!activeMiniGame || activeMiniGame.type !== 'smed_pitstop') return;
    setBoltIndex(0);
    setSmedTimeLeft(activeMiniGame.timeLimitSec);
    smedDoneRef.current = false;

    const timer = setInterval(() => {
      setSmedTimeLeft((prev) => {
        const next = Math.max(0, Number((prev - 0.1).toFixed(1)));
        if (next <= 0 && !smedDoneRef.current) {
          smedDoneRef.current = true;
          clearInterval(timer);
          completeSmedMiniGame(0);
        }
        return next;
      });
    }, 100);
    return () => clearInterval(timer);
  }, [activeMiniGame, completeSmedMiniGame]);

  if (!activeMiniGame) return null;

  // MINI-GAME 1: TIMING-BAR MACHINE REPAIR (TPM)
  if (activeMiniGame.type === 'repair_timing') {
    const triggerFix = () => {
      const perfect = needleRef.current >= 36 && needleRef.current <= 64;
      completeRepairMiniGame(perfect);
    };

    return (
      <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-3">
        <div className="w-full max-w-md rounded-2xl border-2 border-amber-500/80 bg-[#0F172A] p-5 shadow-2xl text-center space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full bg-amber-500/20 border border-amber-400/50 px-3 py-1 text-xs font-extrabold text-amber-300">
            <Wrench className="h-4 w-4" />
            <span>
              {language === 'ar'
                ? `إصلاح طارئ TPM — محطة ${activeMiniGame.stationCode}`
                : `TPM RAPID REPAIR — ${activeMiniGame.stationCode}`}
            </span>
          </div>

          <h3 className="text-base sm:text-lg font-extrabold text-white">
            {language === 'ar'
              ? 'اضغط عندما يدخل المؤشر المنطقة الخضراء!'
              : 'TAP WHEN THE NEEDLE HITS THE GREEN ZONE!'}
          </h3>

          {/* Sweeping Timing Bar */}
          <div className="relative h-11 w-full rounded-xl bg-slate-950 border-2 border-slate-700 overflow-hidden">
            {/* Green Sweet Spot (36% - 64%) */}
            <div
              className="absolute inset-y-0 bg-emerald-500/40 border-x-2 border-emerald-400"
              style={{ left: '36%', width: '28%' }}
            />
            {/* Moving Needle */}
            <div
              className="absolute inset-y-0 w-2 -ml-1 bg-white shadow-[0_0_12px_#ffffff]"
              style={{ left: `${needlePos}%` }}
            />
          </div>

          <button
            id="btn-repair-hit"
            onClick={triggerFix}
            className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-95 py-3.5 text-base font-black text-white shadow-lg shadow-emerald-950/60 flex items-center justify-center gap-2 cursor-pointer"
          >
            <Zap className="h-5 w-5 fill-current" />
            <span>{language === 'ar' ? 'إصلاح الآن! (+550 ج.م)' : 'FIX NOW! (+550 EGP)'}</span>
          </button>
        </div>
      </div>
    );
  }

  // MINI-GAME 2: SMED FORMULA-1 PIT-STOP CHANGEOVER
  const totalBolts = activeMiniGame.totalBolts;
  const tapBolt = (idx: number) => {
    if (idx !== boltIndex || smedDoneRef.current) return;
    arcadeAudio.playBoltSnap(idx + 1);
    const nextIdx = boltIndex + 1;
    setBoltIndex(nextIdx);
    if (nextIdx >= totalBolts) {
      smedDoneRef.current = true;
      completeSmedMiniGame(smedTimeLeft);
    }
  };

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-3">
      <div className="w-full max-w-md rounded-2xl border-2 border-red-500/90 bg-[#0F172A] p-5 shadow-2xl text-center space-y-4">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-red-600/25 border border-red-500/60 px-3 py-1 text-xs font-extrabold text-red-300">
            <Flame className="h-4 w-4" />
            <span>{language === 'ar' ? 'سباق تبديل القالب (SMED)' : 'SMED PIT-STOP SWAP!'}</span>
          </span>
          <span className="inline-flex items-center gap-1 font-mono-tabular text-sm font-black text-amber-300">
            <Timer className="h-4 w-4" />
            {smedTimeLeft.toFixed(1)}s
          </span>
        </div>

        <p className="text-xs sm:text-sm font-bold text-slate-200">
          {language === 'ar'
            ? `اضغط المسامير المضيئة بالترتيب بأقصى سرعة! (${boltIndex}/${totalBolts})`
            : `Tap the flashing mold clamps in order as fast as you can! (${boltIndex}/${totalBolts})`}
        </p>

        {/* Interactive Mold Clamp Plate */}
        <div className="grid grid-cols-3 gap-3 rounded-xl bg-slate-950 border border-slate-800 p-4">
          {Array.from({ length: totalBolts }).map((_, idx) => {
            const done = idx < boltIndex;
            const current = idx === boltIndex;
            return (
              <button
                key={idx}
                id={`smed-bolt-${idx}`}
                onClick={() => tapBolt(idx)}
                className={`h-14 rounded-xl font-mono-tabular text-lg font-black border-2 transition cursor-pointer ${
                  done
                    ? 'bg-emerald-600/25 border-emerald-500 text-emerald-300 scale-95'
                    : current
                      ? 'bg-red-600 border-white text-white scale-105 animate-pulse shadow-lg shadow-red-600/60'
                      : 'bg-slate-900 border-slate-700 text-slate-500'
                }`}
              >
                {done ? '✓' : idx + 1}
              </button>
            );
          })}
        </div>

        <div className="text-[11px] text-slate-400">
          {totalBolts <= 2
            ? language === 'ar'
              ? '⚡ ميزة عربة SMED مفعّلة: مسمارين فقط بدل 6!'
              : '⚡ SMED Quick-Clamp Active: Only 2 clamps instead of 6!'
            : language === 'ar'
              ? 'تلميح: اشترِ عربة SMED من المتجر لتقليص المسامير من 6 إلى 2!'
              : 'Tip: Buy the SMED Cart in Shop to cut 6 clamps down to 2!'}
        </div>
      </div>
    </div>
  );
};
