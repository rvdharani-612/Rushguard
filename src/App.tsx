import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  Volume2,
  VolumeX,
  Vibrate,
  Clock,
  Activity,
  OctagonX,
  ArrowLeftRight,
  Play,
  Pause,
  Flag,
  PhoneCall,
  HeartHandshake,
  MessageSquareText,
  Award,
} from 'lucide-react';
import type {
  AlertMode,
  AppView,
  BadgeId,
  CoachMessage,
  CoachScenario,
  HelmetStatus,
  RiderCoords,
  SentinelEvent,
  Severity,
  TripRecord,
  TripStats,
  UserProgress,
} from './types';
import {
  calculateTripScore,
  completeTripProgress,
  draftGuardianMessage,
  evaluateSentinel,
  getFallbackCoachLine,
  loadCoachCache,
  loadProgress,
  resetProgress,
  saveCoachCache,
  saveProgress,
} from './lib/safetyEngine';
import {stopAllVoice, testAlertChannel, triggerSafetyAlert} from './lib/alerts';
import {HelmetCheckScreen} from './components/HelmetCheckScreen';
import {LiveMap, ROUTE_POINTS} from './components/LiveMap';
import {AgentsPanel} from './components/AgentsPanel';
import {RewardsDashboard} from './components/RewardsDashboard';
import {SosModal} from './components/SosModal';
import {SafeArrivalModal} from './components/SafeArrivalModal';

function createInitialTrip(helmetOn: boolean): TripStats {
  return {
    startedAt: Date.now(),
    distanceKm: 0.1,
    maxSpeed: 24,
    hardBrakes: 0,
    weaves: 0,
    wrongSideEvents: 0,
    overspeedEvents: 0,
    lateMinutes: 0,
    helmetOn,
  };
}

function interpolateRoute(progress: number, weaveOffset: number, wrongSide: boolean): RiderCoords {
  const totalSegs = ROUTE_POINTS.length - 1;
  const wrapped = ((progress % 1) + 1) % 1;
  const scaled = wrapped * totalSegs;
  const idx = Math.min(totalSegs - 1, Math.floor(scaled));
  const localT = scaled - idx;

  const p1 = ROUTE_POINTS[idx];
  const p2 = ROUTE_POINTS[idx + 1];

  const baseLat = p1[0] + (p2[0] - p1[0]) * localT;
  const baseLng = p1[1] + (p2[1] - p1[1]) * localT;

  const dLat = p2[0] - p1[0];
  const dLng = p2[1] - p1[1];
  const rawHeading = (Math.atan2(dLng, dLat) * 180) / Math.PI;
  const heading = wrongSide ? (rawHeading + 180) % 360 : rawHeading;

  return {
    lat: baseLat + weaveOffset * 0.00018,
    lng: baseLng + weaveOffset * 0.00022,
    heading,
  };
}

