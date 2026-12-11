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

/**
 * Frameless confirm modal shown before handing a link off to the system
 * browser — replaces the native `dialog.showMessageBox` previously used in
 * main/services/external-link.ts, styled the same way as the screen-share
 * picker (screen-picker.tsx) instead of a plain OS message box.
 */
export default function ExternalLinkConfirmPage() {
  const [lang, setLang] = useState<SupportedLang>(() => detectLang());
  const [url, setUrl] = useState("");
  /** undefined = still scanning, null = scan unavailable. */
  const [scan, setScan] = useState<
    { verdict: string; reasons: string[]; host: string } | null | undefined
  >(undefined);

  const d = getDict(lang).externalLink;

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const target = params.get("url") || "";
    setUrl(target);

    // Reputation scan (VirusTotal + AI) — the dialog is usable while it runs.
    if (target && window.ipc?.scanExternalLink) {
      window.ipc
        .scanExternalLink(target)
        .then((result) => setScan(result))
        .catch(() => setScan(null));
    } else {
      setScan(null);
    }

    if (window.ipc?.getAccountLanguage) {
      window.ipc
        .getAccountLanguage()
        .then((accountLang: string | null) => {
          setLang(resolveLang(accountLang));
        })
        .catch(() => {
          /* keep OS-detected lang */
        });
    }

    // Stored theme first (custom presets included); the accent color is layered on top of it.

    window.ipc
      ?.getAccountTheme?.()

      .then((theme: unknown) => applyDesktopTheme(sanitizeDesktopTheme(theme)))

      .catch(() => {
        /* keep default palette */
      });

    if (window.ipc?.getAccountAccentColor) {
      window.ipc
        .getAccountAccentColor()
        .then((accentColor: string | null) => applyAccentColor(accentColor))
        .catch(() => {
          /* keep default Argon-blue palette */
        });
    }
  }, []);

  const displayUrl = url.length > 90 ? `${url.slice(0, 87)}...` : url;

  const handleOpen = () => window.ipc?.confirmExternalLink();
  const handleTrust = () => window.ipc?.confirmExternalLink(true);
  const verdict = scan?.verdict;
  const dangerous = verdict === "malicious";
  const warned = verdict === "suspicious" || dangerous;
  const handleCancel = () => window.ipc?.cancelExternalLink();

  return (
    <div className="flex flex-col h-screen bg-background text-foreground font-sans overflow-hidden select-none rounded-2xl">
      <Head>
        <title>{d.title}</title>
      </Head>

      {/* Drag titlebar */}
      <div
        className="h-8 shrink-0 flex items-center px-4"
        style={{ WebkitAppRegion: "drag" } as React.CSSProperties}
      >
        <span className="text-[10px] uppercase tracking-widest font-black opacity-40">
          {d.title}
        </span>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center px-7 gap-4 text-center">
        <div className="w-14 h-14 rounded-2xl bg-primary/15 flex items-center justify-center text-primary">
          <svg
            viewBox="0 0 24 24"
            width="26"
            height="26"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
          >
            <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
            <path d="M15 3h6v6" />
            <path d="M10 14 21 3" />
          </svg>
        </div>

        <p className="text-sm text-foreground/70 leading-snug">{d.message}</p>

        {scan === undefined && (
          <p className="text-xs text-foreground/50">{d.scanning}</p>
        )}
        {warned && (
          <p
            className={`text-xs font-semibold leading-snug px-3 py-2 rounded-xl border ${
              dangerous
                ? "bg-destructive/15 border-destructive/40 text-destructive"
                : "bg-amber-500/15 border-amber-500/40 text-amber-500"
            }`}
          >
            {dangerous ? d.verdictMalicious : d.verdictSuspicious}
          </p>
        )}
        {verdict === "safe" && (
          <p className="text-xs text-emerald-500 font-semibold">
            {d.verdictSafe}
          </p>
        )}

        <div className="w-full px-3 py-2 rounded-xl bg-foreground/10 border border-foreground/10">
          <p
            className="text-xs font-mono text-foreground/60 truncate"
            title={url}
          >
            {displayUrl}
          </p>
        </div>
      </div>

      {/* Footer actions */}
      <div
        className="shrink-0 flex items-center justify-end gap-2 px-4 py-3 border-t border-foreground/10"
        style={{ WebkitAppRegion: "no-drag" } as React.CSSProperties}
      >
        <button
          onClick={handleCancel}
          className="px-5 py-2 rounded-full text-sm font-bold text-foreground/50 hover:text-foreground hover:bg-foreground/5 transition-all"
        >
          {d.cancelButton}
        </button>
        {!dangerous && (
          <button
            onClick={handleTrust}
            className="px-4 py-2 rounded-full text-sm font-bold text-primary hover:bg-primary/10 transition-all"
          >
            {d.trustButton}
          </button>
        )}
        <button
          onClick={handleOpen}
          className={`px-6 py-2 rounded-full text-sm font-bold text-primary-foreground shadow-lg transition-all ${
            warned
              ? "bg-destructive hover:bg-destructive/90 shadow-destructive/20"
              : "bg-primary hover:bg-primary/90 shadow-primary/20"
          }`}
        >
          {warned ? d.openAnywayButton : d.openButton}
        </button>
      </div>
    </div>
  );
}
