import type { LeaderboardPage, League } from "@scholau/api";
import { formatNumber } from "@scholau/core";

export function LeagueBadge({ league, small = false }: { league: League; small?: boolean }) {
  return <span className={`league-badge league-${league.id}${small ? " league-badge-small" : ""}`} aria-hidden="true"><svg viewBox="0 0 64 72" fill="none"><path d="M32 3 58 14v23c0 15-16 26-26 32C22 63 6 52 6 37V14Z" fill="currentColor" stroke="currentColor" strokeWidth="3"/><path d="m32 16 5 12 13 1-10 9 3 14-11-7-11 7 3-14-10-9 13-1Z" fill="white" fillOpacity=".9"/><path d="M12 17 32 9l20 8" stroke="white" strokeOpacity=".45" strokeWidth="3"/></svg></span>;
}

export function LeagueJourney({ board }: { board: Pick<LeaderboardPage, "league_id" | "leagues" | "xp_total"> }) {
  const index = board.leagues.findIndex(l => l.id === board.league_id);
  const current = board.leagues[index];
  const next = board.leagues[index + 1];
  if (!current) return null;
  const progress = next ? Math.max(0, Math.min(100, (board.xp_total-current.min_xp)/(next.min_xp-current.min_xp)*100)) : 100;
  return <section className={`league-journey league-theme-${current.id}`} aria-label="Your league and progress">
    <div className="league-hero"><LeagueBadge league={current}/><div><p className="league-eyebrow">YOUR LEAGUE</p><h2>{current.name} League</h2><p>Every study session takes you further.</p></div></div>
    <div className="league-progress-copy"><strong>{formatNumber(board.xp_total)} XP</strong><span>{next ? `${formatNumber(Math.max(0,next.min_xp-board.xp_total))} XP to ${next.name}` : "Highest league reached"}</span></div>
    <div className="league-progress" role="progressbar" aria-label={next ? `Progress to ${next.name}` : "Highest league reached"} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)}><span style={{ width: `${progress}%` }}/></div>
    <ol className="league-path" aria-label="League requirements">{board.leagues.map((league, i) => <li key={league.id} aria-current={i===index ? "step" : undefined} className={i===index ? "league-current" : ""}><LeagueBadge league={league} small/><strong>{league.name}</strong><span>{formatNumber(league.min_xp)} XP</span><span className="sr-only">{i===index ? "Current league" : i<index ? "Completed" : "Upcoming"}</span></li>)}</ol>
    <p className="league-footnote">Lifetime XP · automatic promotion · no weekly resets</p>
  </section>;
}
