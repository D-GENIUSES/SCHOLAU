"use client";
import Link from "next/link";
import { ArrowUpRight, Copy, Swords, ChevronRight } from "lucide-react";
import { useProfile, useMyLiveBattle, usePuzzleLibrary } from "@scholau/api/react";
import { LiveResumeCard } from "@/components/battle/live-resume-card";
import "./play.css";

export function PlayCatalog() {
  const profile = useProfile();
  return <PlayCatalogContent userId={profile.data?.id ?? ""} />;
}
function PlayCatalogContent({ userId }: { userId: string }) {
  const library = usePuzzleLibrary(userId);
  const live = useMyLiveBattle();
  return <div className="play-hub">
    <header><h1>Play</h1><p className="text-sm text-ink-muted">A little challenge. A fresh mind.</p></header>
    {live.data && <LiveResumeCard live={live.data} />}
    <div className="play-catalog">
      {([{ game: "arrows", name: "Arrows", copy: "Clear the way, one arrow at a time.", Icon: ArrowUpRight }, { game: "pairs", name: "Pairs", copy: "Six pairs. How many can you remember?", Icon: Copy }] as const).map(({ game, name, copy, Icon }) => {
        const levels = library.data?.levels.filter(l => l.game === game) ?? [];
        if (library.isSuccess && !levels.length) return null;
        const completed = levels.filter(l => library.data?.progress.some(r => r.level_id === l.id)).length;
        return <Link key={game} href={`/play/${game}`} prefetch={false} className="play-game-card"><span className="play-game-icon"><Icon size={24} /></span><strong>{name}</strong><span>{copy}</span><small>{levels.length ? `${completed}/${levels.length} levels · Solo` : "Quick puzzle · Solo"}</small></Link>;
      })}
      <Link href="/battles/lobby" prefetch={false} className="play-game-card play-battle-card"><span className="play-game-icon"><Swords size={24} /></span><strong>Battles</strong><span>Challenge a classmate. Put your knowledge to work.</span><small>Course quizzes · 1v1</small></Link>
    </div>
    {library.data?.runs.filter(r => !r.completed && r.moves.length > 0 && library.data.levels.some(l => l.id === r.level_id)).sort((a, b) => (b.updated_at ?? "").localeCompare(a.updated_at ?? "")).slice(0, 1).map(run => {
      const level = library.data.levels.find(l => l.id === run.level_id)!;
      return <Link key={run.id} href={`/play/${level.game}?level=${level.id}`} prefetch={false} className="play-quiet-link">Continue {level.game === "arrows" ? "Arrows" : "Pairs"} · Level {level.ordinal}<ChevronRight size={16} /></Link>;
    })}
    {library.isError && <p className="text-xs text-ink-muted">Puzzles are temporarily unavailable. Battles are still available. <button className="underline" onClick={() => void library.refetch()}>Retry</button></p>}
    <Link href="/leaderboard" className="play-quiet-link">Leaderboard <ChevronRight size={16} /></Link>
    <Link href="/social" className="play-quiet-link">Friends <ChevronRight size={16} /></Link>
  </div>;
}
