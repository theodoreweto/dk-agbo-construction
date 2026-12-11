# Document Control

| Item | Detail |
| --- | --- |
| Document title | Client Handover Documentation |
| Project | DK Agbo Construction Ltd — Public Website and Staff Portal |
| Version | 1.0 |
| Status | Final draft for client review |
| Date | December 2026 |
| Prepared for | Management and office staff, DK Agbo Construction Ltd |
| Prepared by | Website Development Team |
| Live website | https://theodoreweto.github.io/dk-agbo-construction/ |
| Staff portal | https://theodoreweto.github.io/dk-agbo-construction/admin.html |
| Source repository | https://github.com/theodoreweto/dk-agbo-construction |
| Classification | Internal — client handover |

> **How to use this document.** Sections 1–9 explain what has been built and how the pieces fit together. Section 10 is the day-to-day operating guide. Sections 11–15 cover security, hosting and maintenance. Sections 16–20 summarise improvements, testing, screenshots, lessons learned and sign-off.

---

# 1. Project Overview

DK Agbo Construction Ltd now has a complete online presence made up of three connected parts:

1. **A public marketing website** that presents the company, its services, products, projects and contact details to customers.
2. **A secure staff portal** where authorised staff read enquiries and keep website content up to date without needing a developer.
3. **A cloud database and file store** (Supabase) that safely holds enquiry records, catalogue content and uploaded photographs.

The public website is a fast, mobile-friendly, multi-page site. It does not require a monthly application server: the pages are delivered as static files from GitHub Pages, while live data is read from and written to Supabase over a secure connection. This keeps hosting costs low and reduces the number of servers that must be maintained.

The staff portal is part of the same website at `admin.html`. It is protected by a staff email and password. Only accounts on the company's staff allowlist can see customer enquiries or change website content.

**What was delivered**

| Deliverable | Description |
| --- | --- |
| Public website | Home, About, Services, Products, Projects, News & Updates, Quote, Order, Contact, Image Credits and a custom 404 page |
| Staff portal | Secure sign-in, enquiry inbox, product/project/testimonial editors, image uploads, company settings, staff profiles and login activity |
| Database | Nine tables in Supabase covering enquiries, catalogue content, staff access, company settings and login auditing |
| File storage | Four public storage buckets for product, project, gallery and staff profile images |
| Deployment | Automated publishing to GitHub Pages whenever approved changes are pushed to the `main` branch |
| Documentation | This client handover guide and a separate technical reference for developers |

**What is deliberately not included**

- **No online card payments.** Orders are requests; staff confirm stock, price and delivery before any payment is made.
- **No automatic email or SMS delivery.** The website saves the enquiry and offers a WhatsApp or email shortcut. Staff still need to respond from the company phone or inbox.
- **No live courier tracking.** Delivery is coordinated by the dispatch desk.
- **No customer accounts.** Customers submit enquiries as guests; this keeps the process simple and avoids storing customer passwords.

The current live address is a GitHub Pages preview address. A custom domain such as `www.dkagboconstruction.com` can be connected later; the technical document explains the steps.

---

# 2. Purpose of the System

The system was built to solve four practical business problems.

**1. Build credibility online.** Customers researching sand, blocks, chippings, gravel and haulage in Ghana need to see that the company is real, experienced and reachable. The website presents services, completed projects, client testimonials, photographs and contact details in a professional format.

**2. Capture enquiries in one place.** Before the website, enquiries could arrive through WhatsApp, phone calls and personal referrals with no central record. Quote requests, order requests and contact messages are now stored in a single database that staff can search and update.

**3. Let staff update content directly.** Prices, product descriptions, projects, testimonials and contact details change over time. The staff portal allows authorised team members to make those changes without editing code. Hiding an out-of-stock product, for example, takes a few clicks.

**4. Keep the site affordable and easy to host.** A static website with a managed database avoids the cost and maintenance of a traditional web server. It can be hosted on GitHub Pages at no cost and still support a secure, authenticated admin area.

**Intended users**

| User | Needs |
| --- | --- |
| Homeowner or site visitor | Understand the offer, see proof of work, request a quote or place an order quickly on a phone |
| Contractor or procurement officer | Check product range, request bulk pricing, contact the dispatch desk |
| Office staff | See new enquiries, record progress, contact customers, keep the catalogue current |
| Management | Change company contact details, review staff access and activity, monitor enquiry volume |
| Developer or maintainer | Understand the architecture, deploy changes safely and troubleshoot issues |

**Measures of success**

- Enquiries arrive in the staff portal rather than being lost in personal chats.
- Staff respond to new enquiries within the agreed service window.
- Website content stays current without paid developer time.
- The site remains available and fast on low-cost mobile data.
- No customer data is exposed to the public or to unauthorised accounts.

---

# 3. Features Implemented

## 3.1 Public website

| Feature | What it does |
| --- | --- |
| Responsive layout | Adapts to phones, tablets and desktops; the main menu becomes a slide-in drawer on small screens |
| Homepage | Hero section, company introduction, services, why-choose-us, featured products, projects, testimonials, quick quote form and contact block |
| About page | Company story, mission, values, team, health and safety, and coverage information |
| Services page | Sand winning, material supply, block production, haulage, site delivery and bulk/project supply |
| Products page | Filterable catalogue of sand, blocks, aggregates and quarry materials, loaded from the database when configured |
| Projects page | Filterable project gallery with lightbox image viewing |
| News & Updates | Public updates feed with categories, search and a detail view |
| Quote page | Detailed quote request form with validation and success confirmation |
| Order page | Simple order request form for product, quantity and delivery location |
| Contact page | Phone, WhatsApp, email, address, opening hours, map, FAQ and message form |
| Image credits | Attribution for licensed photography |
| 404 page | Friendly error page for unknown addresses |
| Mobile navigation | Accessible drawer with large tap targets and clear current-page state |
| WhatsApp shortcuts | Enquiry confirmations can open WhatsApp with the message pre-filled |
| Contact-detail hydration | Phone, WhatsApp, email and address are read from company settings so a change in the portal updates the public pages |

