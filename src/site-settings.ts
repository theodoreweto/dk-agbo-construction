/* ==========================================================================
   Public site contact settings
   --------------------------------------------------------------------------
   Loads the company contact details from Supabase and applies them to the
   static markup: phone, email, WhatsApp links and the postal address.
   The built-in defaults match the HTML, so the page is correct even before
   the request finishes or when Supabase is unavailable.
   ========================================================================== */
import { DEFAULT_COMPANY_SETTINGS, getCompanySettingsSafe } from "../services/settings";
import type { CompanySettingsRow } from "../types/database";

let current: CompanySettingsRow = { ...DEFAULT_COMPANY_SETTINGS };
let loading: Promise<CompanySettingsRow> | null = null;

export function currentSiteSettings(): CompanySettingsRow {
  return current;
}

/** Turn a local or international phone number into digits for wa.me/tel links. */
export function phoneDigits(value: string): string {
  let digits = value.replace(/[^\d]/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("0")) digits = `233${digits.slice(1)}`;
  else if (digits.length === 9) digits = `233${digits}`;
  return digits;
}

export function whatsappDigits(settings: CompanySettingsRow): string {
  return phoneDigits(settings.whatsapp) || phoneDigits(settings.phone);
}

export function telHref(settings: CompanySettingsRow): string {
  const digits = phoneDigits(settings.phone);
  return digits ? `tel:+${digits}` : "tel:";
}

const OLD_PHONE = "+233 55 323 0369";
const OLD_EMAIL = "jagbo4828@gmail.com";
const OLD_ADDRESSES = ["P.O Box HP 101, Ho, Ghana", "P.O Box HP 101, Ho", "P.O Box HP 101"];

function replaceTextNodes(): void {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode();
  while (node) {
    let text = node.nodeValue ?? "";
    if (text) {
      if (text.includes(OLD_PHONE)) text = text.split(OLD_PHONE).join(current.phone);
      if (text.includes(OLD_EMAIL)) text = text.split(OLD_EMAIL).join(current.email);
      for (const oldAddress of OLD_ADDRESSES) {
        if (text.includes(oldAddress)) text = text.split(oldAddress).join(current.address);
      }
      if (text !== node.nodeValue) node.nodeValue = text;
    }
    node = walker.nextNode();
  }
}

function applyLinks(): void {
  document.querySelectorAll<HTMLAnchorElement>('a[href^="tel:"]').forEach((link) => {
    link.href = telHref(current);
  });

  document.querySelectorAll<HTMLAnchorElement>('a[href^="mailto:"]').forEach((link) => {
    const href = link.getAttribute("href") ?? "";
    const query = href.indexOf("?");
    link.href = `mailto:${current.email}${query >= 0 ? href.slice(query) : ""}`;
  });

  const waNumber = whatsappDigits(current);
  document.querySelectorAll<HTMLAnchorElement>('a[href*="wa.me/"]').forEach((link) => {
    try {
      const url = new URL(link.href);
      url.pathname = `/${waNumber}`;
      link.href = url.toString();
    } catch {
      link.href = `https://wa.me/${waNumber}`;
    }
  });
}

/** Update JSON-LD telephone, email and postal address without touching other fields. */
function applyJsonLd(): void {
  document.querySelectorAll<HTMLScriptElement>('script[type="application/ld+json"]').forEach((script) => {
    if (!script.textContent) return;
    try {
      const data = JSON.parse(script.textContent) as unknown;
      const digits = phoneDigits(current.phone);
      const visit = (value: unknown): void => {
        if (Array.isArray(value)) {
          value.forEach(visit);
          return;
        }
        if (!value || typeof value !== "object") return;
        const record = value as Record<string, unknown>;
        if (typeof record.telephone === "string" && digits) record.telephone = `+${digits}`;
        if (typeof record.email === "string") record.email = current.email;
        if (record.address && typeof record.address === "object") {
          const address = record.address as Record<string, unknown>;
          if (typeof address.streetAddress === "string") address.streetAddress = current.address;
        }
        Object.values(record).forEach(visit);
      };
      visit(data);
      script.textContent = JSON.stringify(data);
    } catch {
      /* Leave malformed or non-standard JSON-LD untouched. */
    }
  });
}

function apply(settings: CompanySettingsRow): void {
  current = settings;
  replaceTextNodes();
  applyLinks();
  applyJsonLd();
}

export async function loadSiteSettings(): Promise<CompanySettingsRow> {
  if (!loading) {
    loading = getCompanySettingsSafe().then((settings) => {
      apply(settings);
      return settings;
    });
  }
  return loading;
}
