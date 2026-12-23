import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  Boxes,
  CheckCircle2,
  Flame,
  Search,
  Timer,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { arcadeAudio } from '../engine/audio';
import { useTycoonStore } from '../store/useTycoonStore';

interface YamazumiBlock {
  id: string;
  labelAr: string;
  labelEn: string;
  sec: number;
  movable: boolean;
}

const INITIAL_YAMA: Record<'s1' | 's2' | 's3', YamazumiBlock[]> = {
  s1: [{ id: 'y1', labelAr: 'تجهيز القاعدة', labelEn: 'Base Prep', sec: 28, movable: false }],
  s2: [
    { id: 'y2', labelAr: 'تركيب الموتور/الباب', labelEn: 'Core Motor/Door', sec: 36, movable: false },
    { id: 'y3', labelAr: 'تثبيت الملصق الفني', labelEn: 'Apply Spec Label', sec: 13, movable: true },
    { id: 'y4', labelAr: 'تركيب المقبض/الفلتر', labelEn: 'Mount Handle/Filter', sec: 13, movable: true },
  ],
  s3: [{ id: 'y5', labelAr: 'اختبار وتغليف', labelEn: 'Test & Pack', sec: 29, movable: false }],
};

export const MiniGameModal: React.FC = () => {
  const {
    language,
    activeMiniGame,
    closeMiniGame,
    completeRepairMiniGame,
    completeSmedMiniGame,
    completeYamazumiMiniGame,
    completeKanbanMiniGame,
    completeFiveWhysMiniGame,
    completeSpcMiniGame,
  } = useTycoonStore();

  // 1. Repair Timing Bar
  const [needlePos, setNeedlePos] = useState(10);
  const needleRef = useRef(10);
  const dirRef = useRef(1);

  // 2. SMED Pit-Stop
  const [boltIndex, setBoltIndex] = useState(0);
  const [smedTimeLeft, setSmedTimeLeft] = useState(12);
  const smedDoneRef = useRef(false);

  // 3. Yamazumi Line Balancer
  const [yama, setYama] = useState(INITIAL_YAMA);

  // 4. Kanban WIP Cap Tuner
  const [kanbanCards, setKanbanCards] = useState(9);

  // 5. 5 Whys Detective
  const [whyStep, setWhyStep] = useState(0);
  const [whyFeedback, setWhyFeedback] = useState<string | null>(null);

  // 6. Six Sigma SPC Outlier Hunter
  const [spcPoints, setSpcPoints] = useState<
    { id: number; y: number; isOutlier: boolean; caught: boolean }[]
  >([]);
  const [spcTamperCount, setSpcTamperCount] = useState(0);
  const [spcWarn, setSpcWarn] = useState<string | null>(null);

  // Reset mini-game local states when opened
  useEffect(() => {
    if (!activeMiniGame) return;
    if (activeMiniGame.type === 'yamazumi_balance') {
      setYama({
        s1: [...INITIAL_YAMA.s1],
        s2: [...INITIAL_YAMA.s2],
        s3: [...INITIAL_YAMA.s3],
      });
    } else if (activeMiniGame.type === 'kanban_tuner') {
      setKanbanCards(9);
    } else if (activeMiniGame.type === 'five_whys_detective') {
      setWhyStep(0);
      setWhyFeedback(null);
    } else if (activeMiniGame.type === 'spc_outlier') {
      // 10 plotted points: 7 normal inside UCL/LCL (y: 35..65) + 3 red Special-Cause outliers!
      const pts = [
        { id: 1, y: 48, isOutlier: false, caught: false },
        { id: 2, y: 55, isOutlier: false, caught: false },
        { id: 3, y: 12, isOutlier: true, caught: false }, // Above UCL!
        { id: 4, y: 44, isOutlier: false, caught: false },
        { id: 5, y: 58, isOutlier: false, caught: false },
        { id: 6, y: 89, isOutlier: true, caught: false }, // Below LCL!
        { id: 7, y: 51, isOutlier: false, caught: false },
        { id: 8, y: 41, isOutlier: false, caught: false },
        { id: 9, y: 14, isOutlier: true, caught: false }, // Above UCL!
        { id: 10, y: 53, isOutlier: false, caught: false },
      ];
      setSpcPoints(pts);
      setSpcTamperCount(0);
      setSpcWarn(null);
    }
  }, [activeMiniGame]);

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
        completeRepairMiniGame(needleRef.current >= 36 && needleRef.current <= 64);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKey);
    };
  }, [activeMiniGame, completeRepairMiniGame]);

  // Animate SMED Countdown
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

  // 1. TIMING-BAR TPM REPAIR
  if (activeMiniGame.type === 'repair_timing') {
    return (
      <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-3">
        <div className="w-full max-w-md rounded-2xl border-2 border-amber-500/80 bg-[#0F172A] p-5 shadow-2xl text-center space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full bg-amber-500/20 border border-amber-400/50 px-3 py-1 text-xs font-extrabold text-amber-300">
            <Wrench className="h-4 w-4" />
            <span>
              {language === 'ar'
                ? `صيانة طارئة TPM — محطة ${activeMiniGame.stationCode}`
                : `TPM RAPID REPAIR — ${activeMiniGame.stationCode}`}
            </span>
          </div>
          <h3 className="text-base font-extrabold text-white">
            {language === 'ar' ? 'اضغط عندما يدخل المؤشر المنطقة الخضراء!' : 'TAP WHEN THE NEEDLE HITS GREEN!'}
          </h3>
          <div className="relative h-11 w-full rounded-xl bg-slate-950 border-2 border-slate-700 overflow-hidden">
            <div className="absolute inset-y-0 bg-emerald-500/40 border-x-2 border-emerald-400" style={{ left: '36%', width: '28%' }} />
            <div className="absolute inset-y-0 w-2 -ml-1 bg-white shadow-[0_0_12px_#ffffff]" style={{ left: `${needlePos}%` }} />
          </div>
          <button
            id="btn-repair-hit"
            onClick={() => completeRepairMiniGame(needleRef.current >= 36 && needleRef.current <= 64)}
            className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-95 py-3 text-base font-black text-white shadow-lg flex items-center justify-center gap-2 cursor-pointer"
          >
            <Zap className="h-5 w-5 fill-current" />
            <span>{language === 'ar' ? 'إصلاح الآن! (+550 ج.م)' : 'FIX NOW! (+550 EGP)'}</span>
          </button>
        </div>
      </div>
    );
  }

  // 2. SMED PIT-STOP
  if (activeMiniGame.type === 'smed_pitstop') {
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
          <p className="text-xs font-bold text-slate-200">
            {language === 'ar'
              ? `اضغط المسامير المضيئة بالترتيب بأقصى سرعة! (${boltIndex}/${totalBolts})`
              : `Tap the flashing clamps in sequence! (${boltIndex}/${totalBolts})`}
          </p>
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
                        ? 'bg-red-600 border-white text-white scale-105 animate-pulse shadow-lg'
                        : 'bg-slate-900 border-slate-700 text-slate-500'
                  }`}
                >
                  {done ? '✓' : idx + 1}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // 3. INTERACTIVE YAMAZUMI LINE BALANCER MINI-GAME
  if (activeMiniGame.type === 'yamazumi_balance') {
    const takt = activeMiniGame.taktSec;
    const sumSec = (arr: YamazumiBlock[]) => arr.reduce((a, b) => a + b.sec, 0);
    const t1 = sumSec(yama.s1);
    const t2 = sumSec(yama.s2);
    const t3 = sumSec(yama.s3);
    const allBalanced = t1 <= takt && t2 <= takt && t3 <= takt;

    const shiftBlock = (from: 's1' | 's2' | 's3', to: 's1' | 's2' | 's3', id: string) => {
      const item = yama[from].find((b) => b.id === id);
      if (!item || !item.movable) return;
      arcadeAudio.playBoltSnap(2);
      const next = {
        ...yama,
        [from]: yama[from].filter((b) => b.id !== id),
        [to]: [...yama[to], item],
      };
      setYama(next);
      if (sumSec(next.s1) <= takt && sumSec(next.s2) <= takt && sumSec(next.s3) <= takt) {
        setTimeout(() => completeYamazumiMiniGame(), 420);
      }
    };

    const cols: { key: 's1' | 's2' | 's3'; label: string; total: number }[] = [
      { key: 's1', label: 'ST-01', total: t1 },
      { key: 's2', label: 'ST-02', total: t2 },
      { key: 's3', label: 'ST-03', total: t3 },
    ];

    return (
      <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-3 overflow-y-auto">
        <div className="w-full max-w-xl rounded-2xl border-2 border-sky-500/80 bg-[#0F172A] p-4 sm:p-5 shadow-2xl space-y-3.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sky-300 font-extrabold text-sm">
              <BarChart3 className="h-5 w-5" />
              <span>{language === 'ar' ? 'تطبيق موازنة الخط (Yamazumi + TOC)' : 'APPLY YAMAZUMI LINE BALANCE'}</span>
            </div>
            <button onClick={closeMiniGame} className="rounded p-1 text-slate-400 hover:text-white cursor-pointer">
              <X className="h-5 w-5" />
            </button>
          </div>

          <p className="text-xs text-slate-300">
            {language === 'ar'
              ? `المحطة ST-02 متجاوزة خط التاكت (${takt}ث)! انقل مهمتين منها إلى ST-01 و ST-03 لتتوازن جميع المحطات:`
              : `ST-02 exceeds ${takt}s Takt! Shift 2 movable tasks off ST-02 into ST-01 & ST-03:`}
          </p>

          <div className="relative grid grid-cols-3 gap-3 rounded-xl bg-slate-950 border border-slate-800 p-3">
            {cols.map((col) => {
              const over = col.total > takt;
              return (
                <div
                  key={col.key}
                  className={`rounded-xl border p-2.5 flex flex-col justify-between gap-2 ${
                    over ? 'border-red-500 bg-red-950/25' : 'border-emerald-500/40 bg-slate-900/80'
                  }`}
                >
                  <div className="flex items-center justify-between font-mono-tabular text-xs font-black">
                    <span className="text-white">{col.label}</span>
                    <span className={over ? 'text-red-400' : 'text-emerald-400'}>
                      {col.total}s / {takt}s
                    </span>
                  </div>

                  {/* Bar visual */}
                  <div className="h-2.5 w-full rounded bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full transition-all ${over ? 'bg-red-500' : 'bg-emerald-500'}`}
                      style={{ width: `${Math.min(100, (col.total / 70) * 100)}%` }}
                    />
                  </div>

                  <div className="space-y-1.5">
                    {yama[col.key].map((blk) => (
                      <div key={blk.id} className="rounded-lg bg-slate-950 border border-slate-700 p-1.5 text-[11px]">
                        <div className="flex justify-between font-bold text-slate-200">
                          <span className="truncate">{language === 'ar' ? blk.labelAr : blk.labelEn}</span>
                          <span className="font-mono-tabular text-amber-300">{blk.sec}s</span>
                        </div>
                        {blk.movable && (
                          <div className="mt-1 flex gap-1">
                            {(['s1', 's2', 's3'] as const)
                              .filter((dest) => dest !== col.key)
                              .map((dest) => (
                                <button
                                  key={dest}
                                  id={`yama-move-${blk.id}-${dest}`}
                                  onClick={() => shiftBlock(col.key, dest, blk.id)}
                                  className="flex-1 rounded bg-sky-600 hover:bg-sky-500 py-0.5 font-mono-tabular text-[10px] font-bold text-white cursor-pointer"
                                >
                                  → {dest.toUpperCase()}
                                </button>
                              ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {allBalanced && (
            <div className="rounded-lg bg-emerald-600/20 border border-emerald-400 p-2 text-center text-xs font-black text-emerald-300">
              {language === 'ar' ? 'توازن مثالي! +28% سرعة و +900 ج.م ✓' : 'PERFECT BALANCE! +28% Speed & +900 EGP ✓'}
            </div>
          )}
        </div>
      </div>
    );
  }

  // 4. INTERACTIVE KANBAN WIP CAP & LITTLE'S LAW TUNER
  if (activeMiniGame.type === 'kanban_tuner') {
    const isStarved = kanbanCards <= 2;
    const isPushFlood = kanbanCards >= 6;
    const isOptimal = !isStarved && !isPushFlood;
    const simLeadTime = (kanbanCards * 4.5).toFixed(1);

    return (
      <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-3">
        <div className="w-full max-w-md rounded-2xl border-2 border-emerald-500/80 bg-[#0F172A] p-5 shadow-2xl space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-emerald-300 font-extrabold text-sm">
              <Boxes className="h-5 w-5" />
              <span>{language === 'ar' ? 'ضبط بطاقات السحب (Kanban & Little’s Law)' : 'KANBAN PULL & WIP CAP TUNER'}</span>
            </div>
            <button onClick={closeMiniGame} className="rounded p-1 text-slate-400 hover:text-white cursor-pointer">
              <X className="h-5 w-5" />
            </button>
          </div>

          <p className="text-xs text-slate-300 leading-relaxed">
            {language === 'ar'
              ? 'حدد عدد بطاقات Kanban (سقف المخزون WIP): القليل جداً يوقف الخط (Starvation)، والكثير جداً يغرق الممر ويطيل زمن التوريد!'
              : 'Set your Kanban Card Cap: too few starves the belt, too many floods WIP & inflates Lead Time!'}
          </p>

          <div className="rounded-xl bg-slate-950 border border-slate-800 p-4 space-y-3 text-center">
            <div className="font-mono-tabular text-3xl font-black text-white">
              {kanbanCards}{' '}
              <span className="text-sm font-bold text-slate-400">
                {language === 'ar' ? 'بطاقة Kanban' : 'Kanban Cards'}
              </span>
            </div>

            <input
              id="kanban-slider"
              type="range"
              min={1}
              max={10}
              value={kanbanCards}
              onChange={(e) => setKanbanCards(Number(e.target.value))}
              className="w-full accent-emerald-500 cursor-pointer"
            />

            <div className="flex items-center justify-between text-[11px] font-mono-tabular">
              <span className="text-amber-400">1–2: {language === 'ar' ? 'عطش الخط' : 'Starvation'}</span>
              <span className="text-emerald-400 font-bold">3–5: {language === 'ar' ? 'تدفق مثالي!' : 'OPTIMAL PULL'}</span>
              <span className="text-red-400">6–10: {language === 'ar' ? 'فيضان Push' : 'Push Flood'}</span>
            </div>

            <div
              className={`rounded-lg border p-2 text-xs font-bold ${
                isOptimal
                  ? 'bg-emerald-500/15 border-emerald-500 text-emerald-300'
                  : isStarved
                    ? 'bg-amber-500/15 border-amber-500 text-amber-300'
                    : 'bg-red-500/15 border-red-500 text-red-300'
              }`}
            >
              {isOptimal
                ? language === 'ar'
                  ? `تدفق سحب مثالي! Lead Time = ${simLeadTime}ث (مخزون متوازن)`
                  : `Optimal Pull Flow! Lead Time = ${simLeadTime}s`
                : isStarved
                  ? language === 'ar'
                    ? 'تحذير: بطاقات قليلة جداً — المحطة التالية ستتوقف منتظرة خامات!'
                    : 'Warning: Too few cards — downstream station will starve!'
                  : language === 'ar'
                    ? `فيضان Push! زمن التوريد تضخم إلى ${simLeadTime}ث وتكدست الممرات!`
                    : `Push Flood! Lead Time bloated to ${simLeadTime}s!`}
            </div>
          </div>

          <button
            id="btn-lock-kanban"
            onClick={() => completeKanbanMiniGame(isOptimal)}
            className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-500 py-3 text-sm font-black text-white cursor-pointer"
          >
            {language === 'ar' ? 'اعتماد نظام السحب Kanban!' : 'LOCK KANBAN PULL SYSTEM!'}
          </button>
        </div>
      </div>
    );
  }

  // 5. FAST 5 WHYS ROOT CAUSE DETECTIVE
  if (activeMiniGame.type === 'five_whys_detective') {
    const questions = [
      {
        qAr: 'لماذا 1: لماذا تظهر عيوب متكررة في خط الأجهزة المنزلية اليوم؟',
        qEn: 'WHY 1: Why are recurring seal/alignment defects spiking today?',
        opts: [
          { ok: true, ar: 'انحراف متكرر بعمق 1.8مم عند كبس الحشوة/الموتور في المحطة 2.', en: 'Consistent 1.8mm misalignment during clamping at Station 2.' },
          { ok: false, ar: 'لأن العمال مهملون ويحتاجون خصم من الراتب!', en: 'Because operators are careless and need pay cuts!' },
        ],
      },
      {
        qAr: 'لماذا 2: لماذا ينحرف المثبّت أثناء الكبس في منتصف الوردية؟',
        qEn: 'WHY 2: Why does the fixture slip mid-shift?',
        opts: [
          { ok: false, ar: 'لأن سرعة السير عالية فقط.', en: 'Just because the conveyor belt moves too fast.' },
          { ok: true, ar: 'فلتر منظم ضغط الهواء مسدود مما يخفض الضغط تحت 4.8 بار بدون دليل Poka-Yoke!', en: 'Clogged air regulator filter drops pressure < 4.8 bar with no Poka-Yoke stop!' },
        ],
      },
    ];
    const cur = questions[whyStep];

    const pickOpt = (ok: boolean) => {
      if (!ok) {
        arcadeAudio.playFinePenalty();
        setWhyFeedback(
          language === 'ar'
            ? 'فخ ضد اللين! لا تلقِ اللوم على العامل بدون فحص سبب العملية الحقيقي.'
            : 'Anti-Lean Trap! Never blame people—inspect the real process root cause.'
        );
        return;
      }
      arcadeAudio.playBoltSnap(whyStep + 2);
      setWhyFeedback(null);
      if (whyStep + 1 >= questions.length) {
        completeFiveWhysMiniGame();
      } else {
        setWhyStep(whyStep + 1);
      }
    };

    return (
      <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-3">
        <div className="w-full max-w-md rounded-2xl border-2 border-red-500/80 bg-[#0F172A] p-5 shadow-2xl space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-red-400 font-extrabold text-sm">
              <Search className="h-5 w-5" />
              <span>{language === 'ar' ? `محقق السبب الجذري 5 Whys (${whyStep + 1}/2)` : `5 WHYS DETECTIVE (${whyStep + 1}/2)`}</span>
            </div>
            <button onClick={closeMiniGame} className="rounded p-1 text-slate-400 hover:text-white cursor-pointer">
              <X className="h-5 w-5" />
            </button>
          </div>

          <h3 className="text-sm sm:text-base font-extrabold text-white">
            {language === 'ar' ? cur.qAr : cur.qEn}
          </h3>

          <div className="space-y-2.5">
            {cur.opts.map((o, idx) => (
              <button
                key={idx}
                id={`why-detective-opt-${idx}`}
                onClick={() => pickOpt(o.ok)}
                className="w-full text-start rounded-xl border border-slate-700 bg-slate-900 hover:border-red-500 p-3 text-xs sm:text-sm font-bold text-slate-100 transition cursor-pointer"
              >
                {language === 'ar' ? o.ar : o.en}
              </button>
            ))}
          </div>

          {whyFeedback && (
            <div className="rounded-lg bg-red-950/60 border border-red-500/60 p-2.5 text-xs font-bold text-red-300">
              {whyFeedback}
            </div>
          )}
        </div>
      </div>
    );
  }

  // 6. SIX SIGMA SPC CONTROL CHART OUTLIER HUNTER (Teaches Deming's Tampering Trap!)
  if (activeMiniGame.type === 'spc_outlier') {
    const caughtTotal = spcPoints.filter((p) => p.isOutlier && p.caught).length;
    const totalOutliers = spcPoints.filter((p) => p.isOutlier).length;

    const tapSpcPoint = (ptId: number) => {
      const pt = spcPoints.find((p) => p.id === ptId);
      if (!pt || pt.caught) return;
      if (!pt.isOutlier) {
        arcadeAudio.playFinePenalty();
        setSpcTamperCount((c) => c + 1);
        setSpcWarn(
          language === 'ar'
            ? 'فخ الـ Tampering! هذه نقطة طبيعية داخل حدود التحكم (Common Cause) — لا تلمسها!'
            : 'Tampering Trap! That point is normal Common Cause inside UCL/LCL — do NOT tweak it!'
        );
        return;
      }
      arcadeAudio.playDefectIntercept();
      setSpcWarn(null);
      const nextPts = spcPoints.map((p) => (p.id === ptId ? { ...p, caught: true } : p));
      setSpcPoints(nextPts);
      const nowCaught = nextPts.filter((p) => p.isOutlier && p.caught).length;
      if (nowCaught >= totalOutliers) {
        setTimeout(() => completeSpcMiniGame(spcTamperCount), 380);
      }
    };

    return (
      <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-3">
        <div className="w-full max-w-lg rounded-2xl border-2 border-indigo-400/80 bg-[#0F172A] p-5 shadow-2xl space-y-3.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-indigo-300 font-extrabold text-sm">
              <Activity className="h-5 w-5" />
              <span>
                {language === 'ar'
                  ? `صياد التباين Six Sigma SPC (${caughtTotal}/${totalOutliers})`
                  : `SIX SIGMA SPC OUTLIER HUNTER (${caughtTotal}/${totalOutliers})`}
              </span>
            </div>
            <button onClick={closeMiniGame} className="rounded p-1 text-slate-400 hover:text-white cursor-pointer">
              <X className="h-5 w-5" />
            </button>
          </div>

          <p className="text-xs text-slate-300">
            {language === 'ar'
              ? 'اضغط فقط على النقاط الحمراء الخارجة عن حدود التحكم (UCL / LCL) — إياك أن تلمس النقاط الخضراء الطبيعية (Tampering)!'
              : 'Tap ONLY the red Special-Cause dots outside UCL/LCL — never touch green Common-Cause points!'}
          </p>

          {/* Interactive SPC Control Chart */}
          <div className="relative h-48 w-full rounded-xl bg-slate-950 border border-slate-800 overflow-hidden" dir="ltr">
            {/* UCL (25%) & LCL (75%) Dashed Lines */}
            <div className="absolute inset-x-0 top-[25%] border-t-2 border-dashed border-red-500/80 px-2 text-[10px] font-mono-tabular text-red-400">
              UCL (+3σ)
            </div>
            <div className="absolute inset-x-0 top-[50%] border-t border-slate-700 px-2 text-[10px] font-mono-tabular text-slate-500">
              MEAN (μ)
            </div>
            <div className="absolute inset-x-0 top-[75%] border-t-2 border-dashed border-red-500/80 px-2 text-[10px] font-mono-tabular text-red-400">
              LCL (-3σ)
            </div>

            {spcPoints.map((pt, idx) => (
              <button
                key={pt.id}
                id={`spc-pt-${pt.id}`}
                onClick={() => tapSpcPoint(pt.id)}
                style={{ left: `${17 + idx * 8.2}%`, top: `${pt.y}%` }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 h-6 w-6 rounded-full border-2 flex items-center justify-center transition cursor-pointer ${
                  pt.caught
                    ? 'bg-emerald-500/30 border-emerald-400 scale-90'
                    : pt.isOutlier
                      ? 'bg-red-600 border-white animate-pulse scale-110 shadow-[0_0_12px_#ef4444]'
                      : 'bg-emerald-500 border-emerald-200 hover:scale-110'
                }`}
              >
                {pt.caught && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />}
              </button>
            ))}
          </div>

          {spcWarn && (
            <div className="rounded-lg bg-amber-950/70 border border-amber-500/60 p-2 text-xs font-bold text-amber-300">
              {spcWarn}
            </div>
          )}
        </div>
      </div>
    );
  }

  return null;
};
