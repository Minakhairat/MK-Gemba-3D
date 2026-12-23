import React from 'react';
import {
  Activity,
  Boxes,
  CheckCircle2,
  Cpu,
  Layers,
  Shield,
  Sparkles,
  Users,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { UPGRADES } from '../data/upgrades';
import { useTycoonStore } from '../store/useTycoonStore';
import type { UpgradeDefinition } from '../types/game';

const ICON_MAP: Record<UpgradeDefinition['icon'], React.ComponentType<{ className?: string }>> = {
  zap: Zap,
  shield: Shield,
  layers: Layers,
  wrench: Wrench,
  boxes: Boxes,
  activity: Activity,
  users: Users,
  cpu: Cpu,
  sparkles: Sparkles,
};

export const UpgradeShopModal: React.FC = () => {
  const { language, shopOpen, setShopOpen, cash, upgrades, buyUpgrade } = useTycoonStore();

  if (!shopOpen) return null;

  return (
    <div className="absolute inset-0 z-50 flex flex-col bg-[#080C14]/95 backdrop-blur-md text-slate-100 overflow-hidden">
      {/* Header */}
      <header className="shrink-0 border-b border-slate-800 bg-[#0F172A] px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
        <div>
          <div className="text-[11px] font-mono-tabular text-red-400 font-bold uppercase">
            MK TECH // FACTORY TYCOON SHOP
          </div>
          <h2 className="text-base sm:text-xl font-extrabold text-white">
            {language === 'ar'
              ? 'متجر تطوير المصنع وقوى اللين الخارقة'
              : 'Factory Upgrade & Lean Superpowers Shop'}
          </h2>
        </div>

        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/40 px-3.5 py-1.5 font-mono-tabular text-sm sm:text-base font-black text-emerald-300">
            {cash.toLocaleString()} {language === 'ar' ? 'ج.م' : 'EGP'}
          </div>
          <button
            id="btn-close-shop"
            onClick={() => setShopOpen(false)}
            className="rounded-lg bg-red-600 hover:bg-red-500 p-2 text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </header>

      {/* Upgrade Cards Grid */}
      <main className="flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="mx-auto max-w-6xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {UPGRADES.map((up) => {
            const Icon = ICON_MAP[up.icon];
            const lvl = upgrades[up.id] ?? 0;
            const maxed = lvl >= up.maxLevel;
            const price = Math.round(up.costEgp * Math.pow(1.45, lvl));
            const canAfford = cash >= price && !maxed;

            return (
              <div
                key={up.id}
                className={`rounded-xl border p-4 flex flex-col justify-between gap-3 transition ${
                  maxed
                    ? 'border-emerald-500/50 bg-emerald-950/15'
                    : canAfford
                      ? 'border-slate-700 bg-[#0F172A] hover:border-red-500/80'
                      : 'border-slate-800/80 bg-[#0B1220] opacity-80'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="h-9 w-9 rounded-lg bg-red-600/20 border border-red-500/40 flex items-center justify-center text-red-400 shrink-0">
                        <Icon className="h-5 w-5" />
                      </div>
                      <div>
                        <span className="font-mono-tabular text-[10px] font-bold text-slate-400">
                          {up.code} • LVL {lvl}/{up.maxLevel}
                        </span>
                        <h3 className="text-sm font-extrabold text-white leading-tight">
                          {language === 'ar' ? up.name.ar : up.name.en}
                        </h3>
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-slate-200 leading-relaxed">
                    {language === 'ar' ? up.funBenefit.ar : up.funBenefit.en}
                  </p>

                  <div className="inline-block rounded bg-slate-900 border border-slate-700/80 px-2 py-0.5 text-[10px] font-semibold text-sky-300">
                    {language === 'ar' ? up.leanPrinciple.ar : up.leanPrinciple.en}
                  </div>
                </div>

                <button
                  id={`buy-upgrade-${up.id}`}
                  disabled={!canAfford}
                  onClick={() => buyUpgrade(up.id)}
                  className={`w-full rounded-lg py-2.5 text-xs font-extrabold transition flex items-center justify-center gap-2 ${
                    maxed
                      ? 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/40 cursor-default'
                      : canAfford
                        ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-md cursor-pointer active:scale-95'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {maxed ? (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      <span>{language === 'ar' ? 'تم التركيب في المصنع 3D ✓' : 'INSTALLED IN 3D FACTORY ✓'}</span>
                    </>
                  ) : (
                    <span>
                      {language === 'ar' ? 'شراء وتركيب — ' : 'BUY & INSTALL — '}
                      <span className="font-mono-tabular">
                        {price.toLocaleString()} {language === 'ar' ? 'ج.م' : 'EGP'}
                      </span>
                    </span>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
};
