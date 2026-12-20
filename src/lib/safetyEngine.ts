import type {
  BadgeId,
  BadgeItem,
  CoachScenario,
  LeaderboardEntry,
  SentinelStatus,
  TripRecord,
  TripStats,
  UserProgress,
} from '../types';

export const STORAGE_KEY = 'rushguard_ai_progress_v1';
export const COACH_CACHE_KEY = 'rushguard_ai_coach_cache_v1';

export const DEFAULT_PROGRESS: UserProgress = {
  points: 340,
  helmetStreakDays: 3,
  lastHelmetDate: null,
  totalTrips: 4,
  zeroWrongWayTrips: 3,
  calmCommuterTrips: 2,
  shortTripHeroCompleted: false,
  unlockedBadges: ['zero_wrong_way'],
  recentTrips: [],
  contactName: 'Priya (Team Lead)',
  contactPhone: '+91 98450 00112',
  riderName: 'You',
  alertMode: 'conditional',
};

export function loadProgress(): UserProgress {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {...DEFAULT_PROGRESS};
    const parsed = JSON.parse(raw) as Partial<UserProgress>;
    return {
      ...DEFAULT_PROGRESS,
      ...parsed,
      unlockedBadges: Array.isArray(parsed.unlockedBadges) ? parsed.unlockedBadges : DEFAULT_PROGRESS.unlockedBadges,
      recentTrips: Array.isArray(parsed.recentTrips) ? parsed.recentTrips : [],
    };
  } catch {
    return {...DEFAULT_PROGRESS};
  }
}

export function saveProgress(progress: UserProgress): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function resetProgress(): UserProgress {
  const fresh = {...DEFAULT_PROGRESS};
  saveProgress(fresh);
  return fresh;
}

