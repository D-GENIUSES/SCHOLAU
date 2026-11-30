import { LockKeyhole } from "lucide-react";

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

  return <section className={`league-journey league-reference league-theme-${current.id}`} aria-label="Your league and progress">

    <ol className="league-badge-track" aria-label="League requirements">{board.leagues.map((league, i) => <li key={league.id} aria-current={i === index ? "step" : undefined} className={i === index ? "league-track-current" : i > index ? "league-track-locked" : "league-track-complete"}>

      {i > index ? <span className="league-locked-badge"><LockKeyhole aria-hidden="true" /></span> : <LeagueBadge league={league} />}

      <span className="sr-only">{league.name}: {formatNumber(league.min_xp)} XP{ i === index ? ", current league" : i > index ? ", locked" : ", completed"}</span>

    </li>)}</ol>

    <h2>{current.name}</h2>

    <p className="league-promotion-copy">{next ? `${formatNumber(Math.max(0, next.min_xp - board.xp_total))} XP to advance to ${next.name}` : "You’ve reached the highest league"}</p>

    <p className="league-reference-note">Lifetime XP · automatic promotion</p>

  </section>;

}

