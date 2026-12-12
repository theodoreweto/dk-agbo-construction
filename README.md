# DK Agbo Construction Ltd — Website

A responsive, multi-page marketing website for **DK Agbo Construction Ltd** — sand winning, sand supply, concrete blocks, chippings, gravel, quarry materials and tipper haulage in Ghana.

The site is plain HTML, CSS and JavaScript. An optional zero-dependency Node server adds a JSON posts API and an admin area for publishing news and updates, and an optional Supabase layer stores enquiries and serves products, projects and testimonials from a database.

**Live site:** <https://theodoreweto.github.io/dk-agbo-construction/> · **Repository:** <https://github.com/theodoreweto/dk-agbo-construction>

---

## 1. Pages

| File | Purpose |
| --- | --- |
| `index.html` | Homepage: hero, company intro, services, why choose us, products, projects, testimonials, quick quote, contact |
| `about.html` | Company story, mission, values, team, health & safety, coverage |
| `services.html` | Sand winning, material supply, block production, haulage, site delivery, bulk/project supply |
| `products.html` | Product catalogue with filters: sand, blocks, aggregates, quarry materials |
| `projects.html` | Project gallery with category filters and lightbox |
| `updates.html` | Public news/updates feed with category filters, search, featured post and detail dialog |
| `quote.html` | Multi-step quote request form |
| `order.html` | Simple order request form (product, quantity, delivery location) |
| `contact.html` | Contact details, message form, map, opening hours, FAQ |
| `credits.html` | Image attribution and licences |
| `admin.html` | Staff dashboard: Supabase Auth, enquiries inbox, product/project/testimonial editing, image uploads |

---

## 2. Run locally

### Option A — static preview

Open `index.html` directly in a browser, or serve the folder with any static server:

```bash
npx serve .
# or
python -m http.server 3000
```