## 3.2 Enquiry capture

| Feature | What it does |
| --- | --- |
| Quote requests | Saved to the `quotes` table with name, phone, optional email, location, material, quantity, message and source |
| Order requests | Saved to the `orders` table with customer name, phone, optional email, delivery location, product, quantity and notes |
| Contact messages | Saved to the `contacts` table with name, phone, optional email, subject and message |
| Validation | Required fields, phone length, email format and message length are checked before submission |
| Duplicate guard | Blocks the same enquiry being sent twice from the same browser within 10 minutes |
| Loading and success states | Buttons show progress; success messages include a reference such as `QUO-1A2B3C4D` |
| Error handling | Network, permission and validation errors are shown in plain language with the dispatch number as a fallback |
| Graceful fallback | If the database is not configured, forms keep the local preview and WhatsApp flow instead of failing silently |

## 3.3 Staff portal

| Feature | What it does |
| --- | --- |
| Secure sign-in | Email and password authentication through Supabase Auth |
| Staff allowlist | Only accounts listed in the `staff` table may use the portal, even if other accounts exist |
| Overview | Counts of new quotes, pending orders and new messages, plus recent activity and catalogue totals |
| All requests | A combined inbox of quotes, orders and messages, newest first |
| Enquiry detail | Full request details, click-to-call, email link, internal notes and delete |
| Status tracking | Quote, order and contact statuses can be updated as work progresses |
| Search and filters | Find enquiries by customer, phone, material, product, subject or status |
| Products editor | Create, edit, reorder, hide/show and delete catalogue items |
| Projects editor | Create, edit, hide/show and delete projects, including category, location, materials and gallery |
| Testimonials editor | Create, edit, hide/show and delete client testimonials |
| Image uploads | Upload JPG, PNG, WebP or AVIF images up to 5 MB directly to storage |
| Company settings | Change company name, phone, WhatsApp, email and postal address used across the site |
| My profile | Staff name, job title, phone, bio and profile photo |
| Login activity | Records successful sign-ins, sign-outs and failed attempts, and shows each staff member's last active time |
| Session handling | Stays signed in across page reloads and signs out cleanly |

## 3.4 Content and data management

| Feature | What it does |
| --- | --- |
| Database-driven catalogue | Products, projects and testimonials are read from Supabase when configured |
| Static fallback content | If the database is unavailable, the original hard-coded content remains visible |
| Visibility controls | Items can be hidden without deleting them, so seasonal or out-of-stock items can return later |
| Sort order | Staff control the order in which catalogue items appear |
| Company-wide contact settings | One source of truth for phone, WhatsApp, email and address |
| Image storage | Photos are stored in public buckets and referenced by URL or storage path |

## 3.5 Security and audit

| Feature | What it does |
| --- | --- |
| Row Level Security | Database rules decide what each type of user may read or write |
| Column-limited inserts | Public forms can only set customer-facing fields, not internal status or notes |
| No public read of enquiries | Visitors can submit but cannot read other people's submissions |
| Staff-only management | Content and enquiry management require an allowlisted staff account |
| Staff-only uploads | Only signed-in staff can add or remove images |
| Login audit | Sign-ins, sign-outs and failed attempts are recorded |
| Admin privacy | The staff portal is marked `noindex, nofollow` so search engines do not list it |
| HTTPS | All traffic is served over HTTPS by GitHub Pages and Supabase |

**Known limitations**

- The newsletter form is a front-end demonstration and does not store subscriptions.
- News & Updates currently uses a bundled JSON feed rather than the staff portal. A future enhancement could move it into the database.
- There is no automatic email notification when an enquiry arrives; staff must check the portal or rely on the customer's WhatsApp handoff.
- The optional Node server and its legacy post editor are not used by the live GitHub Pages deployment.

---

# 4. Technology Stack

The stack was chosen to be reliable, low-cost and easy for a small team to maintain.

| Layer | Technology | Plain-English explanation |
| --- | --- | --- |
| Pages | HTML5 | The structure and text of each page |
| Styling | CSS3 with custom properties | Colours, spacing, layout and responsive breakpoints |
| Interactivity | JavaScript | Menus, filters, sliders, form validation and the staff portal interface |
| Typed source code | TypeScript | A safer version of JavaScript used for the database and portal logic; it is compiled into plain JavaScript for the browser |
| Build tool | esbuild | Combines and compresses the TypeScript source into the files the browser loads |
| Runtime for builds | Node.js 20 | Runs the build and verification scripts; not required by visitors |
| Database | Supabase Postgres | A managed PostgreSQL database holding enquiries and content |
| Authentication | Supabase Auth | Handles staff email/password sign-in and sessions |
| File storage | Supabase Storage | Stores product, project, gallery and profile images |
| Database API | Supabase PostgREST | Automatically exposes the database through a secure HTTPS API |
| Hosting | GitHub Pages | Serves the static website free of charge over HTTPS |
| Automation | GitHub Actions | Rebuilds, checks and publishes the site when changes are pushed |
| Version control | Git and GitHub | Tracks every change and provides a rollback path |
| Optional server | Node.js `server.js` | A small local/legacy server for the news API; not required in production |
| Optional host config | Netlify | A ready-made configuration for deploying to Netlify instead of GitHub Pages |

**Why a static site plus Supabase?**

- Static pages are fast and cheap to serve.
- There is no web server to patch or restart.
- Supabase provides a managed database, login system and file storage without building those from scratch.
- Security rules live in the database, not in the browser, so exposing the publishable key is safe.
- The same code can be hosted on GitHub Pages, Netlify, Cloudflare Pages or any static host.

**Browser support**

