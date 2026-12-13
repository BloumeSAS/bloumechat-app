// Main-process i18n loader — same shared JSON dictionaries as the renderer
// (windows/locales/*.json, see renderer/lib/i18n.ts for the renderer-side
// equivalent and windows/scripts/translate_desktop_locales.py for how the 29
// non-French files are kept in sync with fr.json).
import { app } from "electron";
import type Store from "electron-store";
import type { AppSettings } from "../types/settings";
import fr from "../../locales/fr.json";
import ar from "../../locales/ar.json";
import bg from "../../locales/bg.json";
import cs from "../../locales/cs.json";
import da from "../../locales/da.json";
import de from "../../locales/de.json";
import el from "../../locales/el.json";
import en from "../../locales/en.json";
import es from "../../locales/es.json";
import fi from "../../locales/fi.json";
import hi from "../../locales/hi.json";
import hr from "../../locales/hr.json";
import hu from "../../locales/hu.json";
import id from "../../locales/id.json";
import it from "../../locales/it.json";
import ja from "../../locales/ja.json";
import ka from "../../locales/ka.json";
import ko from "../../locales/ko.json";
import nl from "../../locales/nl.json";
import no from "../../locales/no.json";
import pl from "../../locales/pl.json";
import pt from "../../locales/pt.json";
import ro from "../../locales/ro.json";
import ru from "../../locales/ru.json";
import sv from "../../locales/sv.json";
import th from "../../locales/th.json";
import tr from "../../locales/tr.json";
import uk from "../../locales/uk.json";
import vi from "../../locales/vi.json";
import zh from "../../locales/zh.json";
import ptBR from "../../locales/pt-BR.json";
import zhTW from "../../locales/zh-TW.json";
import ms from "../../locales/ms.json";
import tl from "../../locales/tl.json";
import bn from "../../locales/bn.json";
import sk from "../../locales/sk.json";
import sl from "../../locales/sl.json";
import sr from "../../locales/sr.json";
import lt from "../../locales/lt.json";
import lv from "../../locales/lv.json";
import et from "../../locales/et.json";
import es419 from "../../locales/es-419.json";
import ca from "../../locales/ca.json";

import l_af from "../../locales/af.json";
import l_an from "../../locales/an.json";
import l_as from "../../locales/as.json";
import l_ay from "../../locales/ay.json";
import l_az from "../../locales/az.json";
import l_ba from "../../locales/ba.json";
import l_be from "../../locales/be.json";
import l_bho from "../../locales/bho.json";
import l_br from "../../locales/br.json";
import l_bs from "../../locales/bs.json";
import l_ceb from "../../locales/ceb.json";
import l_cy from "../../locales/cy.json";
import l_eo from "../../locales/eo.json";
import l_eu from "../../locales/eu.json";
import l_ga from "../../locales/ga.json";
import l_gl from "../../locales/gl.json";
import l_gn from "../../locales/gn.json";
import l_gom from "../../locales/gom.json";
import l_gu from "../../locales/gu.json";
import l_ha from "../../locales/ha.json";
import l_ht from "../../locales/ht.json";
import l_hy from "../../locales/hy.json";
import l_ig from "../../locales/ig.json";
import l_is from "../../locales/is.json";
import l_jv from "../../locales/jv.json";
import l_kk from "../../locales/kk.json";
import l_kmr from "../../locales/kmr.json";
import l_ky from "../../locales/ky.json";
import l_la from "../../locales/la.json";
import l_lb from "../../locales/lb.json";
import l_ln from "../../locales/ln.json";
import l_lmo from "../../locales/lmo.json";
import l_mai from "../../locales/mai.json";
import l_mg from "../../locales/mg.json";
import l_mi from "../../locales/mi.json";
import l_mk from "../../locales/mk.json";
import l_ml from "../../locales/ml.json";
import l_mn from "../../locales/mn.json";
import l_mr from "../../locales/mr.json";
import l_mt from "../../locales/mt.json";
import l_my from "../../locales/my.json";
import l_ne from "../../locales/ne.json";
import l_om from "../../locales/om.json";
import l_pa from "../../locales/pa.json";
import l_pag from "../../locales/pag.json";
import l_pam from "../../locales/pam.json";
import l_qu from "../../locales/qu.json";
import l_sa from "../../locales/sa.json";
import l_scn from "../../locales/scn.json";
import l_sq from "../../locales/sq.json";
import l_st from "../../locales/st.json";
import l_su from "../../locales/su.json";
import l_sw from "../../locales/sw.json";
import l_ta from "../../locales/ta.json";
import l_te from "../../locales/te.json";
import l_tg from "../../locales/tg.json";
import l_tk from "../../locales/tk.json";
import l_tn from "../../locales/tn.json";
import l_ts from "../../locales/ts.json";
import l_tt from "../../locales/tt.json";
import l_uz from "../../locales/uz.json";
import l_wo from "../../locales/wo.json";
import l_xh from "../../locales/xh.json";
import l_yue from "../../locales/yue.json";
import l_zu from "../../locales/zu.json";
const LOCALES = {
  fr,
  ar,
  bg,
  cs,
  da,
  de,
  el,
  en,
  es,
  fi,
  hi,
  hr,
  hu,
  id,
  it,
  ja,
  ka,
  ko,
  nl,
  no,
  pl,
  pt,
  ro,
  ru,
  sv,
  th,
  tr,
  uk,
  vi,
  zh,
  "pt-BR": ptBR,
  "zh-TW": zhTW,
  ms,
  tl,
  bn,
  sk,
  sl,
  sr,
  lt,
  lv,
  et,
  "es-419": es419,
  ca,
  af: l_af,
  an: l_an,
  as: l_as,
  ay: l_ay,
  az: l_az,
  ba: l_ba,
  be: l_be,
  bho: l_bho,
  br: l_br,
  bs: l_bs,
  ceb: l_ceb,
  cy: l_cy,
  eo: l_eo,
  eu: l_eu,
  ga: l_ga,
  gl: l_gl,
  gn: l_gn,
  gom: l_gom,
  gu: l_gu,
  ha: l_ha,
  ht: l_ht,
  hy: l_hy,
  ig: l_ig,
  is: l_is,
  jv: l_jv,
  kk: l_kk,
  kmr: l_kmr,
  ky: l_ky,
  la: l_la,
  lb: l_lb,
  ln: l_ln,
  lmo: l_lmo,
  mai: l_mai,
  mg: l_mg,
  mi: l_mi,
  mk: l_mk,
  ml: l_ml,
  mn: l_mn,
  mr: l_mr,
  mt: l_mt,
  my: l_my,
  ne: l_ne,
  om: l_om,
  pa: l_pa,
  pag: l_pag,
  pam: l_pam,
  qu: l_qu,
  sa: l_sa,
  scn: l_scn,
  sq: l_sq,
  st: l_st,
  su: l_su,
  sw: l_sw,
  ta: l_ta,
  te: l_te,
  tg: l_tg,
  tk: l_tk,
  tn: l_tn,
  ts: l_ts,
  tt: l_tt,
  uz: l_uz,
  wo: l_wo,
  xh: l_xh,
  yue: l_yue,
  zu: l_zu,
};