export default function App() {
  const [progress, setProgress] = useState<UserProgress>(() => loadProgress());
  const [view, setView] = useState<AppView>('helmet');
  const [helmetStatus, setHelmetStatus] = useState<HelmetStatus>('pending');

  // Ride simulation state
  const [isMoving, setIsMoving] = useState(true);
  const [speed, setSpeed] = useState(24);
  const [routePos, setRoutePos] = useState(0);
  const [wrongSide, setWrongSide] = useState(false);
  const [weaving, setWeaving] = useState(false);
  const [hardBraking, setHardBraking] = useState(false);
  const [weavePhase, setWeavePhase] = useState(0);
  const [tripStats, setTripStats] = useState<TripStats>(() => createInitialTrip(true));

  // Agents state
  const [sentinelEvents, setSentinelEvents] = useState<SentinelEvent[]>([]);
  const [coach, setCoach] = useState<CoachMessage>({
    scenario: 'idle',
    text: 'Steady throttle and clear scanning ahead—I will stay quiet until you need a calm cue.',
    source: 'local',
    updatedAt: Date.now(),
  });
  const [coachLoading, setCoachLoading] = useState(false);
  const coachCacheRef = useRef<Record<string, string>>(loadCoachCache());
  const lastCoachCallRef = useRef<Record<string, number>>({});
  const fallbackSeedRef = useRef(0);

  const [guardianMode, setGuardianMode] = useState<'late' | 'arrival'>('late');
  const [guardianText, setGuardianText] = useState(() =>
    draftGuardianMessage({
      mode: 'late',
      contactName: loadProgress().contactName,
      lateMins: 5,
      helmetOn: true,
    })
  );
  const [guardianSource, setGuardianSource] = useState<'local' | 'gemini' | 'cache'>('local');
  const [guardianLoading, setGuardianLoading] = useState(false);

  const [alertFeedback, setAlertFeedback] = useState<string | null>(null);
  const [sosOpen, setSosOpen] = useState(false);
  const [arrivalModal, setArrivalModal] = useState<{
    record: TripRecord;
    newlyUnlocked: BadgeId[];
  } | null>(null);

  const helmetOn = helmetStatus !== 'no_helmet';
  const alertMode = progress.alertMode;

  // Keep localStorage synced on contact/alert mode changes
  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  // Continuous map movement & distance accumulation across ride & agent tabs
  useEffect(() => {
    if (view === 'helmet' || !isMoving) return;

    const tickMs = 200;
    const interval = window.setInterval(() => {
      const effectiveSpeed = Math.max(0, speed);
      if (effectiveSpeed <= 0) return;

      const deltaDistKm = (effectiveSpeed * (tickMs / 1000)) / 3600;
      const routeDelta = (effectiveSpeed / 55) * 0.008 * (wrongSide ? -1 : 1);

      setRoutePos((prev) => prev + routeDelta);
      setWeavePhase((prev) => prev + (weaving ? 1.15 : 0));
      setTripStats((prev) => ({
        ...prev,
        distanceKm: prev.distanceKm + deltaDistKm * 12, // Scaled gently for interactive demo loop
        maxSpeed: Math.max(prev.maxSpeed, effectiveSpeed),
      }));
    }, tickMs);

    return () => window.clearInterval(interval);
  }, [view, isMoving, speed, wrongSide, weaving]);

  const coords = useMemo(
    () => interpolateRoute(routePos, weaving ? Math.sin(weavePhase) : 0, wrongSide),
    [routePos, weaving, weavePhase, wrongSide]
  );

  // Zero-latency Pure JS Sentinel Agent
  const sentinel = useMemo(
    () =>
      evaluateSentinel({
        speed,
        helmetOn,
        wrongSide,
        weaving,
        hardBraking,
      }),
    [speed, helmetOn, wrongSide, weaving, hardBraking]
  );

  // Voice & vibration dispatcher respecting privacy settings
  const dispatchAlert = useCallback(
    (text: string, critical: boolean, currentSpeed: number) => {
      const res = triggerSafetyAlert({
        text,
        mode: alertMode,
        critical,
        speed: currentSpeed,
      });
      setAlertFeedback(res.reason);
      window.setTimeout(() => {
        setAlertFeedback((prev) => (prev === res.reason ? null : prev));
      }, 3200);
    },
    [alertMode]
  );

  // Append timestamped trigger to Sentinel Event Log
  const logSentinelEvent = useCallback(
    (severity: Severity, rule: string, detail: string, currentSpeed: number) => {
      const entry: SentinelEvent = {
        id: `ev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toLocaleTimeString(undefined, {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
        severity,
        rule,
        detail,
        speed: Math.round(currentSpeed),
      };
      setSentinelEvents((prev) => [entry, ...prev].slice(0, 30));
    },
    []
  );

  // Empathy Coach Agent (client cache + cooldown + server Gemini API + smart local fallback)
  const requestCoachTip = useCallback(
    async (scenario: CoachScenario, currentSpeed: number, lateMins = 0, forceNetwork = false) => {
      const cacheKey = `${scenario}:${helmetOn ? 'h1' : 'h0'}:${currentSpeed > 60 ? 'hi' : currentSpeed > 30 ? 'md' : 'lo'}`;
      const cached = coachCacheRef.current[cacheKey];
      const now = Date.now();
      const lastCall = lastCoachCallRef.current[cacheKey] ?? 0;

      // Return cached message instantly when available and not forcing refresh
      if (cached && (!forceNetwork || now - lastCall < 15000)) {
        setCoach({
          scenario,
          text: cached,
          source: 'cache',
          updatedAt: now,
        });
        return;
      }

      // Free-tier cooldown guard (8s per scenario) uses smart fallback instantly
      if (!forceNetwork && now - lastCall < 8000) {
        fallbackSeedRef.current += 1;
        setCoach({
          scenario,
          text: getFallbackCoachLine(scenario, fallbackSeedRef.current),
          source: 'local',
          updatedAt: now,
        });
        return;
      }

      lastCoachCallRef.current[cacheKey] = now;
      setCoachLoading(true);
      const fallbackText = getFallbackCoachLine(scenario, fallbackSeedRef.current++);

      try {
        const res = await fetch('/api/coach', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            scenario,
            speed: currentSpeed,
            helmetOn,
            lateMins,
          }),
        });

        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as {message?: string; source?: 'gemini' | 'cache'};
        if (!data.message) throw new Error('Empty coaching tip');

        coachCacheRef.current[cacheKey] = data.message;
        saveCoachCache(coachCacheRef.current);

        setCoach({
          scenario,
          text: data.message,
          source: data.source === 'cache' ? 'cache' : 'gemini',
          updatedAt: Date.now(),
        });
      } catch {
        // Smart local fallback keeps demos smooth and free-tier safe
        setCoach({
          scenario,
          text: fallbackText,
          source: 'local',
          updatedAt: Date.now(),
        });
      } finally {
        setCoachLoading(false);
      }
    },
    [helmetOn]
  );

  // Start Ride from Helmet Check
  const handleHelmetComplete = useCallback((status: Exclude<HelmetStatus, 'pending'>) => {
    const isHelmetOn = status === 'verified';
    setHelmetStatus(status);
    setWrongSide(false);
    setWeaving(false);
    setHardBraking(false);
    setIsMoving(true);
    setSpeed(isHelmetOn ? 28 : 22);
    setTripStats(createInitialTrip(isHelmetOn));
    setGuardianMode('late');
    setSentinelEvents([
      {
        id: `ev_start_${Date.now()}`,
        timestamp: new Date().toLocaleTimeString(undefined, {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
        severity: isHelmetOn ? 'ok' : 'caution',
        rule: isHelmetOn ? 'Ride started · Helmet verified' : 'No-Helmet Mode engaged',
        detail: isHelmetOn
          ? 'Standard 60 km/h speed cap active; Safe Rider points enabled.'
          : 'Short-trip 30 km/h cap applied; Safe Rider points paused for this trip.',
        speed: isHelmetOn ? 28 : 22,
      },
    ]);
    setGuardianText(
      draftGuardianMessage({
        mode: 'late',
        contactName: progress.contactName,
        lateMins: 5,
        helmetOn: isHelmetOn,
      })
    );
    setGuardianSource('local');
    setCoach({
      scenario: 'idle',
      text: isHelmetOn
        ? 'Helmet verified. Keeping an eye on speed and lane flow—ride smooth.'
        : 'No-Helmet Mode is active. Stay under 30 km/h for this short trip; points are paused.',
      source: 'local',
      updatedAt: Date.now(),
    });
    setView('ride');
  }, [progress.contactName]);

  // Speed slider change handler with Sentinel overspeed logging
  const overspeedLockRef = useRef(false);
  const handleSpeedChange = (nextSpeed: number) => {
    setSpeed(nextSpeed);
    const cap = helmetOn ? 60 : 30;
    if (nextSpeed > cap && !overspeedLockRef.current) {
      overspeedLockRef.current = true;
      setTripStats((prev) => ({...prev, overspeedEvents: prev.overspeedEvents + 1}));
      const scenario: CoachScenario = helmetOn ? 'speeding' : 'no_helmet_speed';
      const warningMsg = helmetOn
        ? `Speed ${nextSpeed} kilometers per hour exceeds city cap.`
        : `No-Helmet Mode warning. Slow down below 30 kilometers per hour.`;
      logSentinelEvent(
        helmetOn ? 'warning' : 'critical',
        helmetOn ? 'Speed cap exceeded' : 'No-Helmet cap exceeded',
        `Hit ${nextSpeed} km/h against ${cap} km/h cap.`,
        nextSpeed
      );
      dispatchAlert(warningMsg, !helmetOn, nextSpeed);
      void requestCoachTip(scenario, nextSpeed);
    } else if (nextSpeed <= cap) {
      overspeedLockRef.current = false;
    }
  };

  // Simulator action buttons
  const handleHardBrake = () => {
    const dropped = Math.max(0, speed - 22);
    setHardBraking(true);
    setSpeed(dropped);
    setTripStats((prev) => ({...prev, hardBrakes: prev.hardBrakes + 1}));
    logSentinelEvent('warning', 'Hard brake detected', `Decelerated abruptly from ${speed} to ${dropped} km/h.`, dropped);
    dispatchAlert('Hard brake detected. Leave extra space ahead.', false, dropped);
    void requestCoachTip('hard_brake', dropped);
    window.setTimeout(() => setHardBraking(false), 2200);
  };

  const handleWeave = () => {
    setWeaving(true);
    setTripStats((prev) => ({...prev, weaves: prev.weaves + 1}));
    logSentinelEvent('warning', 'Lateral lane weave', 'Rapid side-to-side lane shift flagged by Sentinel.', speed);
    dispatchAlert('Weaving detected. Hold one steady lane.', false, speed);
    void requestCoachTip('weave', speed);
    window.setTimeout(() => setWeaving(false), 3200);
  };

  const handleRunningLate = () => {
    const nextLate = tripStats.lateMinutes + 5;
    setTripStats((prev) => ({...prev, lateMinutes: nextLate}));
    setGuardianMode('late');
    setGuardianText(
      draftGuardianMessage({
        mode: 'late',
        contactName: progress.contactName,
        lateMins: nextLate,
        helmetOn,
      })
    );
    setGuardianSource('local');
    logSentinelEvent('caution', 'Running late (+5m)', `Stress context raised to +${nextLate} mins late; message drafted.`, speed);
    dispatchAlert('Running late update drafted. Stay calm and ride steady.', false, speed);
    void requestCoachTip('running_late', speed, nextLate);
  };

  const handleToggleWrongSide = () => {
    const next = !wrongSide;
    setWrongSide(next);
    if (next) {
      setTripStats((prev) => ({...prev, wrongSideEvents: prev.wrongSideEvents + 1}));
      logSentinelEvent('critical', 'Wrong-side vector alert', 'Rider heading opposes road flow — rejoin left lane.', speed);
      dispatchAlert('Critical alert. Wrong side riding detected. Slow down now.', true, speed);
      void requestCoachTip('wrong_side', speed);
    } else {
      stopAllVoice();
      logSentinelEvent('ok', 'Legal lane restored', 'Heading realigned with expected traffic flow.', speed);
      setAlertFeedback('Returned to legal lane');
    }
  };

  const handleToggleGuardianMode = (mode: 'late' | 'arrival') => {
    setGuardianMode(mode);
    const liveScore = calculateTripScore(tripStats).score;
    setGuardianText(
      draftGuardianMessage({
        mode,
        contactName: progress.contactName,
        lateMins: Math.max(5, tripStats.lateMinutes || 5),
        helmetOn,
        score: liveScore,
      })
    );
    setGuardianSource('local');
  };

  const handleTestVoiceOrChime = () => {
    const res = testAlertChannel(alertMode, coach.text);
    setAlertFeedback(res.reason);
    window.setTimeout(() => {
      setAlertFeedback((prev) => (prev === res.reason ? null : prev));
    }, 3200);
  };

  const handleRefineGuardian = async () => {
    setGuardianLoading(true);
    try {
      const res = await fetch('/api/guardian', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          mode: guardianMode,
          contactName: progress.contactName,
          lateMins: Math.max(5, tripStats.lateMinutes || 5),
          helmetOn,
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as {message?: string; source?: 'gemini' | 'cache'};
      if (data.message) {
        setGuardianText(data.message);
        setGuardianSource(data.source === 'cache' ? 'cache' : 'gemini');
      }
    } catch {
      // Retain clean local template on error
      setGuardianSource('local');
    } finally {
      setGuardianLoading(false);
    }
  };

  const handleUpdateContact = (name: string, phone: string) => {
    setProgress((prev) => ({...prev, contactName: name, contactPhone: phone}));
    const liveScore = calculateTripScore(tripStats).score;
    setGuardianText(
      draftGuardianMessage({
        mode: guardianMode,
        contactName: name,
        lateMins: Math.max(5, tripStats.lateMinutes || 5),
        helmetOn,
        score: liveScore,
      })
    );
    setGuardianSource('local');
  };

  const handleSetAlertMode = (mode: AlertMode) => {
    setProgress((prev) => ({...prev, alertMode: mode}));
    const label =
      mode === 'always'
        ? 'Always Voice alerts enabled'
        : mode === 'conditional'
          ? 'Conditional Voice enabled (critical only in traffic)'
          : 'Visual and vibration only mode enabled';
    setAlertFeedback(label);
    if (mode === 'always') {
      triggerSafetyAlert({text: 'Voice alerts active.', mode: 'always', critical: false, speed: 30});
    } else {
      stopAllVoice();
    }
  };

  const handleEndTrip = () => {
    stopAllVoice();
    setIsMoving(false);
    const {updated, record, newlyUnlocked} = completeTripProgress(progress, tripStats);
    setProgress(updated);
    setArrivalModal({record, newlyUnlocked});
  };

  const handleResetDemo = () => {
    const fresh = resetProgress();
    setProgress(fresh);
  };

  const speedCap = helmetOn ? 60 : 30;
  const sliderTrackColor = wrongSide || (!helmetOn && speed > speedCap)
    ? '#ef4444'
    : speed > speedCap
      ? '#f59e0b'
      : '#10b981';

  const sliderFillPct = Math.round((speed / 80) * 100);

  const ensureRideInitialized = () => {
    if (helmetStatus === 'pending') {
      setHelmetStatus('no_helmet');
      setTripStats(createInitialTrip(false));
    }
  };

  const hazardActive = sentinel.severity !== 'ok';
  const hazardCritical = sentinel.severity === 'critical';

  const navTabClass = (active: boolean) =>
    `relative inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 py-1.5 border-b-2 transition-colors cursor-pointer ${
      active
        ? 'border-emerald-400 text-slate-100'
        : 'border-transparent text-slate-400 hover:text-slate-200'
    }`;

  return (
    <div className="min-h-screen bg-[#0B1117] text-slate-100 pb-24">
      {/* Top Bar Contract: Brand | Nav Links (Check, Ride, 4 Agents) | Alert Mode selector */}
      <header className="sticky top-0 z-[500] bg-[#0B1117]/95 backdrop-blur-md border-b border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-6">
          <button
            type="button"
            onClick={() => setView('helmet')}
            className="text-lg font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
          >
            RushGuard AI
          </button>

          <nav
            className="flex items-center gap-3 sm:gap-5 text-sm font-medium overflow-x-auto no-scrollbar"
            aria-label="Primary navigation"
          >
            <button
              type="button"
              onClick={() => setView('helmet')}
              className={navTabClass(view === 'helmet')}
            >
              Check
            </button>
            <button
              type="button"
              onClick={() => {
                ensureRideInitialized();
                setView('ride');
              }}
              className={navTabClass(view === 'ride')}
            >
              Ride
            </button>
            <button
              type="button"
              onClick={() => {
                ensureRideInitialized();
                setView('sentinel');
              }}
              className={navTabClass(view === 'sentinel')}
            >
              <span className="relative inline-flex items-center">
                {hazardActive ? (
                  <ShieldAlert
                    className={`w-4 h-4 ${hazardCritical ? 'text-red-400' : 'text-amber-400'}`}
                  />
                ) : (
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                )}
                {hazardActive && (
                  <span
                    className="absolute -top-1 -right-1 flex h-2 w-2"
                    aria-label={hazardCritical ? 'Critical hazard active' : 'Warning hazard active'}
                  >
                    <span
                      className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                        hazardCritical ? 'bg-red-500' : 'bg-amber-400'
                      }`}
                    />
                    <span
                      className={`relative inline-flex rounded-full h-2 w-2 ${
                        hazardCritical ? 'bg-red-500' : 'bg-amber-400'
                      }`}
                    />
                  </span>
                )}
              </span>
              Sentinel
            </button>
            <button
              type="button"
              onClick={() => {
                ensureRideInitialized();
                setView('coach');
              }}
              className={navTabClass(view === 'coach')}
            >
              <HeartHandshake className="w-4 h-4 text-emerald-400 shrink-0" />
              Empathy
            </button>
            <button
              type="button"
              onClick={() => {
                ensureRideInitialized();
                setView('comms');
              }}
              className={navTabClass(view === 'comms')}
            >
              <MessageSquareText className="w-4 h-4 text-slate-300 shrink-0" />
              Guardian
            </button>
            <button
              type="button"
              onClick={() => {
                ensureRideInitialized();
                setView('rewards');
              }}
              className={navTabClass(view === 'rewards')}
            >
              <Award className="w-4 h-4 text-amber-300 shrink-0" />
              Rewards
            </button>
          </nav>

          {/* Compact Alert Mode Privacy Toggle */}
          <div
            className="hidden md:flex items-center gap-1 p-1 rounded-lg bg-[#111923] border border-slate-800 shrink-0"
            role="group"
            aria-label="Alert mode"
          >
            <button
              type="button"
              onClick={() => handleSetAlertMode('always')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                alertMode === 'always'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Volume2 className="w-3.5 h-3.5" />
              Always
            </button>
            <button
              type="button"
              onClick={() => handleSetAlertMode('conditional')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                alertMode === 'conditional'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <VolumeX className="w-3.5 h-3.5" />
              Conditional
            </button>
            <button
              type="button"
              onClick={() => handleSetAlertMode('visual')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                alertMode === 'visual'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Vibrate className="w-3.5 h-3.5" />
              Visual
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Alert Mode bar directly under header (keeps header strictly 1 row) */}
      <div className="md:hidden border-b border-slate-800/70 bg-[#0E151E] px-4 py-2 flex items-center justify-between gap-2">
        <span className="text-xs text-slate-400 whitespace-nowrap">Alert mode</span>
        <div className="flex items-center gap-1">
          {([
            ['always', 'Voice'],
            ['conditional', 'Smart'],
            ['visual', 'Visual'],
          ] as const).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              onClick={() => handleSetAlertMode(mode)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                alertMode === mode
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Content */}
      <main>
        {view === 'helmet' && (
          <HelmetCheckScreen onComplete={handleHelmetComplete} />
        )}

        {view === 'ride' && (
          <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-5">
            {/* Calm No-Helmet Mode reminder banner */}
            {!helmetOn ? (
              <div className="rounded-xl bg-amber-500/10 border border-amber-500/35 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-sm text-amber-200">
                  <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>
                    <strong className="font-semibold">No-Helmet Mode</strong> — Short-trip alert cap set to{' '}
                    <span className="font-mono tabular-nums">30 km/h</span> and Safe Rider points are paused for this trip.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setView('helmet')}
                  className="text-xs font-semibold text-amber-300 hover:text-amber-200 underline underline-offset-4 cursor-pointer whitespace-nowrap"
                >
                  Change mode
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span className="text-slate-200 font-medium">Helmet On</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">60 km/h cap</span>
                  <span aria-hidden="true">·</span>
                  <span>Points active ({progress.points} pts)</span>
                </div>
                <span className="font-mono tabular-nums text-slate-300">
                  {tripStats.distanceKm.toFixed(2)} km simulated
                </span>
              </div>
            )}

            {/* Live Map + Interactive Simulator Controls (Full-width Ride screen) */}
            <div className="space-y-4">
              <div className="space-y-4">
                <LiveMap
                  coords={coords}
                  speed={speed}
                  wrongSide={wrongSide}
                  weaving={weaving}
                  hardBraking={hardBraking}
                  helmetOn={helmetOn}
                />

                {/* Simulator Control Deck */}
                <div className="rounded-2xl bg-[#111923] border border-slate-800 p-5 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-sm font-semibold text-slate-100">Ride Simulator</h2>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Test speed caps, lane discipline, and agent reactions
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setIsMoving((m) => !m)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-700 hover:border-slate-600 text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {isMoving ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                        {isMoving ? 'Pause' : 'Resume'}
                      </button>
                      <button
                        type="button"
                        onClick={handleEndTrip}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Flag className="w-3.5 h-3.5" />
                        End Trip
                      </button>
                    </div>
                  </div>

                  {/* Speed Slider (0–80 km/h) */}
                  <div>
                    <div className="flex items-baseline justify-between mb-2">
                      <label htmlFor="speed-slider" className="text-xs font-medium text-slate-300">
                        Speed simulator (0–80 km/h)
                      </label>
                      <div className="flex items-baseline gap-2 font-mono tabular-nums">
                        <span
                          className={`text-lg font-semibold ${
                            !helmetOn && speed > speedCap
                              ? 'text-red-400'
                              : speed > speedCap
                                ? 'text-amber-300'
                                : 'text-emerald-300'
                          }`}
                        >
                          {speed} km/h
                        </span>
                        <span className="text-[11px] text-slate-500">
                          Cap {speedCap}
                        </span>
                      </div>
                    </div>

                    <input
                      id="speed-slider"
                      type="range"
                      min={0}
                      max={80}
                      step={1}
                      value={speed}
                      onChange={(e) => handleSpeedChange(Number(e.target.value))}
                      className={`rush-slider w-full ${
                        wrongSide || (!helmetOn && speed > speedCap)
                          ? 'slider-red'
                          : speed > speedCap
                            ? 'slider-amber'
                            : ''
                      }`}
                      style={{
                        background: `linear-gradient(to right, ${sliderTrackColor} ${sliderFillPct}%, #1e293b ${sliderFillPct}%)`,
                      }}
                    />

                    <div className="mt-1.5 flex justify-between text-[11px] font-mono text-slate-500 tabular-nums">
                      <span>0</span>
                      <span className={!helmetOn ? 'text-amber-300 font-semibold' : ''}>30 cap</span>
                      <span className={helmetOn ? 'text-emerald-400 font-semibold' : ''}>60 cap</span>
                      <span>80 km/h</span>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <button
                      type="button"
                      onClick={handleHardBrake}
                      className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                        hardBraking
                          ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                          : 'bg-[#0B1117] border-slate-700 hover:border-slate-500 text-slate-200'
                      }`}
                    >
                      <OctagonX className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      Hard Brake
                    </button>

                    <button
                      type="button"
                      onClick={handleWeave}
                      className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                        weaving
                          ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                          : 'bg-[#0B1117] border-slate-700 hover:border-slate-500 text-slate-200'
                      }`}
                    >
                      <Activity className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      Weave
                    </button>

                    <button
                      type="button"
                      onClick={handleRunningLate}
                      className="min-h-[44px] px-3 py-2 rounded-xl border bg-[#0B1117] border-slate-700 hover:border-slate-500 text-slate-200 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Clock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      Late (+5m)
                    </button>

                    <button
                      type="button"
                      onClick={handleToggleWrongSide}
                      aria-pressed={wrongSide}
                      className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                        wrongSide
                          ? 'bg-red-600 border-red-500 text-white'
                          : 'bg-[#0B1117] border-red-500/40 hover:border-red-400 text-red-300'
                      }`}
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
                      {wrongSide ? 'Wrong Side ON' : 'Wrong Side'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {(view === 'sentinel' || view === 'coach' || view === 'comms') && (
          <AgentsPanel
            activeAgent={view}
            onBackToRide={() => setView('ride')}
            alertMode={alertMode}
            helmetOn={helmetOn}
            speed={speed}
            wrongSide={wrongSide}
            hardBraking={hardBraking}
            weaving={weaving}
            coords={coords}
            sentinel={sentinel}
            sentinelEvents={sentinelEvents}
            onClearEvents={() => setSentinelEvents([])}
            coach={coach}
            coachLoading={coachLoading}
            onRefreshCoach={() =>
              void requestCoachTip(
                wrongSide
                  ? 'wrong_side'
                  : !helmetOn && speed > 30
                    ? 'no_helmet_speed'
                    : speed > 60
                      ? 'speeding'
                      : tripStats.lateMinutes > 0
                        ? 'running_late'
                        : 'weave',
                speed,
                tripStats.lateMinutes,
                true
              )
            }
            onTestVoiceOrChime={handleTestVoiceOrChime}
            guardianMode={guardianMode}
            onToggleGuardianMode={handleToggleGuardianMode}
            guardianText={guardianText}
            onChangeGuardianText={setGuardianText}
            guardianSource={guardianSource}
            guardianLoading={guardianLoading}
            contactName={progress.contactName}
            contactPhone={progress.contactPhone}
            onUpdateContact={handleUpdateContact}
            onRefineGuardian={() => void handleRefineGuardian()}
            onOpenSos={() => setSosOpen(true)}
            tripStats={tripStats}
            alertFeedback={alertFeedback}
          />
        )}

        {view === 'rewards' && (
          <RewardsDashboard
            progress={progress}
            tripStats={tripStats}
            onStartRide={() => setView('helmet')}
            onResetDemo={handleResetDemo}
          />
        )}
      </main>

      {/* Floating 112 Emergency SOS Button */}
      <button
        type="button"
        onClick={() => setSosOpen(true)}
        className="fixed bottom-5 right-5 z-[600] min-h-[50px] px-4 py-2.5 rounded-full bg-red-600 hover:bg-red-500 text-white font-semibold text-sm shadow-xl shadow-red-950/60 border border-red-400/40 flex items-center gap-2 transition-transform duration-150 hover:scale-[1.03] active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300"
      >
        <PhoneCall className="w-4 h-4 shrink-0" />
        <span className="font-mono tabular-nums whitespace-nowrap">112 SOS</span>
      </button>

      {/* Modals */}
      <SosModal
        open={sosOpen}
        onClose={() => setSosOpen(false)}
        coords={coords}
        contactName={progress.contactName}
        contactPhone={progress.contactPhone}
        helmetOn={helmetOn}
      />

      <SafeArrivalModal
        record={arrivalModal?.record ?? null}
        newlyUnlocked={arrivalModal?.newlyUnlocked ?? []}
        contactName={progress.contactName}
        contactPhone={progress.contactPhone}
        onClose={() => setArrivalModal(null)}
        onViewRewards={() => {
          setArrivalModal(null);
          setView('rewards');
        }}
      />
    </div>
  );
}
