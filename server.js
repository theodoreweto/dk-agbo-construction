/* ==========================================================================
   DK Agbo Construction Ltd — zero-dependency site + posts API
   --------------------------------------------------------------------------
   Run:  node server.js
   Then: http://localhost:3000  (site)   http://localhost:3000/admin.html

   Environment:
     PORT             default 3000
     ADMIN_PASSWORD   default "dkagbo2026"  ← change before going live
   ========================================================================== */
"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { URL } = require("url");

const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, "data");
const POSTS_FILE = path.join(DATA_DIR, "posts.json");
const PORT = Number(process.env.PORT) || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "dkagbo2026";
const TOKEN_TTL = 8 * 60 * 60 * 1000; // 8 hours
const MAX_BODY = 1024 * 1024; // 1 MB

const sessions = new Map(); // token -> expiry ms

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/plain; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".pdf": "application/pdf",
  ".woff": "font/woff",
  ".woff2": "font/woff2"
};

/* ---------- posts storage ---------- */
function seedPosts() {
  return [
    {
      id: "seed-price-guide",
      title: "2026 Sand & Aggregate Price Guide Now Available",
      category: "Price Update",
      excerpt: "Current indicative rates for sharp sand, filling sand, chippings, gravel and blocks — plus what affects the final delivered price.",
      body: "Our 2026 price guide is now available for contractors, engineers and homeowners planning work in Greater Accra and beyond.\n\nRates vary with material type, load size, delivery distance and site access. A standard 20-yard trip of sharp sand to East Legon is priced differently from a 30-tonne load of chippings to Tema, so we quote each job individually rather than publish one figure that misleads.\n\nTo receive today's rates, send us your material, quantity and delivery location on WhatsApp or request a quote on this website. Our dispatch desk responds within 30 minutes during working hours and can usually schedule delivery within 24 hours.\n\nAll quotations are valid for seven days and include haulage to a motorable site. Offloading assistance and long-distance deliveries are quoted separately.",
      image: "images/product-sharp-sand.jpg",
      date: "2026-12-02",
      author: "DK Agbo Dispatch",
      published: true,
      pinned: true
    },
    {
      id: "seed-fleet-expansion",
      title: "Six New Tipper Trucks Join Our Delivery Fleet",
      category: "Company News",
      excerpt: "Our fleet now stands at 25 trucks, cutting waiting times and improving same-day delivery across Greater Accra.",
      body: "We have added six new 30-tonne tipper trucks to the DK Agbo fleet as part of our 2026 capacity plan.\n\nThe trucks will be deployed across our sand winning sites, the block yard and quarry supply routes. The extra capacity means more same-day slots for contractors in Accra, Tema, Spintex and Oyarifa, and fewer delays during peak building season.\n\nEvery truck is fitted with GPS tracking and a dedicated dispatch contact, so you can get a realistic arrival window instead of waiting on site all day.\n\nBulk customers with scheduled projects can reserve a standing weekly delivery slot. Speak to our logistics team to set one up.",
      image: "images/haulage.jpg",
      date: "2026-11-18",
      author: "DK Agbo Team",
      published: true,
      pinned: false
    },
    {
      id: "seed-oyarifa-blocks",
      title: "Project Update: 40,000 Blocks Delivered to Oyarifa Site",
      category: "Project Update",
      excerpt: "A phased block supply programme kept a 24-unit gated community on schedule — with zero failed deliveries.",
      body: "Our block supply team has completed a 40,000-unit delivery programme for a 24-home gated community in Oyarifa.\n\nThe contractor needed 6-inch load-bearing blocks in five phases to match their wall construction schedule. We moulded and cured the blocks at our yard, then delivered in batches of 8,000 with a two-day buffer before each phase.\n\nWorking ahead of the site programme meant no blocks were stored on wet ground and no deliveries blocked the access road during peak hours. The client reported zero failed deliveries across the entire programme.\n\nNeed a phased block supply plan for your project? We can match your construction programme and quote per unit or per trip.",
      image: "images/product-blocks.jpg",
      date: "2026-11-05",
      author: "Projects Desk",
      published: true,
      pinned: false
    },
    {
      id: "seed-new-routes",
      title: "Weekly Deliveries Now Cover Kumasi and Takoradi",
      category: "Announcement",
      excerpt: "Bulk sand, chippings and blocks can now be delivered to Ashanti and Western Region projects on a scheduled weekly run.",
      body: "Following demand from developers working outside Greater Accra, we now operate scheduled weekly deliveries to Kumasi and Takoradi.\n\nBulk orders of 60 tonnes or more can be consolidated for a midweek run. This works well for estate developers, road contractors and block producers who need a predictable supply without paying for a dedicated long-haul trip each time.\n\nDelivery dates are confirmed at least 72 hours in advance. Site access must allow a 30-tonne tipper to enter safely.\n\nTo join the next scheduled run, send your material schedule and delivery address to our logistics desk.",
      image: "images/delivery.jpg",
      date: "2026-10-21",
      author: "Logistics Desk",
      published: true,
      pinned: false
    },
    {
      id: "seed-rainy-advisory",
      title: "Rainy Season Delivery Advisory for Project Sites",
      category: "Announcement",
      excerpt: "A practical checklist for keeping sand, blocks and aggregate deliveries on schedule when the rains arrive.",
      body: "Heavy rain can turn a good access road into a stuck tipper. A little preparation keeps your deliveries moving.\n\nBefore booking, check that the site entrance can carry a loaded 30-tonne truck and that there is a firm turning area. If the last stretch is untarred, tell us in advance so we can assign the right vehicle and time.\n\nKeep sand and blocks off bare ground and covered where possible. Block deliveries should be scheduled after the previous phase has been used, not stockpiled in the open.\n\nWe monitor weather forecasts for each route and will call ahead if we expect a delay. If your site is likely to flood, ask about our flexible rescheduling window.",
      image: "images/project-road.jpg",
      date: "2026-09-30",
      author: "Operations Team",
      published: true,
      pinned: false
    },
    {
      id: "seed-sand-guide",
      title: "How to Choose the Right Sand for Your Build",
      category: "Guides",
      excerpt: "Sharp, river, washed or filling sand? Here is a simple guide to picking the right material for concrete, plaster and backfill.",
      body: "Not all sand behaves the same way. Using the wrong type can weaken concrete, cause plaster to crack or waste money on material that does not compact.\n\nSharp sand has coarse, angular grains and is the right choice for concrete, floor screeds and blockwork mortar. River sand is finer and works well for plastering when properly screened. Washed sand has had silt and clay removed, making it dependable for ready-mix and fine finishes. Filling sand is for bulk filling and land levelling, not structural concrete.\n\nAs a rule, ask for the application, not just 'sand'. Tell us what you are building and we will recommend the correct grade, quantity and delivery method.\n\nSamples are available from our yard for large projects. Call our sales desk to arrange one.",
      image: "images/sand-winning.jpg",
      date: "2026-09-12",
      author: "Technical Sales",
      published: true,
      pinned: false
    }
  ];
}

