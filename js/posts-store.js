/* ==========================================================================
   DK Agbo — shared posts store
   Talks to the included Node API when the site is served by server.js.
   Falls back to browser localStorage when the site is opened statically.
   ========================================================================== */
(function () {
  "use strict";

  var API = "/api";
  var LS_KEY = "dkagbo_posts_v1";
  var TOKEN_KEY = "dkagbo_admin_token";
  var DEMO_PASSWORD = "dkagbo2026";
  var mode = "local";
  var modeReady = null;

  var seed = [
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

  function clone(value) { return JSON.parse(JSON.stringify(value)); }
  function readLocal() {
    try {
      var raw = localStorage.getItem(LS_KEY);
      if (!raw) {
        localStorage.setItem(LS_KEY, JSON.stringify(seed));
        return clone(seed);
      }
      var parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : clone(seed);
    } catch (err) {
      return clone(seed);
    }
  }
  function writeLocal(posts) {
    try { localStorage.setItem(LS_KEY, JSON.stringify(posts)); } catch (err) { /* storage full */ }
  }

  async function probe() {
    if (modeReady) return modeReady;
    modeReady = (async function () {
      try {
        var res = await fetch(API + "/health", { headers: { Accept: "application/json" } });
        if (res.ok) {
          var body = await res.json();
          if (body && body.ok) mode = "server";
        }
      } catch (err) { mode = "local"; }
      return mode;
    })();
    return modeReady;
  }

  function getToken() {
    try { return sessionStorage.getItem(TOKEN_KEY) || ""; } catch (err) { return ""; }
  }
  function setToken(token) {
    try {
      if (token) sessionStorage.setItem(TOKEN_KEY, token);
      else sessionStorage.removeItem(TOKEN_KEY);
    } catch (err) { /* ignore */ }
  }

  async function apiRequest(path, options) {
    options = options || {};
    var headers = Object.assign({ Accept: "application/json" }, options.headers || {});
    var token = getToken();
    if (token) headers.Authorization = "Bearer " + token;
    if (options.body && !(options.body instanceof FormData)) headers["Content-Type"] = "application/json";
    var res = await fetch(API + path, Object.assign({}, options, { headers: headers }));
    var data = null;
    try { data = await res.json(); } catch (err) { data = null; }
    if (!res.ok) {
      var msg = (data && (data.error || data.message)) || "Request failed (" + res.status + ")";
      var error = new Error(msg);
      error.status = res.status;
      throw error;
    }
    return data;
  }

  async function login(password) {
    await probe();
    if (mode === "server") {
      var data = await apiRequest("/login", { method: "POST", body: JSON.stringify({ password: password }) });
      setToken(data.token);
      return { ok: true, mode: mode };
    }
    if (password === DEMO_PASSWORD) {
      setToken("local-demo-token");
      return { ok: true, mode: mode };
    }
    throw new Error("Incorrect password.");
  }

  function logout() { setToken(""); }

  async function list(options) {
    options = options || {};
    await probe();
    if (mode === "server") {
      var query = options.includeDrafts ? "?all=1" : "";
      var data = await apiRequest("/posts" + query);
      return (data && data.posts) || [];
    }
    var posts = readLocal();
    if (!options.includeDrafts) posts = posts.filter(function (p) { return p.published; });
    return posts;
  }

  async function save(post) {
    await probe();
    if (mode === "server") {
      var isNew = !post.id;
      var data;
      if (isNew) {
        data = await apiRequest("/posts", { method: "POST", body: JSON.stringify(post) });
      } else {
        data = await apiRequest("/posts/" + encodeURIComponent(post.id), { method: "PUT", body: JSON.stringify(post) });
      }
      return data.post;
    }
    var posts = readLocal();
    var saved;
    if (post.id) {
      var idx = posts.findIndex(function (p) { return p.id === post.id; });
      saved = Object.assign({}, posts[idx] || {}, post, { updatedAt: new Date().toISOString() });
      if (idx >= 0) posts[idx] = saved;
      else posts.unshift(saved);
    } else {
      saved = Object.assign({}, post, {
        id: "post-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
      posts.unshift(saved);
    }
    writeLocal(posts);
    return saved;
  }

  async function remove(id) {
    await probe();
    if (mode === "server") {
      await apiRequest("/posts/" + encodeURIComponent(id), { method: "DELETE" });
      return true;
    }
    var posts = readLocal().filter(function (p) { return p.id !== id; });
    writeLocal(posts);
    return true;
  }

  async function resetDemo() {
    await probe();
    if (mode === "server") throw new Error("Reset is only available in the local preview.");
    writeLocal(clone(seed));
    return true;
  }

  function formatDate(value) {
    if (!value) return "";
    var d = new Date(value + (value.length === 10 ? "T12:00:00" : ""));
    if (isNaN(d.getTime())) return value;
    return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" }).format(d);
  }

  function sortPosts(posts) {
    return posts.slice().sort(function (a, b) {
      if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1;
      return String(b.date || "").localeCompare(String(a.date || ""));
    });
  }

  window.DKPosts = {
    probe: probe,
    login: login,
    logout: logout,
    isSignedIn: function () { return !!getToken(); },
    getMode: function () { return mode; },
    list: list,
    save: save,
    remove: remove,
    resetDemo: resetDemo,
    formatDate: formatDate,
    sort: sortPosts,
    seed: clone(seed),
    demoPassword: DEMO_PASSWORD
  };
})();