In static mode the public site works without a backend. The staff dashboard at `admin.html` needs configured Supabase credentials and a staff login — see [3.4 Staff admin dashboard](#34-staff-admin-dashboard).

The old browser-only posts demo still powers the Updates page when no server or Supabase is present; its password (`dkagbo2026`) and `js/admin.js` editor are legacy and are no longer used by `admin.html`.

### Option B — Node server (recommended)

Requires Node.js 18+.

```bash
node server.js
```

Then open:

- Website: <http://localhost:3000>
- Admin: <http://localhost:3000/admin.html>
- Health check: <http://localhost:3000/api/health>

The Node server's posts API still uses the legacy password `dkagbo2026`. Change it before deploying:

```bash
# Windows PowerShell
$env:ADMIN_PASSWORD="your-strong-password"; node server.js

# macOS / Linux
ADMIN_PASSWORD="your-strong-password" node server.js
```

Set a custom port with `PORT=8080 node server.js`.

In server mode, posts are saved to `data/posts.json` and are visible to every visitor. The Supabase staff dashboard (`admin.html`) authenticates separately through Supabase Auth.

---

## 3. Supabase backend (optional)

The site works without Supabase. When credentials are present it:

- saves quote requests, order requests and contact messages to Postgres;
- loads the product catalogue, project gallery and testimonials from the database;
- uses the same design and markup, with the current hard-coded content as a fallback.

When Supabase is **not** configured, the original static content stays in place and forms keep the local preview / WhatsApp flow.

### 3.1 Create the project

1. Create a project at <https://supabase.com>.
2. Open **SQL Editor** and run `supabase/schema.sql`.
3. Run `supabase/seed.sql` to load the current products, projects and testimonials.
4. Copy the **Project URL** and **anon / publishable key** from **Project Settings → API**.

`schema.sql` creates the six tables, indexes, `updated_at` triggers, Row Level Security policies and the three public storage buckets:

| Bucket | Used for |
| --- | --- |
| `product-images` | Product photos |
| `project-images` | Project cover photos |
| `gallery-images` | Additional gallery photos |

Anonymous visitors can **insert** quotes, orders and contacts, and **select** active products, projects and testimonials. Insert grants are column-limited: anonymous users cannot set `status`, `admin_notes` or timestamps, and cannot read submissions back. The browser generates the submission UUID, so no read-back permission is needed. Staff on the Supabase Auth allowlist can manage everything. Uploads are limited to staff; public reads are allowed.

### 3.2 Configure and build

```bash
npm install
cp .env.example .env        # Windows: copy .env.example .env
```

Fill in `.env`:

```env
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your-anon-or-publishable-key
```

Then build the browser config and integration bundle:

```bash
npm run build
npm run check
```

This writes `js/config.js`, `js/dk-supabase.js` and `js/admin-app.js`. The anon key is intentionally public; RLS protects the database. **Never** use a `service_role` key in the browser.

If you cannot run a build, edit `js/config.js` directly and keep the existing `js/dk-supabase.js` and `js/admin-app.js`.

### 3.3 Code layout

| Path | Purpose |
| --- | --- |
| `lib/supabase.ts` | Client singleton, config detection, storage URL helper |
| `types/database.ts` | Row/insert types matching the SQL schema |
| `services/` | Reusable queries: quotes, orders, contacts, products, projects, testimonials, storage |
| `services/admin.ts` | Auth, enquiry inbox, catalogue CRUD, staff profile and login-activity helpers |
| `services/settings.ts` | Company contact details shared by the public site and dashboard |
| `src/forms.ts` | Validated form submissions, duplicate guard, loading/success/error UI |
| `src/render.ts` | Safe HTML rendering for dynamic cards and testimonials |
| `src/main.ts` | Bootstraps hydration and exposes `window.DKBackend` |
| `src/site-settings.ts` | Applies saved contact details to public page markup |
| `src/admin.ts` | Staff dashboard UI: login, inbox, content editors, settings, profile, activity |
| `scripts/build.mjs` | Reads `.env`, writes `js/config.js`, bundles with esbuild |
| `scripts/check.mjs` | Verifies wiring without needing credentials |
| `supabase/schema.sql` | Tables, RLS, grants, triggers, storage buckets |
| `supabase/admin.sql` | Staff allowlist, company settings, login audit, profile fields (safe to re-run) |
| `supabase/seed.sql` | Current catalogue, projects and testimonials |

### 3.4 Staff admin dashboard

`admin.html` is a live Supabase dashboard. It signs in with **Supabase Auth** (email + password) and only works for accounts on the `staff` allowlist.

**One-time setup:**

1. In Supabase, open **Authentication → Users → Add user**, enter the staff email and a strong password, and tick **Auto Confirm User**.
2. Open **SQL Editor** and run `supabase/admin.sql`. It creates the `staff` table, the `is_staff()` helper, replaces the blanket `authenticated` policies with staff-only policies, and adds the first admin. It also creates the `company_settings` table, staff profile columns, the `admin_login_events` audit table and the `staff-avatars` storage bucket. The file matches `jagbo4828@gmail.com` and `theodoreweto@gmail.com`; add your own address there if you use a different one. **Re-run it after pulling this update**; the script is safe to run more than once.
3. In **Authentication → Sign In / Providers → Email**, turn **off** “Allow new users to sign up”. The anon key is public, so open sign-ups would let anyone create an account (the allowlist still blocks data access, but disabled sign-ups keep the project tidy).
4. Open `admin.html`, sign in, and confirm the dashboard loads.

The dashboard provides:

- an **overview** with new quote, order and message counts;
- **enquiries** (quotes, orders, messages) with search, status filters, internal notes, delete, WhatsApp/email shortcuts;
- **products**, **projects** and **testimonials** with create, edit, hide/show and delete;
- **image uploads** to the `product-images` / `project-images` buckets (JPG, PNG, WebP or AVIF, max 5 MB);
- **company settings** to change the phone, WhatsApp number, email and postal address used across the public website;
- **my profile** for each staff member's name, job title, phone, bio and profile photo (stored in `staff-avatars`);
- **login activity** recording every successful sign-in, sign-out and failed attempt, plus each staff member's last active time.

All access is enforced by Row Level Security. The browser only ever holds the publishable key.

To add another staff member later, create their Auth user and run:

```sql
insert into public.staff (user_id, email)
select id, email from auth.users where lower(email) = lower('colleague@example.com')
on conflict (user_id) do nothing;
```

To remove access: `delete from public.staff where email = 'colleague@example.com';`

---

## 4. Admin access

The live staff dashboard is `admin.html`. Setup and features are documented in [3.4 Staff admin dashboard](#34-staff-admin-dashboard). It manages enquiries, products, projects and testimonials in Supabase.

News and updates are still served by the optional Node server from `data/posts.json`. That legacy editor is not part of the Supabase dashboard; edit `data/posts.json` directly, or run `server.js` locally. The old browser-only posts demo (`js/posts-store.js`) remains as a fallback for the public Updates page.

### API (optional Node server)

| Method | Route | Auth | Description |
| --- | --- | --- | --- |
| GET | `/api/health` | No | Returns `{ ok: true }` |
| POST | `/api/login` | No | Body `{ "password": "…" }` → `{ token }` |
| POST | `/api/logout` | Bearer | Invalidates the current token |
| GET | `/api/posts` | No | Published posts |
| GET | `/api/posts?all=1` | Bearer | All posts, including drafts |
| POST | `/api/posts` | Bearer | Create a post → `{ post }` |
| PUT | `/api/posts/:id` | Bearer | Update a post → `{ post }` |
| DELETE | `/api/posts/:id` | Bearer | Delete a post |

Auth header: `Authorization: Bearer <token>`.

The server also blocks direct access to `/data/`, `/server.js` and dotfiles.

---

## 5. Project structure

```
.
├── index.html, about.html, services.html, products.html,
│   projects.html, updates.html, quote.html, order.html,
│   contact.html, credits.html, admin.html
├── lib/
│   └── supabase.ts       Supabase client + config + storage helpers
├── services/             Reusable database queries
├── types/
│   └── database.ts       Typed schema mirror
├── src/
│   ├── main.ts           Hydration bootstrap
│   ├── forms.ts          Quote/order/contact submissions
│   ├── render.ts         Dynamic card markup
│   └── admin.ts          Staff dashboard UI
├── supabase/
│   ├── schema.sql        Tables, RLS, storage, triggers
│   ├── admin.sql         Staff allowlist + staff-only policies
│   └── seed.sql          Current content
├── scripts/
│   ├── build.mjs         Config + esbuild bundle
│   └── check.mjs         Integration checks
├── css/
│   ├── style.css         Design tokens, reset, header, footer, buttons
│   ├── sections.css      Homepage sections and CTA bands
│   ├── components.css    Cards, forms, gallery, testimonials, updates
│   ├── pages.css         Inner-page layouts
│   ├── responsive.css    Breakpoints
│   └── admin.css         Admin login, list, editor, modals
├── js/
│   ├── icons.js          Inline SVG sprite
│   ├── main.js           Navigation, reveals, sliders, filters, forms
│   ├── config.js         Generated public Supabase config
│   ├── dk-supabase.js    Generated public integration bundle
│   ├── admin-app.js      Generated staff dashboard bundle
│   ├── posts-store.js    API client + localStorage fallback
│   ├── news.js           Public updates rendering
│   └── admin.js          Legacy post editor (superseded by admin-app.js)
├── images/               Photos, logo, favicons, CREDITS.md
├── data/posts.json       Server-mode post store (auto-created)
├── server.js             Static server + posts API
├── package.json          Supabase + build dependencies
├── .env.example          Supabase credential template
├── sitemap.xml
└── robots.txt
```

---

## 6. Forms

The quote, contact and newsletter forms validate in the browser.

### With Supabase configured

- The homepage quick quote and `quote.html` write to `quotes`.
- `order.html` writes to `orders` (customer name, phone, email, delivery location, product, quantity, notes).
- `contact.html` writes to `contacts`.
- Submissions show a loading state, a success message with a reference, and a **Send on WhatsApp** shortcut.
- A local duplicate guard blocks the same enquiry being sent twice within 10 minutes.
- Errors (offline, RLS, validation) are shown in the form with the dispatch number as a fallback.

### Without Supabase configured

Forms keep the original local preview: validation, a success message and a **Send on WhatsApp** button with the enquiry pre-filled. Nothing is stored server-side.

The newsletter form remains a front-end-only demo. The legacy `data-endpoint` option still works for a simple JSON POST when Supabase is not configured.

Before launch, review the personal-data notice and add a real privacy policy if you collect enquiries.

---

## 7. SEO and metadata

Each page has a unique title, meta description, canonical URL, Open Graph tags and favicon links. `sitemap.xml` and `robots.txt` use the placeholder domain:

```
https://www.dkagboconstruction.com
```

Replace it with the live domain across all HTML files, `sitemap.xml` and `robots.txt` before submitting to Google Search Console.

For richer search results, consider adding `LocalBusiness` JSON-LD with the real address, phone, opening hours and geo-coordinates.

---

## 8. Before you go live — replace these placeholders

The content was built as a realistic demo. Confirm or replace:

- **Address / phone / WhatsApp / email:** now editable from the dashboard's **Settings** page (defaults: P.O Box HP 101, Ho · GPS VA-2656-6053 · +233 55 323 0369 · jagbo4828@gmail.com · WhatsApp 233553230369)
- **Opening hours:** Mon–Fri 6:30am–6pm, Sat 7am–4pm
- **Statistics:** founded 2012, 14+ years, 25 trucks, 1,800+ projects, delivery to all 16 regions of Ghana
- **Team names, roles and bios**
- **Testimonials, client names and project details**
- **Project locations and descriptions**
- **Social media links** (currently point to the platform homepages)
- **Map** (currently an embedded Google Maps search for Ho)
- **Admin password** (`ADMIN_PASSWORD` for server mode; the static demo password `dkagbo2026` is embedded in `js/posts-store.js`)
- **Domain** in canonical tags, Open Graph URLs, `sitemap.xml`, `robots.txt`

### Security notes

- The static-mode password is a client-side demo only. It does **not** protect content on a real server.
- The included Node server is suitable for a small site behind HTTPS, but it stores sessions in memory, has no rate limiting and keeps posts in a JSON file. For a high-traffic or multi-user deployment, use a proper database, hashed credentials, CSRF protection and a hardened auth provider.
- Never commit a real `ADMIN_PASSWORD` to source control.
- The Supabase **anon/publishable** key in `js/config.js` is meant to be public; security comes from RLS in `supabase/schema.sql`. Never expose a `service_role` key.
- Add CAPTCHA or rate limiting before promoting the forms heavily if spam becomes an issue.

---

## 9. Image credits

Photography is sourced from Wikimedia Commons under CC BY, CC BY-SA and CC0 licences. Full attribution is on `credits.html` and in `images/CREDITS.md`. The DK Agbo logo was supplied by the client.

If an image should be replaced with original company photography, keep the same filenames so the pages continue to work, or update the references in the HTML and `js/posts-store.js`.

---

## 10. Browser support

Modern versions of Chrome, Edge, Firefox and Safari, including iOS Safari and Android Chrome. The site uses CSS custom properties, `aspect-ratio`, `clamp()`, IntersectionObserver and native `<dialog>`-free custom modals. JavaScript is required for the mobile menu, filters, forms and admin area; core content remains readable without it.

---

## 11. Deployment

### Supabase checklist

1. Run `supabase/schema.sql` and `supabase/seed.sql` in the Supabase SQL Editor.
2. Confirm all six tables and three storage buckets exist.
3. Add the project URL and anon key to `.env`, then run `npm run build` and `npm run check`.
4. Test each form on the deployed site and check the new rows in **Table Editor**.
5. In Supabase **Authentication**, disable public sign-ups before building the staff dashboard.

### GitHub Pages (configured, live)

Deployment is automated by `.github/workflows/deploy-pages.yml`:

- Every push to `main` builds the project, runs `npm run check`, stages the static files and publishes them to GitHub Pages.
- The published site lives at **https://theodoreweto.github.io/dk-agbo-construction/**.
- `404.html` is served for unknown paths.
- Source folders (`lib/`, `services/`, `src/`, `supabase/`, `scripts/`), `server.js`, `package.json` and `.env` are **not** published.

Supabase credentials are baked into `js/config.js` at build time. The committed file already contains the live project URL and publishable key, so the workflow deploys correctly even with no secrets. For reproducible builds, add repository secrets:

1. **Settings → Secrets and variables → Actions → New repository secret**
2. `SUPABASE_URL` = `https://rhzxzlmblyovzgowqclq.supabase.co`
3. `SUPABASE_ANON_KEY` = your publishable key

When those secrets exist, the workflow regenerates `js/config.js` during the build. When they do not, it uses the committed file.

The publishable key is intentionally public; RLS still protects every table. Never add a `service_role` key.

To deploy manually from your machine:

```bash
git add -A
git commit -m "Update site"
git push origin main
```

Then watch **Actions → Deploy to GitHub Pages**. The job takes about a minute.

### Netlify / Cloudflare Pages

`netlify.toml` is included with a no-build static publish (`"."`), security headers, `no-store` caching for `js/config.js`, and pretty-URL redirects (`/quote` → `/quote.html`). Point Netlify at the repository and it deploys without configuration. Run `npm run build` locally and commit `js/config.js` before pushing so the credentials travel with the deploy.

### Other static hosts (Vercel, S3, cPanel)

Run `npm run build` first, then upload the site folder excluding `node_modules/`, `server.js`, `data/` and `.env`. Include the generated `js/config.js` and `js/dk-supabase.js`. The site works fully except server-mode admin; the admin area falls back to browser-local posts.

### Node hosting (Render, Railway, Fly.io, VPS, cPanel with Node)

1. Run `npm run build` locally (or in the build step) so `js/config.js` and `js/dk-supabase.js` are current.
2. Upload the folder (excluding `node_modules/` and `.env`).
3. Set `ADMIN_PASSWORD` and `PORT` if required.
4. Start with `node server.js`.
5. Put HTTPS in front (the host usually handles this).
6. Make sure `data/` is writable and backed up.

### Traditional shared hosting

Upload the static files to `public_html`. The admin area will run in local-demo mode unless Node is available. For a no-Node CMS, replace the admin with a service such as Decap CMS, Sanity or Contentful.
