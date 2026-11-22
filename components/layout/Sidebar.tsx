"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { BarChart3, LogOut, Menu, Settings, Timer, Trophy, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Logo } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";
import { DailyGoal } from "./DailyGoal";

const NAV = [
  { href: "/dashboard", label: "Timer", Icon: Timer },
  { href: "/stats", label: "Stats", Icon: BarChart3 },
  { href: "/leaderboard", label: "Leaderboard", Icon: Trophy },
  { href: "/settings", label: "Settings", Icon: Settings },
] as const;

interface SidebarProps {
  user: { name?: string | null; email?: string | null; image?: string | null };
  goal: { done: number; goal: number };
}

function Avatar({ user }: { user: SidebarProps["user"] }) {
  return (
    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-neutral text-xs font-semibold text-neutral-content">
      {user.image ? (
        <Image
          src={user.image}
          alt=""
          width={32}
          height={32}
          sizes="32px"
          className="h-full w-full object-cover"
        />
      ) : (
        (user.name?.[0] ?? "U").toUpperCase()
      )}
    </span>
  );
}

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className="flex flex-col gap-0.5">
      {NAV.map(({ href, label, Icon }) => {
        const active = pathname === href;
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-h-11 items-center gap-2.5 rounded-lg px-2.5 text-sm font-medium transition-colors",
              active
                ? "bg-neutral text-neutral-content"
                : "text-muted hover:bg-base-300/50 hover:text-base-content",
            )}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

export function Sidebar({ user, goal }: SidebarProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-58 shrink-0 flex-col gap-6 overflow-y-auto border-r border-base-300 bg-side px-3 py-5 lg:flex">
        <div className="px-2">
          <Logo href="/dashboard" />
        </div>
        <NavLinks />
        <div className="mt-auto flex flex-col gap-3">
          <DailyGoal done={goal.done} goal={goal.goal} />
          <div className="flex items-center gap-2 rounded-xl px-1">
            <Avatar user={user} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-medium">{user.name ?? "You"}</p>
              <p className="truncate text-xs text-muted">{user.email}</p>
            </div>
            <ThemeToggle />
          </div>
          <button
            type="button"
            onClick={() => signOut({ callbackUrl: "/" })}
            className="flex min-h-11 items-center gap-2.5 rounded-lg px-2.5 text-sm font-medium text-muted transition-colors hover:bg-base-300/50 hover:text-base-content"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Mobile / tablet top bar */}
      <header className="sticky top-0 z-40 border-b border-base-300 bg-side lg:hidden">
        <div className="flex h-14 items-center justify-between px-4">
          <Logo href="/dashboard" />
          <div className="flex items-center gap-1">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              aria-controls="mobile-menu"
              aria-label={open ? "Close menu" : "Open menu"}
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-muted hover:bg-base-300/60 hover:text-base-content"
            >
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
        {open && (
          <div id="mobile-menu" className="flex flex-col gap-4 border-t border-base-300 px-3 py-3">
            <NavLinks onNavigate={() => setOpen(false)} />
            <DailyGoal done={goal.done} goal={goal.goal} />
            <div className="flex items-center gap-2 px-1">
              <Avatar user={user} />
              <div className="min-w-0">
                <p className="truncate text-[13px] font-medium">{user.name ?? "You"}</p>
                <p className="truncate text-xs text-muted">{user.email}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => signOut({ callbackUrl: "/" })}
              className="flex min-h-11 items-center gap-2.5 rounded-lg px-2.5 text-sm font-medium text-muted hover:bg-base-300/50 hover:text-base-content"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign out
            </button>
          </div>
        )}
      </header>
    </>
  );
}
