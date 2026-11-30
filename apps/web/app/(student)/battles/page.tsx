"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import { PlayCatalog } from "@/components/play/play-catalog";
const BattleLobby = dynamic(() => import("@/components/battle/battle-lobby"));
function PlayEntry() {
 const params = useSearchParams();
 return params.has("offering") || params.has("friend") ? <BattleLobby /> : <PlayCatalog />;
}
export default function PlayPage() {
 return <Suspense fallback={<p className="text-sm text-ink-muted">Loading Play…</p>}><PlayEntry /></Suspense>;
}