export function loadCoachCache(): Record<string, string> {
  try {
    const raw = window.localStorage.getItem(COACH_CACHE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, string>;
  } catch {
    return {};
  }
}

export function saveCoachCache(cache: Record<string, string>): void {
  try {
    window.localStorage.setItem(COACH_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // Ignore storage errors
  }
}

// Local smart fallback lines for Empathy Coach Agent (free-tier safe, calm tone)
const FALLBACK_COACH_LINES: Record<CoachScenario, string[]> = {
  running_late: [
    'Five minutes late is easy to forgive; arriving calm matters far more right now.',
    'Take one steady breath—your late update is drafted so you can keep riding smoothly.',
  ],
  weave: [
    'Hold a single predictable lane so drivers behind you have room to read your line.',
    'Small gaps rarely save a minute; pick one lane and glide through traffic evenly.',
  ],
  hard_brake: [
    'Ease off slightly and leave two extra seconds of cushion behind the vehicle ahead.',
    'Scanning one car further down the road keeps your stops smooth and predictable.',
  ],
  speeding: [
    'Roll gently off the throttle—steady city speed saves fuel and buys reaction time.',
    'You are past the 60 km/h city cap; settle back down to a calm cruising pace.',
  ],
  no_helmet_speed: [
    'In No-Helmet Mode, keep it under 30 km/h and stay alert on short neighborhood hops.',
    'Short trip protection is active—gentle speed under 30 km/h keeps this ride safe.',
  ],
  wrong_side: [
    'Please slow down immediately and merge back into the legal left-hand lane when clear.',
    'Wrong-side traffic creates blind head-on risk; pause at the edge and rejoin safely.',
  ],
};

export function getFallbackCoachLine(scenario: CoachScenario, seed = 0): string {
  const list = FALLBACK_COACH_LINES[scenario];
  return list[Math.abs(seed) % list.length];
}

// Sentinel Agent (Pure JS, zero-latency deterministic rule evaluator)
export function evaluateSentinel(params: {
  speed: number;
  helmetOn: boolean;
  wrongSide: boolean;
  weaving: boolean;
  hardBraking: boolean;
}): SentinelStatus {
  const speedCap = params.helmetOn ? 60 : 30;
  const activeRules: string[] = [];

  if (params.wrongSide) activeRules.push('Wrong-side lane violation');
  if (!params.helmetOn) activeRules.push('No-Helmet Mode · 30 km/h cap');
  if (params.speed > speedCap) activeRules.push(`Speed above ${speedCap} km/h cap`);
  if (params.hardBraking) activeRules.push('Hard braking detected');
  if (params.weaving) activeRules.push('Lateral lane weave');

  if (params.wrongSide) {
    return {
      severity: 'critical',
      headline: 'Wrong-side riding detected',
      detail: 'Slow down immediately and rejoin the correct lane when safe.',
      speedCap,
      activeRules,
    };
  }

  if (!params.helmetOn && params.speed > speedCap) {
    return {
      severity: 'critical',
      headline: `Over 30 km/h without helmet (${params.speed} km/h)`,
      detail: 'Reduce speed below 30 km/h to stay inside short-trip safety cap.',
      speedCap,
      activeRules,
    };
  }

  if (params.speed > speedCap) {
    return {
      severity: 'warning',
      headline: `Above city speed cap (${params.speed} / ${speedCap} km/h)`,
      detail: 'Ease throttle back to keep stopping distance safe.',
      speedCap,
      activeRules,
    };
  }

  if (params.hardBraking) {
    return {
      severity: 'warning',
      headline: 'Hard brake event',
      detail: 'Keep a wider following gap to avoid sudden stops.',
      speedCap,
      activeRules,
    };
  }

  if (params.weaving) {
    return {
      severity: 'warning',
      headline: 'Weaving pattern detected',
      detail: 'Stabilize inside one lane so surrounding traffic can anticipate you.',
      speedCap,
      activeRules,
    };
  }

  if (!params.helmetOn) {
    return {
      severity: 'caution',
      headline: 'No-Helmet Mode active',
      detail: 'Monitoring short trip at a 30 km/h cap. Safe Rider points paused.',
      speedCap,
      activeRules,
    };
  }

  return {
    severity: 'ok',
    headline: 'All clear on route',
    detail: `Helmet verified · cruising within ${speedCap} km/h city cap.`,
    speedCap,
    activeRules: ['Helmet verified', `${speedCap} km/h cap active`],
  };
}

// Comms & Guardian Agent templates
export function draftGuardianMessage(params: {
  mode: 'late' | 'arrival';
  contactName: string;
  lateMins: number;
  helmetOn: boolean;
  score?: number;
}): string {
  const first = params.contactName.trim().split(' ')[0] || 'there';
  if (params.mode === 'arrival') {
    const scorePart = typeof params.score === 'number' ? ` Trip safety score: ${params.score}/100.` : '';
    return `Hi ${first}, I have arrived safely on my two-wheeler.${scorePart}`;
  }
  const mins = Math.max(5, params.lateMins || 5);
  const paceNote = params.helmetOn ? 'riding safely' : 'taking it slow under 30 km/h';
  return `Hi ${first}, I am running ${mins} mins late and ${paceNote} instead of rushing. See you shortly.`;
}

// Rewards & Analyst Agent
export function calculateTripScore(stats: TripStats): {
  score: number;
  pointsEarned: number;
  pointsPaused: boolean;
  habitTip: string;
} {
  let score = 100;
  score -= stats.wrongSideEvents * 28;
  score -= stats.overspeedEvents * 10;
  score -= stats.hardBrakes * 8;
  score -= stats.weaves * 7;

  if (!stats.helmetOn) {
    score -= 10;
    if (stats.maxSpeed > 30) score -= 12;
  }

  score = Math.max(15, Math.min(100, Math.round(score)));

  const pointsPaused = !stats.helmetOn;
  const pointsEarned = pointsPaused
    ? 0
    : Math.max(10, Math.round(score * 0.6 + Math.min(20, stats.distanceKm * 8)));

  let habitTip = 'Great pacing—steady throttle and clean lane discipline kept your ride calm.';
  if (stats.wrongSideEvents > 0) {
    habitTip = 'Stay on the legal side of the road; taking the next U-turn saves far more risk than time.';
  } else if (!stats.helmetOn && stats.maxSpeed > 30) {
    habitTip = 'Keep a spare helmet handy—short trips without one require staying strictly under 30 km/h.';
  } else if (stats.weaves >= 2) {
    habitTip = 'Pick one lane per block to lower sudden cut-in risks and fatigue.';
  } else if (stats.hardBrakes >= 2) {
    habitTip = 'Scan 3 seconds ahead at junctions so you can roll off early instead of braking hard.';
  } else if (stats.overspeedEvents > 0) {
    habitTip = 'Leaving 5 minutes earlier removes the urge to push past the 60 km/h city cap.';
  } else if (!stats.helmetOn) {
    habitTip = 'Well done holding below 30 km/h in No-Helmet Mode; wear a helmet next ride to resume points.';
  }

  return {score, pointsEarned, pointsPaused, habitTip};
}

export function completeTripProgress(
  prev: UserProgress,
  stats: TripStats
): {updated: UserProgress; record: TripRecord; newlyUnlocked: BadgeId[]} {
  const {score, pointsEarned, pointsPaused, habitTip} = calculateTripScore(stats);
  const today = new Date().toISOString().slice(0, 10);

  const record: TripRecord = {
    id: `trip_${Date.now()}`,
    dateIso: new Date().toISOString(),
    helmetOn: stats.helmetOn,
    score,
    pointsEarned,
    pointsPaused,
    distanceKm: Number(Math.max(0.2, stats.distanceKm).toFixed(2)),
    maxSpeed: Math.round(stats.maxSpeed),
    hardBrakes: stats.hardBrakes,
    weaves: stats.weaves,
    wrongSideEvents: stats.wrongSideEvents,
    habitTip,
  };

  let helmetStreakDays = prev.helmetStreakDays;
  let lastHelmetDate = prev.lastHelmetDate;
  if (stats.helmetOn) {
    if (prev.lastHelmetDate !== today) {
      helmetStreakDays = Math.min(30, prev.helmetStreakDays + 1);
      lastHelmetDate = today;
    }
  }

  const zeroWrongWayTrips = prev.zeroWrongWayTrips + (stats.wrongSideEvents === 0 ? 1 : 0);
  const calmCommuterTrips =
    prev.calmCommuterTrips + (stats.weaves === 0 && stats.hardBrakes === 0 ? 1 : 0);
  const shortTripHeroCompleted =
    prev.shortTripHeroCompleted || (!stats.helmetOn && stats.maxSpeed <= 30);

  const unlockedSet = new Set<BadgeId>(prev.unlockedBadges);
  const newlyUnlocked: BadgeId[] = [];

  const maybeUnlock = (id: BadgeId, condition: boolean) => {
    if (condition && !unlockedSet.has(id)) {
      unlockedSet.add(id);
      newlyUnlocked.push(id);
    }
  };

  maybeUnlock('short_trip_hero', shortTripHeroCompleted);
  maybeUnlock('calm_commuter', stats.weaves === 0 && stats.hardBrakes === 0);
  maybeUnlock('zero_wrong_way', stats.wrongSideEvents === 0);
  maybeUnlock('seven_day_streak', helmetStreakDays >= 7);

  const updated: UserProgress = {
    ...prev,
    points: prev.points + pointsEarned,
    helmetStreakDays,
    lastHelmetDate,
    totalTrips: prev.totalTrips + 1,
    zeroWrongWayTrips,
    calmCommuterTrips,
    shortTripHeroCompleted,
    unlockedBadges: Array.from(unlockedSet),
    recentTrips: [record, ...prev.recentTrips].slice(0, 8),
  };

  saveProgress(updated);
  return {updated, record, newlyUnlocked};
}

export function buildBadges(progress: UserProgress): BadgeItem[] {
  const has = (id: BadgeId) => progress.unlockedBadges.includes(id);
  return [
    {
      id: 'short_trip_hero',
      title: 'Short-Trip Hero',
      description: 'Finish a No-Helmet Mode trip while staying under 30 km/h.',
      unlocked: has('short_trip_hero'),
      progress: has('short_trip_hero') ? 1 : 0,
      target: 1,
      progressLabel: has('short_trip_hero') ? 'Unlocked' : '0 / 1 trip',
    },
    {
      id: 'calm_commuter',
      title: 'Calm Commuter',
      description: 'Complete a ride with zero weaves and zero hard brakes.',
      unlocked: has('calm_commuter'),
      progress: Math.min(1, progress.calmCommuterTrips),
      target: 1,
      progressLabel: has('calm_commuter') ? `${progress.calmCommuterTrips} clean rides` : '0 / 1 ride',
    },
    {
      id: 'zero_wrong_way',
      title: 'Zero Wrong-Way',
      description: 'Complete rides with zero wrong-side lane violations.',
      unlocked: has('zero_wrong_way'),
      progress: Math.min(1, progress.zeroWrongWayTrips),
      target: 1,
      progressLabel: `${progress.zeroWrongWayTrips} compliant rides`,
    },
    {
      id: 'seven_day_streak',
      title: '7-Day Helmet Streak',
      description: 'Complete helmet-verified rides across 7 consecutive days.',
      unlocked: has('seven_day_streak'),
      progress: Math.min(7, progress.helmetStreakDays),
      target: 7,
      progressLabel: `${Math.min(7, progress.helmetStreakDays)} / 7 days`,
    },
  ];
}

// Mock campus / fleet leaderboard dynamically merged with the user's live points
export function buildLeaderboard(progress: UserProgress): LeaderboardEntry[] {
  const peers: Omit<LeaderboardEntry, 'rank'>[] = [
    {name: 'Ananya Rao', cohort: 'Campus EV Fleet', points: 620, streakDays: 12},
    {name: 'Karthik Nair', cohort: 'Indiranagar Hub', points: 540, streakDays: 9},
    {name: 'Meera Iyer', cohort: 'Campus EV Fleet', points: 465, streakDays: 7},
    {name: 'Rohan Desai', cohort: 'Koramangala Pod', points: 310, streakDays: 4},
    {name: 'Divya Menon', cohort: 'Campus EV Fleet', points: 245, streakDays: 2},
    {
      name: progress.riderName || 'You',
      cohort: 'Active Rider',
      points: progress.points,
      streakDays: progress.helmetStreakDays,
      isUser: true,
    },
  ];

  return peers
    .sort((a, b) => b.points - a.points)
    .map((entry, idx) => ({...entry, rank: idx + 1}));
}
