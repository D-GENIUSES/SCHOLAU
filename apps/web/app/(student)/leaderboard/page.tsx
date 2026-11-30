"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { isApiError, qk } from "@scholau/api";
import { useLeaderboard } from "@scholau/api/react";
import { formatDateTime } from "@scholau/core";
import { LeaderboardChrome } from "@/components/leaderboard/leaderboard-chrome";
import { LeaderboardList } from "@/components/leaderboard/leaderboard-list";
import { LeagueJourney } from "@/components/leaderboard/league-journey";
import { MyPositionCard } from "@/components/leaderboard/my-position-card";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, InlineError, LoadingState } from "@/components/ui/states";

export default function LeaderboardPage() {
  const board = useLeaderboard();
  const qc = useQueryClient();
  const pages = board.data?.pages ?? [];
  const first = pages[0];
  const league = first?.leagues.find(l => l.id === first.league_id);
  const seen = new Set<string>();
  const rows = pages.filter(p => p.league_id === first?.league_id).flatMap(p => p.rows).filter(row => { if (seen.has(row.user_id)) return false; seen.add(row.user_id); return true; });
  useEffect(() => {
    if (board.isFetchNextPageError && isApiError(board.error, "VALIDATION_FAILED")) {
      void qc.resetQueries({ queryKey: qk.leaderboard() });
    }
  }, [board.isFetchNextPageError, board.error, qc]);
  return <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
    <LeaderboardChrome/>
    {board.isPending ? <LoadingState variant="leaderboard" label="Finding your league…"/> : !first ? <ErrorState error={board.error} onRetry={() => void board.refetch()}/> : <>
      <LeagueJourney board={first}/>
      <section aria-label={`${league?.name ?? "Your league"} leaderboard`} className="flex flex-col gap-4">
        <div className="league-board-heading"><h2>Your competition</h2><p>Students in your league, ranked by lifetime XP.</p></div>
        <MyPositionCard me={first.me} scopeLabel={league?.name ?? "league"} variant="compact"/>
        {rows.length ? <LeaderboardList rows={rows} label={`${league?.name} league leaderboard`} updatedAt={`Updated ${formatDateTime(first.as_of)}`}/> : <EmptyState title="Your league starts here" description="Keep learning and earning XP. Visible students in this league will appear here."/>}
        {board.isFetchNextPageError ? <InlineError error={board.error}/> : null}
        {board.hasNextPage ? <Button variant="outline" className="self-center" loading={board.isFetchingNextPage} onClick={() => void board.fetchNextPage()}>Load more</Button> : null}
      </section>
    </>}
  </div>;
}
