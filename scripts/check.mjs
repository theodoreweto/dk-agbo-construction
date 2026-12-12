/* ==========================================================================
   Project checks — run with `npm run check`
   Verifies the Supabase integration is wired up, without needing credentials.
   ========================================================================== */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const problems = [];
const notes = [];

function read(file) {
  const full = path.join(root, file);
  if (!fs.existsSync(full)) {
    problems.push(`Missing file: ${file}`);
    return "";
  }
  return fs.readFileSync(full, "utf8");
}

function requireText(file, needles) {
  const body = read(file);
  for (const needle of needles) {
    if (!body.includes(needle)) problems.push(`${file} is missing: ${needle}`);
  }
}

/* -------------------------------------------------------------------------- */
/* Files                                                                      */
/* -------------------------------------------------------------------------- */
const required = [
  "package.json",
  ".env.example",
  ".gitignore",
  "supabase/schema.sql",
  "supabase/seed.sql",
  "supabase/admin.sql",
  "lib/supabase.ts",
  "types/database.ts",
  "services/index.ts",
  "services/quotes.ts",
  "services/orders.ts",
  "services/contacts.ts",
  "services/products.ts",
  "services/projects.ts",
  "services/testimonials.ts",
  "services/storage.ts",
  "services/admin.ts",
  "services/settings.ts",
  "src/main.ts",
  "src/forms.ts",
  "src/render.ts",
  "src/site-settings.ts",
  "src/admin.ts",
  "scripts/build.mjs",
  "js/config.js",
  "js/dk-supabase.js",
  "js/admin-app.js",
  "admin.html",
  "css/admin.css",
  "order.html",
];
for (const file of required) {
  if (!fs.existsSync(path.join(root, file))) problems.push(`Missing file: ${file}`);
}

/* -------------------------------------------------------------------------- */
/* SQL                                                                        */
/* -------------------------------------------------------------------------- */
const schema = read("supabase/schema.sql");
for (const table of ["quotes", "orders", "contacts", "products", "projects", "testimonials"]) {
  if (!schema.includes(`public.${table}`)) problems.push(`supabase/schema.sql is missing table ${table}`);
}
for (const fragment of [
  "enable row level security",
  "quotes_insert_public",
  "orders_insert_public",
  "contacts_insert_public",
  "products_read_active",
  "projects_read_active",
  "testimonials_read_active",
  "storage.buckets",
  "product-images",
  "project-images",
  "gallery-images",
  "public_read_media",
]) {
  if (!schema.includes(fragment)) problems.push(`supabase/schema.sql is missing: ${fragment}`);
}
const browserConfig = read("js/config.js");
if (/service_role|SERVICE_ROLE_KEY/i.test(browserConfig)) {
  problems.push("Never put a service_role key in the browser config.");
}

const adminSql = read("supabase/admin.sql");
for (const fragment of [
  "create table if not exists public.staff",
  "public.is_staff()",
  "staff_read_self",
  "staff_update_self",
  "staff_manage_media",
  "product-images",
  "public.company_settings",
  "company_settings_read_public",
  "public.admin_login_events",
  "login_events_read_staff",
  "staff-avatars",
  "public_read_avatars",
]) {
  if (!adminSql.includes(fragment)) problems.push(`supabase/admin.sql is missing: ${fragment}`);
}

const seed = read("supabase/seed.sql");
for (const slug of ["sharp-sand", "concrete-blocks", "chippings", "quarry-dust", "clay", "laterite"]) {
  if (!seed.includes(slug)) problems.push(`supabase/seed.sql is missing product ${slug}`);
}
for (const name of ["Kwame Asante", "Abena Mensah", "Joseph Okine", "Esi Frimpong"]) {
  if (!seed.includes(name)) problems.push(`supabase/seed.sql is missing testimonial ${name}`);
}

/* -------------------------------------------------------------------------- */
/* Pages and forms                                                            */
/* -------------------------------------------------------------------------- */
const formPages = {
  "index.html": "quote",
  "quote.html": "quote",
  "contact.html": "contact",
  "order.html": "order",
};
for (const [page, kind] of Object.entries(formPages)) {
  const html = read(page);
  if (!html.includes(`data-db-form="${kind}"`)) {
    problems.push(`${page} does not mark its form with data-db-form="${kind}"`);
  }
  if (!html.includes("js/config.js") || !html.includes("js/dk-supabase.js")) {
    problems.push(`${page} is missing js/config.js or js/dk-supabase.js`);
  }
  if (!html.includes('class="form-status"')) problems.push(`${page} is missing a .form-status region`);
}

