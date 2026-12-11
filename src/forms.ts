/* ==========================================================================
   Form submissions → Supabase
   --------------------------------------------------------------------------
   Handles quote, order and contact forms. Falls back gracefully:
   `main.js` only delegates here when the client is configured.
   ========================================================================== */
import { createContact, createOrder, createQuote } from "../services";
import type { ContactInsert, OrderInsert, QuoteInsert } from "../types/database";
import { currentSiteSettings, phoneDigits } from "./site-settings";

type FormKind = "quote" | "order" | "contact";
const KINDS: FormKind[] = ["quote", "order", "contact"];

function phoneDisplay(): string {
  return currentSiteSettings().phone;
}

function whatsappNumber(): string {
  const settings = currentSiteSettings();
  return phoneDigits(settings.whatsapp) || phoneDigits(settings.phone);
}

function contactEmail(): string {
  return currentSiteSettings().email;
}

const GUARD_KEY = "dkagbo_submission_guard_v1";
const GUARD_WINDOW_MS = 10 * 60 * 1000;
const inFlight = new WeakSet<HTMLFormElement>();

function value(data: FormData, key: string): string {
  return String(data.get(key) ?? "").trim();
}

function quantityForQuote(data: FormData): string {
  const direct = value(data, "quantity");
  if (direct) return direct;

  const notes = value(data, "notes") || value(data, "message");
  const matches = notes.match(
    /\d[\d,.]*\s*(?:trips?|tonnes?|tons?|yards?|loads?|blocks?|pieces?|pcs?|bags?)/gi,
  );
  if (matches && matches.length) return matches.slice(0, 3).join(", ");
  return notes ? "As described in message" : "To be confirmed";
}

function submitToSupabase(kind: FormKind, form: HTMLFormElement): Promise<{ id: string }> {
  const data = new FormData(form);
  const source = form.getAttribute("data-subject") || document.title;

  if (kind === "quote") {
    const payload: QuoteInsert = {
      name: value(data, "name"),
      phone: value(data, "phone"),
      email: value(data, "email") || null,
      location: value(data, "location"),
      material: value(data, "material"),
      quantity: quantityForQuote(data),
      message: value(data, "notes") || value(data, "message") || null,
      source,
    };
    return createQuote(payload);
  }

  if (kind === "order") {
    const payload: OrderInsert = {
      customer_name: value(data, "name"),
      phone: value(data, "phone"),
      email: value(data, "email") || null,
      delivery_location: value(data, "location"),
      product: value(data, "product"),
      quantity: value(data, "quantity"),
      notes: value(data, "notes") || null,
      source,
    };
    return createOrder(payload);
  }

  const payload: ContactInsert = {
    name: value(data, "name"),
    phone: value(data, "phone"),
    email: value(data, "email") || null,
    subject: value(data, "subject"),
    message: value(data, "message"),
  };
  return createContact(payload);
}

/* -------------------------------------------------------------------------- */
/* Duplicate-submission guard (hashed, local only)                            */
/* -------------------------------------------------------------------------- */
function hash(input: string): string {
  let h = 5381;
  for (let i = 0; i < input.length; i += 1) h = ((h << 5) + h) ^ input.charCodeAt(i);
  return (h >>> 0).toString(36);
}

function fingerprint(kind: FormKind, form: HTMLFormElement): string {
  const data = new FormData(form);
  return hash(
    [
      kind,
      value(data, "name"),
      value(data, "phone"),
      value(data, "email"),
      value(data, "material") || value(data, "product"),
      value(data, "quantity"),
      value(data, "location"),
      value(data, "subject"),
      value(data, "notes") || value(data, "message"),
    ]
      .join("|")
      .toLowerCase(),
  );
}

