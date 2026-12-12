# Document Control

| Item | Detail |
| --- | --- |
| Document title | Technical Documentation |
| Project | DK Agbo Construction Ltd — Public Website and Staff Portal |
| Version | 1.0 |
| Status | Final draft |
| Date | December 2026 |
| Audience | Developers, maintainers and technical administrators |
| Live website | https://theodoreweto.github.io/dk-agbo-construction/ |
| Staff portal | https://theodoreweto.github.io/dk-agbo-construction/admin.html |
| Repository | https://github.com/theodoreweto/dk-agbo-construction |
| Supabase project | https://rhzxzlmblyovzgowqclq.supabase.co |
| Related document | Client Handover Documentation (`docs/client-handover.md`) |

**Scope of this document**

This is the developer reference for the codebase, database, security model, build process, deployment pipeline and maintenance procedures. It assumes familiarity with HTML, CSS, JavaScript or TypeScript, Git and relational databases. It does not replace the vendor documentation for GitHub, Supabase or the hosting provider.

**Repository conventions**

- The default branch is `main`.
- Pushing to `main` triggers production deployment through GitHub Actions.
- Generated files are committed so the site can be deployed without a build step on static hosts.
- SQL files are idempotent and safe to re-run unless a note says otherwise.

---

# 1. Project Overview

## 1.1 Summary

The project is a multi-page static marketing website with an optional Supabase backend and a staff administration single-page application. It targets sand winning, sand supply, concrete blocks, chippings, gravel, quarry materials and tipper haulage customers in Ghana.

The public site is plain HTML, CSS and JavaScript. TypeScript source in `src/`, `services/`, `lib/` and `types/` is bundled by esbuild into two browser artefacts: `js/dk-supabase.js` for the public site and `js/admin-app.js` for the staff portal. Supabase supplies Postgres, Auth, Storage and an auto-generated REST API. GitHub Pages hosts the static output; GitHub Actions builds, verifies and deploys it.

## 1.2 Architecture

```
                         +---------------------------+
                         |        Developer          |
                         |  edits source, runs build |
                         +-------------+-------------+
                                       |
                                  git push main
                                       |
                                       v
                         +---------------------------+
                         |       GitHub Actions      |
                         |  npm ci -> build -> check |
                         |  stage static files       |
                         +-------------+-------------+
                                       |
                                       v
                         +---------------------------+
                         |       GitHub Pages        |
                         |  HTML, CSS, JS, images    |
                         +------+-------------+------+
                                |             |
                   public pages |             | admin.html
                                v             v
                    +------------------------------------+
                    |              Supabase              |
                    |  Postgres + RLS                    |
                    |  Auth (email/password)             |
                    |  Storage (public image buckets)    |
                    |  PostgREST API over HTTPS          |
                    +------------------------------------+
```

## 1.3 Environments

| Environment | Purpose | Host | Data |
| --- | --- | --- | --- |
| Local static | Design and public-page work | `npx serve .` or `python -m http.server` | Static fallback, or the configured Supabase project |
| Local Node | Optional news API development | `node server.js` on port 3000 | `data/posts.json` |
| Production | Live website and staff portal | GitHub Pages | Live Supabase project |

The public site and the staff portal share one Supabase project. There is no separate staging database by default. If a staging environment is required, create a second Supabase project, run all three SQL files, and point a local `.env` at it. Never test destructive SQL against production.

## 1.4 Current status

- Public site deployed and reachable over HTTPS.
- Staff portal deployed and backed by Supabase Auth.
- Schema, seed and admin SQL are present in the repository.
- The live project may still require `supabase/admin.sql` if the Settings page reports a missing `company_settings` table or Login Activity is unavailable.
- Custom-domain metadata still references `www.dkagboconstruction.com`; the GitHub Pages URL is a preview.

---

# 2. Purpose of the System

## 2.1 Functional requirements

| ID | Requirement | Implementation |
| --- | --- | --- |
| FR-01 | Present company, services, products, projects and contact information | Static pages plus database-driven catalogue |
| FR-02 | Capture quote requests | Homepage quick quote and `quote.html` → `quotes` |
| FR-03 | Capture order requests | `order.html` → `orders` |
| FR-04 | Capture general messages | `contact.html` → `contacts` |
| FR-05 | Provide a secure staff inbox | `admin.html` SPA with Supabase Auth and RLS |
| FR-06 | Allow staff to manage catalogue content | Product, project and testimonial editors |
| FR-07 | Allow staff to edit company contact details once | `company_settings` and public hydration |
| FR-08 | Restrict access to allowlisted staff | `staff` table plus `public.is_staff()` |
| FR-09 | Record authentication activity | `admin_login_events` audit table |
| FR-10 | Continue to work without a backend | Static fallback content and WhatsApp form flow |
| FR-11 | Deploy automatically from version control | GitHub Actions workflow |
| FR-12 | Provide handover and maintenance documentation | `docs/` and this document |

## 2.2 Non-functional requirements

| Area | Requirement | Notes |
| --- | --- | --- |
| Performance | Fast first load on mobile data | Static HTML/CSS/JS, compressed bundles, lazy images |
| Availability | Resilient to backend outage | Content fallback; forms degrade to WhatsApp |
| Security | No privileged secrets in the browser | Publishable key only; RLS on every table |
| Privacy | Enquiries not readable by anonymous visitors | Insert-only public grants, no anon select policy |
| Maintainability | Content editable without code | Staff portal and database-backed content |
| Portability | Host on any static provider | Relative paths, no server-side rendering |
| Accessibility | Keyboard-operable navigation and forms | Native controls, focus states, reduced-motion support |
| Browser support | Modern evergreen browsers | Chrome, Edge, Firefox, Safari, iOS and Android |

## 2.3 Constraints

- GitHub Pages is static: no server-side rendering, no `/api`, no custom response headers.
- The Supabase publishable key is public by design.
- The browser cannot be trusted; all authorisation must be enforced in Postgres.
- The optional Node server is unsuitable for production as-is because it stores sessions in memory and keeps data in a JSON file.
- Email and SMS delivery are outside the current architecture.

---

# 3. Features Implemented

## 3.1 Public site

| Feature | Implementation | Files |
| --- | --- | --- |
| Responsive multi-page layout | Shared header/footer and CSS tokens | `*.html`, `css/style.css`, `css/responsive.css` |
| Mobile drawer | Toggle, focus handling, body scroll lock | `js/main.js`, `css/style.css` |
| Product catalogue | Database load, category filters, fallback markup | `src/main.ts`, `services/products.ts`, `src/render.ts` |
| Project gallery | Database load, category filters, lightbox | `src/main.ts`, `services/projects.ts` |
| Testimonials | Database load and slider | `src/main.ts`, `services/testimonials.ts` |
| Contact-detail hydration | Applies `company_settings` to marked elements | `src/site-settings.ts` |
| Forms | Validation, submission, duplicate guard, status UI | `src/forms.ts`, `js/main.js` |
| News feed | JSON/local fallback, filters, search, detail modal | `js/news.js`, `js/posts-store.js`, `data/posts.json` |
| SEO metadata | Per-page title, description, canonical, Open Graph | `*.html` |
| Image credits | Attribution page and credits file | `credits.html`, `images/CREDITS.md` |
| 404 page | Static not-found page | `404.html` |

## 3.2 Staff portal

| Feature | Implementation | Authorisation |
| --- | --- | --- |
| Sign-in | `signIn()` using `auth.signInWithPassword` | Supabase Auth |
| Session restore | `hasSession()` / `currentStaff()` on boot | Auth session plus `staff` row |
| Overview counts | Parallel reads of quotes, orders, contacts and catalogue | RLS staff policies |
| Unified inbox | Merged, sorted list of the three enquiry tables | RLS staff policies |
| Enquiry detail | Dialog with click-to-call, mailto, source and notes | RLS staff policies |
| Status updates | `updateQuote`, `updateOrder`, `updateContact` | RLS staff policies |
| Internal notes | `admin_notes` column | RLS staff policies |
| Delete enquiry | `deleteQuote`, `deleteOrder`, `deleteContact` | RLS staff policies |
| Product CRUD | `saveProduct`, `deleteProduct`, `setProductActive` | RLS staff policies |
| Project CRUD | `saveProject`, `deleteProject`, `setProjectActive` | RLS staff policies |
| Testimonial CRUD | `saveTestimonial`, `deleteTestimonial`, `setTestimonialActive` | RLS staff policies |
| Image upload | `uploadPublicImage` with client-side validation | Staff storage policy |
| Company settings | `fetchCompanySettings`, `saveCompanySettings` | Public read, staff write |
| Staff profile | `updateStaffProfile`, avatar upload | Own-row update policy |
| Login activity | `recordLoginEvent`, `listLoginEvents`, `touchStaffPresence` | Staff read, scoped insert |

## 3.3 Legacy and optional features

| Feature | Status | Notes |
| --- | --- | --- |
| Node posts API (`server.js`) | Optional, not used in production | Serves and edits `data/posts.json`; password from `ADMIN_PASSWORD` |
| Browser posts store (`js/posts-store.js`) | Fallback | Powers Updates when no API or Supabase is present |
| Legacy editor (`js/admin.js`) | Superseded | Not loaded by `admin.html` |
| Netlify configuration | Optional | Static publish, headers, pretty-URL redirects |

## 3.4 Explicit non-features