function ensureData() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(POSTS_FILE)) writePosts(seedPosts());
}

function readPosts() {
  try {
    const raw = fs.readFileSync(POSTS_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : seedPosts();
  } catch (err) {
    console.error("Could not read posts:", err.message);
    return seedPosts();
  }
}

function writePosts(posts) {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = POSTS_FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(posts, null, 2), "utf8");
  fs.renameSync(tmp, POSTS_FILE);
}

/* ---------- helpers ---------- */
function send(res, status, body, headers) {
  const h = Object.assign({ "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }, headers || {});
  res.writeHead(status, h);
  if (body === undefined || body === null) res.end();
  else if (typeof body === "string" || Buffer.isBuffer(body)) res.end(body);
  else res.end(JSON.stringify(body));
}

function json(res, status, payload) {
  send(res, status, payload, { "Content-Type": "application/json; charset=utf-8" });
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(Object.assign(new Error("Request body too large."), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (!chunks.length) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch (err) {
        reject(Object.assign(new Error("Invalid JSON body."), { status: 400 }));
      }
    });
    req.on("error", reject);
  });
}

function safeEqual(a, b) {
  const ha = crypto.createHash("sha256").update(String(a)).digest();
  const hb = crypto.createHash("sha256").update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function getToken(req) {
  const auth = req.headers.authorization || "";
  const match = /^Bearer\s+(.+)$/i.exec(auth);
  return match ? match[1].trim() : "";
}

function isAuthed(req) {
  const token = getToken(req);
  if (!token) return false;
  const expiry = sessions.get(token);
  if (!expiry) return false;
  if (expiry < Date.now()) {
    sessions.delete(token);
    return false;
  }
  return true;
}

function requireAuth(req, res) {
  if (isAuthed(req)) return true;
  json(res, 401, { error: "Please sign in to manage posts." });
  return false;
}

function cleanText(value, max) {
  if (typeof value !== "string") return "";
  return value.replace(/\r\n/g, "\n").trim().slice(0, max);
}

function cleanDate(value) {
  if (typeof value !== "string") return "";
  const v = value.trim().slice(0, 30);
  return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "";
}

function normalizePost(input, existing) {
  const base = existing || {};
  return {
    id: base.id,
    title: cleanText(input.title, 160),
    category: cleanText(input.category, 60),
    excerpt: cleanText(input.excerpt, 400),
    body: cleanText(input.body, 60000),
    author: cleanText(input.author, 100) || "DK Agbo Team",
    image: cleanText(input.image, 500),
    date: cleanDate(input.date) || base.date || new Date().toISOString().slice(0, 10),
    published: input.published === undefined ? (base.published !== false) : !!input.published,
    pinned: input.pinned === undefined ? !!base.pinned : !!input.pinned,
    createdAt: base.createdAt,
    updatedAt: new Date().toISOString()
  };
}

function validatePost(post) {
  if (!post.title) return "Please add a title.";
  if (!post.category) return "Please add a category.";
  if (!post.date) return "Please choose a valid date.";
  if (!post.excerpt) return "Please write a short summary.";
  if (!post.body) return "Please write the full update.";
  return "";
}

function sortPosts(posts) {
  return posts.slice().sort((a, b) => {
    if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1;
    return String(b.date || "").localeCompare(String(a.date || ""));
  });
}

/* ---------- API ---------- */
async function handleApi(req, res, pathname, url) {
  if (pathname === "/api/health" && req.method === "GET") {
    return json(res, 200, { ok: true, service: "dk-agbo-posts", time: new Date().toISOString() });
  }

  if (pathname === "/api/login" && req.method === "POST") {
    let body;
    try { body = await readBody(req); } catch (err) { return json(res, err.status || 400, { error: err.message }); }
    if (!body.password || !safeEqual(body.password, ADMIN_PASSWORD)) {
      return json(res, 401, { error: "Incorrect password." });
    }
    const token = crypto.randomBytes(32).toString("hex");
    sessions.set(token, Date.now() + TOKEN_TTL);
    return json(res, 200, { token, expiresIn: TOKEN_TTL });
  }

  if (pathname === "/api/logout" && req.method === "POST") {
    sessions.delete(getToken(req));
    return json(res, 200, { ok: true });
  }

  if (pathname === "/api/posts") {
    if (req.method === "GET") {
      const includeDrafts = url.searchParams.get("all") === "1";
      if (includeDrafts && !requireAuth(req, res)) return;
      let posts = readPosts();
      if (!includeDrafts) posts = posts.filter((p) => p.published !== false);
      return json(res, 200, { posts: sortPosts(posts) });
    }

    if (req.method === "POST") {
      if (!requireAuth(req, res)) return;
      let body;
      try { body = await readBody(req); } catch (err) { return json(res, err.status || 400, { error: err.message }); }
      const post = normalizePost(body, null);
      post.id = "post-" + Date.now().toString(36) + crypto.randomBytes(3).toString("hex");
      post.createdAt = post.updatedAt;
      const problem = validatePost(post);
      if (problem) return json(res, 422, { error: problem });
      const posts = readPosts();
      posts.unshift(post);
      writePosts(posts);
      return json(res, 201, { post });
    }

    return json(res, 405, { error: "Method not allowed." });
  }

  const match = /^\/api\/posts\/([^/]+)$/.exec(pathname);
  if (match) {
    const id = decodeURIComponent(match[1]);
    if (!requireAuth(req, res)) return;

    if (req.method === "PUT") {
      let body;
      try { body = await readBody(req); } catch (err) { return json(res, err.status || 400, { error: err.message }); }
      const posts = readPosts();
      const index = posts.findIndex((p) => p.id === id);
      if (index === -1) return json(res, 404, { error: "Post not found." });
      const updated = normalizePost(body, posts[index]);
      updated.id = id;
      const problem = validatePost(updated);
      if (problem) return json(res, 422, { error: problem });
      posts[index] = updated;
      writePosts(posts);
      return json(res, 200, { post: updated });
    }

    if (req.method === "DELETE") {
      const posts = readPosts();
      const next = posts.filter((p) => p.id !== id);
      if (next.length === posts.length) return json(res, 404, { error: "Post not found." });
      writePosts(next);
      return json(res, 200, { ok: true, id });
    }

    return json(res, 405, { error: "Method not allowed." });
  }

  return json(res, 404, { error: "Not found." });
}

/* ---------- static files ---------- */
function serveStatic(req, res, pathname) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    return send(res, 405, "Method not allowed", { "Content-Type": "text/plain; charset=utf-8" });
  }

  let decoded;
  try { decoded = decodeURIComponent(pathname); } catch (err) { return send(res, 400, "Bad request", { "Content-Type": "text/plain; charset=utf-8" }); }

  if (decoded === "/") decoded = "/index.html";
  if (decoded === "/favicon.ico") decoded = "/images/favicon-32.png";

  const relative = decoded.replace(/^\/+/, "");
  const filePath = path.resolve(ROOT, relative);

  // Never expose source control, server code or the raw data store.
  const lower = relative.toLowerCase();
  const blocked = lower.startsWith("data/") || lower === "server.js" || lower.startsWith("node_modules/") || lower.startsWith(".git/") || lower.startsWith(".") ||
    lower.endsWith(".env") || lower.startsWith("package-lock");
  if (blocked) return send(res, 404, "Not found", { "Content-Type": "text/plain; charset=utf-8" });

  if (!filePath.startsWith(ROOT + path.sep) && filePath !== ROOT) {
    return send(res, 403, "Forbidden", { "Content-Type": "text/plain; charset=utf-8" });
  }

  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      return send(res, 404, "<!doctype html><meta charset=\"utf-8\"><title>Page not found</title><style>body{font-family:system-ui;display:grid;place-items:center;min-height:100vh;margin:0;background:#f7f5f0;color:#101215}div{text-align:center;padding:2rem}a{color:#8a6400}</style><div><h1>404 — Page not found</h1><p>The page you are looking for does not exist.</p><p><a href=\"/\">Return to the homepage</a></p></div>", {
        "Content-Type": "text/html; charset=utf-8"
      });
    }

    const ext = path.extname(filePath).toLowerCase();
    const type = MIME[ext] || "application/octet-stream";
    // config.js holds generated Supabase credentials, so it must never be cached long.
    const isGeneratedConfig = /[\\/]js[\\/]config\.js$/.test(filePath);
    const cache = ext === ".html" || isGeneratedConfig
      ? "no-cache"
      : (ext === ".jpg" || ext === ".png" || ext === ".webp" || ext === ".css" || ext === ".js" ? "public, max-age=3600" : "no-cache");
    const headers = { "Content-Type": type, "Cache-Control": cache, "X-Content-Type-Options": "nosniff" };

    if (req.method === "HEAD") {
      res.writeHead(200, Object.assign({}, headers, { "Content-Length": stat.size }));
      return res.end();
    }

    res.writeHead(200, Object.assign({}, headers, { "Content-Length": stat.size }));
    const stream = fs.createReadStream(filePath);
    stream.on("error", () => { res.destroy(); });
    stream.pipe(res);
  });
}

