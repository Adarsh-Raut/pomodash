import { cn } from "@/lib/utils";

export function PageContainer({
  title,
  description,
  size = "lg",
  children,
}: {
  title: string;
  description?: string;
  size?: "md" | "lg";
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "mx-auto w-full px-4 py-8 sm:px-8",
        size === "md" ? "max-w-2xl" : "max-w-4xl",
      )}
    >
      <header className="mb-8">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      </header>
      {children}
    </div>
  );
}