- Online payments or deposits.
- Automatic transactional email or SMS.
- Customer accounts or order tracking.
- Inventory quantities or stock reservation.
- Multi-language content.
- Server-side image optimisation.
- Automated end-to-end or visual regression tests.

---

# 4. Technology Stack

## 4.1 Runtime and dependencies

| Component | Version | Role |
| --- | --- | --- |
| Node.js | 20 in CI; 18+ documented | Build and check scripts |
| npm | Bundled with Node | Dependency installation |
| `@supabase/supabase-js` | `^2.49.1` (installed 2.120.0) | Browser client for database, auth and storage |
| `esbuild` | `^0.25.0` (installed 0.25.12) | TypeScript bundling and minification |
| `typescript` | `^5.8.2` (installed 5.9.3) | Type checking |
| Supabase platform | Managed | Postgres, Auth, Storage, PostgREST |
| GitHub Actions | `actions/checkout@v4`, `setup-node@v4`, `configure-pages@v5`, `upload-pages-artifact@v3`, `deploy-pages@v4` | CI/CD |
| GitHub Pages | Managed | Static hosting |

No client-side framework is used. The staff portal is a small hand-written SPA built with template strings and DOM APIs.

## 4.2 Why these choices

| Choice | Rationale | Trade-off |
| --- | --- | --- |
| Static HTML/CSS/JS | Fast, cheap, portable, easy to inspect | Repetition across pages; no server rendering |
| TypeScript for integration code | Catches schema and API mistakes at build time | Adds a build step |
| esbuild | Very fast, minimal configuration | Limited plugin ecosystem compared with webpack |
| Supabase | Managed Postgres, Auth, Storage and REST in one platform | Vendor dependency; plan limits apply |
| Row Level Security | Authorisation close to the data | Policies must be maintained with schema changes |
| GitHub Pages + Actions | Free HTTPS hosting and simple CI/CD | Static only; no custom headers; preview subpath |
| Relative asset paths | Works on project pages and custom domains | Must be preserved in new pages |

## 4.3 Build outputs

| File | Source | Purpose |
| --- | --- | --- |
| `js/config.js` | Generated from `SUPABASE_URL` and `SUPABASE_ANON_KEY` | Sets `window.DK_SUPABASE` |
| `js/dk-supabase.js` | `src/main.ts` and imported services | Public hydration and form submissions |
| `js/admin-app.js` | `src/admin.ts` and imported services | Staff portal SPA |

The bundles are IIFEs targeting ES2019, minified, with no source maps and no legal comments.

## 4.4 Configuration detection

`lib/supabase.ts` treats Supabase as configured only when:

- the URL matches `^https?://` and does not contain `your-project` or `example.com`;
- the key is longer than 20 characters and does not match a placeholder such as `your-anon` or `your-publishable`.

When not configured, `getSupabase()` returns `null`, public content falls back to static markup, and forms use the non-database flow.

---

# 5. Project Structure

## 5.1 Top level

| Path | Responsibility |
| --- | --- |
| `*.html` | Public pages, staff portal and 404 |
| `css/` | Design tokens, layout, components, responsive rules and admin styles |
| `js/` | Hand-written browser scripts and generated bundles |
| `lib/` | Supabase client singleton, config detection and storage URL helpers |
| `services/` | Reusable data-access functions |
| `src/` | Application entry points and UI logic |
| `types/` | TypeScript mirror of the database schema |
| `supabase/` | Schema, admin hardening and seed SQL |
| `scripts/` | Build, verification and documentation generation |
| `images/` | Logo, photography, favicons and credits |
| `data/` | News feed JSON |
| `docs/` | Client and technical documentation |
| `.github/workflows/` | Deployment workflow |
| `server.js` | Optional zero-dependency Node server |
| `netlify.toml` | Optional Netlify/Cloudflare configuration |

## 5.2 Source dependency graph

```
src/main.ts
  ├── src/forms.ts
  │     ├── services/index.ts
  │     │     ├── services/quotes.ts
  │     │     ├── services/orders.ts
  │     │     ├── services/contacts.ts
  │     │     ├── services/products.ts
  │     │     ├── services/projects.ts
  │     │     ├── services/testimonials.ts
  │     │     ├── services/storage.ts
  │     │     └── services/settings.ts
  │     └── src/site-settings.ts
  ├── src/render.ts
  └── src/site-settings.ts

src/admin.ts
  ├── services/admin.ts
  ├── services/settings.ts
  └── types/database.ts

Both entry points
  └── lib/supabase.ts
        └── @supabase/supabase-js
```

## 5.3 Source-of-truth rules

| Concern | Source of truth | Do not edit |
| --- | --- | --- |
| Public markup | `*.html` | — |
| Styling | `css/*.css` | — |
| Browser behaviour | `src/*.ts`, `js/main.js`, `js/news.js` | Generated bundles |
| Data access | `services/*.ts` | — |
| Database structure | `supabase/*.sql` and the live Supabase project | `types/database.ts` without a rebuild |
| Supabase credentials | `.env` and repository secrets | `js/config.js` by hand |
| Content | Supabase tables | Generated bundles |
| Deployment | `.github/workflows/deploy-pages.yml` | — |

---

# 6. Database Design

## 6.1 Entity relationship model

```
auth.users (Supabase managed)
    | 1
    | 0..1
public.staff --------------------------+
    |                                   |
    |                                   |
    | (updated_by)                      | (user_id)
    v                                   v
public.company_settings        public.admin_login_events

public.quotes          public.products
public.orders          public.projects
public.contacts        public.testimonials
```

The three enquiry tables and the three content tables are independent. There are no foreign keys between them. `staff` references `auth.users` and cascades on user deletion. `company_settings.updated_by` and `admin_login_events.user_id` reference `auth.users` with `on delete set null`.

A deliberate design choice is that enquiry records keep a copy of the customer's name, phone and email rather than referencing a customer table. This preserves the request as submitted and avoids collecting more personal data than necessary.

## 6.2 Keys and constraints

| Table | Primary key | Unique constraints | Check constraints |
| --- | --- | --- | --- |
| `quotes` | `id` UUID | — | name 1–120, phone 7–40, location 2–200, material 1–120, quantity 1–160, message ≤4000, email format, status enum |
| `orders` | `id` UUID | — | customer name 1–120, phone 7–40, delivery location 2–200, product 1–120, quantity 1–160, notes ≤4000, email format, status enum |
| `contacts` | `id` UUID | — | name 1–120, phone 7–40, subject 1–120, message 1–4000, email format, status enum |
| `products` | `id` UUID | `slug` | slug `^[a-z0-9-]+$`, category enum, name length |
| `projects` | `id` UUID | `slug` | slug pattern, category enum, status `Completed`/`Ongoing` |
| `testimonials` | `id` UUID | `name` | rating 1–5, quote 1–1200, initials 1–3 |
| `staff` | `user_id` UUID → `auth.users` | `email` | role `admin`/`editor` |
| `company_settings` | `id` text = `main` | — | `id = 'main'` |
| `admin_login_events` | `id` UUID | — | event `login`/`logout`/`failed_login` |

## 6.3 Indexes

| Index | Table | Columns |
| --- | --- | --- |
| `quotes_created_at_idx` | `quotes` | `created_at desc` |
| `quotes_status_idx` | `quotes` | `status` |
| `orders_created_at_idx` | `orders` | `created_at desc` |
| `orders_status_idx` | `orders` | `status` |
| `contacts_created_at_idx` | `contacts` | `created_at desc` |
| `contacts_status_idx` | `contacts` | `status` |
| `products_active_sort_idx` | `products` | `is_active, sort_order` |
| `products_category_idx` | `products` | `category` |
| `projects_active_sort_idx` | `projects` | `is_active, sort_order` |
| `projects_category_idx` | `projects` | `category` |
| `testimonials_active_sort_idx` | `testimonials` | `is_active, sort_order` |
| `admin_login_events_created_idx` | `admin_login_events` | `created_at desc` |

## 6.4 Triggers and helper functions

**`public.set_updated_at()`**

A PL/pgSQL trigger function that sets `new.updated_at = now()` on update. It uses `security invoker` and an empty `search_path`. It is attached to all six content/enquiry tables, `staff` and `company_settings`.

**`public.is_staff()`**

A `security definer` SQL function with an empty `search_path`. It returns true when `auth.uid()` exists in `public.staff`. Execute is revoked from `public` and granted only to `authenticated`. Every staff policy calls this function, which avoids recursive policy evaluation on `staff`.

**Why security definer is safe here**

- The function only reads a boolean from a controlled table.
- `search_path` is fixed to an empty string and objects are schema-qualified.
- Execute permission is limited to authenticated users.
- It does not accept user input.

## 6.5 Timestamps and ordering

- All records have `created_at` and `updated_at` with timezone.
- Enquiry lists order by `created_at desc` so the newest request appears first.
- Catalogue lists order by `sort_order` ascending, then a stable secondary field (name or title).
- `created_at` is set by the database, not the browser.

## 6.6 Data types

| Domain | Type | Notes |
| --- | --- | --- |
| Identifiers | `uuid` | Generated by `gen_random_uuid()` or client-side `crypto.randomUUID()` |
| Text | `text` with check constraints | Avoids arbitrary length input |
| Enumerations | `text` with `check` | Easier to extend than native enums |
| Arrays | `text[]` | `best_for`, `ordering_options`, `gallery` |
| Ratings | `smallint` | 1–5 |
| Timestamps | `timestamptz` | UTC storage, local display |
| Booleans | `boolean` | Visibility and featured flags |

