// Link reputation for the "open in browser" gate: which hosts open without asking (admin list from
// the site + hosts the user chose to trust) and the VirusTotal/AI scan of everything else.
// All network calls are best effort — an unreachable site must never stop a link from opening
// (the user is simply asked, with no verdict).

export type LinkVerdict =
  "trusted" | "safe" | "unknown" | "suspicious" | "malicious";

export interface LinkScanResult {
  verdict: LinkVerdict;
  reasons: string[];
  host: string;
}

const DEFAULT_TRUSTED_HOSTS = ["bloumechat.com", "bloume.chat", "bloume.fr"];
const HOSTS_CACHE_MS = 10 * 60 * 1000;
const VERDICTS: ReadonlySet<string> = new Set([
  "trusted",
  "safe",
  "unknown",
  "suspicious",
  "malicious",
]);

let apiOrigin = "https://bloumechat.com";
let hostsCache: { hosts: string[]; at: number } | null = null;

/** Origin of the BloumeChat site that serves the scan API (set once at startup). */
export function setLinkScanOrigin(origin: string): void {
  apiOrigin = origin.replace(/\/+$/, "");
  hostsCache = null;
}

/** Exact match or subdomain of a trusted host ("app.bloume.fr" matches "bloume.fr"). */
export function isHostTrusted(
  host: string,
  trusted: readonly string[],
): boolean {
  const h = host.toLowerCase().replace(/^www\./, "");
  return trusted.some((t) => h === t || h.endsWith(`.${t}`));
}

/** Admin-managed trusted hosts (cached 10 min). Falls back to the built-in defaults when offline. */
export async function getAdminTrustedHosts(): Promise<string[]> {
  if (hostsCache && Date.now() - hostsCache.at < HOSTS_CACHE_MS)
    return hostsCache.hosts;
  let hosts = hostsCache?.hosts ?? DEFAULT_TRUSTED_HOSTS;
  try {
    const res = await fetch(`${apiOrigin}/api/v2/public/trusted-link-hosts`, {
      signal: AbortSignal.timeout(4000),
    });
    if (res.ok) {
      const data = (await res.json()) as { hosts?: unknown };
      if (Array.isArray(data.hosts))
        hosts = data.hosts.filter((h): h is string => typeof h === "string");
    }
  } catch {
    /* offline: keep the last known list */
  }
  hostsCache = { hosts, at: Date.now() };
  return hosts;
}

/** Asks the site to scan `url`. Returns null when the scan is unavailable. */
export async function scanExternalUrl(
  url: string,
): Promise<LinkScanResult | null> {
  try {
    const res = await fetch(`${apiOrigin}/api/v2/public/link-scan`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ url }),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as Partial<LinkScanResult>;
    if (typeof data.verdict !== "string" || !VERDICTS.has(data.verdict))
      return null;
    return {
      verdict: data.verdict as LinkVerdict,
      reasons: Array.isArray(data.reasons)
        ? data.reasons.filter((r): r is string => typeof r === "string")
        : [],
      host: typeof data.host === "string" ? data.host : "",
    };
  } catch {
    return null;
  }
}