/* ---------- server ---------- */
ensureData();

// Drop expired sessions periodically.
setInterval(() => {
  const now = Date.now();
  for (const [token, expiry] of sessions) if (expiry < now) sessions.delete(token);
}, 15 * 60 * 1000).unref();

const server = http.createServer((req, res) => {
  let url;
  try {
    url = new URL(req.url, "http://localhost");
  } catch (err) {
    return send(res, 400, "Bad request", { "Content-Type": "text/plain; charset=utf-8" });
  }

  const pathname = url.pathname;

  if (pathname.startsWith("/api/")) {
    handleApi(req, res, pathname, url).catch((err) => {
      console.error("API error:", err);
      if (!res.headersSent) json(res, 500, { error: "Something went wrong." });
      else res.end();
    });
    return;
  }

  serveStatic(req, res, pathname);
});

server.listen(PORT, () => {
  console.log("");
  console.log("  DK Agbo Construction Ltd — site running");
  console.log("  ------------------------------------------------");
  console.log("  Website:  http://localhost:" + PORT);
  console.log("  Admin:    http://localhost:" + PORT + "/admin.html");
  console.log("  API:      http://localhost:" + PORT + "/api/health");
  console.log("  Password: " + (process.env.ADMIN_PASSWORD ? "(from ADMIN_PASSWORD)" : "dkagbo2026 (default — change before launch)"));
  console.log("");
});
