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
          <p className="px-3 pt-3 text-[11px] leading-snug text-ink-3">Every number has a model behind it. Tap any figure to see how it was calculated.</p>
        </div>
      </aside>
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 flex justify-around border-t border-line bg-surface/95 px-1 py-1.5 backdrop-blur md:hidden">
        {ITEMS.filter((i) => i.href !== "/profile").map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} className={clsx("flex flex-col items-center gap-0.5 rounded-md px-2 py-1 text-[10px]", active(href) ? "text-accent" : "text-ink-3")}>
            <Icon size={19} strokeWidth={1.8} />
            {label.split(" ")[0]}
          </Link>
        ))}
      </nav>
    </>
  );
}