---

# 7. Supabase Integration

## 7.1 Client initialisation

`lib/supabase.ts` exports:

| Function | Behaviour |
| --- | --- |
| `getSupabaseConfig()` | Reads `window.DK_SUPABASE`, trims values and removes trailing slashes |
| `isSupabaseConfigured()` | Validates URL and key shape |
| `getSupabase()` | Returns a cached typed client or `null` |
| `createId()` | Generates a UUID using `crypto.randomUUID()` with a manual fallback |
| `resolveImageUrl()` | Converts storage paths to public URLs; passes absolute and `images/` paths through |
| `STORAGE_BUCKETS` | Maps product, project, gallery and avatar bucket names |

Client options:

```ts
createClient<Database>(url, anonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
  },
  global: {
    headers: { "x-application-name": "dk-agbo-website" },
  },
});
```

`persistSession` allows the staff portal to survive reloads. `detectSessionInUrl` is false because the portal does not use magic-link or OAuth redirects.

## 7.2 Service layer

| Module | Exports | Access |
| --- | --- | --- |
| `services/quotes.ts` | `createQuote` | Anonymous insert |
| `services/orders.ts` | `createOrder` | Anonymous insert |
| `services/contacts.ts` | `createContact` | Anonymous insert |
| `services/products.ts` | `listProducts`, `getProductBySlug` | Public read of active rows |
| `services/projects.ts` | `listProjects` | Public read of active rows |
| `services/testimonials.ts` | `listTestimonials` | Public read of active rows |
| `services/storage.ts` | `uploadPublicImage`, `removePublicImage` | Staff upload |
| `services/settings.ts` | `fetchCompanySettings`, `getCompanySettingsSafe`, `saveCompanySettings` | Public read, staff write |
| `services/admin.ts` | Auth, inbox, CRUD, profiles, login events | Staff |

The public services return `[]` or a default when Supabase is not configured. Create functions throw `SUPABASE_NOT_CONFIGURED` so the caller can fall back.

## 7.3 Read patterns

- Public catalogue reads filter `is_active = true` and order by `sort_order`, then name/title.
- Staff catalogue reads include inactive rows so hidden items can be restored.
- Enquiry reads order newest first.
- Settings use `maybeSingle()` because the table should contain exactly one row with `id = 'main'`.
- Login events use an explicit limit (default 100) to cap payload size.

## 7.4 Write patterns

- Public forms create the UUID in the browser, then insert only customer-facing columns. This avoids needing a `select` policy just to read the inserted row back.
- All strings are trimmed before insertion.
- Empty optional email is written as `null`.
- Status changes use targeted updates by `id`.
- Catalogue saves normalise arrays and slugs before writing.
- `updated_at` is set by the database trigger, and settings updates also send a timestamp explicitly.

## 7.5 Error handling

| Situation | Behaviour |
| --- | --- |
| Supabase not configured | Public fallback; forms use local preview/WhatsApp; admin cannot sign in |
| Network failure | Form shows an error and offers the WhatsApp fallback |
| RLS denial | Error surfaced to the user; staff portal shows a permission message |
| Missing table | `PGRST205` surfaced with setup guidance, especially for `company_settings` and `admin_login_events` |
| Missing staff row | Portal signs the user out and explains that the allowlist is not configured |
| Storage rejection | Upload shows the server error; client-side validation catches type and size first |

## 7.6 Fallback behaviour

`src/main.ts` checks whether Supabase is configured before hydrating. If not, it leaves the existing markup untouched. `src/forms.ts` is only delegated to when the client exists; otherwise `js/main.js` runs the original preview flow. This is why the site remains usable with no backend.

---

# 8. Database Tables and Their Purpose

## 8.1 `quotes`

Purpose: quote requests from the homepage quick form and the dedicated quote page.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid | Primary key; generated by the browser |
| `created_at` | timestamptz | Default `now()` |
| `updated_at` | timestamptz | Trigger-maintained |
| `name` | text | 1–120 characters |
| `phone` | text | 7–40 characters |
| `email` | text | Optional, format checked |
| `location` | text | Delivery or site location |
| `material` | text | Requested material |
| `quantity` | text | From the form, or extracted from notes |
| `message` | text | Optional, up to 4000 characters |
| `source` | text | Form subject, for attribution |
| `status` | text | `new`, `contacted`, `quoted`, `won`, `lost`, `archived` |
| `admin_notes` | text | Internal only |

The homepage form has no quantity field. `quantityForQuote()` extracts up to three quantity phrases from the notes, or falls back to `As described in message` or `To be confirmed`.

## 8.2 `orders`

Purpose: simple order requests. Payment and dispatch are confirmed offline.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid | Primary key |
| `created_at` / `updated_at` | timestamptz | As above |
| `customer_name` | text | 1–120 characters |
| `phone` | text | 7–40 characters |
| `email` | text | Optional |
| `delivery_location` | text | 2–200 characters |
| `product` | text | Product name from the form |
| `quantity` | text | Requested quantity |
| `notes` | text | Optional, up to 4000 characters |
| `source` | text | Form subject |
| `status` | text | `pending`, `confirmed`, `dispatched`, `delivered`, `cancelled` |
| `admin_notes` | text | Internal only |

## 8.3 `contacts`

Purpose: general messages from the contact page.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid | Primary key |
| `created_at` / `updated_at` | timestamptz | As above |
| `name` | text | 1–120 characters |
| `phone` | text | 7–40 characters |
| `email` | text | Optional |
| `subject` | text | 1–120 characters |
| `message` | text | 1–4000 characters |
| `status` | text | `new`, `read`, `replied`, `archived` |
| `admin_notes` | text | Internal only |

## 8.4 `products`

Purpose: catalogue displayed on the products page and used for order prefill.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid | Primary key |
| `slug` | text | Unique, lowercase letters, digits and hyphens |
| `name` | text | Display name |
| `category` | text | `sand`, `blocks`, `aggregates`, `quarry` |
| `tagline` | text | Short supporting line |
| `description` | text | Required |
| `image_url` | text | Root-relative path or storage path |
| `best_for` | text[] | Bullet list |
| `ordering_options` | text[] | Load/trip options |
| `unit_label` | text | Default `Per trip` |
| `price_note` | text | Default `Price on request` |
| `sort_order` | integer | Ascending display order |
| `is_active` | boolean | Public visibility |
| `featured` | boolean | Homepage emphasis |

## 8.5 `projects`

Purpose: project gallery for the homepage and projects page.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid | Primary key |
| `slug` | text | Unique |
| `title` | text | Display title |
| `category` | text | `residential`, `commercial`, `roads`, `infrastructure` |
| `location` | text | Project location |
| `materials` | text | Materials supplied |
| `description` | text | Optional narrative |
| `image_url` | text | Cover image |
| `status` | text | `Completed` or `Ongoing` |
| `gallery` | text[] | Optional additional image paths |
| `sort_order` | integer | Display order |
| `is_active` | boolean | Public visibility |

## 8.6 `testimonials`

Purpose: client quotes in the homepage slider.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid | Primary key |
| `name` | text | Unique client name |
| `role` | text | Job title or company |
| `location` | text | Client location |
| `quote` | text | 1–1200 characters |
| `rating` | smallint | 1–5 |
| `avatar_initials` | text | 1–3 characters |
| `sort_order` | integer | Display order |
| `is_active` | boolean | Public visibility |

## 8.7 `staff`

Purpose: allowlist and profile data for portal users.

| Column | Type | Notes |
| --- | --- | --- |
| `user_id` | uuid | Primary key, references `auth.users` with cascade delete |
| `email` | text | Unique |
| `role` | text | `admin` or `editor` |
| `created_at` | timestamptz | Default `now()` |
| `full_name` | text | Added by `admin.sql` |
| `job_title` | text | Added by `admin.sql` |
| `phone` | text | Added by `admin.sql` |
| `avatar_url` | text | Storage path or URL |
| `bio` | text | Short biography |
| `last_seen_at` | timestamptz | Updated by the portal presence helper |
| `updated_at` | timestamptz | Trigger-maintained |

Staff may update only profile columns, not `role` or `email`.

## 8.8 `company_settings`

Purpose: single source of truth for public contact details.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | text | Primary key, fixed to `main` |
| `company_name` | text | Default `DK Agbo Construction Ltd` |
| `email` | text | Default `jagbo4828@gmail.com` |
| `phone` | text | Default `+233 55 323 0369` |
| `whatsapp` | text | Default `233553230369` |
| `address` | text | Default `P.O Box HP 101, Ho` (GPS address `VA-2656-6053` is shown separately) |
| `updated_by` | uuid | References `auth.users`, `on delete set null` |
| `updated_at` | timestamptz | Trigger-maintained |

The row is inserted with defaults by `admin.sql` and can be read anonymously.

## 8.9 `admin_login_events`

Purpose: audit trail for authentication.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid | Primary key |
| `user_id` | uuid | Nullable for failed attempts; references `auth.users` with `on delete set null` |
| `email` | text | Email attempted or authenticated |
| `event` | text | `login`, `logout`, `failed_login` |
| `user_agent` | text | Browser user agent |
| `created_at` | timestamptz | Default `now()` |

Anonymous inserts are allowed only for `failed_login` with `user_id is null`. Staff inserts must match `auth.uid()` and pass `is_staff()`. Staff can read and delete.

