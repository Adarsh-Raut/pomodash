import { Skeleton } from "@/components/ui/Skeleton";

export default function LeaderboardLoading() {
  return (
    <div className="mx-auto w-full max-w-2xl space-y-4 px-4 py-8 sm:px-8" role="status" aria-label="Loading leaderboard">
      <Skeleton className="h-8 w-44" />
      <div className="space-y-2">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <Skeleton key={i} className="h-14 w-full rounded-xl" />
        ))}
      </div>
    </div>
  );
}
