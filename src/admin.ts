/* ==========================================================================
   Staff admin dashboard
   --------------------------------------------------------------------------
   Vanilla TypeScript, no framework. Data access lives in services/admin.ts
   and is protected by Row Level Security + the staff allowlist.
   ========================================================================== */
import { isSupabaseConfigured, STORAGE_BUCKETS, type StorageBucket } from "../lib/supabase";
import {
  currentStaff,
  deleteContact,
  deleteOrder,
  deleteProduct,
  deleteProject,
  deleteQuote,
  deleteTestimonial,
  hasSession,
  listAllProducts,
  listAllProjects,
  listAllTestimonials,
  listContacts,
  listLoginEvents,
  listOrders,
  listQuotes,
  recordLoginEvent,
  saveProduct,
  saveProject,
  saveTestimonial,
  signIn,
  signOut,
  touchStaffPresence,
  updateContact,
  updateOrder,
  updateQuote,
  updateStaffProfile,
  type StaffMember,
} from "../services/admin";
import { fetchCompanySettings, saveCompanySettings } from "../services/settings";
import { uploadPublicImage } from "../services/storage";
import type {
  CompanySettingsRow,
  Contact,
  ContactStatus,
  LoginEventRow,
  Order,
  OrderStatus,
  Product,
  Project,
  Quote,
  QuoteStatus,
  Testimonial,
} from "../types/database";

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */
function q<T extends Element>(selector: string, root: ParentNode = document): T {
  const el = root.querySelector<T>(selector);
  if (!el) throw new Error(`Missing element: ${selector}`);
  return el;
}

const ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

function esc(value: unknown): string {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ESCAPES[ch]);
}

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && "message" in error) return String((error as { message: unknown }).message);
  return String(error);
}

function authMessage(error: unknown): string {
  const message = errorMessage(error);
  if (/invalid login credentials/i.test(message)) {
    return "That email and password did not match. Check them and try again.";
  }
  if (/email not confirmed/i.test(message)) {
    return "This email has not been confirmed yet. Open the Supabase invitation email first, or ask the owner to confirm the account in Authentication → Users.";
  }
  if (/failed to fetch|network ?error|load failed/i.test(message)) {
    return "Could not reach Supabase. Check your internet connection and try again.";
  }
  return message;
}

function toList(value: string): string[] {
  return value
    .split(/[\n,]+/)
    .map((part) => part.trim())
    .filter(Boolean);
}

function toNumber(value: string): number {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function fieldValue(form: HTMLFormElement, name: string): string {
  const el = form.elements.namedItem(name);
  if (
    el instanceof HTMLInputElement ||
    el instanceof HTMLTextAreaElement ||
    el instanceof HTMLSelectElement
  ) {
    return el.value.trim();
  }
  return "";
}

function fieldChecked(form: HTMLFormElement, name: string): boolean {
  const el = form.elements.namedItem(name);
  return el instanceof HTMLInputElement ? el.checked : false;
}

/* -------------------------------------------------------------------------- */
/* Constants                                                                  */
/* -------------------------------------------------------------------------- */
type View =
  | "overview"
  | "requests"
  | "quotes"
  | "orders"
  | "contacts"
  | "products"
  | "projects"
  | "testimonials"
  | "settings"
  | "profile"
  | "activity";
type EnquiryKind = "quotes" | "orders" | "contacts";
type CatalogueKind = "products" | "projects" | "testimonials";

const VIEWS: Record<View, { title: string; sub: string }> = {
  overview: { title: "Overview", sub: "Your enquiries and website content at a glance." },
  requests: { title: "All requests", sub: "Every quote, order and message in one inbox." },
  quotes: { title: "Quote requests", sub: "Every quote request from the homepage and quote page." },
  orders: { title: "Orders", sub: "Material orders waiting for confirmation and dispatch." },
  contacts: { title: "Messages", sub: "General enquiries from the contact page." },
  products: { title: "Products", sub: "The catalogue shown on the products page and order form." },
  projects: { title: "Projects", sub: "Completed and ongoing work shown in the project gallery." },
  testimonials: { title: "Testimonials", sub: "Client quotes shown on the homepage and projects page." },
  settings: { title: "Company settings", sub: "The phone number, email and address shown across the website." },
  profile: { title: "My profile", sub: "Your staff details and profile photo." },
  activity: { title: "Login activity", sub: "Successful sign-ins, sign-outs and failed attempts." },
};

const STATUSES: Record<EnquiryKind, readonly string[]> = {
  quotes: ["new", "contacted", "quoted", "won", "lost", "archived"],
  orders: ["pending", "confirmed", "dispatched", "delivered", "cancelled"],
  contacts: ["new", "read", "replied", "archived"],
};

const PRODUCT_CATEGORIES = ["sand", "blocks", "aggregates", "quarry"] as const;
const PROJECT_CATEGORIES = ["residential", "commercial", "roads", "infrastructure"] as const;
const PROJECT_STATUSES = ["Completed", "Ongoing"] as const;

const ENQUIRY_HEAD: Record<EnquiryKind, string[]> = {
  quotes: ["Received", "Customer", "Contact", "Material", "Status"],
  orders: ["Received", "Customer", "Contact", "Order", "Status"],
  contacts: ["Received", "Name", "Contact", "Subject", "Status"],
};

const ENQUIRY_LABEL: Record<EnquiryKind, string> = {
  quotes: "Quote request",
  orders: "Order",
  contacts: "Message",
};

/* -------------------------------------------------------------------------- */
/* State                                                                      */
/* -------------------------------------------------------------------------- */
let staff: StaffMember | null = null;
let currentView: View = "overview";

const cache = {
  quotes: [] as Quote[],
  orders: [] as Order[],
  contacts: [] as Contact[],
  products: [] as Product[],
  projects: [] as Project[],
  testimonials: [] as Testimonial[],
};

const filters: Record<EnquiryKind, { status: string; search: string }> = {
  quotes: { status: "all", search: "" },
  orders: { status: "all", search: "" },
  contacts: { status: "all", search: "" },
};

const requestFilter = { type: "all" as "all" | EnquiryKind, search: "" };

const catalogueFilters: Record<CatalogueKind, { search: string; visibility: string }> = {
  products: { search: "", visibility: "all" },
  projects: { search: "", visibility: "all" },
  testimonials: { search: "", visibility: "all" },
};

/* -------------------------------------------------------------------------- */
/* DOM                                                                        */
/* -------------------------------------------------------------------------- */
const bootView = q<HTMLDivElement>("#bootView");
const loginView = q<HTMLDivElement>("#loginView");
const appView = q<HTMLDivElement>("#appView");
const loginForm = q<HTMLFormElement>("#loginForm");
const loginError = q<HTMLDivElement>("#loginError");
const emailInput = q<HTMLInputElement>("#loginEmail");
const passwordInput = q<HTMLInputElement>("#loginPassword");
const loginSubmit = q<HTMLButtonElement>("#loginSubmit");
const sidebar = q<HTMLElement>("#adminSidebar");
const scrim = q<HTMLDivElement>("#sidebarScrim");
const menuToggle = q<HTMLButtonElement>("#menuToggle");
const main = q<HTMLElement>("#adminMain");
const pageTitle = q<HTMLElement>("#pageTitle");
const pageSub = q<HTMLElement>("#pageSub");
const topActions = q<HTMLDivElement>("#topActions");
const userEmail = q<HTMLElement>("#userEmail");
const dbStatus = q<HTMLElement>("#dbStatus");
const dialog = q<HTMLDialogElement>("#adminDialog");
const toastEl = q<HTMLDivElement>("#toast");

let toastTimer: number | undefined;

/* -------------------------------------------------------------------------- */
/* UI utilities                                                               */
/* -------------------------------------------------------------------------- */
function toast(message: string, tone: "ok" | "error" = "ok"): void {
  toastEl.textContent = message;
  toastEl.className = `admin-toast is-${tone}`;
  toastEl.hidden = false;
  if (toastTimer) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toastEl.hidden = true;
  }, 4600);
}

function loadingBlock(text: string): string {
  return `<div class="admin-loading"><span class="admin-spinner" aria-hidden="true"></span><span>${esc(text)}</span></div>`;
}

function errorBlock(error: unknown): string {
  const message = errorMessage(error);
  const missingTable = /does not exist|schema cache|relation/i.test(message);
  return `<div class="admin-errorbox">
    <strong>Could not load this section</strong>
    ${esc(message)}
    ${missingTable ? "<br><br>Run <code>supabase/admin.sql</code> in the Supabase SQL editor, then reload this page." : ""}
    <br><br><button class="admin-btn admin-btn--ghost admin-btn--small" type="button" data-retry>Try again</button>
  </div>`;
}

function bindRetry(): void {
  const retry = main.querySelector("[data-retry]");
  retry?.addEventListener("click", () => {
    void route();
  });
}

function closeSidebar(): void {
  sidebar.classList.remove("is-open");
  menuToggle.setAttribute("aria-expanded", "false");
  scrim.hidden = true;
}

function openDialog(html: string): void {
  dialog.innerHTML = html;
  dialog.showModal();
  dialog.querySelectorAll("[data-close]").forEach((button) => {
    button.addEventListener("click", () => dialog.close());
  });
}