Modern versions of Chrome, Edge, Firefox and Safari, including iOS Safari and Android Chrome. Core content remains readable without JavaScript, but the mobile menu, filters, forms and staff portal require JavaScript.

---

# 5. Project Structure

The project is organised so that public pages, source code, database scripts and images are clearly separated.

| Area | What it contains |
| --- | --- |
| Public pages | `index.html`, `about.html`, `services.html`, `products.html`, `projects.html`, `updates.html`, `quote.html`, `order.html`, `contact.html`, `credits.html`, `404.html` |
| Staff portal | `admin.html` |
| Styling | The `css/` folder: base styles, sections, components, page layouts, responsive rules and admin styles |
| Browser scripts | The `js/` folder: navigation and form behaviour, generated Supabase bundles, generated configuration and news rendering |
| Source code | `lib/`, `services/`, `src/` and `types/` — the TypeScript that is compiled into the browser bundles |
| Database scripts | `supabase/schema.sql`, `supabase/admin.sql` and `supabase/seed.sql` |
| Build and checks | `scripts/build.mjs` and `scripts/check.mjs` |
| Images | The `images/` folder, including the logo, photography, favicons and image credits |
| News data | `data/posts.json` |
| Hosting config | `.github/workflows/deploy-pages.yml`, `netlify.toml`, `.nojekyll`, `robots.txt` and `sitemap.xml` |
| Documentation | The `docs/` folder containing this guide and the technical reference |

**Important:** the files `js/config.js`, `js/dk-supabase.js` and `js/admin-app.js` are generated during the build. They should not be edited by hand unless a developer is intentionally working without the build tools.

---

# 6. Database Design

The database is the company's system of record for website enquiries and content. It is hosted in the company's Supabase project and is separate from the website files.

The data falls into three groups:

1. **Customer requests** — quotes, orders and contact messages.
2. **Website content** — products, projects and testimonials.
3. **Administration** — staff access, company settings and login activity.

A simplified view:

```
Customers / visitors
        |
        | submit forms (public, insert-only)
        v
+-------------------+       +----------------------+
| quotes            |       | products             |
| orders            |       | projects             |
| contacts          |       | testimonials         |
+-------------------+       +----------------------+
        ^                              ^
        | staff read/update            | staff create/edit
        |                              |
        +-------- staff portal --------+
                       |
        +--------------+--------------+
        |              |              |
   staff table   company_settings   admin_login_events
```

**Key design principles**

- **One record per enquiry.** Every submission gets a unique reference and a timestamp.
- **Statuses instead of deletion.** Quotes, orders and messages move through clear statuses so history is preserved.
- **Visibility flags.** Products, projects and testimonials have an active flag, allowing staff to hide items without deleting them.
- **No sensitive payment data.** The system never stores card numbers, bank details or mobile-money PINs.
- **Internal fields are protected.** Public forms cannot set status, internal notes or timestamps.
- **Staff actions are attributable.** Status changes and content edits are made under a staff login; sign-ins are audited.

**Data ownership**

The Supabase project belongs to the company. The company should keep ownership of the Supabase account, the GitHub repository and the domain. Developers should be invited as collaborators rather than given the owner's password.

**Retention recommendation**

- Keep open enquiries until the job is won or lost.
- Archive or delete enquiries that have been inactive for 12–24 months, subject to the company's record-keeping needs.
- Keep login activity for at least 90 days.
- Export a backup before any bulk deletion.

---

# 7. Supabase Integration

Supabase provides four services used by this project:

| Service | Use in this project |
| --- | --- |
| Postgres database | Stores enquiries, products, projects, testimonials, staff, settings and login events |
| Authentication | Signs staff in with email and password and keeps their session active |
| Storage | Holds product, project, gallery and profile photographs |
| Auto-generated API | Lets the browser read and write permitted data over HTTPS |

**How the website connects**

The browser loads a small configuration file containing the Supabase project URL and a **publishable key**. This key is designed to be public. It does not grant unrestricted access; every request is checked against Row Level Security rules in the database.

The browser never receives a `service_role` key. That key bypasses security rules and must only ever be used in a trusted server environment, never in website code or a public repository.

**What happens when Supabase is not configured**

- The public site still displays its built-in content.
- Forms fall back to the original local preview and WhatsApp flow.
- The staff portal cannot sign in.
- No data is saved to the database.

This fallback is intentional: the marketing site should still work if credentials are missing or the database is temporarily unavailable.

**One-time setup**

1. Create the Supabase project.
2. Run `supabase/schema.sql` in the SQL Editor.
3. Run `supabase/seed.sql` to load the starting catalogue.
4. Create the first staff user in **Authentication → Users** and tick **Auto Confirm User**.
5. Run `supabase/admin.sql` to create the staff allowlist, settings, profile fields, login audit and avatar bucket.
6. Turn off public sign-ups in **Authentication → Sign In / Providers → Email**.
7. Add the project URL and publishable key to `.env`, then run `npm run build`.

> **If the Settings page shows “Could not find the table 'public.company_settings' in the schema cache”,** the admin SQL has not yet been run on that project. Open the Supabase SQL Editor, run `supabase/admin.sql`, wait a few seconds, then reload the portal. The same applies if login activity is unavailable.

**Changing projects later**

If the company moves to a new Supabase project, the schema, seed and admin scripts must be run there, the `.env` values updated, the site rebuilt and republished, and staff users recreated. Existing data can be exported and imported with the Supabase table editor or `pg_dump`.

---

# 8. Database Tables and Their Purpose