---

# 9. File and Folder Structure

## 9.1 Complete tree

```
dk-agbo-construction/
├── .github/
│   └── workflows/
│       └── deploy-pages.yml
├── css/
│   ├── style.css
│   ├── sections.css
│   ├── components.css
│   ├── pages.css
│   ├── responsive.css
│   └── admin.css
├── data/
│   └── posts.json
├── docs/
│   ├── client-handover.md
│   ├── technical-documentation.md
│   ├── client-handover.html
│   ├── technical-documentation.html
│   └── index.html
├── images/
│   ├── dk-agbo-logo.png
│   ├── company logo.png
│   ├── hero.jpg
│   ├── about.jpg
│   ├── services and project photography
│   ├── product photography
│   ├── favicons
│   └── CREDITS.md
├── js/
│   ├── main.js
│   ├── news.js
│   ├── posts-store.js
│   ├── icons.js
│   ├── admin.js
│   ├── config.js          generated
│   ├── dk-supabase.js     generated
│   └── admin-app.js       generated
├── lib/
│   └── supabase.ts
├── scripts/
│   ├── build.mjs
│   ├── check.mjs
│   └── build-docs.mjs
├── services/
│   ├── index.ts
│   ├── admin.ts
│   ├── contacts.ts
│   ├── orders.ts
│   ├── products.ts
│   ├── projects.ts
│   ├── quotes.ts
│   ├── settings.ts
│   ├── storage.ts
│   └── testimonials.ts
├── src/
│   ├── main.ts
│   ├── forms.ts
│   ├── render.ts
│   ├── site-settings.ts
│   └── admin.ts
├── supabase/
│   ├── schema.sql
│   ├── admin.sql
│   └── seed.sql
├── types/
│   └── database.ts
├── .env                   local only, ignored
├── .env.example
├── .gitignore
├── .nojekyll
├── 404.html
├── about.html
├── admin.html
├── contact.html
├── credits.html
├── index.html
├── netlify.toml
├── order.html
├── package.json
├── package-lock.json
├── products.html
├── projects.html
├── quote.html
├── README.md
├── robots.txt
├── server.js
├── services.html
├── sitemap.xml
├── tsconfig.json
└── updates.html
```

## 9.2 Published versus source-only

The GitHub Actions workflow stages only:

```
index.html about.html services.html products.html projects.html
updates.html quote.html order.html contact.html credits.html
admin.html 404.html robots.txt sitemap.xml .nojekyll
css/ images/ js/ data/
```

The following remain in the repository but are **not** published:

- `lib/`, `services/`, `src/`, `types/`
- `supabase/`, `scripts/`
- `server.js`, `package.json`, `package-lock.json`
- `.env`, `.github/`, `docs/`, `README.md`, `netlify.toml`

The workflow asserts that `dist/js/config.js`, `dist/js/dk-supabase.js` and `dist/js/admin-app.js` exist before publishing.

## 9.3 Generated files

| File | Generator | Safe to hand-edit? |
| --- | --- | --- |
| `js/config.js` | `scripts/build.mjs` | No; edit `.env` and rebuild |
| `js/dk-supabase.js` | esbuild from `src/main.ts` | No |
| `js/admin-app.js` | esbuild from `src/admin.ts` | No |

## 9.4 Adding a page

1. Copy an existing page and update the title, description, canonical URL and content.
2. Use root-relative paths for CSS, JS and images.
3. Add the page to `sitemap.xml` if it should be indexed.
4. Add it to the `cp` list in the deployment workflow, otherwise it will not be published.
5. Run `npm run build` and `npm run check`.
6. Test on desktop and mobile before pushing.

---

# 10. Key User Workflows

## 10.1 Quote request sequence

```
Visitor                Browser                    Supabase
   |                      |                          |
   | fill quick form      |                          |
   |--------------------->|                          |
   |                      | validate + fingerprint   |
   |                      | check duplicate guard    |
   |                      | create UUID               |
   |                      | insert quotes ----------->|
   |                      |                          | RLS insert grant
   |                      |                          | column check
   |                      |<-------- id -------------|
   | success + reference  |                          |
   |<---------------------|                          |
   | optional WhatsApp    |                          |
```

**Steps**

1. `js/main.js` intercepts the form and calls `window.DKBackend.submit(form)` when Supabase is configured.
2. `src/forms.ts` reads `FormData`, determines the kind from `data-db-form`, and builds a typed payload.
3. `quantityForQuote()` derives a quantity from the form or notes.
4. The duplicate guard hashes the customer-visible fields and checks `localStorage` for a submission within 10 minutes.
5. `createQuote()` generates a UUID and inserts the allowed columns.
6. Success shows a reference `QUO-` plus the first eight UUID characters and a WhatsApp action.
7. Errors show a plain-language message and the dispatch number.

**Database result:** a `quotes` row with `status = 'new'`, no `admin_notes`, and database-set timestamps.

## 10.2 Order request sequence

1. `order.html` submits with `data-db-form="order"`.
2. `src/forms.ts` maps `name` to `customer_name`, `location` to `delivery_location`, and includes product, quantity and notes.
3. `createOrder()` inserts the row.
4. The success message explains that stock, delivery cost and a window will be confirmed.
5. Staff move the order through `pending → confirmed → dispatched → delivered`, or `cancelled`.

## 10.3 Contact request sequence

1. `contact.html` submits with `data-db-form="contact"`.
2. `src/forms.ts` maps name, phone, email, subject and message.
3. `createContact()` inserts the row with `status = 'new'`.
4. Staff read, reply, and move the message to `read`, `replied` or `archived`.

## 10.4 Staff authentication flow

```
admin.html
   |
   | load js/config.js + js/admin-app.js
   v
boot: hasSession()
   |
   +-- no session --> login form
   |                     |
   |                     | signIn(email, password)
   |                     v
   |                Supabase Auth
   |                     |
   |                     | success
   |                     v
   +-- session -------> currentStaff()
                         |
                         | select staff row for auth.uid()
                         +-- no row --> signOut + "run admin.sql"
                         +-- row -----> enterApp()
                                         |
                                         +-- render route from hash
```

**Notes**

- `currentStaff()` distinguishes a missing `staff` table from a missing row.
- Failed sign-ins attempt to record a `failed_login` event anonymously.
- Successful sign-ins and sign-outs record events scoped to the authenticated user.
- `touchStaffPresence()` updates `last_seen_at` so the activity view can show recent presence.
- The portal uses hash routes such as `#/overview`, `#/quotes` and `#/settings`.

## 10.5 Enquiry management flow

1. `renderRequests()` loads all three tables in parallel and merges them by `created_at`.
2. `updateCounts()` updates sidebar badges for new quotes, pending orders and new messages.
3. Opening a row displays a dialog with request fields, contact links and internal notes.
4. Status changes call the relevant update function, then refresh the current view.
5. Delete requires confirmation and removes the row permanently.
6. Internal notes are saved separately from customer-visible data.

## 10.6 Catalogue management flow

1. `renderCatalogue(kind)` loads all rows, including inactive ones for staff.
2. Search and visibility filters operate client-side.
3. The editor dialog builds a form for the selected kind.
4. Save normalises the slug, arrays and optional values, then calls the insert or update service.
5. Delete requires confirmation and removes the row.
6. Public pages reload active rows on their next load; no deployment is required.

## 10.7 Company settings flow

1. The public site calls `getCompanySettingsSafe()` during hydration.
2. If the table is missing or the request fails, `DEFAULT_COMPANY_SETTINGS` is used.
3. `src/site-settings.ts` updates marked elements for phone, WhatsApp, email and address.
4. The staff Settings page calls `fetchCompanySettings()` and renders a form.
5. Save updates the single `main` row and records `updated_by`.
6. Public pages show the new details on the next load.

## 10.8 Login activity flow

1. The portal records `login`, `logout` and `failed_login` events in `admin_login_events`.
2. The Activity view calls `listLoginEvents(limit)` and renders the newest events.
3. Failed attempts can be inserted anonymously but only with `event = 'failed_login'` and `user_id is null`.
4. Authenticated inserts must match `auth.uid()` and pass `is_staff()`.
5. Staff can delete events; there is no automatic retention policy yet.

---

# 11. Security Features

## 11.1 Threat model

| Threat | Impact | Control |
| --- | --- | --- |
| Public user reads enquiries | Privacy breach | No anon select policy on enquiry tables |
| Public user writes content | Website defacement | No anon write grants on content tables |
| Public user sets status or notes | Data integrity loss | Column-limited insert grants |
| Unauthenticated upload | Storage abuse | Staff-only storage policies |
| Authenticated non-staff account reads data | Privacy breach | `staff` allowlist and `is_staff()` |
| Stolen publishable key | Limited; key is public by design | RLS, no service key in browser |
| Stolen staff password | Unauthorised access | Strong passwords, password reset, audit log, MFA recommendation |
| XSS through content fields | Script execution | HTML escaping in render helpers and template interpolation |
| Clickjacking | UI redress | `X-Frame-Options: SAMEORIGIN` on Netlify; GitHub Pages defaults |
| MIME sniffing | Content-type confusion | `X-Content-Type-Options: nosniff` on Netlify |
| Search engine indexing of admin | Information exposure | `noindex, nofollow` meta tag |

## 11.2 Authentication and session handling