function setLoginBusy(busy: boolean): void {
  loginSubmit.disabled = busy;
  loginSubmit.classList.toggle("is-busy", busy);
  const label = loginSubmit.querySelector(".admin-btn__label");
  if (label) label.textContent = busy ? "Signing in…" : "Sign in";
}

function setLoginError(message: string | null): void {
  loginError.hidden = !message;
  loginError.textContent = message ?? "";
}

function showLogin(message?: string): void {
  bootView.hidden = true;
  appView.hidden = true;
  loginView.hidden = false;
  setLoginError(message ?? null);
  window.setTimeout(() => emailInput.focus(), 30);
}

function markField(input: HTMLInputElement, invalid: boolean): void {
  const field = input.closest(".field");
  if (field) field.classList.toggle("is-invalid", invalid);
}

/* -------------------------------------------------------------------------- */
/* Enquiry helpers                                                            */
/* -------------------------------------------------------------------------- */
function enquiryRows(kind: EnquiryKind): Array<Quote | Order | Contact> {
  return cache[kind] as Array<Quote | Order | Contact>;
}

function rowName(kind: EnquiryKind, row: Quote | Order | Contact): string {
  if (kind === "orders") return (row as Order).customer_name;
  return (row as Quote | Contact).name;
}

function rowSummary(kind: EnquiryKind, row: Quote | Order | Contact): string {
  if (kind === "quotes") return (row as Quote).material;
  if (kind === "orders") return (row as Order).product;
  return (row as Contact).subject;
}

function matchesSearch(kind: EnquiryKind, row: Quote | Order | Contact, query: string): boolean {
  if (!query) return true;
  const parts =
    kind === "quotes"
      ? [(row as Quote).name, (row as Quote).phone, (row as Quote).email, (row as Quote).material, (row as Quote).quantity, (row as Quote).location, (row as Quote).message]
      : kind === "orders"
        ? [(row as Order).customer_name, (row as Order).phone, (row as Order).email, (row as Order).product, (row as Order).quantity, (row as Order).delivery_location, (row as Order).notes]
        : [(row as Contact).name, (row as Contact).phone, (row as Contact).email, (row as Contact).subject, (row as Contact).message];
  return parts.filter(Boolean).join(" ").toLowerCase().includes(query);
}

function updateCounts(): void {
  const counts: Record<EnquiryKind, number> = {
    quotes: cache.quotes.filter((row) => row.status === "new").length,
    orders: cache.orders.filter((row) => row.status === "pending").length,
    contacts: cache.contacts.filter((row) => row.status === "new").length,
  };
  (Object.keys(counts) as EnquiryKind[]).forEach((kind) => {
    document.querySelectorAll<HTMLElement>(`[data-count="${kind}"]`).forEach((el) => {
      el.textContent = counts[kind] ? String(counts[kind]) : "";
    });
  });

  const openRequests = counts.quotes + counts.orders + counts.contacts;
  document.querySelectorAll<HTMLElement>('[data-count="requests"]').forEach((el) => {
    el.textContent = openRequests ? String(openRequests) : "";
  });
}

async function refreshCounts(): Promise<void> {
  try {
    const [quotes, orders, contacts] = await Promise.all([listQuotes(), listOrders(), listContacts()]);
    cache.quotes = quotes;
    cache.orders = orders;
    cache.contacts = contacts;
    updateCounts();
  } catch {
    /* Counts are best-effort; the sections show their own errors. */
  }
}

