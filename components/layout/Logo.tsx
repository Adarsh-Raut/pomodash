import Link from "next/link";

export function LogoMark({ size = 24 }: { size?: number }) {
  return (
    <span
      aria-hidden="true"
      className="inline-flex shrink-0 items-center justify-center rounded-[7px] bg-primary"
      style={{ width: size, height: size }}
    >
      <span
        className="rounded-full border-2 border-primary-content"
        style={{ width: size * 0.38, height: size * 0.38 }}
      />
    </span>
  );
}

export function Logo({ href = "/", className = "" }: { href?: string; className?: string }) {
  return (
    <Link
      href={href}
      className={`inline-flex min-h-11 items-center gap-2.5 text-[15px] font-semibold tracking-tight ${className}`}
    >
      <LogoMark />
      Pomodash
    </Link>
  );
}
