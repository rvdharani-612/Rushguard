import {ShieldCheck, Award, Flame, Route, RotateCcw} from 'lucide-react';
import type {TripStats, UserProgress} from '../types';
import {buildBadges, buildLeaderboard, calculateTripScore} from '../lib/safetyEngine';

interface RewardsDashboardProps {
  progress: UserProgress;
  tripStats?: TripStats;
  onStartRide: () => void;
  onResetDemo: () => void;
}

export function RewardsDashboard({
  progress,
  tripStats,
  onStartRide,
  onResetDemo,
}: RewardsDashboardProps) {
  const badges = buildBadges(progress);
  const leaderboard = buildLeaderboard(progress);
  const unlockedCount = badges.filter((b) => b.unlocked).length;
  const liveAnalysis = tripStats ? calculateTripScore(tripStats) : null;
  const weeklyHabitTip = tripStats
    ? tripStats.wrongSideEvents > 0
      ? `This week: avoid wrong-side shortcuts (${tripStats.wrongSideEvents} flagged this ride) by using the next legal turn.`
      : !tripStats.helmetOn && tripStats.maxSpeed > 30
        ? 'This week: keep short No-Helmet hops strictly under 30 km/h—or store a light helmet near the door.'
        : tripStats.weaves >= 2
          ? 'This week: hold one lane per block to reduce lane-weave triggers and ride calmer in traffic.'
          : tripStats.hardBrakes >= 2
            ? 'This week: scan 3 seconds ahead before junctions to swap hard brakes for smooth engine braking.'
            : liveAnalysis?.habitTip
    : null;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Header row */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-100">
            Rewards &amp; Analyst
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Live Safe Rider score, points, streaks, badges, and weekly habit insights.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onResetDemo}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-300 hover:text-white border border-slate-800 hover:border-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset progress
          </button>
          <button
            type="button"
            onClick={onStartRide}
            className="px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            New ride check
          </button>
        </div>
      </div>

      {/* Live Trip Score & Weekly Habit Tip */}
      {liveAnalysis && (
        <div className="rounded-2xl bg-[#111923] border border-slate-800 p-5 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="flex items-center gap-6 shrink-0">
            <div>
              <p className="text-xs text-slate-400">Live Trip Score</p>
              <p
                className={`text-3xl font-mono font-semibold tabular-nums mt-0.5 ${
                  liveAnalysis.score >= 80
                    ? 'text-emerald-300'
                    : liveAnalysis.score >= 55
                      ? 'text-amber-300'
                      : 'text-red-400'
                }`}
              >
                {liveAnalysis.score}
                <span className="text-sm font-normal text-slate-500"> / 100</span>
              </p>
            </div>
            <div className="h-10 w-px bg-slate-800" aria-hidden="true" />
            <div>
              <p className="text-xs text-slate-400">Current Trip</p>
              <p
                className={`text-2xl font-mono font-semibold tabular-nums mt-0.5 ${
                  liveAnalysis.pointsPaused ? 'text-amber-300' : 'text-emerald-300'
                }`}
              >
                {liveAnalysis.pointsPaused ? 'Paused' : `+${liveAnalysis.pointsEarned} pts`}
              </p>
            </div>
          </div>

          <div className="md:max-w-lg md:text-right">
            <p className="text-xs font-medium text-emerald-400 mb-1">Weekly Habit Tip</p>
            <p className="text-sm text-slate-200 leading-relaxed">{weeklyHabitTip}</p>
          </div>
        </div>
      )}

      {/* KPI Strip (clean hairline grid, no nested card soup) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 rounded-2xl bg-[#111923] border border-slate-800 divide-y lg:divide-y-0 lg:divide-x divide-slate-800">
        <div className="p-5">
          <p className="text-xs text-slate-400 flex items-center gap-1.5">
            <Award className="w-3.5 h-3.5 text-emerald-400" />
            Safe Rider Points
          </p>
          <p className="mt-2 text-3xl font-mono font-semibold text-slate-100 tabular-nums">
            {progress.points}
          </p>
          <p className="text-xs text-slate-500 mt-1">Paused on No-Helmet rides</p>
        </div>

        <div className="p-5">
          <p className="text-xs text-slate-400 flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5 text-amber-400" />
            Helmet Streak
          </p>
          <p className="mt-2 text-3xl font-mono font-semibold text-slate-100 tabular-nums">
            {progress.helmetStreakDays} <span className="text-base font-normal text-slate-400">days</span>
          </p>
          <p className="text-xs text-slate-500 mt-1">7 days unlocks streak badge</p>
        </div>

        <div className="p-5">
          <p className="text-xs text-slate-400 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            Zero Wrong-Way
          </p>
          <p className="mt-2 text-3xl font-mono font-semibold text-slate-100 tabular-nums">
            {progress.zeroWrongWayTrips}
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            of {progress.totalTrips} logged trips
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs text-slate-400 flex items-center gap-1.5">
            <Route className="w-3.5 h-3.5 text-slate-300" />
            Badges Unlocked
          </p>
          <p className="mt-2 text-3xl font-mono font-semibold text-slate-100 tabular-nums">
            {unlockedCount} <span className="text-base font-normal text-slate-400">/ {badges.length}</span>
          </p>
          <p className="text-xs text-slate-500 mt-1">Complete habits to unlock</p>
        </div>
      </div>

      {/* Main 2-column layout: Badges + Leaderboard */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Badges */}
        <section className="lg:col-span-5 rounded-2xl bg-[#111923] border border-slate-800 divide-y divide-slate-800/80">
          <div className="px-5 py-4">
            <h2 className="text-base font-semibold text-slate-100">Rider Badges</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Earned through calm, compliant commuting habits
            </p>
          </div>
          {badges.map((badge) => {
            const pct = Math.round((badge.progress / badge.target) * 100);
            return (
              <div key={badge.id} className="px-5 py-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-100">{badge.title}</h3>
                    <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                      {badge.description}
                    </p>
                  </div>
                  <span
                    className={`text-xs font-medium shrink-0 tabular-nums ${
                      badge.unlocked ? 'text-emerald-400' : 'text-slate-500'
                    }`}
                  >
                    {badge.unlocked ? 'Unlocked' : badge.progressLabel}
                  </span>
                </div>
                <div className="mt-3 h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      badge.unlocked ? 'bg-emerald-500' : 'bg-amber-400/75'
                    }`}
                    style={{width: `${Math.min(100, pct)}%`}}
                  />
                </div>
              </div>
            );
          })}
        </section>

        {/* Campus / Fleet Leaderboard */}
        <section className="lg:col-span-7 rounded-2xl bg-[#111923] border border-slate-800 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-800/80 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-100">Campus & Fleet Leaderboard</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Demo weekly standings updated with your local points
              </p>
            </div>
            <span className="text-xs text-slate-500">Sample fleet data</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800/80 text-xs text-slate-400 font-medium">
                  <th className="py-3 pl-5 pr-3 w-12">Rank</th>
                  <th className="py-3 px-3">Rider</th>
                  <th className="py-3 px-3 hidden sm:table-cell">Group</th>
                  <th className="py-3 px-3 text-right">Streak</th>
                  <th className="py-3 pl-3 pr-5 text-right">Points</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-sm">
                {leaderboard.map((row) => (
                  <tr
                    key={`${row.name}-${row.isUser ? 'me' : 'peer'}`}
                    className={
                      row.isUser
                        ? 'bg-emerald-500/10 text-slate-100'
                        : 'hover:bg-slate-800/40 text-slate-300'
                    }
                  >
                    <td className="py-3 pl-5 pr-3 font-mono tabular-nums text-slate-400">
                      #{row.rank}
                    </td>
                    <td className="py-3 px-3 font-medium">
                      <span className={row.isUser ? 'text-emerald-300 font-semibold' : 'text-slate-100'}>
                        {row.name}
                      </span>
                      {row.isUser && (
                        <span className="ml-2 text-xs text-emerald-400/90">You</span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-400 hidden sm:table-cell">
                      {row.cohort}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-xs text-slate-300">
                      {row.streakDays}d
                    </td>
                    <td className="py-3 pl-3 pr-5 text-right font-mono tabular-nums font-semibold text-slate-100">
                      {row.points}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Recent Trip History */}
      <section className="rounded-2xl bg-[#111923] border border-slate-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800/80">
          <h2 className="text-base font-semibold text-slate-100">Recent Trips</h2>
        </div>

        {progress.recentTrips.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <p className="text-sm text-slate-300">No trips recorded yet in this session.</p>
            <p className="text-xs text-slate-500 mt-1 mb-4">
              Start a simulated ride and click End Trip to log your score and habit tip here.
            </p>
            <button
              type="button"
              onClick={onStartRide}
              className="px-4 py-2 text-xs font-semibold text-slate-950 bg-slate-100 hover:bg-white rounded-lg transition-colors cursor-pointer"
            >
              Start first ride
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-800/70">
            {progress.recentTrips.map((trip) => {
              const dt = new Date(trip.dateIso);
              const dateText = dt.toLocaleString(undefined, {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              });
              return (
                <div
                  key={trip.id}
                  className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-400">
                      <span className="text-slate-200 font-medium">{dateText}</span>
                      <span aria-hidden="true">·</span>
                      <span className={trip.helmetOn ? 'text-emerald-400' : 'text-amber-300'}>
                        {trip.helmetOn ? 'Helmet verified' : 'No-Helmet Mode'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{trip.distanceKm} km</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">Max {trip.maxSpeed} km/h</span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1 truncate">{trip.habitTip}</p>
                  </div>
                  <div className="flex items-center gap-4 shrink-0 font-mono tabular-nums text-xs">
                    <span className="text-slate-200">Score {trip.score}/100</span>
                    <span className={trip.pointsPaused ? 'text-amber-300' : 'text-emerald-400'}>
                      {trip.pointsPaused ? '0 pts (paused)' : `+${trip.pointsEarned} pts`}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
