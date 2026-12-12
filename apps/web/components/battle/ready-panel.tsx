"use client";

import { CheckCircle2 } from "lucide-react";
import type { Battle } from "@scholau/api";
import { useReadyBattle } from "@scholau/api/react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LiveRegion } from "@/components/ui/misc";
import { InlineError } from "@/components/ui/states";
import { CountdownBar } from "./countdown";
import { useRefetchWhenDue } from "./hooks";
import { BattleRulesList } from "./rules-card";
export function ReadyPanel({ battle, refetch }: { battle: Battle; refetch: () => unknown }) {
  const ready = useReadyBattle();
  const remaining = useRefetchWhenDue(battle.ready_deadline, refetch);
  const opponent = battle.participants.find((p) => !p.is_me);
  const iAmReady = Boolean(battle.me?.ready);
  const opponentReady = Boolean(opponent?.ready);
  return (
    <Card className="rounded-2xl border-brand-primary/20 shadow-none">
      <CardHeader className="gap-2 rounded-t-2xl bg-surface-tint pb-4 sm:pb-4">
        <CardTitle as="h2" className="break-words">{opponent ? "Ready to play?" : "Opponent found"}</CardTitle>
        <CardDescription>{battle.courses?.map((c) => c.code).join(" + ") ?? battle.course?.code} · {battle.round_count} questions</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 pt-4 sm:pt-4">
        <CountdownBar remainingMs={remaining} totalMs={Math.max(30_000, remaining)} label="Time left to get ready" warnBelowMs={3000} />
        <p className="text-sm text-ink-muted">Both players need to be ready before time runs out.</p>
        <Button
          size="lg"
          className="min-h-12 text-base"
          onClick={() => ready.mutate({ battleId: battle.battle_id })}
          loading={ready.isPending}
          disabled={iAmReady}
          block
        >
          {iAmReady ? (
            <>
              <CheckCircle2 className="size-5" aria-hidden /> You&apos;re ready
            </>
          ) : (
            "I'm ready"
          )}
        </Button>
        <InlineError error={ready.error} />
        <LiveRegion>
          {iAmReady ? (opponentReady ? "Both players are ready." : "You're ready. Waiting for your opponent.") : ""}
        </LiveRegion>
        <details className="battle-rules-details rounded-control border border-line px-3 py-2">
          <summary className="cursor-pointer text-sm font-semibold text-ink">Battle rules</summary>
          <div className="pt-3">
            <BattleRulesList />
          </div>
        </details>
      </CardContent>
    </Card>
  );
}