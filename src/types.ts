export type AppView = 'helmet' | 'ride' | 'sentinel' | 'coach' | 'comms' | 'rewards';

export type AgentTab = 'sentinel' | 'coach' | 'comms' | 'rewards';

export type AlertMode = 'always' | 'conditional' | 'visual';

export type HelmetStatus = 'pending' | 'verified' | 'no_helmet';

export type Severity = 'ok' | 'caution' | 'warning' | 'critical';

export interface SentinelEvent {
  id: string;
  timestamp: string;
  severity: Severity;
  rule: string;
  detail: string;
  speed: number;
}

export type CoachScenario =
  | 'running_late'
  | 'weave'
  | 'hard_brake'
  | 'speeding'
  | 'no_helmet_speed'
  | 'wrong_side';

export type CoachSource = 'gemini' | 'cache' | 'local';

export interface SentinelStatus {
  severity: Severity;
  headline: string;
  detail: string;
  speedCap: number;
  activeRules: string[];
}

export interface CoachMessage {
  scenario: CoachScenario | 'idle';
  text: string;
  source: CoachSource;
  updatedAt: number;
}

export interface TripStats {
  startedAt: number;
  distanceKm: number;
  maxSpeed: number;
  hardBrakes: number;
  weaves: number;
  wrongSideEvents: number;
  overspeedEvents: number;
  lateMinutes: number;
  helmetOn: boolean;
}

export interface TripRecord {
  id: string;
  dateIso: string;
  helmetOn: boolean;
  score: number;
  pointsEarned: number;
  pointsPaused: boolean;
  distanceKm: number;
  maxSpeed: number;
  hardBrakes: number;
  weaves: number;
  wrongSideEvents: number;
  habitTip: string;
}

export type BadgeId =
  | 'short_trip_hero'
  | 'calm_commuter'
  | 'zero_wrong_way'
  | 'seven_day_streak';

export interface BadgeItem {
  id: BadgeId;
  title: string;
  description: string;
  unlocked: boolean;
  progress: number;
  target: number;
  progressLabel: string;
}

export interface UserProgress {
  points: number;
  helmetStreakDays: number;
  lastHelmetDate: string | null;
  totalTrips: number;
  zeroWrongWayTrips: number;
  calmCommuterTrips: number;
  shortTripHeroCompleted: boolean;
  unlockedBadges: BadgeId[];
  recentTrips: TripRecord[];
  contactName: string;
  contactPhone: string;
  riderName: string;
  alertMode: AlertMode;
}

export interface LeaderboardEntry {
  rank: number;
  name: string;
  cohort: string;
  points: number;
  streakDays: number;
  isUser?: boolean;
}

export interface RiderCoords {
  lat: number;
  lng: number;
  heading: number;
}