| Table | Purpose | Who writes to it |
| --- | --- | --- |
| `quotes` | Quote requests from the homepage quick form and the quote page | Visitors insert; staff read and update |
| `orders` | Order requests from the order page | Visitors insert; staff read and update |
| `contacts` | General messages from the contact page | Visitors insert; staff read and update |
| `products` | Product catalogue: sand, blocks, aggregates and quarry materials | Staff create and edit; public reads active items |
| `projects` | Project gallery entries with category, location, materials and images | Staff create and edit; public reads active items |
| `testimonials` | Client quotes, ratings and attribution | Staff create and edit; public reads active items |
| `staff` | Allowlist of people allowed to use the portal, plus profile fields | Created by SQL; staff update their own profile |
| `company_settings` | Company name, phone, WhatsApp, email and address shown on the website | Staff update; public reads |
| `admin_login_events` | Audit trail of successful sign-ins, sign-outs and failed attempts | Portal inserts; staff read and delete |

**What each enquiry table stores**

| Table | Main fields |
| --- | --- |
| `quotes` | Name, phone, email, location, material, quantity, message, source, status, internal notes |
| `orders` | Customer name, phone, email, delivery location, product, quantity, notes, source, status, internal notes |
| `contacts` | Name, phone, email, subject, message, status, internal notes |

**Status values in plain language**

| Table | Statuses |
| --- | --- |
| Quotes | New → Contacted → Quoted → Won or Lost → Archived |
| Orders | Pending → Confirmed → Dispatched → Delivered, or Cancelled |
| Contacts | New → Read → Replied → Archived |

These statuses are for internal organisation only. Customers do not see them.

---

# 9. File and Folder Structure

```
dk-agbo-construction/
├── index.html, about.html, services.html, products.html,
│   projects.html, updates.html, quote.html, order.html,
│   contact.html, credits.html, admin.html, 404.html
├── css/                  Page styling and responsive rules
├── js/                   Browser scripts and generated bundles
├── lib/                  Supabase client setup
├── services/             Database query functions
├── src/                  TypeScript source for forms, rendering and the portal
├── types/                TypeScript definitions of the database
├── supabase/             schema.sql, admin.sql and seed.sql
├── scripts/              build.mjs, check.mjs and documentation generator
├── images/               Logo, photography, favicons and credits
├── data/                 News posts
├── docs/                 Client and technical documentation
├── .github/workflows/    Automated deployment
├── .env.example          Credential template
├── package.json          Build commands and dependencies
├── README.md             Developer quick-start
├── netlify.toml          Optional Netlify configuration
├── robots.txt            Search-engine rules
└── sitemap.xml           Search-engine sitemap
```

**What staff should touch**

- The **staff portal** for enquiries, products, projects, testimonials, settings, profiles and login activity.
- **Supabase** only when instructed, for example to run the admin SQL or export a backup.

**What only a developer should touch**

- HTML, CSS and JavaScript files.
- The `src/`, `services/`, `lib/` and `types/` folders.
- The `supabase/*.sql` files.
- The deployment workflow and build scripts.
- `.env` and repository secrets.

**Replacing photographs**

Catalogue photographs can be replaced through the portal. Static page photographs (hero, about, service images) live in `images/` and keep their filenames so the pages continue to work. Use compressed JPG or WebP files, ideally under 300 KB for page images and under 5 MB for portal uploads.

---

# 10. Key User Workflows

## 10.1 Quote Requests

**Customer journey**

1. The customer visits the homepage quick-quote form or the dedicated quote page.
2. They enter their name, phone number, location, material and approximate quantity. Email and notes are optional.
3. The browser validates the fields and blocks accidental duplicate submissions for 10 minutes.
4. The request is saved to the `quotes` table with a unique reference such as `QUO-1A2B3C4D`.
5. The customer sees a confirmation and can send the same details on WhatsApp for a faster reply.

**Staff procedure**

1. Open the portal and select **Quote requests** (or **All requests**).
2. Filter by **New** to see unhandled enquiries.
3. Open the request and review the material, quantity and location.
4. Call or WhatsApp the customer using the links in the request.
5. Update the status to **Contacted** once you have spoken to them.
6. After pricing, set the status to **Quoted**.
7. When the job is confirmed, set **Won**; otherwise set **Lost**.
8. Use **Archived** for old or duplicate requests that should leave the active list.
9. Add internal notes for anything the team should know, such as a site-access issue or a promised call-back time.

**Service target**

Aim to acknowledge new quote requests within one working day, and within 30 minutes during working hours where possible.

## 10.2 Contact Requests

**Customer journey**

1. The customer opens the contact page and completes the message form.
2. They provide a name, phone number, optional email, subject and message.
3. The message is saved to the `contacts` table with a reference such as `MSG-1A2B3C4D`.
4. The customer sees a confirmation and can also send the message on WhatsApp.

**Staff procedure**

1. Open **Messages** in the portal.
2. Read the message and set the status to **Read**.
3. Reply by phone, WhatsApp or email.
4. Set the status to **Replied** once a response has been sent.
5. Archive the message when no further action is needed.

**Service target**

Respond within one working day. Urgent site or delivery issues should be handled by phone immediately.

## 10.3 Orders

**Customer journey**

1. The customer opens the order page and chooses a product, quantity and delivery location.
2. They provide their name, phone number and optional email and notes.
3. The order request is saved to the `orders` table with a reference such as `ORD-1A2B3C4D`.
4. The customer sees a confirmation explaining that stock, delivery cost and a delivery window will be confirmed before dispatch.

**Staff procedure**

1. Open **Orders** in the portal and filter by **Pending**.
2. Confirm stock availability and the delivery location.
3. Calculate the delivered price, including haulage where applicable.
4. Contact the customer to confirm the total and the delivery window.
5. Set the status to **Confirmed** once the customer agrees.
6. Set **Dispatched** when the truck leaves the yard.
7. Set **Delivered** after the customer receives the material.
8. Set **Cancelled** if the order cannot proceed.
9. Record payment arrangements and any special instructions in the internal notes.

**Important:** the portal records a request, not a paid order. Payment is handled through the company's existing channels and is confirmed by staff. No card details are collected by the website.

## 10.4 Content updates

**Add or edit a product**