/* -------------------------------------------------------------------------- */
/* Routing                                                                    */
/* -------------------------------------------------------------------------- */
async function route(): Promise<void> {
  const raw = location.hash.replace(/^#\/?/, "").split("?")[0];
  const view: View = raw in VIEWS ? (raw as View) : "overview";
  currentView = view;
  pageTitle.textContent = VIEWS[view].title;
  pageSub.textContent = VIEWS[view].sub;
  topActions.innerHTML = "";
  closeSidebar();

  document.querySelectorAll<HTMLAnchorElement>(".admin-nav__item").forEach((item) => {
    item.classList.toggle("is-active", item.dataset.view === view);
  });

  if (view === "overview") await renderOverview();
  else if (view === "requests") await renderRequests();
  else if (view === "settings") await renderCompanySettings();
  else if (view === "profile") await renderProfile();
  else if (view === "activity") await renderActivity();
  else if (view === "products" || view === "projects" || view === "testimonials") await renderCatalogue(view);
  else await renderEnquiries(view);

  main.focus({ preventScroll: true });
}

/* -------------------------------------------------------------------------- */
/* Overview                                                                   */
/* -------------------------------------------------------------------------- */
async function renderOverview(): Promise<void> {
  main.innerHTML = loadingBlock("Loading overview…");
  try {
    const [quotes, orders, contacts, products, projects, testimonials] = await Promise.all([
      listQuotes(),
      listOrders(),
      listContacts(),
      listAllProducts(),
      listAllProjects(),
      listAllTestimonials(),
    ]);

    cache.quotes = quotes;
    cache.orders = orders;
    cache.contacts = contacts;
    cache.products = products;
    cache.projects = projects;
    cache.testimonials = testimonials;
    updateCounts();

    const newQuotes = quotes.filter((row) => row.status === "new").length;
    const pendingOrders = orders.filter((row) => row.status === "pending").length;
    const newMessages = contacts.filter((row) => row.status === "new").length;

    const recent = [
      ...quotes.slice(0, 5).map((row) => ({ kind: "quotes" as const, row: row as Quote | Order | Contact })),
      ...orders.slice(0, 5).map((row) => ({ kind: "orders" as const, row: row as Quote | Order | Contact })),
      ...contacts.slice(0, 5).map((row) => ({ kind: "contacts" as const, row: row as Quote | Order | Contact })),
    ]
      .sort((a, b) => new Date(b.row.created_at).getTime() - new Date(a.row.created_at).getTime())
      .slice(0, 8);

    main.innerHTML = `
      <div class="admin-stats">
        <a class="admin-stat ${newQuotes ? "admin-stat--warn" : ""}" href="#/quotes">
          <span class="admin-stat__value">${newQuotes}</span>
          <span class="admin-stat__label">New quote requests</span>
        </a>
        <a class="admin-stat ${pendingOrders ? "admin-stat--warn" : ""}" href="#/orders">
          <span class="admin-stat__value">${pendingOrders}</span>
          <span class="admin-stat__label">Orders to confirm</span>
        </a>
        <a class="admin-stat ${newMessages ? "admin-stat--warn" : ""}" href="#/contacts">
          <span class="admin-stat__value">${newMessages}</span>
          <span class="admin-stat__label">Unread messages</span>
        </a>
        <a class="admin-stat" href="#/products">
          <span class="admin-stat__value">${products.filter((row) => row.is_active).length}</span>
          <span class="admin-stat__label">Live products</span>
        </a>
        <a class="admin-stat" href="#/projects">
          <span class="admin-stat__value">${projects.length}</span>
          <span class="admin-stat__label">Projects</span>
        </a>
        <a class="admin-stat" href="#/testimonials">
          <span class="admin-stat__value">${testimonials.filter((row) => row.is_active).length}</span>
          <span class="admin-stat__label">Live testimonials</span>
        </a>
      </div>

      <div class="admin-card">
        <div class="admin-card__head">
          <h2 class="admin-card__title">Latest enquiries</h2>
          <a class="admin-btn admin-btn--ghost admin-btn--small" href="#/requests">Open all requests</a>
        </div>
        <div class="admin-tablewrap">
          <table class="admin-table">
            <thead><tr><th>Type</th><th>Received</th><th>Customer</th><th>Details</th><th>Status</th></tr></thead>
            <tbody>
              ${
                recent.length
                  ? recent
                      .map(
                        ({ kind, row }) => `
                <tr class="is-clickable" data-kind="${kind}" data-id="${esc(row.id)}">
                  <td class="admin-cell-nowrap">${ENQUIRY_LABEL[kind]}</td>
                  <td class="admin-cell-nowrap">${esc(fmtDate(row.created_at))}</td>
                  <td class="admin-cell-strong">${esc(rowName(kind, row))}</td>
                  <td>${esc(rowSummary(kind, row))}</td>
                  <td><span class="admin-badge" data-status="${esc(row.status)}">${esc(row.status)}</span></td>
                </tr>`,
                      )
                      .join("")
                  : `<tr><td colspan="5"><div class="admin-empty">No enquiries yet. Submissions from the website will appear here.</div></td></tr>`
              }
            </tbody>
          </table>
        </div>
      </div>
    `;

    main.querySelectorAll<HTMLTableRowElement>("tr[data-kind]").forEach((row) => {
      row.addEventListener("click", () => {
        void openEnquiry(row.dataset.kind as EnquiryKind, row.dataset.id ?? "", true);
      });
    });
  } catch (error) {
    main.innerHTML = errorBlock(error);
    bindRetry();
  }
}

/* -------------------------------------------------------------------------- */
/* All requests                                                               */
/* -------------------------------------------------------------------------- */
interface RequestEntry {
  kind: EnquiryKind;
  row: Quote | Order | Contact;
}

function requestEntries(): RequestEntry[] {
  return [
    ...cache.quotes.map((row) => ({ kind: "quotes" as const, row: row as Quote | Order | Contact })),
    ...cache.orders.map((row) => ({ kind: "orders" as const, row: row as Quote | Order | Contact })),
    ...cache.contacts.map((row) => ({ kind: "contacts" as const, row: row as Quote | Order | Contact })),
  ].sort((a, b) => new Date(b.row.created_at).getTime() - new Date(a.row.created_at).getTime());
}

function requestContext(kind: EnquiryKind, row: Quote | Order | Contact): string {
  if (kind === "quotes") {
    const quote = row as Quote;
    return `<span class="admin-cell-strong">${esc(quote.material)}</span><span class="admin-cell-sub">${esc(quote.quantity)} · ${esc(quote.location)}</span>`;
  }
  if (kind === "orders") {
    const order = row as Order;
    return `<span class="admin-cell-strong">${esc(order.product)}</span><span class="admin-cell-sub">${esc(order.quantity)} · ${esc(order.delivery_location)}</span>`;
  }
  const contact = row as Contact;
  return `<span class="admin-cell-strong">${esc(contact.subject)}</span><span class="admin-cell-sub">${esc((contact.message ?? "").slice(0, 84))}</span>`;
}

async function renderRequests(): Promise<void> {
  main.innerHTML = loadingBlock("Loading all requests…");
  try {
    const [quotes, orders, contacts] = await Promise.all([listQuotes(), listOrders(), listContacts()]);
    cache.quotes = quotes;
    cache.orders = orders;
    cache.contacts = contacts;
    updateCounts();

    main.innerHTML = `
      <div class="admin-toolbar">
        <div class="admin-search">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-3.5-3.5"></path></svg>
          <input class="admin-input" id="requestSearch" type="search" placeholder="Search name, phone, email or details" value="${esc(requestFilter.search)}">
        </div>
        <select class="admin-select" id="requestType" aria-label="Filter by request type">
          <option value="all"${requestFilter.type === "all" ? " selected" : ""}>All request types</option>
          <option value="quotes"${requestFilter.type === "quotes" ? " selected" : ""}>Quote requests</option>
          <option value="orders"${requestFilter.type === "orders" ? " selected" : ""}>Orders</option>
          <option value="contacts"${requestFilter.type === "contacts" ? " selected" : ""}>Messages</option>
        </select>
        <span class="admin-count" id="requestCount"></span>
      </div>
      <div class="admin-card">
        <div class="admin-tablewrap">
          <table class="admin-table">
            <thead><tr><th>Type</th><th>Received</th><th>Customer</th><th>Contact</th><th>Details</th><th>Status</th></tr></thead>
            <tbody id="requestRows"></tbody>
          </table>
        </div>
      </div>
    `;

    renderRequestRows();

    const search = q<HTMLInputElement>("#requestSearch");
    search.addEventListener("input", () => {
      requestFilter.search = search.value.trim().toLowerCase();
      renderRequestRows();
    });

    const type = q<HTMLSelectElement>("#requestType");
    type.addEventListener("change", () => {
      requestFilter.type = type.value as typeof requestFilter.type;
      renderRequestRows();
    });

    q<HTMLTableSectionElement>("#requestRows").addEventListener("click", (event) => {
      const row = (event.target as Element).closest<HTMLTableRowElement>("tr[data-id]");
      if (row) {
        void openEnquiry(row.dataset.kind as EnquiryKind, row.dataset.id ?? "", false);
      }
    });
  } catch (error) {
    main.innerHTML = errorBlock(error);
    bindRetry();
  }
}

function renderRequestRows(): void {
  const tbody = main.querySelector<HTMLTableSectionElement>("#requestRows");
  if (!tbody) return;

  const all = requestEntries();
  const rows = all.filter(({ kind, row }) => {
    if (requestFilter.type !== "all" && kind !== requestFilter.type) return false;
    return matchesSearch(kind, row, requestFilter.search);
  });

  const count = main.querySelector<HTMLElement>("#requestCount");
  if (count) count.textContent = `${rows.length} of ${all.length}`;

  if (!rows.length) {
    tbody.innerHTML = `<tr><td colspan="6"><div class="admin-empty">${
      all.length ? "Nothing matches this filter." : "No requests yet. Website submissions will appear here."
    }</div></td></tr>`;
    return;
  }

  tbody.innerHTML = rows
    .map(({ kind, row }) => {
      const phone = (row as Quote | Order | Contact).phone ?? "";
      const email = (row as Quote | Order | Contact).email ?? "";
      return `<tr class="is-clickable" data-kind="${kind}" data-id="${esc(row.id)}">
        <td class="admin-cell-nowrap">${ENQUIRY_LABEL[kind]}</td>
        <td class="admin-cell-nowrap">${esc(fmtDate(row.created_at))}</td>
        <td class="admin-cell-strong">${esc(rowName(kind, row))}</td>
        <td class="admin-cell-nowrap">${esc(phone)}<span class="admin-cell-sub">${esc(email || "No email")}</span></td>
        <td>${requestContext(kind, row)}</td>
        <td><span class="admin-badge" data-status="${esc(row.status)}">${esc(row.status)}</span></td>
      </tr>`;
    })
    .join("");
}

/* -------------------------------------------------------------------------- */
/* Enquiries                                                                  */
/* -------------------------------------------------------------------------- */
function statusOptions(kind: EnquiryKind): string {
  return [
    `<option value="all"${filters[kind].status === "all" ? " selected" : ""}>All statuses</option>`,
    ...STATUSES[kind].map(
      (status) => `<option value="${status}"${filters[kind].status === status ? " selected" : ""}>${status[0].toUpperCase()}${status.slice(1)}</option>`,
    ),
  ].join("");
}

async function renderEnquiries(kind: EnquiryKind): Promise<void> {
  main.innerHTML = loadingBlock("Loading enquiries…");
  try {
    if (kind === "quotes") cache.quotes = await listQuotes();
    else if (kind === "orders") cache.orders = await listOrders();
    else cache.contacts = await listContacts();
    updateCounts();

    main.innerHTML = `
      <div class="admin-toolbar">
        <div class="admin-search">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-3.5-3.5"></path></svg>
          <input class="admin-input" id="enquirySearch" type="search" placeholder="Search name, phone, email or details" value="${esc(filters[kind].search)}">
        </div>
        <select class="admin-select" id="enquiryStatus" aria-label="Filter by status">${statusOptions(kind)}</select>
        <span class="admin-count" id="enquiryCount"></span>
      </div>
      <div class="admin-card">
        <div class="admin-tablewrap">
          <table class="admin-table">
            <thead><tr>${ENQUIRY_HEAD[kind].map((head) => `<th>${head}</th>`).join("")}</tr></thead>
            <tbody id="enquiryRows"></tbody>
          </table>
        </div>
      </div>
    `;

    renderEnquiryRows(kind);

    const search = q<HTMLInputElement>("#enquirySearch");
    search.addEventListener("input", () => {
      filters[kind].search = search.value.trim().toLowerCase();
      renderEnquiryRows(kind);
    });

    const status = q<HTMLSelectElement>("#enquiryStatus");
    status.addEventListener("change", () => {
      filters[kind].status = status.value;
      renderEnquiryRows(kind);
    });

    q<HTMLTableSectionElement>("#enquiryRows").addEventListener("click", (event) => {
      const row = (event.target as Element).closest<HTMLTableRowElement>("tr[data-id]");
      if (row) void openEnquiry(kind, row.dataset.id ?? "", false);
    });
  } catch (error) {
    main.innerHTML = errorBlock(error);
    bindRetry();
  }
}

function renderEnquiryRows(kind: EnquiryKind): void {
  const tbody = main.querySelector<HTMLTableSectionElement>("#enquiryRows");
  if (!tbody) return;

  const { status, search } = filters[kind];
  const rows = enquiryRows(kind).filter(
    (row) => (status === "all" || row.status === status) && matchesSearch(kind, row, search),
  );

  const count = main.querySelector<HTMLElement>("#enquiryCount");
  if (count) count.textContent = `${rows.length} of ${enquiryRows(kind).length}`;

  if (!rows.length) {
    tbody.innerHTML = `<tr><td colspan="5"><div class="admin-empty">${
      enquiryRows(kind).length ? "Nothing matches this filter." : "No enquiries yet. Website submissions will appear here."
    }</div></td></tr>`;
    return;
  }

  tbody.innerHTML = rows
    .map((row) => {
      const contact =
        kind === "orders"
          ? `${esc((row as Order).phone)}<span class="admin-cell-sub">${esc((row as Order).email ?? "No email")}</span>`
          : `${esc((row as Quote | Contact).phone)}<span class="admin-cell-sub">${esc((row as Quote | Contact).email ?? "No email")}</span>`;
      const context =
        kind === "quotes"
          ? `<span class="admin-cell-strong">${esc((row as Quote).material)}</span><span class="admin-cell-sub">${esc((row as Quote).quantity)} · ${esc((row as Quote).location)}</span>`
          : kind === "orders"
            ? `<span class="admin-cell-strong">${esc((row as Order).product)}</span><span class="admin-cell-sub">${esc((row as Order).quantity)} · ${esc((row as Order).delivery_location)}</span>`
            : `<span class="admin-cell-strong">${esc((row as Contact).subject)}</span><span class="admin-cell-sub">${esc(((row as Contact).message ?? "").slice(0, 84))}</span>`;

      return `<tr class="is-clickable" data-id="${esc(row.id)}">
        <td class="admin-cell-nowrap">${esc(fmtDate(row.created_at))}</td>
        <td class="admin-cell-strong">${esc(rowName(kind, row))}</td>
        <td class="admin-cell-nowrap">${contact}</td>
        <td>${context}</td>
        <td><span class="admin-badge" data-status="${esc(row.status)}">${esc(row.status)}</span></td>
      </tr>`;
    })
    .join("");
}

async function openEnquiry(kind: EnquiryKind, id: string, fromOverview: boolean): Promise<void> {
  const row = enquiryRows(kind).find((item) => item.id === id);
  if (!row) {
    toast("That enquiry is no longer loaded. Refresh the page.", "error");
    return;
  }

  const name = rowName(kind, row);
  const status = kind === "quotes" ? (row as Quote).status : kind === "orders" ? (row as Order).status : (row as Contact).status;
  const notes = (row as Quote | Order | Contact).admin_notes ?? "";
  const phone = (row as Quote | Order | Contact).phone ?? "";
  const email = (row as Quote | Order | Contact).email ?? "";
  const waNumber = phone.replace(/[^0-9]/g, "").replace(/^0/, "233");

  const detailRows: Array<[string, string]> = [];
  if (kind === "quotes") {
    const quote = row as Quote;
    detailRows.push(
      ["Received", esc(fmtDate(quote.created_at))],
      ["Location", esc(quote.location)],
      ["Material", esc(quote.material)],
      ["Quantity", esc(quote.quantity)],
      ["Phone", `<a href="tel:${esc(quote.phone)}">${esc(quote.phone)}</a>`],
      ["Email", quote.email ? `<a href="mailto:${esc(quote.email)}">${esc(quote.email)}</a>` : "Not provided"],
      ["Source", esc(quote.source ?? "Website")],
    );
  } else if (kind === "orders") {
    const order = row as Order;
    detailRows.push(
      ["Received", esc(fmtDate(order.created_at))],
      ["Delivery", esc(order.delivery_location)],
      ["Product", esc(order.product)],
      ["Quantity", esc(order.quantity)],
      ["Phone", `<a href="tel:${esc(order.phone)}">${esc(order.phone)}</a>`],
      ["Email", order.email ? `<a href="mailto:${esc(order.email)}">${esc(order.email)}</a>` : "Not provided"],
      ["Source", esc(order.source ?? "Website")],
    );
  } else {
    const contact = row as Contact;
    detailRows.push(
      ["Received", esc(fmtDate(contact.created_at))],
      ["Subject", esc(contact.subject)],
      ["Phone", `<a href="tel:${esc(contact.phone)}">${esc(contact.phone)}</a>`],
      ["Email", contact.email ? `<a href="mailto:${esc(contact.email)}">${esc(contact.email)}</a>` : "Not provided"],
    );
  }

  const message =
    kind === "contacts"
      ? ((row as Contact).message ?? "")
      : kind === "quotes"
        ? ((row as Quote).message ?? "")
        : ((row as Order).notes ?? "");

  openDialog(`
    <header class="admin-dialog__head">
      <div>
        <h2 class="admin-dialog__title">${ENQUIRY_LABEL[kind]}</h2>
        <p class="admin-dialog__sub">${esc(name)} · ${esc(fmtDate(row.created_at))}</p>
      </div>
      <button type="button" class="admin-close" data-close aria-label="Close">✕</button>
    </header>
    <form id="enquiryForm">
      <div class="admin-dialog__body">
        <dl class="admin-kv">
          ${detailRows.map(([label, value]) => `<dt>${label}</dt><dd>${value}</dd>`).join("")}
        </dl>
        <div class="field field--full">
          <label>Message</label>
          <div class="admin-message">${esc(message || "No message provided.")}</div>
        </div>
        <div class="admin-form" style="margin-top:16px">
          <div class="field">
            <label for="enquiryStatusField">Status</label>
            <select id="enquiryStatusField" name="status">
              ${STATUSES[kind].map(
                (option) => `<option value="${option}"${option === status ? " selected" : ""}>${option[0].toUpperCase()}${option.slice(1)}</option>`,
              ).join("")}
            </select>
          </div>
          <div class="field field--full">
            <label for="adminNotes">Internal notes</label>
            <textarea id="adminNotes" name="admin_notes" rows="3" placeholder="Called on 10 Dec, waiting for delivery address…">${esc(notes)}</textarea>
            <span class="field__hint">Only staff can see these notes.</span>
          </div>
        </div>
      </div>
      <div class="admin-dialog__foot">
        <button type="submit" class="admin-btn admin-btn--brand">Save changes</button>
        <button type="button" class="admin-btn admin-btn--danger" data-delete>Delete</button>
        <span class="admin-spacer"></span>
        ${phone ? `<a class="admin-btn admin-btn--ghost" href="https://wa.me/${esc(waNumber)}" target="_blank" rel="noopener">WhatsApp</a>` : ""}
        ${email ? `<a class="admin-btn admin-btn--ghost" href="mailto:${esc(email)}?subject=${encodeURIComponent(`Re: your ${ENQUIRY_LABEL[kind].toLowerCase()} — DK Agbo Construction`)}">Email</a>` : ""}
      </div>
    </form>
  `);

  const form = q<HTMLFormElement>("#enquiryForm", dialog);

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const submit = q<HTMLButtonElement>('button[type="submit"]', form);
    submit.disabled = true;
    const nextStatus = fieldValue(form, "status");
    const nextNotes = fieldValue(form, "admin_notes") || null;
    try {
      if (kind === "quotes") {
        await updateQuote(id, { status: nextStatus as QuoteStatus, admin_notes: nextNotes });
      } else if (kind === "orders") {
        await updateOrder(id, { status: nextStatus as OrderStatus, admin_notes: nextNotes });
      } else {
        await updateContact(id, { status: nextStatus as ContactStatus, admin_notes: nextNotes });
      }
      (row as Quote | Order | Contact).status = nextStatus as QuoteStatus;
      (row as Quote | Order | Contact).admin_notes = nextNotes;
      dialog.close();
      updateCounts();
      toast("Enquiry updated", "ok");
      await afterEnquiryChange(kind, fromOverview);
    } catch (error) {
      toast(errorMessage(error), "error");
    } finally {
      submit.disabled = false;
    }
  });

  const remove = q<HTMLButtonElement>("[data-delete]", dialog);
  remove.addEventListener("click", async () => {
    if (!window.confirm(`Delete this ${ENQUIRY_LABEL[kind].toLowerCase()} from ${name}? This cannot be undone.`)) return;
    remove.disabled = true;
    try {
      if (kind === "quotes") await deleteQuote(id);
      else if (kind === "orders") await deleteOrder(id);
      else await deleteContact(id);
      cache[kind] = (cache[kind] as Array<Quote | Order | Contact>).filter((item) => item.id !== id) as never;
      dialog.close();
      updateCounts();
      toast("Enquiry deleted", "ok");
      await afterEnquiryChange(kind, fromOverview);
    } catch (error) {
      toast(errorMessage(error), "error");
      remove.disabled = false;
    }
  });
}

