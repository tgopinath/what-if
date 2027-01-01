"use client";
import clsx from "clsx";
import { Compass, FlaskConical, GitBranch, Home, Library, Settings2, Sparkles, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/explore", label: "Explore", icon: Compass },
  { href: "/lab", label: "Simulation Lab", icon: FlaskConical },
  { href: "/futures", label: "Parallel Futures", icon: GitBranch },
  { href: "/my", label: "My Simulations", icon: Library },
  { href: "/discover", label: "Discover", icon: Sparkles },
  { href: "/profile", label: "Profile", icon: UserRound },
];

const TABS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/explore", label: "Explore", icon: Compass },
  { href: "/lab", label: "Lab", icon: FlaskConical },
  { href: "/futures", label: "Futures", icon: GitBranch },
  { href: "/my", label: "Saved", icon: Library },
];

export function Nav() {
  const path = usePathname();
  const active = (h: string) => (h === "/" ? path === "/" : path.startsWith(h));
  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[232px] flex-col border-r border-line bg-surface px-3 py-5 md:flex">
        <Link href="/" className="mb-8 flex items-baseline gap-1 px-3">
          <span className="font-display text-[28px] italic leading-none text-ink">What if</span>
          <span className="font-display text-[28px] leading-none text-accent">?</span>
        </Link>
        <nav className="flex flex-col gap-0.5" aria-label="Main">
          {ITEMS.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} aria-current={active(href) ? "page" : undefined}
              className={clsx("flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors", active(href) ? "bg-accent-soft font-medium text-ink" : "text-ink-2 hover:bg-surface-2 hover:text-ink")}>
              <Icon size={17} strokeWidth={1.8} />
              {label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto">
          <Link href="/admin" className={clsx("flex items-center gap-3 rounded-lg px-3 py-2 text-sm", active("/admin") ? "bg-accent-soft text-ink" : "text-ink-3 hover:text-ink")}>
            <Settings2 size={17} strokeWidth={1.8} /> Model registry
          </Link>
          <span data-lang-slot="" className="flex px-1 pt-2" />
          <p className="px-3 pt-3 text-[11px] leading-snug text-ink-3">Every number has a model behind it. Tap any figure to see how it was calculated.</p>
        </div>
      </aside>
      {/* Phone: native-style top app bar + bottom tab bar, both clear of system bars. */}
      <header className="app-topbar sticky top-0 z-30 flex items-center justify-between border-b border-line bg-bg/90 px-4 backdrop-blur md:hidden">
        <Link href="/" className="flex items-baseline gap-0.5 py-3" aria-label="What if? — Home">
          <span className="font-display text-[24px] italic leading-none text-ink">What if</span>
          <span className="font-display text-[24px] leading-none text-accent">?</span>
        </Link>
        <div className="flex items-center gap-1">
          <span data-lang-slot="" className="flex shrink-0" />
          <Link href="/discover" aria-label="Discover" className={clsx("grid size-11 place-items-center rounded-full", active("/discover") ? "bg-accent-soft text-ink" : "text-ink-2")}><Sparkles size={20} strokeWidth={1.8} /></Link>
          <Link href="/profile" aria-label="Profile" className={clsx("grid size-11 place-items-center rounded-full", active("/profile") ? "bg-accent-soft text-ink" : "text-ink-2")}><UserRound size={20} strokeWidth={1.8} /></Link>
        </div>
      </header>
      <nav aria-label="Main" className="app-tabbar fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-surface/95 backdrop-blur md:hidden">
        {TABS.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} aria-current={active(href) ? "page" : undefined} className={clsx("flex min-h-[56px] flex-col items-center justify-center gap-1 text-[11px] font-medium", active(href) ? "text-ink" : "text-ink-3")}>
            <span className={clsx("grid h-7 w-14 place-items-center rounded-full transition-colors", active(href) && "bg-accent-soft text-accent")}><Icon size={20} strokeWidth={1.9} /></span>
            {label}
          </Link>
        ))}
      </nav>
    </>
  );
}