function readGuard(): Record<string, number> {
  try {
    const raw = window.localStorage.getItem(GUARD_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? (parsed as Record<string, number>) : {};
  } catch {
    return {};
  }
}

function isRecentDuplicate(fp: string): boolean {
  const entry = readGuard()[fp];
  return typeof entry === "number" && Date.now() - entry < GUARD_WINDOW_MS;
}

function rememberSubmission(fp: string): void {
  const now = Date.now();
  const next: Record<string, number> = {};
  for (const [key, stamp] of Object.entries(readGuard())) {
    if (typeof stamp === "number" && now - stamp < GUARD_WINDOW_MS * 6) next[key] = stamp;
  }
  next[fp] = now;
  try {
    window.localStorage.setItem(GUARD_KEY, JSON.stringify(next));
  } catch {
    /* Storage can be blocked in private mode; the in-flight lock still applies. */
  }
}

/* -------------------------------------------------------------------------- */
/* UI helpers                                                                 */
/* -------------------------------------------------------------------------- */
function statusEl(form: HTMLFormElement): HTMLElement | null {
  return form.querySelector<HTMLElement>(".form-status");
}

function setLoading(form: HTMLFormElement, busy: boolean): void {
  const button = form.querySelector<HTMLButtonElement>('[type="submit"]');
  if (button) {
    if (busy) {
      button.dataset.originalHtml = button.innerHTML;
      button.innerHTML = "Sending…";
    } else if (button.dataset.originalHtml) {
      button.innerHTML = button.dataset.originalHtml;
      delete button.dataset.originalHtml;
    }
    button.disabled = busy;
    button.setAttribute("aria-busy", String(busy));
  }
  form.setAttribute("aria-busy", String(busy));
}

function scrollToStatus(form: HTMLFormElement): void {
  const status = statusEl(form);
  if (!status) return;
  const reduce = window.DKSite?.reduceMotion;
  status.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
}

function showError(form: HTMLFormElement, message: string): void {
  if (window.DKSite?.showStatus) {
    window.DKSite.showStatus(form, message, true);
    return;
  }
  const status = statusEl(form);
  if (!status) return;
  status.textContent = message;
  status.classList.add("is-visible", "form-status--error");
  scrollToStatus(form);
}

function successCopy(kind: FormKind): { title: string; body: string; prefix: string } {
  if (kind === "order") {
    return {
      title: "Order request received. Thank you!",
      body: "We will confirm stock, delivery cost and a delivery window before dispatch.",
      prefix: "ORD",
    };
  }
  if (kind === "contact") {
    return {
      title: "Message sent. Thank you!",
      body: "Our team will get back to you within one working day.",
      prefix: "MSG",
    };
  }
  return {
    title: "Quote request received. Thank you!",
    body: "Our dispatch desk will contact you shortly with pricing and availability.",
    prefix: "QUO",
  };
}

function showSuccess(
  form: HTMLFormElement,
  kind: FormKind,
  id: string,
  whatsappMessage: string,
): void {
  const status = statusEl(form);
  if (!status) return;

  const copy = successCopy(kind);
  const reference = `${copy.prefix}-${id.replace(/-/g, "").slice(0, 8).toUpperCase()}`;
  status.innerHTML = "";

  const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  icon.setAttribute("class", "icon");
  const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
  use.setAttribute("href", "#i-check-circle");
  icon.appendChild(use);

  const text = document.createElement("div");
  const strong = document.createElement("strong");
  strong.textContent = copy.title;
  text.appendChild(strong);
  text.appendChild(document.createTextNode(` ${copy.body}`));
  const ref = document.createElement("span");
  ref.className = "form-status__ref";
  ref.textContent = `Reference: ${reference}`;
  text.appendChild(ref);

  const wa = document.createElement("a");
  wa.href = `https://wa.me/${whatsappNumber()}?text=${encodeURIComponent(whatsappMessage)}`;
  wa.target = "_blank";
  wa.rel = "noopener";
  wa.className = "btn btn--wa btn--sm";
  wa.style.marginTop = "10px";
  wa.innerHTML =
    '<svg class="icon" aria-hidden="true"><use href="#i-whatsapp"></use></svg> Send on WhatsApp';

  const mail = document.createElement("a");
  mail.href = `mailto:${contactEmail()}?subject=${encodeURIComponent("Website enquiry — DK Agbo Construction")}&body=${encodeURIComponent(whatsappMessage)}`;
  mail.className = "btn btn--ghost btn--sm";
  mail.style.marginTop = "10px";
  mail.style.marginLeft = "8px";
  mail.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-mail"></use></svg> Email a copy';

  status.appendChild(icon);
  status.appendChild(text);
  status.appendChild(wa);
  status.appendChild(mail);
  status.classList.add("is-visible");
  status.classList.remove("form-status--error");
  scrollToStatus(form);
}

function friendlyError(error: unknown): string {
  const err = error as { message?: string; code?: string; name?: string };
  if (err?.message === "SUPABASE_NOT_CONFIGURED") {
    return `Online requests are not set up yet. Please call ${phoneDisplay()} or use WhatsApp.`;
  }
  if (err?.code === "42501") {
    return `Online requests are temporarily unavailable. Please call ${phoneDisplay()}.`;
  }
  if (err?.code === "23514" || err?.code === "23502" || err?.code === "22P02") {
    return "Some details were not accepted. Please check the form and try again.";
  }
  if (err?.name === "TypeError" || /failed to fetch|network|load failed/i.test(err?.message || "")) {
    return `We could not reach the server. Check your connection and try again, or call ${phoneDisplay()}.`;
  }
  return `Something went wrong while sending your request. Please try again or call ${phoneDisplay()}.`;
}

function nativeValidate(form: HTMLFormElement): boolean {
  let firstInvalid: HTMLElement | null = null;
  form.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(
    "input, select, textarea",
  ).forEach((field) => {
    const wrap = field.closest<HTMLElement>(".field, .checkbox");
    wrap?.classList.remove("is-invalid");
    if (field.disabled) return;
    if (!field.checkValidity()) {
      wrap?.classList.add("is-invalid");
      field.setAttribute("aria-invalid", "true");
      if (!firstInvalid) firstInvalid = field;
    }
  });
  if (firstInvalid) {
    (firstInvalid as HTMLElement).focus();
    (firstInvalid as HTMLElement).scrollIntoView({ behavior: "smooth", block: "center" });
    return false;
  }
  return true;
}

function clearErrors(form: HTMLFormElement): void {
  form.querySelectorAll<HTMLElement>(".field.is-invalid, .checkbox.is-invalid").forEach((wrap) => {
    wrap.classList.remove("is-invalid");
  });
  form.querySelectorAll<HTMLElement>("[aria-invalid]").forEach((field) => {
    field.removeAttribute("aria-invalid");
  });
}

async function perform(form: HTMLFormElement, kind: FormKind): Promise<void> {
  if (inFlight.has(form)) return;
  inFlight.add(form);

  const fp = fingerprint(kind, form);
  if (isRecentDuplicate(fp)) {
    inFlight.delete(form);
    showError(
      form,
      `It looks like this request was already sent. Please wait a few minutes, or call ${phoneDisplay()} if you need to add something.`,
    );
    return;
  }

  const whatsappMessage = window.DKSite?.buildMessage?.(form) || document.title;
  setLoading(form, true);

  try {
    const { id } = await submitToSupabase(kind, form);
    rememberSubmission(fp);
    showSuccess(form, kind, id, whatsappMessage);
    clearErrors(form);
    form.reset();
    form.querySelectorAll<HTMLInputElement>('input[type="date"]').forEach((input) => {
      if (input.min) input.min = new Date().toISOString().split("T")[0];
    });
  } catch (error) {
    console.error("[DK Agbo] submission failed:", error);
    showError(form, friendlyError(error));
  } finally {
    setLoading(form, false);
    inFlight.delete(form);
  }
}

/**
 * Called by main.js for every `form[data-form]` submit.
 * Returns true when this module owns the submission.
 */
export function handleBackendSubmit(form: HTMLFormElement): boolean {
  const raw = form.getAttribute("data-db-form");
  if (!raw || !KINDS.includes(raw as FormKind)) return false;

  const kind = raw as FormKind;
  const valid = window.DKSite?.validateForm
    ? window.DKSite.validateForm(form)
    : nativeValidate(form);

  if (!valid) {
    showError(form, "Please check the highlighted fields and try again.");
    return true;
  }

  void perform(form, kind);
  return true;
}
