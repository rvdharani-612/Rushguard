import {useState} from 'react';
import {CheckCircle2, Award, Copy, Check, Send, X} from 'lucide-react';
import type {BadgeId, TripRecord} from '../types';
import {draftGuardianMessage} from '../lib/safetyEngine';

const BADGE_LABELS: Record<BadgeId, string> = {
  short_trip_hero: 'Short-Trip Hero',
  calm_commuter: 'Calm Commuter',
  zero_wrong_way: 'Zero Wrong-Way',
  seven_day_streak: '7-Day Helmet Streak',
};

interface SafeArrivalModalProps {
  record: TripRecord | null;
  newlyUnlocked: BadgeId[];
  contactName: string;
  contactPhone: string;
  onClose: () => void;
  onViewRewards: () => void;
}

export function SafeArrivalModal({
  record,
  newlyUnlocked,
  contactName,
  contactPhone,
  onClose,
  onViewRewards,
}: SafeArrivalModalProps) {
  const [copied, setCopied] = useState(false);

  if (!record) return null;

  const arrivalText = draftGuardianMessage({
    mode: 'arrival',
    contactName,
    lateMins: 0,
    helmetOn: record.helmetOn,
    score: record.score,
  });

  const smsHref = `sms:${encodeURIComponent(contactPhone.replace(/\s+/g, ''))}?body=${encodeURIComponent(arrivalText)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(arrivalText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore
    }
  };

  return (
    <div
      className="fixed inset-0 z-[950] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="arrival-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-[#111923] border border-slate-700 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <h2 id="arrival-title" className="text-base font-bold text-slate-100">
              Safe-Arrival Card
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close safe arrival card"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-3 gap-3 text-center rounded-xl bg-[#0B1117] border border-slate-800 p-4">
            <div>
              <p className="text-[11px] text-slate-400">Score</p>
              <p className="text-2xl font-mono font-semibold text-emerald-300 tabular-nums mt-0.5">
                {record.score}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-400">Points</p>
              <p
                className={`text-2xl font-mono font-semibold tabular-nums mt-0.5 ${
                  record.pointsPaused ? 'text-amber-300' : 'text-slate-100'
                }`}
              >
                {record.pointsPaused ? '0' : `+${record.pointsEarned}`}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-400">Distance</p>
              <p className="text-2xl font-mono font-semibold text-slate-100 tabular-nums mt-0.5">
                {record.distanceKm}
                <span className="text-xs font-normal text-slate-400 ml-0.5">km</span>
              </p>
            </div>
          </div>

          {newlyUnlocked.length > 0 && (
            <div className="flex items-start gap-2.5 text-sm text-emerald-200 bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-3.5 py-2.5">
              <Award className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <p className="text-xs leading-relaxed">
                New badge unlocked:{' '}
                <span className="font-semibold">
                  {newlyUnlocked.map((id) => BADGE_LABELS[id]).join(', ')}
                </span>
              </p>
            </div>
          )}

          <div>
            <p className="text-xs text-slate-400 mb-1">Habit takeaway</p>
            <p className="text-sm text-slate-200 leading-relaxed">{record.habitTip}</p>
          </div>

          <div className="pt-3 border-t border-slate-800">
            <div className="flex items-center justify-between mb-1.5">
              <p className="text-xs text-slate-400">Message for {contactName}</p>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 text-xs text-emerald-400 hover:text-emerald-300 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <p className="text-xs text-slate-200 bg-[#0B1117] border border-slate-800 rounded-lg p-3 leading-relaxed">
              {arrivalText}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <a
              href={smsHref}
              className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-700 hover:border-slate-600 text-slate-100 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
              Share SMS
            </a>
            <button
              type="button"
              onClick={onViewRewards}
              className="min-h-[44px] px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              View Rewards
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
