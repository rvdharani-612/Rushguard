import {useState} from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  HeartHandshake,
  MessageSquareText,
  Copy,
  Check,
  Wand2,
  Send,
  Volume2,
  PhoneCall,
  MapPin,
  Trash2,
  Sparkles,
  CheckCircle2,
  ArrowLeft,
} from 'lucide-react';
import type {
  AlertMode,
  CoachMessage,
  RiderCoords,
  SentinelEvent,
  SentinelStatus,
  TripStats,
} from '../types';

export type AgentViewId = 'sentinel' | 'coach' | 'comms';

interface AgentsPanelProps {
  activeAgent: AgentViewId;
  onBackToRide: () => void;
  alertMode: AlertMode;
  helmetOn: boolean;
  speed: number;
  wrongSide: boolean;
  hardBraking: boolean;
  weaving: boolean;
  coords: RiderCoords;
  sentinel: SentinelStatus;
  sentinelEvents: SentinelEvent[];
  onClearEvents: () => void;
  coach: CoachMessage;
  coachLoading: boolean;
  onRefreshCoach: () => void;
  onTestVoiceOrChime: () => void;
  guardianMode: 'late' | 'arrival';
  onToggleGuardianMode: (mode: 'late' | 'arrival') => void;
  guardianText: string;
  onChangeGuardianText: (text: string) => void;
  guardianSource: 'local' | 'gemini' | 'cache';
  guardianLoading: boolean;
  contactName: string;
  contactPhone: string;
  onUpdateContact: (name: string, phone: string) => void;
  onRefineGuardian: () => void;
  onOpenSos: () => void;
  tripStats: TripStats;
  alertFeedback: string | null;
}

const ALERT_MODE_LABELS: Record<AlertMode, string> = {
  always: 'Always Voice',
  conditional: 'Conditional Voice',
  visual: 'Vibration / Visual-Only',
};

const SCENARIO_LABELS: Record<CoachMessage['scenario'], string> = {
  idle: 'Calm cruising',
  running_late: 'Running Late',
  weave: 'Lane Weaving',
  hard_brake: 'Hard Brake',
  speeding: 'Above City Cap',
  no_helmet_speed: 'No-Helmet Overspeed',
  wrong_side: 'Wrong-Side Alert',
};

