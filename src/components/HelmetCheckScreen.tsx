import {useState} from 'react';
import {ShieldCheck, ShieldAlert, ArrowRight} from 'lucide-react';
import type {HelmetStatus} from '../types';

interface HelmetCheckScreenProps {
  onComplete: (status: Exclude<HelmetStatus, 'pending'>) => void;
}

export function HelmetCheckScreen({onComplete}: HelmetCheckScreenProps) {
  const [helmetOn, setHelmetOn] = useState(true);

  return (
    <div className="max-w-xl mx-auto px-4 sm:px-6 py-10 lg:py-16">
      <div className="rounded-2xl bg-[#111923] border border-slate-800 p-6 sm:p-8 space-y-6">
        <div>
          <p className="text-xs font-medium text-emerald-400 mb-2">Smart Helmet Check</p>
          <h1
            className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-100 leading-tight mb-2"
            style={{textWrap: 'balance'}}
          >
            Choose your ride mode
          </h1>
          <p className="text-sm text-slate-400 leading-relaxed">
            Set whether you are wearing a helmet before starting. No-Helmet Mode keeps you unlocked for short trips with a calmer 30 km/h speed cap and paused Safe Rider points.
          </p>
        </div>

        {/* Helmet On / No-Helmet Mode Toggle Button */}
        <button
          type="button"
          role="switch"
          aria-checked={helmetOn}
          onClick={() => setHelmetOn((prev) => !prev)}
          className={`w-full rounded-xl border p-4 flex items-center justify-between gap-4 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
            helmetOn
              ? 'bg-emerald-500/10 border-emerald-500/40 hover:bg-emerald-500/15'
              : 'bg-amber-500/10 border-amber-500/40 hover:bg-amber-500/15'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                helmetOn ? 'bg-emerald-500/20' : 'bg-amber-500/20'
              }`}
            >
              {helmetOn ? (
                <ShieldCheck className="w-5 h-5 text-emerald-400" />
              ) : (
                <ShieldAlert className="w-5 h-5 text-amber-400" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-100">
                {helmetOn ? 'Helmet On' : 'No-Helmet Mode'}
              </p>
              <p className="text-xs text-slate-300 mt-0.5 tabular-nums">
                {helmetOn
                  ? '60 km/h city cap · Safe Rider points active'
                  : '30 km/h short-trip cap · Points paused'}
              </p>
            </div>
          </div>

          <span
            className={`relative inline-flex h-8 w-14 shrink-0 rounded-full border transition-colors duration-200 ${
              helmetOn
                ? 'bg-emerald-600 border-emerald-500'
                : 'bg-slate-800 border-slate-700'
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow transition duration-200 mt-[3px] ${
                helmetOn ? 'translate-x-7' : 'translate-x-1'
              }`}
            />
          </span>
        </button>

        {/* Quiet rule comparison */}
        <div className="pt-4 border-t border-slate-800/80 space-y-2.5 text-sm">
          <div className="flex items-start justify-between gap-4">
            <span className="text-slate-400">Helmet On</span>
            <span className="text-emerald-300 font-medium text-right tabular-nums">
              60 km/h cap · Full points
            </span>
          </div>
          <div className="flex items-start justify-between gap-4">
            <span className="text-slate-400">No-Helmet Mode</span>
            <span className="text-amber-300 font-medium text-right tabular-nums">
              30 km/h cap · Points paused
            </span>
          </div>
          <div className="flex items-start justify-between gap-4">
            <span className="text-slate-400">112 SOS &amp; coaching</span>
            <span className="text-slate-200 font-medium text-right">Always active</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onComplete(helmetOn ? 'verified' : 'no_helmet')}
          className={`w-full min-h-[48px] px-5 py-3 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[#111923] ${
            helmetOn
              ? 'bg-emerald-600 hover:bg-emerald-500 text-white focus-visible:ring-emerald-400'
              : 'bg-slate-100 hover:bg-white text-slate-950 focus-visible:ring-slate-300'
          }`}
        >
          {helmetOn ? 'Start Ride with Helmet' : 'Continue in No-Helmet Mode'}
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
