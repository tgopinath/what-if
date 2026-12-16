"use client";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Trophy } from "lucide-react";
import { progress } from "@/lib/progress";

type CapApp = { addListener: (e: string, cb: (d: { canGoBack: boolean }) => void) => Promise<{ remove: () => void }> | { remove: () => void }; exitApp: () => void };

/**
 * Native-app behaviour: Android back button walks the in-app history (and exits
 * from Home), the theme colour follows the in-app theme, and the page
 * scrolls to the top on every screen change like a native navigator.
 */
export function AppShell() {
  const router = useRouter();
  const path = usePathname();

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [path]);

  useEffect(() => {
    const app = (window as unknown as { Capacitor?: { Plugins?: { App?: CapApp } } }).Capacitor?.Plugins?.App;
    if (!app) return;
    let handle: { remove: () => void } | undefined;
    Promise.resolve(
      app.addListener("backButton", () => {
        if (window.location.pathname === "/" || window.history.length <= 1) app.exitApp();
        else router.back();
      }),
    ).then((h) => (handle = h));
    return () => handle?.remove();
  }, [router]);

  // Goals and achievements: a short toast when one is earned
  const [earned, setEarned] = useState<string | null>(null);
  useEffect(() => progress.onEarned((a) => {
    setEarned(a.map((x) => x.title).join(", "));
    window.setTimeout(() => setEarned(null), 3200);
  }), []);

  return earned ? (
    <div role="status" className="fixed bottom-20 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full bg-ink px-4 py-2 text-[13px] text-bg shadow-lg md:bottom-8">
      <Trophy size={14} /> Achievement: {earned}
    </div>
  ) : null;
}