- Supabase Auth email/password is the only sign-in method.
- Sessions persist in the browser and refresh automatically.
- The portal checks `currentStaff()` on every boot; a valid session without a staff row is rejected.
- Sign-out clears the session and records a logout event.
- Password resets are handled in the Supabase dashboard, not in the portal.

## 11.3 Row Level Security matrix

| Table | anon select | anon insert | authenticated select | authenticated write |
| --- | --- | --- | --- | --- |
| `quotes` | No | Yes, customer columns only | Staff only | Staff only |
| `orders` | No | Yes, customer columns only | Staff only | Staff only |
| `contacts` | No | Yes, customer columns only | Staff only | Staff only |
| `products` | Active rows | No | Staff all rows | Staff only |
| `projects` | Active rows | No | Staff all rows | Staff only |
| `testimonials` | Active rows | No | Staff all rows | Staff only |
| `staff` | No | No | Own row | Own profile columns |
| `company_settings` | Yes | No | Yes | Staff only |
| `admin_login_events` | No | Failed logins only | Staff only | Staff insert/delete |
| `storage.objects` | Public buckets | No | Public read | Staff buckets only |

`supabase/admin.sql` replaces the original blanket `authenticated` policies with `public.is_staff()` policies. Running `schema.sql` alone is not sufficient for production; `admin.sql` is mandatory for staff-only enforcement.

## 11.4 Grants

Key grants from `schema.sql`:

```sql
grant insert (id, name, phone, email, location, material, quantity, message, source)
  on public.quotes to anon, authenticated;
grant insert (id, customer_name, phone, email, delivery_location, product, quantity, notes, source)
  on public.orders to anon, authenticated;
grant insert (id, name, phone, email, subject, message)
  on public.contacts to anon, authenticated;

grant select on public.products, public.projects, public.testimonials to anon, authenticated;
grant select, insert, update, delete on public.quotes, public.orders, public.contacts to authenticated;
grant select, insert, update, delete on public.products, public.projects, public.testimonials to authenticated;
```

`admin.sql` additionally revokes broad access to `staff`, `company_settings` and `admin_login_events`, then grants only the minimum required operations. Staff update permission is column-scoped:

```sql
grant update (full_name, job_title, phone, avatar_url, bio, last_seen_at)
  on public.staff to authenticated;
```

## 11.5 Storage security

- Public read is allowed only for the four named buckets.
- Write operations require `authenticated` plus `public.is_staff()`.
- Uploads are limited to 5 MB and JPEG, PNG, WebP or AVIF.
- Client-side validation runs before upload, but the storage policy is the real control.
- The avatar bucket has its own staff-only manage policy.

## 11.6 Secrets and repository hygiene

- `.env` is ignored by Git.
- `js/config.js` contains only the project URL and publishable key.
- The `service_role` key must never appear in the repository, browser bundles or screenshots.
- GitHub Actions can read `SUPABASE_URL` and `SUPABASE_ANON_KEY` from repository secrets.
- The optional `ADMIN_PASSWORD` must not be committed.

## 11.7 Headers and transport

GitHub Pages provides HTTPS but limited custom headers. The optional Netlify configuration adds:

```
Cache-Control: no-store, must-revalidate   (for /js/config.js)
X-Content-Type-Options: nosniff
X-Frame-Options: SAMEORIGIN
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: geolocation=(), microphone=(), camera=()
```

If the site moves to Netlify or Cloudflare Pages, consider adding a Content-Security-Policy after testing Supabase, Google Fonts and inline SVG usage.

## 11.8 Hardening recommendations

1. Disable public sign-ups in Supabase.
2. Enable MFA on Supabase and GitHub owner accounts.
3. Add CAPTCHA or rate limiting to public forms if spam appears.
4. Review staff access quarterly and remove leavers immediately.
5. Add a privacy notice and define a retention period.
6. Add automated tests for RLS policies.
7. Consider a staging Supabase project for schema changes.
8. Monitor Supabase logs for unusual insert or auth patterns.
9. Keep dependencies updated and rebuild bundles.
10. Use a custom domain with HSTS once HTTPS is stable.

---

# 12. Storage Buckets

## 12.1 Configuration

| Bucket | Public | Size limit | MIME types | Policies |
| --- | --- | --- | --- | --- |
| `product-images` | Yes | 5 MB | JPEG, PNG, WebP, AVIF | Public read; staff manage |
| `project-images` | Yes | 5 MB | JPEG, PNG, WebP, AVIF | Public read; staff manage |
| `gallery-images` | Yes | 5 MB | JPEG, PNG, WebP, AVIF | Public read; staff manage |
| `staff-avatars` | Yes | 5 MB | JPEG, PNG, WebP, AVIF | Public read; staff manage |

`schema.sql` creates the first three buckets and their policies. `admin.sql` creates `staff-avatars` and its policies. Both files update bucket settings on conflict, so re-running them is safe.

## 12.2 Path convention

`uploadPublicImage()` builds a path as:

```
[folder]/<timestamp>-<sanitised-file-name>
```

The filename is lowercased, non-alphanumeric characters become hyphens, and repeated hyphens collapse. `upsert` is false, so an upload never silently overwrites an existing file.

Examples:

```
products/1712345678901-sharp-sand-yard.jpg
projects/1712345678901-east-legon-site.webp
avatars/1712345678901-jane-doe.png
```

## 12.3 Upload validation

Client-side checks in `services/storage.ts`:

- MIME type must be one of JPEG, PNG, WebP or AVIF.
- File size must be at most 5 MB.

Server-side checks:

- Bucket policy requires an authenticated staff user.
- Bucket configuration enforces the same size and MIME limits.
- The storage API returns an error for rejected files, which the portal displays.

## 12.4 URL resolution

`resolveImageUrl(value, bucket)`:

- returns an empty string for empty input;
- passes through absolute URLs, `data:` URLs and `images/` paths;
- converts other values to a public storage URL.

This allows a mix of repository images and uploaded images without changing the renderer.

## 12.5 Lifecycle and cleanup

- Deleting a catalogue row does not automatically delete its image.
- Replacing an image leaves the old file unless `removePublicImage()` is called.
- Before deleting a file, confirm no other row references it.
- Periodically list bucket contents and remove orphans.
- Keep original photography outside Supabase as a backup.

## 12.6 Caching

Uploads use `cacheControl: "31536000"` (one year). Because filenames include a timestamp, replacing an image creates a new URL and avoids stale caches. Do not reuse the same filename for different content unless you also change the cache strategy.

---

# 13. Environment Variables

## 13.1 Variables

| Name | Required | Scope | Description |
| --- | --- | --- | --- |
| `SUPABASE_URL` | Yes | Build | Project URL, for example `https://project.supabase.co` |
| `SUPABASE_ANON_KEY` | Yes | Build | Publishable/anon key used by the browser |
| `ADMIN_PASSWORD` | No | Node server | Password for the optional posts API |
| `PORT` | No | Node server | HTTP port, default 3000 |

## 13.2 Precedence

`scripts/build.mjs` reads:

```js
const fileEnv = readEnvFile(path.join(root, ".env"));
const read = (key) => String(process.env[key] ?? fileEnv[key] ?? "").trim();
```

`process.env` takes precedence over `.env`, which is convenient in CI. Quoted values are unquoted. Empty values are allowed and cause the site to run in static mode.

## 13.3 Generated config

```js
window.DK_SUPABASE = {
  url: "https://project.supabase.co",
  anonKey: "public-publishable-key"
};
```

The file is deliberately readable and is served with `no-store` on Netlify. On GitHub Pages, the file is part of the deployment artifact and may be cached by browsers; a hard refresh resolves stale credentials after a rotation.

## 13.4 GitHub Actions secrets

Optional repository secrets:

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`

If both exist, the workflow runs `npm run build` and regenerates the config. If either is missing, it keeps the committed `js/config.js`. Never add a `service_role` key as a secret used in the build.

## 13.5 Rotation procedure

1. Generate or copy the new publishable key in Supabase.
2. Update `.env`.
3. Run `npm run build`.
4. Run `npm run check`.
5. Commit `js/config.js` and the rebuilt bundles.
6. Push to `main`.
7. Verify the live site and portal.
8. Revoke the old key in Supabase after confirming the new deployment.

If a key is compromised at the `service_role` level, treat it as a full database incident: rotate immediately, review logs, and check for data changes.

---

# 14. Deployment Setup

## 14.1 GitHub Pages workflow

File: `.github/workflows/deploy-pages.yml`

Triggers:

- push to `main`
- manual `workflow_dispatch`

Permissions:

```yaml
contents: read
pages: write
id-token: write
```

Concurrency: one deployment at a time; in-progress runs are cancelled.

**Build job**

1. Checkout the repository.
2. Set up Node 20 with npm caching.
3. `npm ci`.
4. If `SUPABASE_URL` and `SUPABASE_ANON_KEY` secrets exist, run `npm run build`.
5. Run `npm run check`.
6. Create `dist/` and copy the static allowlist.
7. Assert the three generated JS files exist and `config.js` contains `DK_SUPABASE`.
8. Configure Pages and upload the artifact.

**Deploy job**

1. Deploy the artifact with `actions/deploy-pages@v4`.
2. Expose the deployment URL through the `github-pages` environment.

## 14.2 What the check script verifies

`scripts/check.mjs` validates, without needing credentials:

- required SQL schema, seed, staff allowlist, RLS and storage policy statements;
- quote, order and contact form wiring;
- dynamic content hydration and the presence of generated bundles/config;
- staff dashboard auth, inbox, catalogue and upload wiring;
- company settings, staff profiles and login activity wiring.

It exits non-zero on failure, blocking deployment.

## 14.3 Manual deployment

```bash
npm ci
npm run build
npm run check
git add -A
git commit -m "Describe the change"
git push origin main
```

Watch **Actions → Deploy to GitHub Pages**. A typical run takes one to two minutes.

## 14.4 Custom domain

1. Add the domain under **Settings → Pages → Custom domain**.
2. Create the DNS records GitHub specifies.
3. Wait for the certificate and enable **Enforce HTTPS**.
4. Update canonical and Open Graph URLs in every HTML page.
5. Update `sitemap.xml` and `robots.txt`.
6. Submit the new sitemap to Google Search Console.
7. Optionally add a `CNAME` file if the deployment process requires it.

The current canonical domain is `https://www.dkagboconstruction.com`, while the preview is served from a repository subpath. This mismatch should be resolved before serious SEO work.

