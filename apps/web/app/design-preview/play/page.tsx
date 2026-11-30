import { notFound } from "next/navigation";
import { PlayPreview } from "@/components/play/play-preview";
export default async function PlayPreviewPage({ searchParams }: { searchParams: Promise<{ game?: string }> }) {
  if (process.env.NODE_ENV !== "development") notFound();
  const { game } = await searchParams;
  return <PlayPreview game={game === "arrows" || game === "pairs" ? game : undefined} />;
}