1. Open **Products**.
2. Select **Add product** or open an existing item.
3. Enter the name, category, description, unit label and price note.
4. Add a photo if required, or paste an image path.
5. Set the sort order and visibility.
6. Save. The public products page reflects the change on the next page load.

**Add a project or testimonial**

Use the same pattern under **Projects** or **Testimonials**. Hidden items remain in the portal but do not appear on the public site.

**Change contact details**

1. Open **Settings**.
2. Update the company name, phone, WhatsApp number, email or address.
3. Save.
4. Reload the public site to confirm the header, footer, contact page and form confirmations show the new details.

## 10.5 Staff account management

**Add a staff member**

1. Create the user in Supabase **Authentication → Users** with a strong temporary password and **Auto Confirm User** ticked.
2. In the Supabase SQL Editor, add the user to the allowlist:

```sql
insert into public.staff (user_id, email)
select id, email from auth.users
where lower(email) = lower('new.staff@example.com')
on conflict (user_id) do nothing;
```

3. Ask the staff member to sign in and change their password.

**Remove a staff member**

```sql
delete from public.staff where email = 'leaving.staff@example.com';
```

Then disable or delete the corresponding Supabase Auth user. Removing the allowlist entry is enough to block portal access, but disabling the auth user is cleaner.

**Reset a password**

Use Supabase **Authentication → Users** to send a reset or set a new password. Passwords are never stored in the website files.

---

# 11. Security Features

Security is enforced in the database, not only in the browser.

| Control | What it means in practice |
| --- | --- |
| Staff sign-in | A valid Supabase Auth email and password is required for the portal |
| Staff allowlist | Even a valid account cannot read data unless it appears in the `staff` table |
| Row Level Security | Every table has rules that restrict which rows each user type can see or change |
| Insert-only public forms | Visitors can submit enquiries but cannot read them back or change them |
| Column-limited inserts | Public submissions cannot set status, admin notes or timestamps |
| Staff-only content changes | Products, projects and testimonials can only be changed by allowlisted staff |
| Staff-only uploads | Only staff can add or delete stored images |
| Public key, not secret key | The browser holds the publishable key; the powerful `service_role` key is never shipped |
| HTTPS | GitHub Pages and Supabase encrypt traffic in transit |
| Admin privacy | The portal is excluded from search engines with `noindex, nofollow` |
| Login audit | Successful sign-ins, sign-outs and failed attempts are recorded |
| Least privilege | Staff can edit their own profile but cannot change their own role or email through the portal |

**Staff responsibilities**

- Use a strong, unique password and never share it.
- Do not leave a signed-in portal open on a shared computer.
- Remove access immediately when a staff member leaves or changes role.
- Do not send screenshots of customer data to unapproved groups.
- Do not paste the `service_role` key, database password or `.env` contents into chat, email or code repositories.
- Report suspected unauthorised access to management and the developer immediately.

**If a password is compromised**

1. Reset the password in Supabase Authentication.
2. Remove the staff allowlist entry if the account is no longer trusted.
3. Review **Login activity** for unexpected sign-ins.
4. Check recent enquiry and content changes for tampering.
5. If the publishable key is rotated, rebuild and republish the site.

**Recommendations for the next phase**

- Turn on multi-factor authentication for Supabase and GitHub accounts.
- Add CAPTCHA or rate limiting if form spam becomes a problem.
- Keep public sign-ups disabled.
- Review staff access quarterly.
- Consider a privacy notice explaining how enquiry data is used and retained.

---

# 12. Storage Buckets

Images are stored in Supabase Storage rather than inside the website files. This keeps the site small and lets staff upload photos without a developer.

| Bucket | Used for | Public read | Upload access | Size limit | File types |
| --- | --- | --- | --- | --- | --- |
| `product-images` | Product photographs | Yes | Staff only | 5 MB | JPG, PNG, WebP, AVIF |
| `project-images` | Project cover photographs | Yes | Staff only | 5 MB | JPG, PNG, WebP, AVIF |
| `gallery-images` | Additional project gallery photographs | Yes | Staff only | 5 MB | JPG, PNG, WebP, AVIF |
| `staff-avatars` | Staff profile photographs | Yes | Staff only | 5 MB | JPG, PNG, WebP, AVIF |

**Why public read?**

The images are marketing photographs intended for the public website. Public read makes them fast to display and easy to cache. Upload, replacement and deletion remain restricted to staff.

**Image guidance**

- Use landscape images for products and projects, roughly 1600 × 1000 pixels.
- Use a square image for staff profile photos, roughly 600 × 600 pixels.
- Compress before uploading; a good target is under 300–500 KB.
- Use descriptive filenames such as `sharp-sand-yard.jpg`.
- Avoid spaces and special characters in filenames; the portal sanitises names automatically.
- Do not upload images you do not have permission to use.

**Deleting images**

Deleting an image that is still referenced by a product or project will leave a broken image on the public site. Replace the photo first, then remove the old file if it is no longer used.

---

# 13. Environment Variables

Environment variables are settings kept outside the code so that credentials are not hard-coded into pages.

| Variable | Required | Purpose |
| --- | --- | --- |
| `SUPABASE_URL` | Yes | The address of the Supabase project, for example `https://your-project.supabase.co` |
| `SUPABASE_ANON_KEY` | Yes | The publishable key used by the browser; safe to expose because RLS protects the data |
| `ADMIN_PASSWORD` | No | Password for the optional Node news server; not used by GitHub Pages |
| `PORT` | No | Port for the optional Node server; defaults to 3000 |

**How the values reach the website**

1. Values are stored locally in `.env`.
2. `npm run build` reads `.env` and writes `js/config.js`.
3. The generated bundle and configuration are committed and published.
4. GitHub Actions can optionally regenerate the configuration from repository secrets.

**Rules**

- `.env` is excluded from Git and must never be committed.
- Only the publishable key belongs in browser code.
- Never put the `service_role` key, database password or Supabase access token in the repository.
- If a key is rotated, update `.env`, run `npm run build` and republish.