async function afterEnquiryChange(kind: EnquiryKind, fromOverview: boolean): Promise<void> {
  if (fromOverview && currentView === "overview") await renderOverview();
  else if (currentView === "requests") await renderRequests();
  else if (currentView === kind) renderEnquiryRows(kind);
}

/* -------------------------------------------------------------------------- */
/* Company settings                                                           */
/* -------------------------------------------------------------------------- */
async function renderCompanySettings(): Promise<void> {
  main.innerHTML = loadingBlock("Loading company settings…");
  try {
    const settings = await fetchCompanySettings();

    main.innerHTML = `
      <form id="settingsForm" class="admin-card" novalidate>
        <div class="admin-card__head">
          <div>
            <h2 class="admin-card__title">Contact details used across the website</h2>
            <p class="admin-card__sub">Changing these updates the header, footer, contact page, quote/order sidebars, WhatsApp links and form confirmations the next time a page loads.</p>
          </div>
        </div>
        <div class="admin-card__body">
          <div class="admin-form">
            ${field("Company name", "company_name", { value: settings.company_name, required: true, full: true })}
            ${field("Company email", "email", { value: settings.email, required: true, type: "email", help: "Enquiries and email-copy links use this address." })}
            ${field("Phone number", "phone", { value: settings.phone, required: true, type: "tel", help: "Displayed on the site and used for click-to-call links." })}
            ${field("WhatsApp number", "whatsapp", { value: settings.whatsapp, required: true, type: "tel", help: "Digits only or international format, e.g. 233553230369." })}
            ${field("Postal address", "address", { value: settings.address, required: true, full: true, help: "Shown on the contact page and in the footer." })}
          </div>
          <div class="admin-settings-actions">
            <button type="submit" class="admin-btn admin-btn--brand">Save settings</button>
            <span class="admin-settings-note">Last updated ${esc(fmtDate(settings.updated_at) || "never")}.</span>
          </div>
        </div>
      </form>
    `;

    const form = q<HTMLFormElement>("#settingsForm");
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!form.reportValidity()) return;

      const submit = q<HTMLButtonElement>('button[type="submit"]', form);
      const note = q<HTMLElement>(".admin-settings-note", form);
      submit.disabled = true;
      submit.textContent = "Saving…";
      try {
        const saved = await saveCompanySettings({
          company_name: fieldValue(form, "company_name"),
          email: fieldValue(form, "email"),
          phone: fieldValue(form, "phone"),
          whatsapp: fieldValue(form, "whatsapp"),
          address: fieldValue(form, "address"),
          updated_by: staff?.user_id ?? null,
        });
        note.textContent = `Last updated ${fmtDate(saved.updated_at)}.`;
        toast("Company contact details saved", "ok");
      } catch (error) {
        toast(errorMessage(error), "error");
      } finally {
        submit.disabled = false;
        submit.textContent = "Save settings";
      }
    });
  } catch (error) {
    main.innerHTML = errorBlock(error);
    bindRetry();
  }
}