export function AgentsPanel({
  activeAgent,
  onBackToRide,
  alertMode,
  helmetOn,
  speed,
  wrongSide,
  hardBraking,
  weaving,
  coords,
  sentinel,
  sentinelEvents,
  onClearEvents,
  coach,
  coachLoading,
  onRefreshCoach,
  onTestVoiceOrChime,
  guardianMode,
  onToggleGuardianMode,
  guardianText,
  onChangeGuardianText,
  guardianSource,
  guardianLoading,
  contactName,
  contactPhone,
  onUpdateContact,
  onRefineGuardian,
  onOpenSos,
  tripStats,
  alertFeedback,
}: AgentsPanelProps) {
  const [copied, setCopied] = useState(false);
  const [editingContact, setEditingContact] = useState(false);

  const hazardActive = sentinel.severity !== 'ok';

  const statusBadge = {
    ok: {
      label: 'Safe',
      cls: 'text-emerald-300 bg-emerald-500/15 border-emerald-500/35',
      textCls: 'text-emerald-300',
    },
    caution: {
      label: 'Warning',
      cls: 'text-amber-300 bg-amber-500/15 border-amber-500/35',
      textCls: 'text-amber-300',
    },
    warning: {
      label: 'Warning',
      cls: 'text-amber-300 bg-amber-500/15 border-amber-500/35',
      textCls: 'text-amber-400',
    },
    critical: {
      label: 'Critical',
      cls: 'text-red-300 bg-red-500/15 border-red-500/40',
      textCls: 'text-red-400',
    },
  }[sentinel.severity];

  const sourceLabel =
    coach.source === 'gemini'
      ? 'Gemini AI'
      : coach.source === 'cache'
        ? 'Cached AI'
        : 'Local Fallback';

  const guardianSourceLabel =
    guardianSource === 'gemini'
      ? 'Gemini AI'
      : guardianSource === 'cache'
        ? 'Cached AI'
        : 'Local Template';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(guardianText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored cleanly
    }
  };

  const smsHref = `sms:${encodeURIComponent(contactPhone.replace(/\s+/g, ''))}?body=${encodeURIComponent(guardianText)}`;

  const headingMeta = {
    sentinel: {
      icon: hazardActive ? ShieldAlert : ShieldCheck,
      iconColor:
        sentinel.severity === 'critical'
          ? 'text-red-400'
          : hazardActive
            ? 'text-amber-400'
            : 'text-emerald-400',
      title: 'Sentinel Hazard Monitor',
      subtitle: 'Deterministic JavaScript safety rules running live in the background.',
    },
    coach: {
      icon: HeartHandshake,
      iconColor: 'text-emerald-400',
      title: 'Empathy Coach',
      subtitle: 'Calm one-sentence interventions cached to stay free-tier safe.',
    },
    comms: {
      icon: MessageSquareText,
      iconColor: 'text-emerald-400',
      title: 'Comms & Guardian',
      subtitle: 'Auto-drafted rider updates, Safe Arrival check-ins, and emergency quick access.',
    },
  }[activeAgent];

  const HeaderIcon = headingMeta.icon;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Page Header Row */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-start gap-3">
          <HeaderIcon className={`w-6 h-6 mt-1 shrink-0 ${headingMeta.iconColor}`} />
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-100">
              {headingMeta.title}
            </h1>
            <p className="text-sm text-slate-400 mt-1">{headingMeta.subtitle}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onBackToRide}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-200 border border-slate-700 hover:border-slate-500 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Ride
        </button>
      </div>

      {/* Live Shared Telemetry Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400 border-y border-slate-800/80 py-2.5">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span className={helmetOn ? 'text-emerald-300 font-medium' : 'text-amber-300 font-medium'}>
            {helmetOn ? 'Helmet On' : 'No-Helmet Mode'}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums text-slate-200">
            {speed} / {sentinel.speedCap} km/h
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums text-slate-300">
            {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}
          </span>
          <span aria-hidden="true">·</span>
          <span className="text-slate-300">{ALERT_MODE_LABELS[alertMode]}</span>
        </div>
        {alertFeedback && (
          <span className="inline-flex items-center gap-1.5 text-emerald-300">
            <Volume2 className="w-3.5 h-3.5 shrink-0" />
            <span>{alertFeedback}</span>
          </span>
        )}
      </div>

      {/* Dedicated Agent Content Card */}
      <div className="rounded-2xl bg-[#111923] border border-slate-800 p-5 sm:p-6 space-y-6">
        {/* 1. SENTINEL VIEW */}
        {activeAgent === 'sentinel' && (
          <>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-100">Live Rule Status</h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Updates instantly as you adjust the Ride Simulator
                </p>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md border text-xs font-semibold shrink-0 ${statusBadge.cls}`}
              >
                {statusBadge.label}
              </span>
            </div>

            <div className="rounded-xl bg-[#0B1117] border border-slate-800 px-4 py-3.5">
              <p className={`text-sm font-semibold ${statusBadge.textCls}`}>{sentinel.headline}</p>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">{sentinel.detail}</p>
            </div>

            {/* Active Rule Checks */}
            <div className="divide-y divide-slate-800/80 border-t border-b border-slate-800/80 text-sm">
              <div className="py-3 flex items-center justify-between gap-3">
                <span className="text-slate-400">Speed vs. Cap</span>
                <span
                  className={`font-mono tabular-nums font-medium ${
                    speed > sentinel.speedCap
                      ? !helmetOn
                        ? 'text-red-400'
                        : 'text-amber-300'
                      : 'text-emerald-300'
                  }`}
                >
                  {speed} / {sentinel.speedCap} km/h{!helmetOn ? ' (No-Helmet)' : ''}
                </span>
              </div>

              <div className="py-3 flex items-center justify-between gap-3">
                <span className="text-slate-400">Wrong-Side Vector</span>
                <span className={`font-medium ${wrongSide ? 'text-red-400' : 'text-emerald-300'}`}>
                  {wrongSide ? 'Violation — Opposite lane' : 'Normal — Correct lane'}
                </span>
              </div>

              <div className="py-3 flex items-center justify-between gap-3">
                <span className="text-slate-400">Hard Brake Monitor</span>
                <span
                  className={`font-mono tabular-nums font-medium ${
                    hardBraking ? 'text-amber-300' : 'text-slate-200'
                  }`}
                >
                  {hardBraking ? 'Triggered now' : `${tripStats.hardBrakes} events`}
                </span>
              </div>

              <div className="py-3 flex items-center justify-between gap-3">
                <span className="text-slate-400">Weave / Stability</span>
                <span
                  className={`font-mono tabular-nums font-medium ${
                    weaving ? 'text-amber-300' : 'text-slate-200'
                  }`}
                >
                  {weaving ? 'Weaving now' : `${tripStats.weaves} events`}
                </span>
              </div>
            </div>

            {/* Scrollable Event Log */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <h3 className="text-xs font-semibold text-slate-300">
                  Ride Event Log ({sentinelEvents.length})
                </h3>
                {sentinelEvents.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearEvents}
                    className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-slate-200 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Clear
                  </button>
                )}
              </div>

              <div className="rounded-xl bg-[#0B1117] border border-slate-800 max-h-64 overflow-y-auto divide-y divide-slate-800/70">
                {sentinelEvents.length === 0 ? (
                  <div className="px-4 py-8 text-center text-xs text-slate-500">
                    No hazard triggers yet this ride. Switch to Ride to test simulator controls.
                  </div>
                ) : (
                  sentinelEvents.map((ev) => (
                    <div key={ev.id} className="px-4 py-3 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p
                          className={`text-xs font-medium ${
                            ev.severity === 'critical'
                              ? 'text-red-400'
                              : ev.severity === 'warning' || ev.severity === 'caution'
                                ? 'text-amber-300'
                                : 'text-emerald-300'
                          }`}
                        >
                          {ev.rule}
                        </p>
                        <p className="text-xs text-slate-400 mt-0.5 leading-snug">{ev.detail}</p>
                      </div>
                      <div className="text-right shrink-0 font-mono tabular-nums text-[11px] text-slate-500">
                        <div>{ev.timestamp}</div>
                        <div className="mt-0.5">{ev.speed} km/h</div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </>
        )}

        {/* 2. EMPATHY COACH VIEW */}
        {activeAgent === 'coach' && (
          <>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-100">Calm Intervention AI</h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Low-stress coaching tailored to your current rush and traffic state
                </p>
              </div>
              <span className="text-xs text-slate-400 shrink-0">{sourceLabel}</span>
            </div>

            <div className="divide-y divide-slate-800/80 border-t border-b border-slate-800/80 text-sm">
              <div className="py-3 flex items-center justify-between gap-3">
                <span className="text-slate-400">Current Trigger</span>
                <span className="font-medium text-slate-100">
                  {SCENARIO_LABELS[coach.scenario]}
                  {tripStats.lateMinutes > 0 && coach.scenario === 'running_late'
                    ? ` (+${tripStats.lateMinutes}m)`
                    : ''}
                </span>
              </div>
              <div className="py-3 flex items-center justify-between gap-3">
                <span className="text-slate-400">Active Alert Mode</span>
                <span className="font-medium text-emerald-300">{ALERT_MODE_LABELS[alertMode]}</span>
              </div>
              <div className="py-3 flex items-center justify-between gap-3">
                <span className="text-slate-400">Last Updated</span>
                <span className="font-mono tabular-nums text-slate-300">
                  {new Date(coach.updatedAt).toLocaleTimeString(undefined, {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  })}
                </span>
              </div>
            </div>

            <div className="rounded-xl bg-[#0B1117] border border-slate-800 p-5">
              <p className="text-xs font-medium text-emerald-400 mb-2">Latest calm guidance</p>
              <p className="text-lg text-slate-100 leading-relaxed">
                {coachLoading
                  ? 'Preparing a calm cue for your current riding state…'
                  : `“${coach.text}”`}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={onRefreshCoach}
                disabled={coachLoading}
                className="min-h-[46px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="w-4 h-4" />
                {coachLoading ? 'Fetching tip…' : 'Get Calm Tip'}
              </button>

              <button
                type="button"
                onClick={onTestVoiceOrChime}
                className="min-h-[46px] px-4 py-2.5 rounded-xl border border-slate-700 hover:border-slate-500 bg-[#0B1117] text-slate-100 text-sm font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Volume2 className="w-4 h-4 text-emerald-400" />
                Test Voice / Chime
              </button>
            </div>

            <p className="text-xs text-slate-500 leading-relaxed">
              Responses are cached per scenario with built-in local fallback phrases so repeated demo taps stay responsive and free-tier safe.
            </p>
          </>
        )}

        {/* 3. COMMS & GUARDIAN VIEW */}
        {activeAgent === 'comms' && (
          <>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-100">Safety & Messaging</h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Customize late updates, Safe Arrival check-ins, and emergency contacts
                </p>
              </div>
              <span className="text-xs text-slate-400 shrink-0">
                {guardianLoading ? 'Refining…' : guardianSourceLabel}
              </span>
            </div>

            {/* Safe Arrival Toggle Card */}
            <div className="rounded-xl bg-[#0B1117] border border-slate-800 p-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <CheckCircle2
                  className={`w-5 h-5 shrink-0 ${
                    guardianMode === 'arrival' ? 'text-emerald-400' : 'text-slate-500'
                  }`}
                />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-100">Safe Arrival draft</p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Toggle between running-late update and arrival confirmation
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={guardianMode === 'arrival'}
                onClick={() =>
                  onToggleGuardianMode(guardianMode === 'arrival' ? 'late' : 'arrival')
                }
                className={`relative inline-flex h-8 w-14 shrink-0 cursor-pointer rounded-full border transition-colors duration-200 ${
                  guardianMode === 'arrival'
                    ? 'bg-emerald-600 border-emerald-500'
                    : 'bg-slate-800 border-slate-700'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow transition duration-200 mt-[3px] ${
                    guardianMode === 'arrival' ? 'translate-x-7' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {/* Editable Message Preview */}
            <div>
              <label
                htmlFor="guardian-draft-box"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                {guardianMode === 'arrival'
                  ? 'Safe Arrival message (editable)'
                  : 'Running late message (editable)'}
              </label>
              <textarea
                id="guardian-draft-box"
                rows={3}
                value={guardianText}
                onChange={(e) => onChangeGuardianText(e.target.value)}
                className="w-full rounded-xl bg-[#0B1117] border border-slate-700 focus:border-emerald-500 focus:outline-none px-4 py-3 text-sm text-slate-100 leading-relaxed resize-none"
              />
              <div className="mt-3 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {copied ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  {copied ? 'Copied' : 'Copy text'}
                </button>
                <a
                  href={smsHref}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-700 hover:border-slate-600 text-slate-200 transition-colors whitespace-nowrap"
                >
                  <Send className="w-3.5 h-3.5" />
                  Open SMS
                </a>
                <button
                  type="button"
                  onClick={onRefineGuardian}
                  disabled={guardianLoading}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/10 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  Polish with AI
                </button>
              </div>
            </div>

            {/* Emergency Contact & GPS Quick-Access Card */}
            <div className="pt-5 border-t border-slate-800 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-200">Emergency Contact &amp; GPS</h3>
                <button
                  type="button"
                  onClick={() => setEditingContact((v) => !v)}
                  className="text-xs font-medium text-emerald-400 hover:text-emerald-300 cursor-pointer"
                >
                  {editingContact ? 'Done' : 'Edit'}
                </button>
              </div>

              {editingContact ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={contactName}
                    onChange={(e) => onUpdateContact(e.target.value, contactPhone)}
                    placeholder="Contact name"
                    aria-label="Emergency contact name"
                    className="px-3 py-2 text-sm rounded-lg bg-[#0B1117] border border-slate-700 text-slate-100 focus:outline-none focus:border-emerald-500"
                  />
                  <input
                    type="tel"
                    value={contactPhone}
                    onChange={(e) => onUpdateContact(contactName, e.target.value)}
                    placeholder="+91 98450 00112"
                    aria-label="Emergency contact phone"
                    className="px-3 py-2 text-sm rounded-lg bg-[#0B1117] border border-slate-700 text-slate-100 font-mono focus:outline-none focus:border-emerald-500"
                  />
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                  <div>
                    <p className="text-slate-100 font-medium">{contactName || 'Not set'}</p>
                    <p className="text-slate-400 font-mono tabular-nums text-xs mt-0.5">
                      {contactPhone}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 text-slate-300 font-mono tabular-nums text-xs">
                    <MapPin className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>
                      {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}
                    </span>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={onOpenSos}
                className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-red-600/90 hover:bg-red-500 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <PhoneCall className="w-4 h-4" />
                Launch 112 Emergency SOS Modal
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