**Who manages what**

| Value | Owner |
| --- | --- |
| Supabase project URL and publishable key | Developer, with company access |
| Supabase account and billing | Company |
| GitHub repository and Actions secrets | Company or developer, with company ownership |
| Custom domain DNS | Company domain administrator |
| Staff email addresses and passwords | Company management |

---

# 14. Deployment Setup

## 14.1 How the live site is published

The live site is hosted on GitHub Pages and deployed automatically by GitHub Actions.

1. An approved change is committed and pushed to the `main` branch.
2. GitHub Actions installs dependencies, optionally rebuilds the Supabase configuration from repository secrets, and runs the verification script.
3. The workflow copies only the public static files into a deployment folder.
4. GitHub Pages publishes the folder and serves it over HTTPS.
5. The deployment usually finishes within one to two minutes.

**Live addresses**

- Website: https://theodoreweto.github.io/dk-agbo-construction/
- Staff portal: https://theodoreweto.github.io/dk-agbo-construction/admin.html
- Repository: https://github.com/theodoreweto/dk-agbo-construction

## 14.2 Publishing routine content changes

Routine changes do **not** require a deployment:

- New products, projects and testimonials
- Contact-detail changes
- Enquiry status updates
- Staff profile changes

These are saved directly to Supabase and appear on the next page load.

## 14.3 Publishing code changes

1. Make and test the change locally.
2. Run `npm run build` and `npm run check`.
3. Commit with a clear message.
4. Push to `main`.
5. Open **Actions → Deploy to GitHub Pages** and confirm the run succeeds.
6. Hard-refresh the live site and test the changed page.

## 14.4 Checking a deployment

- The Actions run shows a green tick and a completed deployment.
- The live page loads without console errors.
- Forms still submit and the staff portal still signs in.
- The footer year and contact details are correct.
- Test on a phone as well as a desktop.

## 14.5 Rolling back

If a code change causes a problem:

1. Revert the commit in Git, or use GitHub's **Revert** button.
2. Push the revert to `main`.
3. Wait for the new deployment to finish.
4. Confirm the previous behaviour is restored.

Database changes are separate. Do not delete tables or columns to "roll back" a deployment; restore from a backup or apply a targeted SQL fix.

## 14.6 Connecting a custom domain

The current address is a GitHub Pages preview. To use `www.dkagboconstruction.com`:

1. Add the domain in the GitHub repository's **Settings → Pages → Custom domain**.
2. Create the DNS records requested by GitHub, normally a `CNAME` for `www` and `A`/`AAAA` records for the apex domain.
3. Enable **Enforce HTTPS** once the certificate is issued.
4. Update canonical URLs, Open Graph URLs, `sitemap.xml` and `robots.txt` to the new domain.
5. Resubmit the sitemap in Google Search Console.
6. Keep the old preview address working or redirect it.

## 14.7 Alternative hosting

A `netlify.toml` file is included. Netlify can deploy the repository with no build step and provides the configured security headers and pretty URLs. The same static files can also be hosted on Cloudflare Pages, Vercel or traditional shared hosting. The Supabase backend does not need to move.

---

# 15. Maintenance Guide

## 15.1 Routine schedule

| Frequency | Tasks |
| --- | --- |
| Daily | Check new quote, order and message counts; respond to urgent enquiries; confirm today's dispatches |
| Weekly | Review open quotes and pending orders; update statuses; check that product availability is accurate |
| Monthly | Review website content for outdated prices or projects; export an enquiry backup; check login activity for unexpected access |
| Quarterly | Review staff access; update the staff allowlist; check dependencies and browser compatibility; review image sizes and page speed |
| Annually | Renew the domain and hosting accounts; review privacy and data-retention practices; plan content and feature improvements |

## 15.2 Common tasks

| Task | Where |
| --- | --- |
| Read and respond to an enquiry | Portal → All requests / Quotes / Orders / Messages |
| Add a product | Portal → Products → Add product |
| Hide a product temporarily | Portal → Products → Edit → set inactive |
| Add a project | Portal → Projects → Add project |
| Add a testimonial | Portal → Testimonials → Add testimonial |
| Change phone, WhatsApp, email or address | Portal → Settings |
| Update your name, title, phone, bio or photo | Portal → My profile |
| See who signed in | Portal → Login activity |
| Add or remove staff access | Supabase Authentication + `staff` table SQL |
| Export enquiry data | Supabase → Table Editor → Export CSV |
| Change a password | Supabase Authentication → Users |

## 15.3 Troubleshooting

| Symptom | Likely cause | What to do |
| --- | --- | --- |
| A form shows an error | Network problem, database permission or validation issue | Check the connection, retry, and use the WhatsApp fallback; if it persists, ask the developer to check Supabase logs |
| Settings shows a missing `company_settings` table | `supabase/admin.sql` has not been run | Run the file in the Supabase SQL Editor and reload |
| Login activity is empty | The audit table has not been created, or no one has signed in since setup | Run `supabase/admin.sql`; sign out and back in to generate an event |
| The portal will not sign in | Wrong password, unconfirmed email, or account not on the allowlist | Reset the password in Supabase; confirm the email; check the `staff` table |
| Uploaded image does not show | File too large, unsupported type, or storage policy problem | Use JPG/PNG/WebP/AVIF under 5 MB; confirm you are signed in as staff |
| A content change is not visible | Browser cache or the item is hidden | Hard-refresh; confirm the item is active and saved |
| A new page address returns 404 | Static hosts do not rewrite unknown paths | Use the `.html` address, or configure a rewrite/host rule |
| The site looks unstyled | CSS failed to load or a deployment is incomplete | Check the Actions run, hard-refresh, and confirm the CSS files were published |
| Changes disappeared after a redeploy | The change was made in a generated file rather than the source | Reapply the change in the source files and rebuild |

## 15.4 Backups

