import { Skeleton } from "@/components/ui/Skeleton";

export default function DashboardLoading() {
  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col xl:flex-row" role="status" aria-label="Loading timer">
      <div className="flex flex-1 flex-col items-center justify-center gap-7 px-4 py-10">
        <Skeleton className="h-12 w-72 rounded-xl" />
        <Skeleton className="h-72 w-72 rounded-full sm:h-80 sm:w-80" />
        <Skeleton className="h-13 w-52 rounded-xl" />
      </div>
      <div className="flex w-full flex-col gap-8 border-t border-base-300 p-6 xl:w-80 xl:border-l xl:border-t-0">
        <div className="space-y-3">
          <Skeleton className="h-4 w-20" />
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-11 w-full rounded-lg" />
          ))}
        </div>
        <Skeleton className="h-24 w-full rounded-lg" />
      </div>
    </div>
  );
}