for (const page of ["products.html", "projects.html", "index.html"]) {
  const html = read(page);
  if (!html.includes("js/dk-supabase.js")) problems.push(`${page} is missing js/dk-supabase.js`);
}

const order = read("order.html");
for (const field of ["name", "phone", "email", "location", "product", "quantity", "notes"]) {
  if (!order.includes(`name="${field}"`)) problems.push(`order.html is missing field ${field}`);
}
if (!order.includes('name="product"') || !order.includes("data-slug=")) {
  problems.push("order.html needs a product select with data-slug options.");
}

const mainJs = read("js/main.js");
for (const hook of ["window.DKSite", "refreshLightbox", "DKBackend"]) {
  if (!mainJs.includes(hook)) problems.push(`js/main.js is missing hook: ${hook}`);
}

/* -------------------------------------------------------------------------- */
/* Admin dashboard                                                            */
/* -------------------------------------------------------------------------- */
const adminHtml = read("admin.html");
if (!adminHtml.includes("js/config.js")) problems.push("admin.html is missing js/config.js");
if (!adminHtml.includes("js/admin-app.js")) problems.push("admin.html is missing js/admin-app.js");
for (const hook of ['id="loginForm"', 'id="adminMain"', 'id="signOutBtn"', 'data-view="settings"', 'data-view="profile"', 'data-view="activity"']) {
  if (!adminHtml.includes(hook)) problems.push(`admin.html is missing ${hook}`);
}

for (const page of ["about.html", "services.html", "credits.html", "updates.html"]) {
  const html = read(page);
  if (!html.includes("js/config.js") || !html.includes("js/dk-supabase.js")) {
    problems.push(`${page} is missing the contact-settings bundle (js/config.js + js/dk-supabase.js)`);
  }
}

/* -------------------------------------------------------------------------- */
/* Bundle and config                                                          */
/* -------------------------------------------------------------------------- */
const config = read("js/config.js");
if (!config.includes("window.DK_SUPABASE")) problems.push("js/config.js does not define window.DK_SUPABASE");
if (/https:\/\/YOUR-PROJECT/i.test(config)) {
  notes.push("js/config.js still contains the placeholder URL — site runs in static mode.");
}

const bundle = read("js/dk-supabase.js");
if (bundle.length < 50000) problems.push("js/dk-supabase.js looks too small — run `npm run build`.");
if (!bundle.includes("SUPABASE_NOT_CONFIGURED")) {
  problems.push("js/dk-supabase.js does not look like the built integration bundle.");
}

const adminBundle = read("js/admin-app.js");
if (adminBundle.length < 5000) problems.push("js/admin-app.js looks too small — run `npm run build`.");
if (!adminBundle.includes("staff allowlist")) {
  problems.push("js/admin-app.js does not look like the built admin bundle.");
}
if (!adminBundle.includes("Company settings") || !adminBundle.includes("Login activity")) {
  problems.push("js/admin-app.js is missing the settings/profile/login-activity screens — run `npm run build`.");
}

/* -------------------------------------------------------------------------- */
/* Result                                                                     */
/* -------------------------------------------------------------------------- */
console.log("");
if (notes.length) {
  for (const note of notes) console.log(`  note: ${note}`);
  console.log("");
}
if (problems.length) {
  console.error(`  ${problems.length} problem(s) found:`);
  for (const problem of problems) console.error(`   - ${problem}`);
  console.error("");
  process.exit(1);
}
console.log("  All checks passed.");
console.log("  - SQL schema, seed, staff allowlist, RLS and storage policies present");
console.log("  - Quote, order and contact forms connected");
console.log("  - Dynamic content, bundles and config in place");
console.log("  - Staff admin dashboard (auth, inbox, catalogue, uploads) wired up");
console.log("  - Company settings, staff profiles and login activity wired up");
console.log("");