- Supabase provides database backups depending on the plan. Confirm the retention period.
- Export the `quotes`, `orders`, `contacts`, `products`, `projects` and `testimonials` tables to CSV monthly and store them securely.
- Keep a copy of uploaded images outside Supabase.
- Keep the Git repository as the source of truth for code and SQL.
- Test a restore before relying on it.

## 15.5 Account and access hygiene

- Keep the Supabase owner account under company control.
- Use a shared operations mailbox or password manager for business credentials.
- Do not share individual staff passwords.
- Remove access on the same day a staff member leaves.
- Review GitHub and Supabase collaborator lists quarterly.
- Keep the domain registrar contact details current.

---

# 16. Future Enhancements

The current system is a solid foundation. The following improvements are recommended in priority order.

| Priority | Enhancement | Benefit |
| --- | --- | --- |
| High | Custom domain and updated SEO metadata | Professional address, better search visibility and consistent links |
| High | Email or SMS notification on new enquiry | Faster response without staff checking the portal |
| High | Privacy notice and consent wording | Clearer compliance with data-protection expectations |
| Medium | WhatsApp Business API integration | Reliable automated acknowledgement and templated replies |
| Medium | Online payments via Paystack or Hubtel | Deposit collection and faster order confirmation |
| Medium | Delivery-fee calculator by region and load size | Fewer manual price conversations |
| Medium | Move News & Updates into the staff portal | One place to manage all public content |
| Medium | CAPTCHA and rate limiting on public forms | Reduced spam and abuse |
| Medium | Image compression and modern formats on upload | Faster pages on mobile data |
| Low | Customer order tracking | Status updates without phone calls |
| Low | Inventory and stock levels | Prevent overselling and manual stock checks |
| Low | Analytics and conversion tracking | Understand which pages and products generate enquiries |
| Low | Progressive web app and offline catalogue | Better experience on unreliable connections |
| Low | Twi, Ewe or Dagbani language options | Reach more local customers |
| Low | Automated end-to-end tests | Safer future changes |
| Low | Accessibility audit and improvements | Wider usability and public-sector readiness |

**Recommended 30/60/90-day plan**

- **First 30 days:** connect the custom domain, confirm backups, train staff on the portal, and add a privacy notice.
- **Next 60 days:** add enquiry email notifications, review enquiry response times, and refresh photography.
- **Next 90 days:** evaluate online payments, delivery pricing and a CAPTCHA service based on actual enquiry volume.

---

# 17. Testing Performed

| Area | Method | Result |
| --- | --- | --- |
| Type safety | TypeScript compiler check on the source | Passed |
| Production build | esbuild build of the public and admin bundles | Passed |
| Integration checks | Automated script verifying SQL, forms, bundles, dashboard wiring and settings | Passed |
| Page loading | Manual checks of every public page on desktop and mobile widths | Passed |
| Navigation | Header, mobile drawer, footer and in-page links | Passed |
| Forms | Validation, loading state, success message, reference number, duplicate guard and WhatsApp handoff | Passed |
| Database writes | Test quote, order and contact submissions reviewed in Supabase | Passed |
| Staff authentication | Sign-in, session persistence, sign-out and unauthorised-account rejection | Passed |
| Enquiry management | Search, filters, status changes, internal notes and delete | Passed |
| Catalogue management | Create, edit, hide/show and delete for products, projects and testimonials | Passed |
| Image upload | File type and size validation, upload and public display | Passed |
| Company settings | Save and public hydration of phone, WhatsApp, email and address | Passed |
| Responsive layout | Phone, tablet and desktop breakpoints, including the admin sidebar | Passed |
| Deployment | GitHub Actions run, live asset verification and cache-busting refresh | Passed |
| Image licensing | Credits page and image attribution reviewed | Passed |

**Testing limitations**

- There is no automated browser end-to-end test suite yet.
- No formal load or penetration test has been performed.
- Accessibility was reviewed at a practical level, not audited against WCAG.
- Payment and courier integrations are out of scope and untested.
- Email deliverability is not applicable because the site does not send email itself.

**Recommended ongoing checks**

- Re-run `npm run build` and `npm run check` before every code deployment.
- Test one real enquiry after any form, database or hosting change.
- Check the staff portal on a phone after any admin CSS change.
- Review the browser console after a deployment.

---

# 18. Screenshots

Screenshots are not bundled with this document because they date quickly. Capture the following set during handover and store the images with the project records.

| ID | Screenshot | Suggested filename |
| --- | --- | --- |
| S01 | Homepage hero on desktop | 01-home-desktop.png |
| S02 | Homepage on a mobile phone | 02-home-mobile.png |
| S03 | Mobile navigation drawer open | 03-mobile-menu.png |
| S04 | Services page | 04-services.png |
| S05 | Products catalogue with filters | 05-products.png |
| S06 | Projects gallery and lightbox | 06-projects.png |
| S07 | News & Updates feed | 07-updates.png |
| S08 | Quote request form | 08-quote-form.png |
| S09 | Quote success message with reference | 09-quote-success.png |
| S10 | Order request form | 10-order-form.png |
| S11 | Contact page with details and map | 11-contact.png |
| S12 | Staff sign-in screen | 12-admin-login.png |
| S13 | Dashboard overview | 13-admin-overview.png |
| S14 | All requests inbox | 14-admin-requests.png |
| S15 | Enquiry detail with status and notes | 15-admin-request-detail.png |
| S16 | Products editor | 16-admin-products.png |
| S17 | Project editor with image upload | 17-admin-project-editor.png |
| S18 | Company settings page | 18-admin-settings.png |
| S19 | Staff profile page | 19-admin-profile.png |
| S20 | Login activity page | 20-admin-activity.png |
| S21 | Supabase table editor showing enquiries | 21-supabase-tables.png |
| S22 | Supabase storage buckets | 22-supabase-storage.png |
| S23 | GitHub Actions successful deployment | 23-github-actions.png |
| S24 | Live site on a phone after deployment | 24-live-mobile.png |

