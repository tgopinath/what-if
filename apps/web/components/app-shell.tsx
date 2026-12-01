"use client";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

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

  return null;
}
