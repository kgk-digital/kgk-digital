"use client";

import Script from "next/script";
import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { env } from "@/lib/env";

// Cloudflare Turnstile widget (card #119): proves the visitor is not a bot,
// mostly without a puzzle. Draws nothing when no site key is set (local
// development); the server then does not check either.

type TurnstileApi = {
  render(container: HTMLElement, options: Record<string, unknown>): string;
  reset(widgetId: string): void;
  remove(widgetId: string): void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

export type TurnstileHandle = {
  // A token works only once: ask for a new one after every sending.
  reset(): void;
};

export function Turnstile({
  locale,
  onToken,
  ref,
}: {
  locale: string;
  onToken: (token: string) => void;
  ref?: Ref<TurnstileHandle>;
}) {
  const siteKey = env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const container = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);
  const [loaded, setLoaded] = useState(() => typeof window !== "undefined" && Boolean(window.turnstile));
  const tokenHandler = useRef(onToken);
  useEffect(() => {
    tokenHandler.current = onToken;
  });

  useEffect(() => {
    if (!siteKey || !loaded || !container.current || !window.turnstile) return;
    const api = window.turnstile;
    widgetId.current = api.render(container.current, {
      sitekey: siteKey,
      language: locale,
      callback: (token: string) => tokenHandler.current(token),
      "expired-callback": () => tokenHandler.current(""),
      "error-callback": () => tokenHandler.current(""),
    });
    return () => {
      if (widgetId.current) api.remove(widgetId.current);
      widgetId.current = null;
    };
  }, [siteKey, loaded, locale]);

  const reset = useCallback(() => {
    tokenHandler.current("");
    if (widgetId.current) window.turnstile?.reset(widgetId.current);
  }, []);
  useImperativeHandle(ref, () => ({ reset }), [reset]);

  if (!siteKey) return null;
  return (
    <>
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        strategy="afterInteractive"
        onReady={() => setLoaded(true)}
      />
      <div ref={container} className="min-h-[65px]" />
    </>
  );
}