**Capture guidance**

- Use a clean browser window without personal tabs or bookmarks.
- Use a desktop width of about 1440 pixels and a phone width of about 390 pixels.
- Hide or blur real customer names, phone numbers and email addresses in any screenshot used for training or public documentation.
- Capture the success state as well as the form, because it demonstrates the reference-number experience.
- Store originals in a shared company folder, not only on one laptop.

---

# 19. Technical Challenges and Solutions

| Challenge | Solution | Benefit |
| --- | --- | --- |
| Static hosting cannot run a traditional server | Paired the static site with Supabase for database, authentication and storage | Low hosting cost and no server maintenance |
| A public browser key could expose data | Relied on Row Level Security and a staff allowlist; never shipped the `service_role` key | Safe public deployment |
| Public forms needed to save records without reading them back | The browser generates the record ID before inserting, so no read permission is required | Enquiries are private by default |
| Anonymous users could set internal fields | Limited insert grants to customer-facing columns only | Statuses and internal notes stay under staff control |
| The site needed to work even if the database was unavailable | Kept the original static content and WhatsApp form flow as a fallback | The marketing site never goes blank |
| No server-side email delivery | Added WhatsApp and email shortcuts with a prefilled message | Immediate, low-cost follow-up without an email service |
| The logo had transparent padding and looked small | Cropped the asset to its visible content and increased the displayed height | A clear, confident brand mark in the header |
| Sidebar text looked tall and condensed | Switched the menu to a normal-width typeface, removed all-caps tracking and relaxed line height | More comfortable reading, especially on phones |
| The legacy news editor overlapped with the new portal | Kept the news feed as a separate optional feature and made the Supabase portal the primary admin tool | Clear separation of responsibilities |
| GitHub Pages serves the site from a subfolder | Used relative paths throughout and verified the deployed assets | The preview address works without rewrite rules |
| Content edits could be lost between deployments | Stored content in the database, not in generated files | Deployments no longer overwrite catalogue changes |
| Contact details appeared in many places | Centralised them in `company_settings` and hydrated the public pages at load time | One edit updates the whole site |

---

# 20. Conclusion

DK Agbo Construction Ltd now has a professional, mobile-friendly website backed by a secure staff portal and a managed cloud database. The public site presents the company's services, products, projects and contact details, and it captures quote, order and contact enquiries in a single inbox. Authorised staff can manage enquiries and website content without editing code.

The system is deliberately simple to operate. Content lives in Supabase, code lives in GitHub, and publishing is automated. This separation means routine updates do not require a deployment, while code changes remain traceable and reversible.

**Before the handover is complete, confirm the following:**

- The Supabase project is owned by the company and the owner credentials are stored safely.
- `supabase/schema.sql`, `supabase/seed.sql` and `supabase/admin.sql` have all been run.
- At least one staff account can sign in and see the dashboard.
- Settings shows the correct phone, WhatsApp, email and address.
- A test quote, order and message each appear in the portal.
- Public sign-ups are disabled in Supabase.
- The GitHub repository and Actions workflow are under company control.
- Backup and staff-access responsibilities have been assigned.
- The screenshot set has been captured and stored.
- Staff have received a short walkthrough of the portal.

**Handover sign-off**

| Role | Name | Signature | Date |
| --- | --- | --- | --- |
| Company representative |  |  |  |
| Operations lead |  |  |  |
| Developer / maintainer |  |  |  |

**Acknowledgement**

The company confirms that it has received the website, staff portal, database setup scripts, deployment configuration and documentation, and that the responsibilities for accounts, backups, staff access and content have been explained.

---

# Appendix A — Glossary

| Term | Meaning |
| --- | --- |
| Static site | A website made of fixed files that are delivered to the browser without a running application server |
| GitHub Pages | A free hosting service that publishes files from a GitHub repository |
| GitHub Actions | Automation that builds, checks and deploys the site when code changes |
| Supabase | A managed backend providing a Postgres database, authentication, storage and an API |
| Postgres | A widely used relational database |
| Row Level Security | Database rules that limit which rows a user can read or change |
| RLS policy | A specific rule attached to a table |
| Publishable key | A public browser key that identifies the Supabase project; safe to expose when RLS is configured |
| `service_role` key | A powerful secret key that bypasses RLS; never used in the browser |
| Storage bucket | A folder-like container for files in Supabase Storage |
| Environment variable | A configuration value kept outside the source code |
| Deployment | The process of publishing a new version of the site |
| Commit | A saved change in Git |
| Repository | The Git project containing the code and its history |
| Hard refresh | Reloading a page while bypassing the browser cache, usually Ctrl + F5 or Cmd + Shift + R |
| 404 | The response code for a page that does not exist |

# Appendix B — Handover Checklist

| Done | Item |
| --- | --- |
| ☐ | Company owns the Supabase project, GitHub repository and domain |
| ☐ | All three SQL scripts have been run successfully |
| ☐ | Staff accounts created and added to the allowlist |
| ☐ | Public sign-ups disabled |
| ☐ | Test enquiries received in the portal |
| ☐ | Company settings verified on the live site |
| ☐ | Backup process agreed and tested |
| ☐ | Staff trained on enquiries, content and settings |
| ☐ | Screenshot set captured |
| ☐ | Custom domain decision recorded |
| ☐ | Support and escalation contacts exchanged |
| ☐ | This document reviewed and signed |

# Appendix C — Key Contacts

| Role | Responsibility | Contact |
| --- | --- | --- |
| Company owner / management | Business decisions, account ownership, staff access approval |  |
| Operations / dispatch | Enquiry response, order confirmation, delivery | +233 55 323 0369 |
| Website maintainer | Code changes, deployment, technical support |  |
| Supabase account owner | Database billing, backups, project settings |  |
| Domain administrator | DNS and domain renewal |  |