/* -------------------------------------------------------------------------- */
/* Staff profile                                                              */
/* -------------------------------------------------------------------------- */
function profileName(member: StaffMember): string {
  return member.full_name?.trim() || member.email.split("@")[0] || "Staff member";
}

function avatarMarkup(member: StaffMember): string {
  if (member.avatar_url) {
    return `<img src="${esc(member.avatar_url)}" alt="Profile photo of ${esc(profileName(member))}">`;
  }
  return `<span class="admin-avatar__fallback">${esc(initials(profileName(member)) || "DK")}</span>`;
}

async function renderProfile(): Promise<void> {
  main.innerHTML = loadingBlock("Loading your profile…");
  try {
    const check = await currentStaff();
    if (!check.staff) {
      showLogin("Your staff session has ended. Sign in again to update your profile.");
      return;
    }
    staff = check.staff;
    const member = staff;

    main.innerHTML = `
      <div class="admin-profile-layout">
        <aside class="admin-card admin-profile-card">
          <div class="admin-card__body">
            <div class="admin-avatar" id="profileAvatar">${avatarMarkup(member)}</div>
            <h2 class="admin-profile-card__name">${esc(profileName(member))}</h2>
            <p class="admin-profile-card__email">${esc(member.email)}</p>
            <span class="admin-pill admin-pill--on">${esc(member.role)}</span>
            <label class="admin-btn admin-btn--ghost admin-btn--small admin-avatar__upload">
              Change photo
              <input id="profileAvatarInput" type="file" accept="image/jpeg,image/png,image/webp,image/avif" hidden>
            </label>
            <p class="admin-avatar__hint" id="avatarHint">JPG, PNG, WebP or AVIF, up to 5 MB.</p>
            <dl class="admin-profile-meta">
              <dt>Member since</dt>
              <dd>${esc(fmtDate(member.created_at) || "—")}</dd>
              <dt>Last active</dt>
              <dd>${esc(fmtDate(member.last_seen_at) || "—")}</dd>
            </dl>
          </div>
        </aside>

        <div class="admin-card">
          <div class="admin-card__head">
            <div>
              <h2 class="admin-card__title">Your details</h2>
              <p class="admin-card__sub">This information identifies you inside the dashboard. It is not shown on the public website.</p>
            </div>
          </div>
          <div class="admin-card__body">
            <form id="profileForm" novalidate>
              <div class="admin-form">
                ${field("Full name", "full_name", { value: member.full_name ?? "", required: true, placeholder: "Theodore Agbo" })}
                ${field("Job title", "job_title", { value: member.job_title ?? "", placeholder: "Operations Manager" })}
                ${field("Phone number", "phone", { value: member.phone ?? "", type: "tel", placeholder: "+233 55 323 0369" })}
                <div class="field">
                  <label for="profileEmail">Email address</label>
                  <input id="profileEmail" type="email" value="${esc(member.email)}" disabled>
                  <span class="field__hint">Managed by Supabase Authentication.</span>
                </div>
                ${field("About you", "bio", { value: member.bio ?? "", rows: 4, full: true, placeholder: "Responsibilities, working hours or anything the team should know." })}
              </div>
              <div class="admin-settings-actions">
                <button type="submit" class="admin-btn admin-btn--brand">Save profile</button>
              </div>
            </form>
          </div>
        </div>
      </div>
    `;

    const avatarInput = q<HTMLInputElement>("#profileAvatarInput");
    const avatarPreview = q<HTMLElement>("#profileAvatar");
    const avatarHint = q<HTMLElement>("#avatarHint");

    avatarInput.addEventListener("change", async () => {
      const file = avatarInput.files?.[0];
      if (!file || !staff) return;

      avatarInput.disabled = true;
      avatarHint.textContent = "Uploading…";
      try {
        const upload = await uploadPublicImage(STORAGE_BUCKETS.avatars, file, staff.user_id);
        const updated = await updateStaffProfile(staff.user_id, { avatar_url: upload.publicUrl });
        staff = updated;
        avatarPreview.innerHTML = avatarMarkup(updated);
        avatarHint.textContent = "Photo updated.";
        toast("Profile photo updated", "ok");
      } catch (error) {
        avatarHint.textContent = "JPG, PNG, WebP or AVIF, up to 5 MB.";
        toast(errorMessage(error), "error");
      } finally {
        avatarInput.disabled = false;
        avatarInput.value = "";
      }
    });

    const form = q<HTMLFormElement>("#profileForm");
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!form.reportValidity() || !staff) return;

      const submit = q<HTMLButtonElement>('button[type="submit"]', form);
      submit.disabled = true;
      submit.textContent = "Saving…";
      try {
        const updated = await updateStaffProfile(staff.user_id, {
          full_name: fieldValue(form, "full_name"),
          job_title: fieldValue(form, "job_title") || null,
          phone: fieldValue(form, "phone") || null,
          bio: fieldValue(form, "bio") || null,
        });
        staff = updated;
        userEmail.textContent = profileName(updated);
        main.querySelector<HTMLElement>(".admin-profile-card__name")!.textContent = profileName(updated);
        toast("Profile saved", "ok");
      } catch (error) {
        toast(errorMessage(error), "error");
      } finally {
        submit.disabled = false;
        submit.textContent = "Save profile";
      }
    });
  } catch (error) {
    main.innerHTML = errorBlock(error);
    bindRetry();
  }
}

/* -------------------------------------------------------------------------- */
/* Login activity                                                             */
/* -------------------------------------------------------------------------- */
function loginEventLabel(event: LoginEventRow["event"]): string {
  if (event === "login") return "Signed in";
  if (event === "logout") return "Signed out";
  return "Failed attempt";
}

function deviceLabel(userAgent: string | null): string {
  if (!userAgent) return "Unknown device";
  const browser = /Edg\//.test(userAgent)
    ? "Edge"
    : /OPR\//.test(userAgent)
      ? "Opera"
      : /Firefox\//.test(userAgent)
        ? "Firefox"
        : /Chrome\//.test(userAgent)
          ? "Chrome"
          : /Safari\//.test(userAgent)
            ? "Safari"
            : "Browser";
  const system = /Windows/i.test(userAgent)
    ? "Windows"
    : /Android/i.test(userAgent)
      ? "Android"
      : /iPhone|iPad|iPod/i.test(userAgent)
        ? "iOS"
        : /Mac OS X/i.test(userAgent)
          ? "macOS"
          : /Linux/i.test(userAgent)
            ? "Linux"
            : "";
  return system ? `${browser} · ${system}` : browser;
}

async function renderActivity(): Promise<void> {
  main.innerHTML = loadingBlock("Loading login activity…");
  try {
    const events = await listLoginEvents(200);

    main.innerHTML = `
      <div class="admin-card">
        <div class="admin-card__head">
          <div>
            <h2 class="admin-card__title">Admin sign-in history</h2>
            <p class="admin-card__sub">Every successful sign-in, sign-out and failed attempt from this dashboard is recorded automatically.</p>
          </div>
          <span class="admin-pill">${events.length} ${events.length === 1 ? "event" : "events"}</span>
        </div>
        <div class="admin-tablewrap">
          <table class="admin-table">
            <thead><tr><th>When</th><th>Event</th><th>Account</th><th>Device</th></tr></thead>
            <tbody>
              ${
                events.length
                  ? events
                      .map(
                        (event) => `<tr>
                <td class="admin-cell-nowrap">${esc(fmtDate(event.created_at))}</td>
                <td><span class="admin-badge" data-event="${esc(event.event)}">${esc(loginEventLabel(event.event))}</span></td>
                <td class="admin-cell-strong">${esc(event.email || "Not recorded")}</td>
                <td><span class="admin-cell-strong">${esc(deviceLabel(event.user_agent))}</span><span class="admin-cell-sub">${esc((event.user_agent ?? "").slice(0, 90))}</span></td>
              </tr>`,
                      )
                      .join("")
                  : `<tr><td colspan="4"><div class="admin-empty">No sign-in activity yet. Future logins will appear here.</div></td></tr>`
              }
            </tbody>
          </table>
        </div>
      </div>
    `;
  } catch (error) {
    main.innerHTML = errorBlock(error);
    bindRetry();
  }
}

/* -------------------------------------------------------------------------- */
/* Catalogue                                                                  */
/* -------------------------------------------------------------------------- */
function catalogueRows(kind: CatalogueKind): Array<Product | Project | Testimonial> {
  return cache[kind] as Array<Product | Project | Testimonial>;
}