## 14.5 Netlify and Cloudflare Pages

`netlify.toml` provides:

- publish directory `.` with no build command;
- no-store caching for `js/config.js`;
- security headers;
- 301 redirects from extensionless URLs to `.html`.

Because generated files are committed, a static host can deploy the repository as-is. Run `npm run build` locally after changing `.env` and commit the results.

## 14.6 Other static hosts

1. Run `npm run build`.
2. Upload everything except `node_modules/`, `.git/`, `server.js`, `data/` (unless using server mode), `supabase/`, `scripts/`, `src/`, `services/`, `lib/`, `types/` and `.env`.
3. Ensure `js/config.js`, `js/dk-supabase.js` and `js/admin-app.js` are present.
4. Configure HTTPS.
5. Add SPA-style rewrites only if hash routing is replaced by path routing.

## 14.7 Node hosting

`server.js` is a zero-dependency static server with a JSON posts API. It is suitable for a small demo, not for multi-user production. If used:

- set `ADMIN_PASSWORD`;
- set `PORT`;
- ensure `data/` is writable and backed up;
- place HTTPS in front;
- accept that sessions are in memory and reset on restart.

The Supabase portal does not depend on `server.js`.

## 14.8 Rollback

```bash
git revert <bad-commit>
git push origin main
```

Or use the GitHub **Revert** button. For database changes, restore from a Supabase backup or apply a forward fix. Avoid deleting columns or tables to undo an application deployment.

## 14.9 Post-deployment verification

- Actions run is green.
- Homepage, products, projects and contact load.
- Mobile navigation opens and closes.
- One test form submission reaches Supabase.
- Staff portal signs in and shows counts.
- Settings and images load.
- No new console errors.
- The deployed `js/config.js` points to the intended project.

---

# 15. Maintenance Guide

## 15.1 Routine operations

| Cadence | Task |
| --- | --- |
| Daily | Triage new enquiries, confirm dispatches, check portal errors |
| Weekly | Review open quotes/orders, verify catalogue accuracy, check storage usage |
| Monthly | Export enquiry CSVs, review login activity, run `npm run check`, review dependency updates |
| Quarterly | Review staff access, test backups, audit RLS, review image sizes and Lighthouse scores |
| Annually | Renew domain and accounts, review privacy/retention, plan upgrades |

## 15.2 Adding a staff member

1. Create the Auth user in Supabase with **Auto Confirm User** enabled.
2. Insert the allowlist row:

```sql
insert into public.staff (user_id, email)
select id, email from auth.users
where lower(email) = lower('new.staff@example.com')
on conflict (user_id) do nothing;
```

3. Confirm the row:

```sql
select user_id, email, role, created_at
from public.staff
order by created_at;
```

4. Ask the staff member to sign in and update their profile.
5. Record the access grant in the company's access register.

## 15.3 Removing a staff member

```sql
delete from public.staff where email = 'leaving.staff@example.com';
```

Then disable or delete the Auth user. Review recent login events and content changes if the departure is not amicable.

## 15.4 Schema changes

1. Create a new SQL migration file or append an idempotent block to the appropriate file.
2. Test on a staging project.
3. Update `types/database.ts`.
4. Update services and UI.
5. Run `npm run build`, `npx tsc --noEmit` and `npm run check`.
6. Apply to production during a quiet period.
7. Verify both public and staff flows.
8. Commit the SQL and code together.

Do not edit the live schema only; the repository must remain reproducible.

## 15.5 Updating dependencies

```bash
npm outdated
npm update
npm run build
npx tsc --noEmit
npm run check
```

Test the portal and forms after updating `@supabase/supabase-js` or esbuild. Commit `package-lock.json` with the rebuild.

## 15.6 Rebuilding after credential changes

```bash
npm run build
npm run check
git add js/config.js js/dk-supabase.js js/admin-app.js
git commit -m "Rebuild bundles with updated Supabase config"
git push origin main
```

## 15.7 Backups and restore

- Enable the strongest backup plan available in Supabase.
- Export enquiry and content tables to CSV monthly.
- Keep a copy of `images/` and the Git repository.
- Document the restore procedure and test it.
- For a full logical backup, use `pg_dump` with the database connection string from Supabase.

## 15.8 Monitoring

- Check GitHub Actions after every push.
- Use Supabase logs for API, auth and storage errors.
- Watch for spikes in failed logins or form inserts.
- Monitor storage usage against the plan limit.
- Add uptime monitoring for the public URL and the portal.
- Record incidents with time, symptom, cause, fix and follow-up.

## 15.9 Troubleshooting reference

| Error or symptom | Cause | Fix |
| --- | --- | --- |
| `PGRST205` for `company_settings` | `admin.sql` not run | Run `supabase/admin.sql`, reload |
| Login activity empty | Table missing or no events yet | Run `admin.sql`; sign out and in |
| `SUPABASE_NOT_CONFIGURED` | Missing/placeholder config | Set `.env`, run `npm run build` |
| `new row violates row-level security policy` | Not staff, wrong policy, or missing grant | Check `staff` row, `is_staff()`, policy and grant |
| `permission denied for table` | Grant missing for the role/column | Review `grant` statements |
| Upload rejected | Type or size outside bucket limits | Use allowed format under 5 MB |
| Image 404 | Deleted file or wrong bucket/path | Re-upload or correct `image_url` |
| Admin signs in then returns to login | No `staff` row | Add allowlist entry |
| Changes not visible | Cache, inactive item, or wrong environment | Hard refresh, check `is_active`, check config |
| Action fails at `npm run check` | Source and generated files out of sync | Run `npm run build` locally and commit |
| GitHub Pages shows old content | Deployment still running or browser cache | Wait for Actions, hard refresh |
| 404 on extensionless URL | Static host rewrite missing | Use `.html` or configure redirects |

## 15.10 Security maintenance

- Review Supabase Auth users and `staff` rows monthly.
- Remove unused storage objects.
- Rotate keys after any suspected exposure.
- Keep public sign-ups disabled.
- Review RLS whenever a table or column is added.
- Test that anon cannot select from enquiry tables.
- Keep the Supabase and GitHub owner accounts under company control.

---

# 16. Future Enhancements

| Priority | Enhancement | Technical approach |
| --- | --- | --- |
| High | Custom domain and SEO cleanup | DNS + Pages custom domain; update canonical/OG/sitemap; add `LocalBusiness` JSON-LD |
| High | Enquiry notifications | Supabase Edge Function or database webhook → Resend/Postmark/Twilio; store delivery status |
| High | Privacy notice and consent | Static policy page; add consent copy and retention documentation |
| Medium | CAPTCHA / rate limiting | Cloudflare Turnstile or hCaptcha; server-side verification via Edge Function |
| Medium | WhatsApp Business API | Edge Function with approved templates; replace manual WhatsApp links |
| Medium | Online payments | Paystack/Hubtel checkout; webhook updates order status; never store card data |
| Medium | Delivery-fee calculator | Region/load matrix table; quote estimate; staff confirmation remains final |
| Medium | Move news into Supabase | `posts` table, RLS, staff editor, public renderer; retire `posts-store.js` |
| Medium | Image optimisation | Client-side compression before upload; Supabase image transformations on paid plans |
| Low | Customer order tracking | Tokenised status page or magic link; avoid customer accounts initially |
| Low | Inventory | Stock table and reservation logic; careful concurrency design |
| Low | Analytics | Privacy-friendly analytics (Plausible/Umami); track quote and order conversions |
| Low | PWA | Service worker, manifest, offline catalogue; cache strategy required |
| Low | Multi-language | JSON message catalogues and language switcher; SEO `hreflang` |
| Low | Automated tests | Playwright for public forms and portal; SQL tests for RLS; Lighthouse CI |
| Low | Accessibility audit | WCAG 2.2 AA review, keyboard and screen-reader testing |

**Implementation notes**

- Prefer Edge Functions for anything that needs a secret or third-party API.
- Keep the browser on the publishable key only.
- Add new tables with RLS enabled and explicit grants in the same migration.
- Update `scripts/check.mjs` when adding a critical integration so CI catches regressions.
- Add a staging Supabase project before making destructive schema changes.

---

# 17. Testing Performed

## 17.1 Automated checks

