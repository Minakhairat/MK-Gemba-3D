import React, { useRef, useState } from 'react';
import {
  BookOpen,
  Download,
  Flame,
  Play,
  ShoppingBag,
  Sparkles,
  Star,
  Trophy,
  Upload,
  WifiOff,
} from 'lucide-react';
import { CHAPTERS } from '../data/chapters';
import { LEAN_SYSTEMS } from '../data/leanSystems';
import { UPGRADES } from '../data/upgrades';
import { useTycoonStore } from '../store/useTycoonStore';
import { requestNativeLandscapeLock } from './LandscapeViewport';
import { MkBrandLogo } from './MkBrandLogo';

interface ChapterMenuProps {
  canInstallPwa: boolean;
  onInstallPwa: () => void;
}

export const ChapterMenu: React.FC<ChapterMenuProps> = ({ canInstallPwa, onInstallPwa }) => {
  const {
    language,
    toggleLanguage,
    cash,
    upgrades,
    leanXp,
    chapterStars,
    totalUnitsShipped,
    customChapters,
    startChapter,
    setShopOpen,
    setPassportOpen,
    importCustomChapter,
  } = useTycoonStore();

  const fileRef = useRef<HTMLInputElement>(null);
  const [importMsg, setImportMsg] = useState<string | null>(null);

  const allChapters = [...CHAPTERS, ...customChapters];
  const earnedStars = Object.values(chapterStars).reduce((a, b) => a + b, 0);
  const maxStars = CHAPTERS.length * 3;
  const installedCount = Object.values(upgrades).reduce((a, b) => a + b, 0);
  const avgLeanMastery = Math.round(
    LEAN_SYSTEMS.reduce((sum, s) => sum + (leanXp[s.id] ?? 0), 0) / LEAN_SYSTEMS.length
  );

  const handlePlay = (id: string) => {
    const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    if (isTouch) void requestNativeLandscapeLock();
    startChapter(id);
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const res = importCustomChapter(parsed);
      setImportMsg(
        res.ok
          ? language === 'ar'
            ? 'تمت إضافة الفصل المخصص بنجاح!'
            : 'Custom chapter imported!'
          : `${res.error}`
      );
    } catch {
      setImportMsg(language === 'ar' ? 'ملف JSON غير صالح' : 'Invalid JSON file');
    }
    e.target.value = '';
  };

  const handleDownloadTemplate = () => {
    const sample = {
      ...CHAPTERS[0],
      id: `custom_ch_${Date.now()}`,
      code: 'CUSTOM-01',
      number: 13,
      title: { ar: 'فصل مخصص: تحدي المصنع السريع', en: 'Custom Chapter: Speed Factory Challenge' },
    };
    const blob = new Blob([JSON.stringify(sample, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'chapter-template.gemba.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="h-full w-full bg-[#080C14] text-slate-100 flex flex-col overflow-hidden">
      {/* Top MK Header */}
      <header className="shrink-0 border-b border-slate-800 bg-[#0F172A]/95 px-4 sm:px-6 py-2.5 flex items-center justify-between gap-2 flex-wrap">
        <MkBrandLogo
          subtitle={
            language === 'ar'
              ? 'إمبراطورية الأجهزة المنزلية 3D — العب من أرض المصنع وأتقن أنظمة اللين!'
              : 'Home Appliances 3D Floor Simulator — Master All 10 Lean Systems!'
          }
        />

        <div className="flex items-center gap-2 flex-wrap">
          <div className="rounded-lg bg-emerald-500/15 border border-emerald-500/40 px-2.5 py-1 font-mono-tabular text-xs font-black text-emerald-300">
            {cash.toLocaleString()} {language === 'ar' ? 'ج.م' : 'EGP'}
          </div>

          <div className="rounded-lg bg-amber-500/15 border border-amber-500/35 px-2.5 py-1 font-mono-tabular text-xs font-bold text-amber-300 flex items-center gap-1">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
            <span>{earnedStars}/{maxStars}</span>
          </div>

          <button
            id="btn-menu-passport"
            onClick={() => setPassportOpen(true)}
            className="flex items-center gap-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 px-3 py-1.5 text-xs font-black text-slate-950 shadow cursor-pointer"
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>
              {language === 'ar' ? `جواز اللين (${avgLeanMastery}%)` : `Lean Passport (${avgLeanMastery}%)`}
            </span>
          </button>

          <button
            id="btn-menu-shop"
            onClick={() => setShopOpen(true)}
            className="flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-extrabold text-white shadow cursor-pointer"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            <span>{language === 'ar' ? `المتجر (${installedCount})` : `Shop (${installedCount})`}</span>
          </button>

          {canInstallPwa && (
            <button
              onClick={onInstallPwa}
              className="flex items-center gap-1 rounded-lg bg-red-600 hover:bg-red-500 px-2.5 py-1.5 text-xs font-bold text-white cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>PWA</span>
            </button>
          )}

          <button
            id="btn-menu-lang"
            onClick={toggleLanguage}
            className="flex items-center rounded-md border border-slate-700 bg-slate-900 overflow-hidden text-xs font-bold cursor-pointer"
          >
            <span className={`px-2 py-1 ${language === 'ar' ? 'bg-red-600 text-white' : 'text-slate-400'}`}>عربي</span>
            <span className={`px-2 py-1 ${language === 'en' ? 'bg-red-600 text-white' : 'text-slate-400'}`}>EN</span>
          </button>
        </div>
      </header>

      {/* Scrollable Vibrant 12-Chapter Map */}
      <main className="flex-1 overflow-y-auto p-4 sm:p-5">
        <div className="mx-auto max-w-7xl space-y-4">
          {/* Quick Hero Callout Banner */}
          <div className="rounded-2xl border border-slate-800 bg-gradient-to-r from-[#0F172A] via-[#131F38] to-[#1D1119] p-4 sm:p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-red-600/20 border border-red-500/40 px-2.5 py-0.5 text-[11px] font-extrabold text-red-400">
                <Flame className="h-3.5 w-3.5" />
                <span>
                  {language === 'ar'
                    ? 'TYCOON + ARCADE RUSH • مناسبة للجميع (طلاب، عمال، لاعبين، ومهندسين!)'
                    : 'TYCOON + ARCADE RUSH • Built for Everyone (Students, Crews, Gamers & Engineers!)'}
                </span>
              </div>
              <h1 className="text-lg sm:text-2xl font-black text-white">
                {language === 'ar'
                  ? 'ابنِ إمبراطورية المبرد الصحراوي والميكروويف — وتعلّم اللين بالمتعة والأكشن!'
                  : 'Build Your Desert Cooler & Microwave Empire — Learn Lean Through Pure Action!'}
              </h1>
              <p className="text-xs text-slate-300 max-w-2xl">
                {language === 'ar'
                  ? 'شغّل السيور، اصطد الأجهزة المعيبة قبل الشاحنة، العب سباقات تبديل القالب SMED، اكسب فلوس حية، واشترِ ترقيات اللين اللي بتغيّر مصنعك 3D قدام عينيك!'
                  : 'Run live conveyors, catch red faulty units before the truck leaves, ace SMED Pit-Stop mini-games, earn cash, and unlock 3D Lean superpowers!'}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              <button
                id="btn-quick-play-ch1"
                onClick={() => handlePlay(CHAPTERS[0].id)}
                className="rounded-xl bg-red-600 hover:bg-red-500 active:scale-95 px-5 py-3 text-sm font-black text-white shadow-xl shadow-red-950/60 flex items-center gap-2 cursor-pointer"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>{language === 'ar' ? 'ابدأ اللعب فوراً!' : 'PLAY NOW!'}</span>
              </button>

              <div className="hidden sm:flex items-center gap-1.5 rounded-xl bg-slate-900/90 border border-slate-700 px-3 py-2 text-xs font-mono-tabular text-slate-300">
                <Trophy className="h-4 w-4 text-amber-400" />
                <span>
                  {totalUnitsShipped} {language === 'ar' ? 'جهاز مشحون' : 'shipped'}
                </span>
              </div>
            </div>
          </div>

          {/* 12 Playable Chapters Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
            {allChapters.map((ch) => {
              const stars = chapterStars[ch.id] ?? 0;
              return (
                <div
                  key={ch.id}
                  className="rounded-xl border border-slate-800 bg-[#0D1526] hover:border-red-500/75 p-3.5 flex flex-col justify-between gap-3 transition group"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-tabular text-[11px] font-black px-2 py-0.5 rounded bg-red-600/20 text-red-400 border border-red-500/40">
                        {ch.code}
                      </span>
                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3].map((n) => (
                          <Star
                            key={n}
                            className={`h-3.5 w-3.5 ${
                              n <= stars ? 'text-amber-400 fill-amber-400' : 'text-slate-700'
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    <h2 className="text-sm font-extrabold text-white leading-snug">
                      {language === 'ar' ? ch.title.ar : ch.title.en}
                    </h2>

                    <p className="text-[11px] text-slate-400 leading-relaxed line-clamp-2">
                      {language === 'ar' ? ch.tagline.ar : ch.tagline.en}
                    </p>

                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <span className="rounded bg-slate-900 border border-slate-700/70 px-1.5 py-0.5 font-mono-tabular text-[10px] text-emerald-300 font-bold">
                        {ch.orderTargetUnits} {language === 'ar' ? 'جهاز' : 'units'} • {ch.durationSec}s
                      </span>
                      <span className="rounded bg-sky-500/10 border border-sky-500/30 px-1.5 py-0.5 text-[10px] font-semibold text-sky-300">
                        {language === 'ar' ? ch.featuredPrinciple.ar : ch.featuredPrinciple.en}
                      </span>
                    </div>
                  </div>

                  <button
                    id={`play-chapter-${ch.id}`}
                    onClick={() => handlePlay(ch.id)}
                    className="w-full rounded-lg bg-red-600 group-hover:bg-red-500 active:scale-95 py-2 text-xs font-extrabold text-white flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    <span>{language === 'ar' ? 'انطلق الآن' : 'PLAY SHIFT'}</span>
                  </button>
                </div>
              );
            })}
          </div>

          {/* Bottom Bar: Owned Lean Superpowers + Extensible .JSON Importer */}
          <div className="rounded-xl border border-slate-800 bg-[#0C1322] p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold text-slate-300 flex items-center gap-1">
                <Sparkles className="h-4 w-4 text-amber-400" />
                {language === 'ar' ? 'قوى اللين المملوكة:' : 'Unlocked Lean Powers:'}
              </span>
              {UPGRADES.map((u) => {
                const lvl = upgrades[u.id] ?? 0;
                return (
                  <span
                    key={u.id}
                    className={`font-mono-tabular text-[10px] font-bold px-2 py-0.5 rounded border ${
                      lvl > 0
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                        : 'bg-slate-900 border-slate-800 text-slate-600'
                    }`}
                  >
                    {u.code} {lvl > 0 ? `L${lvl}` : ''}
                  </span>
                );
              })}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <input ref={fileRef} type="file" accept=".json" onChange={handleImport} className="hidden" />
              <button
                onClick={() => fileRef.current?.click()}
                className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 hover:border-red-500 px-2.5 py-1.5 text-[11px] font-bold text-slate-200 cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5 text-red-400" />
                <span>{language === 'ar' ? 'استيراد فصل (.JSON)' : 'Import (.JSON)'}</span>
              </button>
              <button
                onClick={handleDownloadTemplate}
                className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 px-2.5 py-1.5 text-[11px] font-semibold text-slate-400 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{language === 'ar' ? 'قالب' : 'Template'}</span>
              </button>
              <span className="hidden md:inline-flex items-center gap-1 text-[10px] font-bold text-emerald-400">
                <WifiOff className="h-3 w-3" /> PWA
              </span>
            </div>
          </div>

          {importMsg && (
            <div className="rounded-lg bg-emerald-500/15 border border-emerald-500/40 px-3 py-2 text-xs font-bold text-emerald-300">
              {importMsg}
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