function catalogueMatches(kind: CatalogueKind, row: Product | Project | Testimonial, query: string, visibility: string): boolean {
  if (visibility === "active" && !(row as Product).is_active) return false;
  if (visibility === "hidden" && (row as Product).is_active) return false;
  if (!query) return true;
  const parts =
    kind === "products"
      ? [(row as Product).name, (row as Product).slug, (row as Product).category, (row as Product).tagline, (row as Product).description]
      : kind === "projects"
        ? [(row as Project).title, (row as Project).slug, (row as Project).category, (row as Project).location, (row as Project).materials, (row as Project).description]
        : [(row as Testimonial).name, (row as Testimonial).role, (row as Testimonial).location, (row as Testimonial).quote];
  return parts.filter(Boolean).join(" ").toLowerCase().includes(query);
}

async function renderCatalogue(kind: CatalogueKind): Promise<void> {
  main.innerHTML = loadingBlock("Loading content…");
  try {
    if (kind === "products") cache.products = await listAllProducts();
    else if (kind === "projects") cache.projects = await listAllProjects();
    else cache.testimonials = await listAllTestimonials();

    const addLabel = kind === "products" ? "Add product" : kind === "projects" ? "Add project" : "Add testimonial";
    topActions.innerHTML = `<button class="admin-btn admin-btn--brand" type="button" id="addItem">${addLabel}</button>`;
    q<HTMLButtonElement>("#addItem").addEventListener("click", () => {
      if (kind === "products") openProductEditor();
      else if (kind === "projects") openProjectEditor();
      else openTestimonialEditor();
    });

    main.innerHTML = `
      <div class="admin-toolbar">
        <div class="admin-search">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-3.5-3.5"></path></svg>
          <input class="admin-input" id="catalogueSearch" type="search" placeholder="Search ${kind}" value="${esc(catalogueFilters[kind].search)}">
        </div>
        <select class="admin-select" id="catalogueVisibility" aria-label="Filter by visibility">
          <option value="all"${catalogueFilters[kind].visibility === "all" ? " selected" : ""}>All items</option>
          <option value="active"${catalogueFilters[kind].visibility === "active" ? " selected" : ""}>Live on site</option>
          <option value="hidden"${catalogueFilters[kind].visibility === "hidden" ? " selected" : ""}>Hidden</option>
        </select>
        <span class="admin-count" id="catalogueCount"></span>
      </div>
      <div class="admin-cat-grid" id="catGrid"></div>
    `;

    const grid = q<HTMLDivElement>("#catGrid");
    grid.addEventListener("click", (event) => {
      const button = (event.target as Element).closest<HTMLButtonElement>("[data-action]");
      if (!button) return;
      const row = catalogueRows(kind).find((item) => item.id === button.dataset.id);
      if (!row) return;
      if (button.dataset.action === "edit") {
        if (kind === "products") openProductEditor(row as Product);
        else if (kind === "projects") openProjectEditor(row as Project);
        else openTestimonialEditor(row as Testimonial);
      } else if (button.dataset.action === "delete") {
        void removeCatalogueItem(kind, row);
      }
    });

    const search = q<HTMLInputElement>("#catalogueSearch");
    search.addEventListener("input", () => {
      catalogueFilters[kind].search = search.value.trim().toLowerCase();
      renderCatalogueCards(kind);
    });

    const visibility = q<HTMLSelectElement>("#catalogueVisibility");
    visibility.addEventListener("change", () => {
      catalogueFilters[kind].visibility = visibility.value;
      renderCatalogueCards(kind);
    });

    renderCatalogueCards(kind);
  } catch (error) {
    main.innerHTML = errorBlock(error);
    bindRetry();
  }
}

function renderCatalogueCards(kind: CatalogueKind): void {
  const grid = main.querySelector<HTMLDivElement>("#catGrid");
  if (!grid) return;

  const { search, visibility } = catalogueFilters[kind];
  const rows = catalogueRows(kind).filter((row) => catalogueMatches(kind, row, search, visibility));
  const count = main.querySelector<HTMLElement>("#catalogueCount");
  if (count) count.textContent = `${rows.length} of ${catalogueRows(kind).length}`;

  if (!rows.length) {
    grid.innerHTML = `<div class="admin-empty" style="grid-column:1/-1">${
      catalogueRows(kind).length ? "Nothing matches this filter." : "Nothing here yet — add your first item."
    }</div>`;
    return;
  }

  grid.innerHTML = rows
    .map((row) => {
      if (kind === "products") {
        const product = row as Product;
        return `<article class="admin-cat-card">
          <div class="admin-cat-card__thumb">${product.image_url ? `<img src="${esc(product.image_url)}" alt="" loading="lazy">` : `<div class="admin-cat-card__thumb--empty">No photo</div>`}</div>
          <div class="admin-cat-card__body">
            <h3 class="admin-cat-card__title">${esc(product.name)}</h3>
            <span class="admin-cat-card__meta">${esc(product.category)}${product.featured ? " · Featured" : ""}</span>
            <span><span class="admin-pill ${product.is_active ? "admin-pill--on" : "admin-pill--off"}">${product.is_active ? "Live" : "Hidden"}</span></span>
            <div class="admin-cat-card__actions">
              <button class="admin-btn admin-btn--ghost admin-btn--small" type="button" data-action="edit" data-id="${esc(product.id)}">Edit</button>
              <button class="admin-btn admin-btn--danger admin-btn--small" type="button" data-action="delete" data-id="${esc(product.id)}">Delete</button>
            </div>
          </div>
        </article>`;
      }

      if (kind === "projects") {
        const project = row as Project;
        return `<article class="admin-cat-card">
          <div class="admin-cat-card__thumb">${project.image_url ? `<img src="${esc(project.image_url)}" alt="" loading="lazy">` : `<div class="admin-cat-card__thumb--empty">No photo</div>`}</div>
          <div class="admin-cat-card__body">
            <h3 class="admin-cat-card__title">${esc(project.title)}</h3>
            <span class="admin-cat-card__meta">${esc(project.category)} · ${esc(project.location)}</span>
            <span><span class="admin-pill ${project.is_active ? "admin-pill--on" : "admin-pill--off"}">${project.is_active ? "Live" : "Hidden"}</span> <span class="admin-pill">${esc(project.status)}</span></span>
            <div class="admin-cat-card__actions">
              <button class="admin-btn admin-btn--ghost admin-btn--small" type="button" data-action="edit" data-id="${esc(project.id)}">Edit</button>
              <button class="admin-btn admin-btn--danger admin-btn--small" type="button" data-action="delete" data-id="${esc(project.id)}">Delete</button>
            </div>
          </div>
        </article>`;
      }

      const testimonial = row as Testimonial;
      return `<article class="admin-cat-card">
        <div class="admin-cat-card__body">
          <h3 class="admin-cat-card__title">${esc(testimonial.name)}</h3>
          <span class="admin-cat-card__meta">${esc(testimonial.role ?? "Client")}${testimonial.location ? ` · ${esc(testimonial.location)}` : ""}</span>
          <p class="admin-cell-sub" style="margin:0;display:block">“${esc(testimonial.quote.slice(0, 120))}${testimonial.quote.length > 120 ? "…" : ""}”</p>
          <span><span class="admin-pill ${testimonial.is_active ? "admin-pill--on" : "admin-pill--off"}">${testimonial.is_active ? "Live" : "Hidden"}</span> <span class="admin-pill">${testimonial.rating}★</span></span>
          <div class="admin-cat-card__actions">
            <button class="admin-btn admin-btn--ghost admin-btn--small" type="button" data-action="edit" data-id="${esc(testimonial.id)}">Edit</button>
            <button class="admin-btn admin-btn--danger admin-btn--small" type="button" data-action="delete" data-id="${esc(testimonial.id)}">Delete</button>
          </div>
        </div>
      </article>`;
    })
    .join("");
}

async function refreshCatalogue(kind: CatalogueKind): Promise<void> {
  if (kind === "products") cache.products = await listAllProducts();
  else if (kind === "projects") cache.projects = await listAllProjects();
  else cache.testimonials = await listAllTestimonials();
  if (currentView === kind) renderCatalogueCards(kind);
}

async function removeCatalogueItem(kind: CatalogueKind, row: Product | Project | Testimonial): Promise<void> {
  const label =
    kind === "products" ? (row as Product).name : kind === "projects" ? (row as Project).title : (row as Testimonial).name;
  if (!window.confirm(`Delete “${label}”? It will disappear from the live website.`)) return;
  try {
    if (kind === "products") await deleteProduct(row.id);
    else if (kind === "projects") await deleteProject(row.id);
    else await deleteTestimonial(row.id);
    toast("Deleted", "ok");
    await refreshCatalogue(kind);
  } catch (error) {
    toast(errorMessage(error), "error");
  }
}

/* -------------------------------------------------------------------------- */
/* Form controls                                                              */
/* -------------------------------------------------------------------------- */
interface FieldOptions {
  value?: string | number | null;
  required?: boolean;
  placeholder?: string;
  rows?: number;
  full?: boolean;
  help?: string;
  type?: string;
  min?: number;
  max?: number;
}