| Command | What it does | Result |
| --- | --- | --- |
| `npx tsc --noEmit` | Type-checks the TypeScript source against the schema types | Passed |
| `npm run build` | Writes `js/config.js` and bundles `dk-supabase` and `admin-app` | Passed |
| `npm run check` | Verifies SQL, forms, bundles, dashboard, settings, profiles and activity wiring | Passed |

The check script is intentionally credential-free and runs in CI before every deployment.

## 17.2 Manual test matrix

| Area | Test | Result |
| --- | --- | --- |
| Public pages | Load every page on desktop and mobile widths | Passed |
| Navigation | Header, mobile drawer, footer and in-page anchors | Passed |
| Products | Category filters and database hydration | Passed |
| Projects | Category filters and lightbox | Passed |
| Updates | Feed, search, filters and detail dialog | Passed |
| Quote form | Required fields, success reference, duplicate guard, WhatsApp handoff | Passed |
| Order form | Product, quantity, delivery location, success state | Passed |
| Contact form | Subject, message, success state | Passed |
| Database writes | Rows visible in Supabase after submission | Passed |
| Staff login | Valid, invalid and non-allowlisted accounts | Passed |
| Session | Reload persistence and sign-out | Passed |
| Inbox | Merge, search, filters, status, notes, delete | Passed |
| Catalogue | Create, edit, hide/show, delete, image upload | Passed |
| Settings | Save and public hydration | Passed |
| Profile | Save fields and avatar | Passed |
| Activity | Login, logout and failed-login events | Passed |
| Responsive admin | Sidebar drawer and content layout on mobile | Passed |
| Deployment | Actions success and live asset verification | Passed |
| Security | Anon read of enquiries blocked; non-staff portal access blocked | Passed |

## 17.3 Test data

Test submissions were created during verification. They should be deleted from `quotes`, `orders` and `contacts` before handover, or clearly marked as test records. Do not leave real-looking customer data in the production database.

## 17.4 Limitations

- No automated E2E browser suite.
- No formal penetration test.
- No load or stress test.
- No WCAG audit.
- No visual regression testing.
- No payment, email or SMS integration to test.
- RLS is verified manually; policy regression tests are recommended.

## 17.5 Recommended automation

1. **Playwright** for public form submission, portal login and catalogue CRUD.
2. **SQL test scripts** that assert anon cannot select enquiries and non-staff cannot write content.
3. **Lighthouse CI** for performance, accessibility and SEO budgets.
4. **Link checker** for internal and external links.
5. **Dependency audit** in CI (`npm audit --omit=dev`).
6. **Screenshot regression** for key pages at mobile and desktop widths.

---

# 18. Screenshots

Technical handover screenshots should capture configuration and evidence, with secrets masked.

| ID | Screenshot | Purpose |
| --- | --- | --- |
| T01 | Supabase project overview | Confirm the correct project |
| T02 | Table editor: `quotes` | Show schema and sample rows |
| T03 | Table editor: `staff` | Show allowlisted users |
| T04 | Table editor: `company_settings` | Show the single settings row |
| T05 | Authentication users list | Show staff accounts, passwords masked |
| T06 | Storage buckets list | Show the four buckets and policies |
| T07 | RLS policies for `quotes` | Evidence of staff-only access |
| T08 | RLS policies for storage | Evidence of staff-only uploads |
| T09 | SQL Editor with `schema.sql` executed | Evidence of setup |
| T10 | SQL Editor with `admin.sql` executed | Evidence of hardening |
| T11 | GitHub Actions successful run | Evidence of deployment |
| T12 | GitHub Pages settings | Custom domain and HTTPS status |
| T13 | Repository secrets list | Names only, values masked |
| T14 | Browser console on the live site | No errors |
| T15 | Network tab showing Supabase requests | Successful API calls |
| T16 | Admin overview on desktop | Portal health |
| T17 | Admin overview on mobile | Responsive behaviour |
| T18 | Failed login event in activity | Audit evidence |

**Guidance**

- Mask publishable keys only if policy requires it; never screenshot the `service_role` key or database password.
- Blur customer names, phone numbers and emails.
- Capture at a consistent browser width and zoom.
- Store screenshots with the release or handover record, not only in chat.

---

# 19. Technical Challenges and Solutions

## 19.1 Static hosting with a secure backend

**Problem:** GitHub Pages cannot run server code, so authentication and privileged writes need an external service.

**Solution:** Supabase provides Auth, Postgres, Storage and a REST API. The browser holds only the publishable key, and RLS enforces access.

**Trade-off:** Vendor dependency and plan limits, but no server to patch and very low hosting cost.

## 19.2 Protecting a public key

**Problem:** Any key shipped to the browser can be copied.

**Solution:** Treat the publishable key as public. Enforce authorisation in Postgres with RLS and a staff allowlist. Never ship `service_role`.

**Verification:** Attempt anon reads of `quotes`, `orders` and `contacts`; they must return no rows. Attempt portal access with a valid non-staff account; it must be rejected.

## 19.3 Public inserts without public reads

**Problem:** Forms need to write, but reading the inserted row back would require a select policy that exposes submissions.

**Solution:** Generate the UUID in the browser with `crypto.randomUUID()`, insert it, and never read the row back. The success reference is derived from the known UUID.

**Benefit:** Anonymous users can submit but cannot enumerate or read other submissions.

## 19.4 Preventing anonymous users from setting internal fields

**Problem:** A table-level insert grant would let a crafted request set `status`, `admin_notes` or timestamps.

**Solution:** Grant insert only on customer-facing columns. The database applies defaults for status and timestamps.

**Verification:** Attempt an insert containing `status` as anon; it must fail.

## 19.5 Staff-only access without recursive policies

**Problem:** A policy on `staff` that queries `staff` can recurse.

**Solution:** Use a `security definer` function `public.is_staff()` with a fixed empty `search_path`, and call it from other policies. Grant execute only to `authenticated`.

## 19.6 No server-side email

**Problem:** A static site cannot send transactional email without a third-party service or server function.

**Solution:** Save the enquiry, then offer a prefilled WhatsApp message or mailto link. Staff can respond immediately from the company phone or inbox.

**Next step:** Add an Edge Function or webhook for automatic notifications if volume justifies it.

## 19.7 Content fallback

**Problem:** If Supabase is unavailable, database-driven sections could render empty.

**Solution:** Keep the original hard-coded content in the HTML. Hydration replaces it only when data loads successfully. Forms fall back to the original preview/WhatsApp flow.

**Trade-off:** Some duplication between static markup and seed data, but a resilient public site.

## 19.8 Logo and typography polish

**Problem:** The supplied logo had transparent padding, making it look small, and the sidebar used a condensed uppercase face that looked tall and cramped.

**Solution:** Crop the logo to its visible content and increase its displayed height. For sidebars, switch to the normal-width body font, remove uppercase transformation, reduce tracking and set a comfortable line height.

**Benefit:** Clear branding and more comfortable reading without changing layout widths.

## 19.9 Dual admin generations

**Problem:** The repository contains an older posts editor and a newer Supabase portal, which can confuse maintainers.

**Solution:** `admin.html` loads only `js/admin-app.js`. The legacy files remain for the optional Node news API and are documented as superseded. The Supabase portal is the primary admin tool.

## 19.10 GitHub Pages subpath

**Problem:** The preview is served from `/dk-agbo-construction/`, so root-absolute asset paths would break.

**Solution:** Use relative paths for CSS, JS, images and links. Verify deployed assets after each change. If a custom domain is added at the root, relative paths continue to work.

## 19.11 Reproducible configuration

**Problem:** Static hosts may not run a build, but the site needs Supabase credentials.

**Solution:** Commit the generated `js/config.js` and bundles, and optionally regenerate them in CI from repository secrets. `netlify.toml` disables caching for the config file.

## 19.12 Schema drift

**Problem:** The live database can diverge from `types/database.ts` and the SQL files.

**Solution:** Treat SQL as the source of truth, update types with schema changes, run type checks and the check script, and use a staging project for risky migrations.

---

# 20. Conclusion

The DK Agbo Construction Ltd website is a small, understandable system with a clear separation of concerns:

- static pages for presentation and resilience;
- Supabase for data, authentication and storage;
- a typed service layer for data access;
- a staff portal for day-to-day operations;
- GitHub Actions for repeatable deployment;
- SQL files for reproducible database setup.

The most important security property is that the browser never holds a privileged key. Authorisation lives in Postgres, and the staff allowlist prevents ordinary authenticated accounts from reading enquiries. The most important operational property is that content changes do not require a deployment, while code changes are versioned and reversible.

**Immediate follow-up items**

1. Confirm `supabase/admin.sql` has been run on the live project.
2. Remove verification rows from `quotes`, `orders` and `contacts`.
3. Decide on and connect the production domain.
4. Capture and archive the screenshot set.
5. Add a privacy notice and confirm data-retention practice.
6. Schedule the first monthly backup and access review.
7. Record ownership of Supabase, GitHub and DNS accounts.

**Definition of done for future changes**

- Type check, build and integration check pass.
- Public and staff flows tested on desktop and mobile.
- RLS reviewed for any new table or column.
- Documentation updated.
- Deployment verified live.
- Rollback path understood.

---

# Appendix A — SQL Execution Order and Verification

## A.1 Order

1. `supabase/schema.sql` — tables, indexes, triggers, RLS, grants, three storage buckets.
2. `supabase/seed.sql` — 10 products (including clay and laterite), 9 projects, 4 testimonials.
3. Create staff users in Supabase Authentication.
4. `supabase/admin.sql` — staff allowlist, `is_staff()`, staff-only policies, settings, profile fields, login audit, avatar bucket.

