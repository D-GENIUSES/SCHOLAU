"use client";
import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ScholauApiProvider } from "@scholau/api/react";
import type { ScholauApi } from "@scholau/api";
import type { PuzzleGame } from "@scholau/core";
import { PuzzlePlayer } from "./puzzle-player";
import { PlayCatalog } from "./play-catalog";

/** Development-only fixture: the browser test intercepts every request. */
export function PlayPreview({ game, initialLevel }: { game?: PuzzleGame; initialLevel?: string }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false } } }));
  const [api] = useState(() => {
    async function request(action: string, args?: unknown) {
      const response = await fetch(`/__play-fixture/${action}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(args ?? {}) });
      if (!response.ok) throw new Error("Run through the Play browser test.");
      return response.json();
    }
    return { getHomeSummary: () => request("home"), getPuzzleLibrary: () => request("library"), savePuzzleRun: (args: unknown) => request("save", args), getMyProfile: async () => ({ id: "play-preview" }), getMyLiveBattle: async () => null } as unknown as ScholauApi;
  });
  return <QueryClientProvider client={client}><ScholauApiProvider api={api}><main className="mx-auto max-w-3xl p-4">{game ? <PuzzlePlayer game={game} userId="play-preview" initialLevel={initialLevel} /> : <PlayCatalog />}</main></ScholauApiProvider></QueryClientProvider>;
}