function field(label: string, name: string, options: FieldOptions = {}): string {
  const id = `f_${name}`;
  const value = options.value ?? "";
  const attrs = [
    `id="${id}"`,
    `name="${name}"`,
    options.required ? "required" : "",
    options.placeholder ? `placeholder="${esc(options.placeholder)}"` : "",
    options.min !== undefined ? `min="${options.min}"` : "",
    options.max !== undefined ? `max="${options.max}"` : "",
  ]
    .filter(Boolean)
    .join(" ");

  const control = options.rows
    ? `<textarea ${attrs} rows="${options.rows}">${esc(value)}</textarea>`
    : `<input ${attrs} type="${options.type ?? "text"}" value="${esc(value)}">`;

  return `<div class="field${options.full ? " field--full" : ""}">
    <label for="${id}">${esc(label)}${options.required ? ' <span class="req">*</span>' : ""}</label>
    ${control}
    ${options.help ? `<span class="field__hint">${esc(options.help)}</span>` : ""}
  </div>`;
}

function selectField(
  label: string,
  name: string,
  options: readonly string[],
  current: string,
  full = false,
): string {
  const id = `f_${name}`;
  return `<div class="field${full ? " field--full" : ""}">
    <label for="${id}">${esc(label)}</label>
    <select id="${id}" name="${name}">
      ${options
        .map((option) => `<option value="${esc(option)}"${option === current ? " selected" : ""}>${esc(option)}</option>`)
        .join("")}
    </select>
  </div>`;
}

function imageField(currentUrl: string, bucket: "product-images" | "project-images", hint: string): string {
  return `<div class="field field--full">
    <label for="f_image_url">Photo</label>
    <div class="admin-upload">
      <div class="admin-upload__preview" id="uploadPreview">${
        currentUrl ? `<img src="${esc(currentUrl)}" alt="">` : "No image"
      }</div>
      <div class="admin-upload__fields">
        <input id="f_image_url" name="image_url" type="url" value="${esc(currentUrl)}" placeholder="https://… or upload below">
        <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" data-upload="${bucket}">
        <span class="admin-upload__hint" id="uploadHint">${esc(hint)}</span>
      </div>
    </div>
  </div>`;
}

function wireImageUpload(): void {
  const input = dialog.querySelector<HTMLInputElement>("input[data-upload]");
  const urlField = dialog.querySelector<HTMLInputElement>("#f_image_url");
  const preview = dialog.querySelector<HTMLDivElement>("#uploadPreview");
  const hint = dialog.querySelector<HTMLElement>("#uploadHint");
  if (!input || !urlField || !preview) return;

  input.addEventListener("change", async () => {
    const file = input.files?.[0];
    if (!file) return;
    const bucket = input.dataset.upload as StorageBucket | undefined;
    if (!bucket) return;
    const original = hint?.textContent ?? "";
    if (hint) hint.textContent = "Uploading…";
    input.disabled = true;
    try {
      const result = await uploadPublicImage(bucket, file, bucket.replace("-images", ""));
      urlField.value = result.publicUrl;
      preview.innerHTML = `<img src="${esc(result.publicUrl)}" alt="">`;
      if (hint) hint.textContent = "Uploaded. Save to publish it.";
      toast("Image uploaded", "ok");
    } catch (error) {
      if (hint) hint.textContent = original;
      toast(errorMessage(error), "error");
    } finally {
      input.disabled = false;
      input.value = "";
    }
  });
}

/* -------------------------------------------------------------------------- */
/* Product editor                                                             */
/* -------------------------------------------------------------------------- */
function openProductEditor(product?: Product): void {
  const editing = Boolean(product);

  openDialog(`
    <header class="admin-dialog__head">
      <div>
        <h2 class="admin-dialog__title">${editing ? "Edit product" : "New product"}</h2>
        <p class="admin-dialog__sub">${editing ? `Last updated ${esc(fmtDate(product?.updated_at))}` : "Shown on the products page and order form."}</p>
      </div>
      <button type="button" class="admin-close" data-close aria-label="Close">✕</button>
    </header>
    <form id="editorForm">
      <div class="admin-dialog__body">
        <div class="admin-form">
          ${field("Name", "name", { value: product?.name ?? "", required: true, placeholder: "Sharp sand" })}
          ${field("Slug", "slug", { value: product?.slug ?? "", required: true, placeholder: "sharp-sand", help: "Used in links, e.g. order.html?product=sharp-sand" })}
          ${selectField("Category", "category", PRODUCT_CATEGORIES, product?.category ?? "sand")}
          ${field("Tagline", "tagline", { value: product?.tagline ?? "", placeholder: "Concrete grade" })}
          ${field("Description", "description", { value: product?.description ?? "", required: true, rows: 4, full: true })}
          ${imageField(product?.image_url ?? "", "product-images", "JPG, PNG, WebP or AVIF up to 5 MB. Uploads go to the product-images bucket.")}
          ${field("Unit label", "unit_label", { value: product?.unit_label ?? "Per trip" })}
          ${field("Price note", "price_note", { value: product?.price_note ?? "Price on request" })}
          ${field("Best for", "best_for", { value: (product?.best_for ?? []).join(", "), full: true, help: "Comma-separated chips shown on the card." })}
          ${field("Ordering options", "ordering_options", { value: (product?.ordering_options ?? []).join(", "), full: true, help: "Comma-separated, e.g. 20-yard trips, single trips." })}
          ${field("Sort order", "sort_order", { type: "number", value: product?.sort_order ?? 50, min: 0 })}
          <div class="field">
            <label>Visibility</label>
            <label class="admin-check"><input type="checkbox" name="is_active" ${product?.is_active !== false ? "checked" : ""}> Show on the website</label>
            <label class="admin-check"><input type="checkbox" name="featured" ${product?.featured ? "checked" : ""}> Featured product</label>
          </div>
        </div>
      </div>
      <div class="admin-dialog__foot">
        <button type="submit" class="admin-btn admin-btn--brand">${editing ? "Save changes" : "Create product"}</button>
        <button type="button" class="admin-btn admin-btn--ghost" data-close>Cancel</button>
        ${editing ? `<span class="admin-spacer"></span><button type="button" class="admin-btn admin-btn--danger" data-delete>Delete</button>` : ""}
      </div>
    </form>
  `);

  wireImageUpload();
  const form = q<HTMLFormElement>("#editorForm", dialog);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const submit = q<HTMLButtonElement>('button[type="submit"]', form);
    submit.disabled = true;
    try {
      const name = fieldValue(form, "name");
      await saveProduct({
        ...(product ? { id: product.id } : {}),
        name,
        slug: fieldValue(form, "slug") || slugify(name),
        category: fieldValue(form, "category") as Product["category"],
        tagline: fieldValue(form, "tagline") || null,
        description: fieldValue(form, "description"),
        image_url: fieldValue(form, "image_url") || null,
        unit_label: fieldValue(form, "unit_label") || "Per trip",
        price_note: fieldValue(form, "price_note") || "Price on request",
        best_for: toList(fieldValue(form, "best_for")),
        ordering_options: toList(fieldValue(form, "ordering_options")),
        sort_order: toNumber(fieldValue(form, "sort_order")),
        is_active: fieldChecked(form, "is_active"),
        featured: fieldChecked(form, "featured"),
      });
      dialog.close();
      toast(editing ? "Product updated" : "Product created", "ok");
      await refreshCatalogue("products");
    } catch (error) {
      toast(errorMessage(error), "error");
    } finally {
      submit.disabled = false;
    }
  });

  wireCatalogueDelete("products", product);
}

/* -------------------------------------------------------------------------- */
/* Project editor                                                             */
/* -------------------------------------------------------------------------- */
function openProjectEditor(project?: Project): void {
  const editing = Boolean(project);

  openDialog(`
    <header class="admin-dialog__head">
      <div>
        <h2 class="admin-dialog__title">${editing ? "Edit project" : "New project"}</h2>
        <p class="admin-dialog__sub">${editing ? `Last updated ${esc(fmtDate(project?.updated_at))}` : "Shown in the projects gallery."}</p>
      </div>
      <button type="button" class="admin-close" data-close aria-label="Close">✕</button>
    </header>
    <form id="editorForm">
      <div class="admin-dialog__body">
        <div class="admin-form">
          ${field("Title", "title", { value: project?.title ?? "", required: true, placeholder: "Labone Residence" })}
          ${field("Slug", "slug", { value: project?.slug ?? "", required: true, placeholder: "labone-residence" })}
          ${selectField("Category", "category", PROJECT_CATEGORIES, project?.category ?? "residential")}
          ${selectField("Status", "status", PROJECT_STATUSES, project?.status ?? "Completed")}
          ${field("Location", "location", { value: project?.location ?? "", required: true, placeholder: "Labone, Accra" })}
          ${field("Materials supplied", "materials", { value: project?.materials ?? "", placeholder: "Blocks, sharp sand" })}
          ${field("Description", "description", { value: project?.description ?? "", rows: 4, full: true })}
          ${imageField(project?.image_url ?? "", "project-images", "JPG, PNG, WebP or AVIF up to 5 MB. Uploads go to the project-images bucket.")}
          ${field("Sort order", "sort_order", { type: "number", value: project?.sort_order ?? 50, min: 0 })}
          <div class="field">
            <label>Visibility</label>
            <label class="admin-check"><input type="checkbox" name="is_active" ${project?.is_active !== false ? "checked" : ""}> Show on the website</label>
          </div>
        </div>
      </div>
      <div class="admin-dialog__foot">
        <button type="submit" class="admin-btn admin-btn--brand">${editing ? "Save changes" : "Create project"}</button>
        <button type="button" class="admin-btn admin-btn--ghost" data-close>Cancel</button>
        ${editing ? `<span class="admin-spacer"></span><button type="button" class="admin-btn admin-btn--danger" data-delete>Delete</button>` : ""}
      </div>
    </form>
  `);

  wireImageUpload();
  const form = q<HTMLFormElement>("#editorForm", dialog);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const submit = q<HTMLButtonElement>('button[type="submit"]', form);
    submit.disabled = true;
    try {
      const title = fieldValue(form, "title");
      await saveProject({
        ...(project ? { id: project.id } : {}),
        title,
        slug: fieldValue(form, "slug") || slugify(title),
        category: fieldValue(form, "category") as Project["category"],
        status: fieldValue(form, "status") as Project["status"],
        location: fieldValue(form, "location"),
        materials: fieldValue(form, "materials") || null,
        description: fieldValue(form, "description") || null,
        image_url: fieldValue(form, "image_url") || null,
        gallery: project?.gallery ?? [],
        sort_order: toNumber(fieldValue(form, "sort_order")),
        is_active: fieldChecked(form, "is_active"),
      });
      dialog.close();
      toast(editing ? "Project updated" : "Project created", "ok");
      await refreshCatalogue("projects");
    } catch (error) {
      toast(errorMessage(error), "error");
    } finally {
      submit.disabled = false;
    }
  });

  wireCatalogueDelete("projects", project);
}

