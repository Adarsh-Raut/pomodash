import Link from "next/link";
import { HOURGLASS_PATH, BRAND } from "@/lib/brand";

/** The hourglass mark. Takes the theme's primary blue, so it works in light and dark. */
export function LogoMark({ size = 24 }: { size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      aria-hidden="true"
      className="shrink-0 text-primary"
    >
      <path
        d={HOURGLASS_PATH}
        stroke="currentColor"
        strokeWidth={BRAND.strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Logo({ href = "/", className = "" }: { href?: string; className?: string }) {
  return (
    <Link
      href={href}
      className={`inline-flex min-h-11 items-center gap-2.5 text-[15px] font-semibold tracking-tight ${className}`}
    >
      <LogoMark size={26} />
      Pomodash
    </Link>
  );
}