export type SupportedLocale = keyof typeof LOCALES;

export const SUPPORTED_LOCALE_CODES = Object.keys(LOCALES) as SupportedLocale[];

/** Full tag first ("pt-BR", "zh-TW"), then its language part ("de-DE" → "de"). */
function matchLocale(raw: string): SupportedLocale | null {
  const parts = raw.split(/[-_]/);
  const language = parts[0].toLowerCase();
  // Traditional Chinese is also announced by region or script (zh-HK, zh-Hant…).
  if (
    language === "zh" &&
    parts.slice(1).some((p) => /^(tw|hk|mo|hant)$/i.test(p))
  )
    return "zh-TW";
  // Spanish of any other country than Spain is the Latin American one (es-MX, es-AR…).
  if (language === "es" && parts[1] && parts[1].toUpperCase() !== "ES")
    return "es-419";
  const regional = `${language}-${(parts[1] || "").toUpperCase()}`;
  if (regional in LOCALES) return regional as SupportedLocale;
  return language in LOCALES ? (language as SupportedLocale) : null;
}

export function getLocaleDict(locale: string) {
  return (LOCALES as Record<string, typeof fr>)[matchLocale(locale) ?? "en"];
}

/** Maps an Electron `app.getLocale()` BCP-47 tag down to a supported code, English otherwise. */
export function resolveSupportedLocale(
  rawLocale: string | undefined,
): SupportedLocale {
  return matchLocale(rawLocale || "fr") ?? "en";
}

/** OS/Chromium locale, mapped down to one of our supported codes. */
export function getAppLocale(): SupportedLocale {
  return resolveSupportedLocale(app.getLocale());
}

/** Locale to use for main-process UI (tray, jump list, native dialogs) and for
 * secondary windows (screen picker, updater) before their own iframe/renderer
 * has resolved anything on their own.
 *
 * Priority: account language last synced from the webapp (persisted in
 * electron-store — see DesktopBridge's LANGUAGE_CHANGED postMessage in
 * webapp/components/providers/index.tsx) > OS/Chromium locale. This mirrors
 * the account preference even for windows that never touch the webapp iframe. */
export function resolveMainProcessLocale(
  settingsStore: Store<AppSettings>,
): SupportedLocale {
  const cached = settingsStore.get("accountLanguage", null);
  if (cached) {
    const code = matchLocale(cached);
    if (code) return code;
  }
  return getAppLocale();
}

export function getI18n(locale: SupportedLocale) {
  return getLocaleDict(locale).tray;
}

export function getExternalLinkI18n(locale: SupportedLocale) {
  return getLocaleDict(locale).externalLink;
}