/* -------------------------------------------------------------------------- */
/* Testimonial editor                                                         */
/* -------------------------------------------------------------------------- */
function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function openTestimonialEditor(testimonial?: Testimonial): void {
  const editing = Boolean(testimonial);
  const rating = String(testimonial?.rating ?? 5);

  openDialog(`
    <header class="admin-dialog__head">
      <div>
        <h2 class="admin-dialog__title">${editing ? "Edit testimonial" : "New testimonial"}</h2>
        <p class="admin-dialog__sub">${editing ? `Last updated ${esc(fmtDate(testimonial?.updated_at))}` : "Shown on the homepage and projects page."}</p>
      </div>
      <button type="button" class="admin-close" data-close aria-label="Close">✕</button>
    </header>
    <form id="editorForm">
      <div class="admin-dialog__body">
        <div class="admin-form">
          ${field("Client name", "name", { value: testimonial?.name ?? "", required: true, placeholder: "Kwame Asante" })}
          ${field("Role", "role", { value: testimonial?.role ?? "", placeholder: "Project Manager" })}
          ${field("Location", "location", { value: testimonial?.location ?? "", placeholder: "East Legon" })}
          ${selectField("Rating", "rating", ["5", "4", "3", "2", "1"], rating)}
          ${field("Quote", "quote", { value: testimonial?.quote ?? "", required: true, rows: 4, full: true })}
          ${field("Initials", "avatar_initials", { value: testimonial?.avatar_initials ?? "", placeholder: "KA", help: "Leave blank to use the first letters of the name." })}
          ${field("Sort order", "sort_order", { type: "number", value: testimonial?.sort_order ?? 50, min: 0 })}
          <div class="field">
            <label>Visibility</label>
            <label class="admin-check"><input type="checkbox" name="is_active" ${testimonial?.is_active !== false ? "checked" : ""}> Show on the website</label>
          </div>
        </div>
      </div>
      <div class="admin-dialog__foot">
        <button type="submit" class="admin-btn admin-btn--brand">${editing ? "Save changes" : "Create testimonial"}</button>
        <button type="button" class="admin-btn admin-btn--ghost" data-close>Cancel</button>
        ${editing ? `<span class="admin-spacer"></span><button type="button" class="admin-btn admin-btn--danger" data-delete>Delete</button>` : ""}
      </div>
    </form>
  `);

  const form = q<HTMLFormElement>("#editorForm", dialog);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const submit = q<HTMLButtonElement>('button[type="submit"]', form);
    submit.disabled = true;
    try {
      const name = fieldValue(form, "name");
      await saveTestimonial({
        ...(testimonial ? { id: testimonial.id } : {}),
        name,
        role: fieldValue(form, "role") || null,
        location: fieldValue(form, "location") || null,
        quote: fieldValue(form, "quote"),
        rating: toNumber(fieldValue(form, "rating")) || 5,
        avatar_initials: fieldValue(form, "avatar_initials") || initials(name) || null,
        sort_order: toNumber(fieldValue(form, "sort_order")),
        is_active: fieldChecked(form, "is_active"),
      });
      dialog.close();
      toast(editing ? "Testimonial updated" : "Testimonial created", "ok");
      await refreshCatalogue("testimonials");
    } catch (error) {
      toast(errorMessage(error), "error");
    } finally {
      submit.disabled = false;
    }
  });

  wireCatalogueDelete("testimonials", testimonial);
}

/* -------------------------------------------------------------------------- */
/* Shared delete button for editors                                           */
/* -------------------------------------------------------------------------- */
function wireCatalogueDelete(kind: CatalogueKind, item?: Product | Project | Testimonial): void {
  const button = dialog.querySelector<HTMLButtonElement>("[data-delete]");
  if (!button || !item) return;

  button.addEventListener("click", async () => {
    const label =
      kind === "products" ? (item as Product).name : kind === "projects" ? (item as Project).title : (item as Testimonial).name;
    if (!window.confirm(`Delete “${label}”? It will disappear from the live website.`)) return;
    button.disabled = true;
    try {
      if (kind === "products") await deleteProduct(item.id);
      else if (kind === "projects") await deleteProject(item.id);
      else await deleteTestimonial(item.id);
      dialog.close();
      toast("Deleted", "ok");
      await refreshCatalogue(kind);
    } catch (error) {
      toast(errorMessage(error), "error");
      button.disabled = false;
    }
  });
}

/* -------------------------------------------------------------------------- */
/* Session                                                                    */
/* -------------------------------------------------------------------------- */
async function enterApp(): Promise<void> {
  const check = await currentStaff();

  if (!check.staff) {
    await signOut();
    showLogin(
      check.missingTable
        ? "The staff allowlist has not been created yet. Run supabase/admin.sql in the Supabase SQL editor, then sign in again."
        : "This account is not on the staff allowlist. Ask the site owner to add your email in Supabase.",
    );
    return;
  }

  staff = check.staff;
  userEmail.textContent = profileName(staff);
  dbStatus.textContent = "Database connected";
  dbStatus.className = "admin-db is-ok";
  bootView.hidden = true;
  loginView.hidden = true;
  appView.hidden = false;

  void touchStaffPresence(staff.user_id).catch(() => {
    /* last_seen_at is optional monitoring; never block the dashboard for it. */
  });

  if (!location.hash || location.hash === "#") history.replaceState(null, "", "#/overview");
  await route();
  void refreshCounts();
}

async function boot(): Promise<void> {
  if (!isSupabaseConfigured()) {
    showLogin("Supabase is not configured, so the dashboard cannot connect. Check js/config.js.");
    dbStatus.textContent = "Supabase not configured";
    dbStatus.className = "admin-db is-bad";
    return;
  }

  const signedIn = await hasSession();
  if (signedIn) {
    await enterApp();
  } else {
    showLogin();
  }
}

/* -------------------------------------------------------------------------- */
/* Events                                                                     */
/* -------------------------------------------------------------------------- */
loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const email = emailInput.value.trim();
  const password = passwordInput.value;

  const emailInvalid = !email || !emailInput.checkValidity();
  const passwordInvalid = !password;
  markField(emailInput, emailInvalid);
  markField(passwordInput, passwordInvalid);
  if (emailInvalid || passwordInvalid) return;

  setLoginError(null);
  setLoginBusy(true);
  try {
    await signIn(email, password);
    try {
      await recordLoginEvent("login", email);
    } catch {
      /* Activity logging must never block a valid sign-in. */
    }
    await enterApp();
  } catch (error) {
    try {
      await recordLoginEvent("failed_login", email);
    } catch {
      /* The table may not exist yet; show the authentication error instead. */
    }
    setLoginError(authMessage(error));
  } finally {
    setLoginBusy(false);
  }
});

q<HTMLButtonElement>("#signOutBtn").addEventListener("click", async () => {
  try {
    await recordLoginEvent("logout", staff?.email ?? null);
  } catch {
    /* Keep signing out even if activity logging is unavailable. */
  }
  await signOut();
  staff = null;
  appView.hidden = true;
  loginView.hidden = false;
  bootView.hidden = true;
  passwordInput.value = "";
  showLogin();
});

menuToggle.addEventListener("click", () => {
  const open = !sidebar.classList.contains("is-open");
  sidebar.classList.toggle("is-open", open);
  menuToggle.setAttribute("aria-expanded", String(open));
  scrim.hidden = !open;
});

scrim.addEventListener("click", closeSidebar);

dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close();
});

window.addEventListener("hashchange", () => {
  if (!appView.hidden) void route();
});

void boot();
