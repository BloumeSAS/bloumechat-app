import React, { useEffect, useState } from "react";
import Head from "next/head";
import {
  detectLang,
  getDict,
  resolveLang,
  type SupportedLang,
} from "../lib/i18n";
import { applyAccentColor } from "../lib/color";
import { applyDesktopTheme, sanitizeDesktopTheme } from "../lib/desktop-theme";

type Phase = "starting" | "downloading" | "installing" | "error";

interface SplashState {
  phase: Phase;
  version?: string;
  currentVersion: string;
  percent?: number;
}

const fill = (text: string, vars: Record<string, string | number>) =>
  Object.entries(vars).reduce(
    (acc, [k, v]) => acc.replace(`{{${k}}}`, String(v)),
    text,
  );

/** Launch window: logo + status. Follows the account theme, accent color and language like the other desktop pages. */
export default function SplashPage() {
  const [lang, setLang] = useState<SupportedLang>(() => detectLang());
  const [state, setState] = useState<SplashState>({
    phase: "starting",
    currentVersion: "",
  });
  const d = getDict(lang).splash;

  useEffect(() => {
    window.ipc
      ?.getAccountLanguage?.()
      .then((l: string | null) => setLang(resolveLang(l)))
      .catch(() => {
        /* keep OS-detected lang */
      });
    window.ipc
      ?.getAccountTheme?.()
      .then((theme: unknown) => applyDesktopTheme(sanitizeDesktopTheme(theme)))
      .catch(() => {
        /* default palette */
      });
    window.ipc
      ?.getAccountAccentColor?.()
      .then((c: string | null) => applyAccentColor(c))
      .catch(() => {
        /* default accent */
      });

    window.ipc
      ?.getSplashState?.()
      .then((s: unknown) => s && setState(s as SplashState))
      .catch(() => {
        /* keep initial state */
      });
    return window.ipc?.onSplashState?.((s: unknown) =>
      setState(s as SplashState),
    );
  }, []);

  const percent = Math.max(0, Math.min(100, state.percent ?? 0));
  const title =
    state.phase === "downloading"
      ? d.downloadingTitle
      : state.phase === "installing"
        ? d.installingTitle
        : state.phase === "error"
          ? d.errorTitle
          : d.title;

  return (
    <div
      className="flex flex-col h-screen items-center justify-center gap-4 px-8 text-center bg-background text-foreground font-sans overflow-hidden select-none"
      style={{ WebkitAppRegion: "drag" } as React.CSSProperties}
    >
      <Head>
        <title>{d.title}</title>
      </Head>

      <img
        src="/images/logo.png"
        alt=""
        className="h-20 w-20 object-contain"
        draggable={false}
      />
      <p className="text-base font-semibold">{title}</p>

      {state.phase === "starting" && (
        <>
          <div className="flex gap-1.5" aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse"
                style={{ animationDelay: `${i * 200}ms` }}
              />
            ))}
          </div>
          <p className="text-xs text-foreground/50">{d.starting}</p>
        </>
      )}

      {state.phase === "downloading" && (
        <>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-foreground/10">
            <div
              className="h-full rounded-full bg-primary transition-all duration-300"
              style={{ width: `${percent}%` }}
            />
          </div>
          <p className="text-xs text-foreground/60">
            {fill(d.downloadingDetail, { percent })}
          </p>
          {state.version && (
            <p className="text-xs text-foreground/40">
              {fill(d.versions, {
                from: state.currentVersion,
                to: state.version,
              })}
            </p>
          )}
        </>
      )}

      {state.phase === "installing" && (
        <>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-foreground/10">
            <div className="h-full w-2/5 rounded-full bg-primary animate-pulse" />
          </div>
          <p className="text-xs text-foreground/60">{d.installingHint}</p>
        </>
      )}

      {state.phase === "error" && (
        <>
          <p className="text-xs text-foreground/60">{d.errorHint}</p>
          <div
            className="flex gap-2"
            style={{ WebkitAppRegion: "no-drag" } as React.CSSProperties}
          >
            <button
              onClick={() => window.ipc?.splashAction("continue")}
              className="px-4 py-1.5 rounded-full text-xs font-bold text-foreground/60 hover:text-foreground border border-foreground/20 transition-all"
            >
              {d.continue}
            </button>
            <button
              onClick={() => window.ipc?.splashAction("retry")}
              className="px-4 py-1.5 rounded-full text-xs font-bold bg-primary text-white hover:bg-primary/90 transition-all"
            >
              {d.retry}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