All three files are idempotent. Run them in the SQL Editor one at a time and check for errors before continuing.

## A.2 Verification queries

```sql
-- Tables
select table_name
from information_schema.tables
where table_schema = 'public'
order by table_name;

-- Row counts
select 'quotes' as table_name, count(*) from public.quotes
union all select 'orders', count(*) from public.orders
union all select 'contacts', count(*) from public.contacts
union all select 'products', count(*) from public.products
union all select 'projects', count(*) from public.projects
union all select 'testimonials', count(*) from public.testimonials;

-- Staff allowlist
select user_id, email, role, created_at
from public.staff
order by created_at;

-- Settings
select * from public.company_settings;

-- Recent login events
select created_at, email, event
from public.admin_login_events
order by created_at desc
limit 20;

-- RLS enabled
select relname, relrowsecurity
from pg_class
where relname in (
  'quotes','orders','contacts','products','projects',
  'testimonials','staff','company_settings','admin_login_events'
);

-- Policies
select schemaname, tablename, policyname, roles, cmd
from pg_policies
where schemaname = 'public'
order by tablename, policyname;

-- Storage buckets
select id, name, public, file_size_limit, allowed_mime_types
from storage.buckets
order by id;
```

## A.3 Negative security checks

Run as an anonymous client (for example from the browser console with the publishable key, or `curl` with the anon key):

- `select * from quotes` must return no rows or a permission error.
- `select * from orders` must return no rows or a permission error.
- `select * from contacts` must return no rows or a permission error.
- A valid non-staff authenticated user must not read the above tables.
- Anon insert with `status` or `admin_notes` must fail.
- Anon upload to a storage bucket must fail.

---

# Appendix B — Service Function Reference

## B.1 Public services

| Function | Signature | Behaviour |
| --- | --- | --- |
| `createQuote` | `(QuoteInsert) => Promise<{id}>` | Trims fields, generates UUID, inserts |
| `createOrder` | `(OrderInsert) => Promise<{id}>` | Trims fields, generates UUID, inserts |
| `createContact` | `(ContactInsert) => Promise<{id}>` | Trims fields, generates UUID, inserts |
| `listProducts` | `() => Promise<Product[]>` | Active products by sort order then name |
| `getProductBySlug` | `(slug) => Promise<Product|null>` | Active product by slug |
| `listProjects` | `() => Promise<Project[]>` | Active projects by sort order then title |
| `listTestimonials` | `() => Promise<Testimonial[]>` | Active testimonials by sort order |
| `uploadPublicImage` | `(bucket, file, folder?) => Promise<{path, publicUrl}>` | Validates type/size, uploads, returns URL |
| `removePublicImage` | `(bucket, path) => Promise<void>` | Removes a stored object |
| `fetchCompanySettings` | `() => Promise<CompanySettingsRow>` | Reads `main`; throws on missing table |
| `getCompanySettingsSafe` | `() => Promise<CompanySettingsRow>` | Falls back to defaults |
| `saveCompanySettings` | `(patch) => Promise<CompanySettingsRow>` | Updates `main` |

## B.2 Admin services

| Function | Purpose |
| --- | --- |
| `signIn` | Email/password sign-in |
| `signOut` | Clear the session |
| `hasSession` | Check for an active session |
| `currentStaff` | Return staff status, row and missing-table flag |
| `updateStaffProfile` | Update own profile fields |
| `touchStaffPresence` | Update `last_seen_at` |
| `recordLoginEvent` | Insert a login/logout/failed event |
| `listLoginEvents` | Read recent events |
| `listQuotes` / `listOrders` / `listContacts` | Read enquiries |
| `updateQuote` / `updateOrder` / `updateContact` | Update status/notes |
| `deleteQuote` / `deleteOrder` / `deleteContact` | Delete enquiries |
| `listAllProducts` / `listAllProjects` / `listAllTestimonials` | Staff reads including inactive |
| `saveProduct` / `saveProject` / `saveTestimonial` | Insert or update |
| `deleteProduct` / `deleteProject` / `deleteTestimonial` | Delete |
| `setProductActive` / `setProjectActive` / `setTestimonialActive` | Toggle visibility |

## B.3 Browser globals

| Global | Set by | Purpose |
| --- | --- | --- |
| `window.DK_SUPABASE` | `js/config.js` | URL and publishable key |
| `window.DKBackend` | `src/main.ts` | `{ configured, submit(form) }` |
| `window.DKSite` | `js/main.js` | Validation, status, message building and lightbox hooks |

---

# Appendix C — RLS Policy Summary

| Policy | Table | Role | Command | Rule |
| --- | --- | --- | --- | --- |
| `quotes_insert_public` | `quotes` | anon, authenticated | insert | `true` plus column grants |
| `orders_insert_public` | `orders` | anon, authenticated | insert | `true` plus column grants |
| `contacts_insert_public` | `contacts` | anon, authenticated | insert | `true` plus column grants |
| `products_read_active` | `products` | anon, authenticated | select | `is_active` |
| `projects_read_active` | `projects` | anon, authenticated | select | `is_active` |
| `testimonials_read_active` | `testimonials` | anon, authenticated | select | `is_active` |
| `quotes_manage_staff` | `quotes` | authenticated | all | `is_staff()` |
| `orders_manage_staff` | `orders` | authenticated | all | `is_staff()` |
| `contacts_manage_staff` | `contacts` | authenticated | all | `is_staff()` |
| `products_manage_staff` | `products` | authenticated | all | `is_staff()` |
| `projects_manage_staff` | `projects` | authenticated | all | `is_staff()` |
| `testimonials_manage_staff` | `testimonials` | authenticated | all | `is_staff()` |
| `staff_read_self` | `staff` | authenticated | select | `user_id = auth.uid()` |
| `staff_update_self` | `staff` | authenticated | update | `user_id = auth.uid()` |
| `company_settings_read_public` | `company_settings` | anon, authenticated | select | `true` |
| `company_settings_write_staff` | `company_settings` | authenticated | all | `is_staff()` |
| `login_events_insert_failed` | `admin_login_events` | anon | insert | `event = 'failed_login' and user_id is null` |
| `login_events_insert_staff` | `admin_login_events` | authenticated | insert | `user_id = auth.uid() and is_staff()` |
| `login_events_read_staff` | `admin_login_events` | authenticated | select | `is_staff()` |
| `login_events_delete_staff` | `admin_login_events` | authenticated | delete | `is_staff()` |
| `public_read_media` | `storage.objects` | anon, authenticated | select | bucket in the three content buckets |
| `staff_manage_media` | `storage.objects` | authenticated | all | bucket in the three content buckets and `is_staff()` |
| `public_read_avatars` | `storage.objects` | anon, authenticated | select | `bucket_id = 'staff-avatars'` |
| `staff_manage_avatars` | `storage.objects` | authenticated | all | `bucket_id = 'staff-avatars' and is_staff()` |

**Important:** the `*_manage_staff` policies replace the blanket policies created by `schema.sql`. Running `admin.sql` is required for production.

---

# Appendix D — Glossary

| Term | Meaning |
| --- | --- |
| Anon key | Supabase's public browser key; access is limited by RLS |
| Artifact | The packaged static files uploaded to GitHub Pages |
| Bundle | A compiled JavaScript file containing the source and its imports |
| CI/CD | Continuous integration and continuous deployment |
| Commit | A recorded change in Git |
| CORS | Cross-origin resource sharing rules enforced by browsers and APIs |
| Edge Function | A server-side function hosted by Supabase |
| esbuild | The JavaScript and TypeScript bundler used by this project |
| IFFE | Immediately invoked function expression; the bundle format |
| JWT | JSON Web Token used by Supabase Auth sessions |
| Migration | A versioned database change |
| PostgREST | The component that exposes Postgres tables as a REST API |
| Publishable key | Another name for the browser-safe Supabase key |
| RLS | Row Level Security; per-row database authorisation |
| Service role key | A secret Supabase key that bypasses RLS; never used in the browser |
| Slug | A URL-safe identifier such as `sharp-sand` |
| SPA | Single-page application; the staff portal uses hash routing |
| Trigger | A database function that runs automatically on insert/update |
| UUID | A universally unique identifier |
| XSS | Cross-site scripting; mitigated by escaping rendered values |

---

# Appendix E — Developer Handover Checklist

| Done | Item |
| --- | --- |
| ☐ | Repository access confirmed for the company and maintainer |
| ☐ | `main` branch protection and deployment permissions reviewed |
| ☐ | Supabase owner account under company control |
| ☐ | `schema.sql`, `seed.sql` and `admin.sql` executed |
| ☐ | `staff` allowlist populated and tested |
| ☐ | Public sign-ups disabled |
| ☐ | `.env` and GitHub secrets configured |
| ☐ | `npm ci`, `npm run build`, `npx tsc --noEmit` and `npm run check` pass |
| ☐ | Live deployment verified |
| ☐ | RLS negative tests passed |
| ☐ | Test rows removed from production tables |
| ☐ | Backups enabled and restore procedure documented |
| ☐ | Screenshot set captured |
| ☐ | Custom domain decision recorded |
| ☐ | Client documentation delivered and walkthrough completed |
| ☐ | Support and escalation contacts recorded |
