import { notFound } from "next/navigation";
import { PlayPreview } from "@/components/play/play-preview";
export default async function PlayPreviewPage({ searchParams }: { searchParams: Promise<{ game?: string; level?: string }> }) {
  if (process.env.NODE_ENV !== "development") notFound();
  const { game, level } = await searchParams;
  return <PlayPreview initialLevel={level} game={game === "arrows" || game === "pairs" ? game : undefined} />;
}
