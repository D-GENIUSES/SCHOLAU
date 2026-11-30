import { Skeleton } from "@/components/ui/misc";
import { LoadingState } from "@/components/ui/states";
export default function Loading() { return <div className="mx-auto w-full max-w-3xl space-y-5"><Skeleton className="h-12 w-64"/><Skeleton className="h-80 w-full rounded-2xl"/><LoadingState variant="leaderboard"/></div>; }
