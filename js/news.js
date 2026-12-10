/* ==========================================================================
   Public news / updates rendering
   ========================================================================== */
(function () {
  "use strict";

  var grid = document.getElementById("updatesGrid");
  var homeGrid = document.getElementById("homeUpdates");
  if (!grid && !homeGrid) return;

  var filtersEl = document.getElementById("newsFilters");
  var searchEl = document.getElementById("newsSearch");
  var featuredEl = document.getElementById("featuredUpdate");
  var emptyEl = document.getElementById("updatesEmpty");
  var countEl = document.getElementById("newsCount");
  var posts = [];
  var activeCategory = "all";
  var query = "";

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function attr(value) { return esc(value).replace(/`/g, "&#96;"); }

  function bodyToHtml(body) {
    return String(body || "").split(/\n{2,}/).map(function (para) {
      return "<p>" + esc(para.trim()).replace(/\n/g, "<br>") + "</p>";
    }).join("");
  }

  function imageMarkup(post, className) {
    if (post.image) {
      return '<div class="' + className + '"><img src="' + attr(post.image) + '" alt="' + attr(post.title) + '" loading="lazy" decoding="async"></div>';
    }
    return '<div class="' + className + '"><div class="update-card__placeholder"><svg class="icon" aria-hidden="true"><use href="#i-megaphone"></use></svg></div></div>';
  }

  function cardMarkup(post, home) {
    var meta =
      '<div class="update-card__meta">' +
        '<span class="update-card__cat">' + esc(post.category) + '</span>' +
        '<span>' + esc(window.DKPosts.formatDate(post.date)) + '</span>' +
        (post.pinned ? '<span class="update-card__pin"><svg class="icon" aria-hidden="true"><use href="#i-pin"></use></svg> Pinned</span>' : "") +
      '</div>';
    var body =
      '<div class="update-card__body">' +
        meta +
        '<h3>' + esc(post.title) + '</h3>' +
        '<p>' + esc(post.excerpt) + '</p>' +
        (home
          ? '<a class="text-link update-card__link" href="updates.html">Read update <svg class="icon" aria-hidden="true"><use href="#i-arrow-right"></use></svg></a>'
          : '<button type="button" class="text-link update-card__link" data-read-post="' + attr(post.id) + '">Read update <svg class="icon" aria-hidden="true"><use href="#i-arrow-right"></use></svg></button>') +
      '</div>';
    return '<article class="update-card' + (post.pinned ? " update-card--pinned" : "") + '">' + imageMarkup(post, "update-card__media") + body + "</article>";
  }

  function featuredMarkup(post) {
    return '<div class="update-featured">' +
      imageMarkup(post, "update-featured__media") +
      '<div class="update-featured__body">' +
        '<div class="update-card__meta"><span class="update-card__cat">' + esc(post.category) + '</span><span>' + esc(window.DKPosts.formatDate(post.date)) + '</span><span class="update-card__pin"><svg class="icon" aria-hidden="true"><use href="#i-pin"></use></svg> Featured</span></div>' +
        '<h2>' + esc(post.title) + '</h2>' +
        '<p>' + esc(post.excerpt) + '</p>' +
        '<div><button type="button" class="btn btn--primary" data-read-post="' + attr(post.id) + '">Read the update <svg class="icon" aria-hidden="true"><use href="#i-arrow-right"></use></svg></button></div>' +
      '</div>' +
    '</div>';
  }

  function uniqueCategories() {
    var seen = {};
    return posts.filter(function (p) {
      if (seen[p.category]) return false;
      seen[p.category] = true;
      return true;
    }).map(function (p) { return p.category; });
  }

  function buildFilters() {
    if (!filtersEl) return;
    var cats = uniqueCategories();
    if (!cats.length) return;
    filtersEl.innerHTML = '<button class="filter-btn is-active" type="button" data-news-filter="all" aria-pressed="true">All updates</button>' +
      cats.map(function (c) {
        return '<button class="filter-btn" type="button" data-news-filter="' + attr(c) + '" aria-pressed="false">' + esc(c) + '</button>';
      }).join("");
    filtersEl.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-news-filter]");
      if (!btn) return;
      activeCategory = btn.getAttribute("data-news-filter");
      Array.prototype.forEach.call(filtersEl.querySelectorAll(".filter-btn"), function (b) {
        var active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-pressed", String(active));
      });
      render();
    });
  }

  function matches(post) {
    if (activeCategory !== "all" && post.category !== activeCategory) return false;
    if (!query) return true;
    var haystack = (post.title + " " + post.excerpt + " " + post.body + " " + post.category).toLowerCase();
    return haystack.indexOf(query) !== -1;
  }

  function render() {
    if (!grid) return;
    var matching = posts.filter(matches);
    var pinned = matching.filter(function (p) { return p.pinned; })[0];
    var showFeatured = pinned && activeCategory === "all" && !query;
    var gridPosts = showFeatured ? matching.filter(function (p) { return p.id !== pinned.id; }) : matching;

    if (featuredEl) {
      featuredEl.innerHTML = showFeatured ? featuredMarkup(pinned) : "";
      featuredEl.hidden = !showFeatured;
    }
    grid.innerHTML = gridPosts.map(function (p) { return cardMarkup(p, false); }).join("");
    if (emptyEl) emptyEl.classList.toggle("is-visible", matching.length === 0);
    var clearEl = document.getElementById("newsClear");
    if (clearEl) clearEl.hidden = activeCategory === "all" && !query;
    if (countEl) {
      countEl.innerHTML = "<strong>" + matching.length + "</strong> " + (matching.length === 1 ? "update" : "updates");
    }
  }

  function openPost(id) {
    var dialog = document.getElementById("postDialog");
    if (!dialog) return;
    var post = posts.filter(function (p) { return p.id === id; })[0];
    if (!post) return;
    var meta = document.getElementById("postDialogMeta");
    var title = document.getElementById("postDialogTitle");
    var body = document.getElementById("postDialogBody");
    meta.innerHTML = '<span class="update-card__cat">' + esc(post.category) + '</span><span>' + esc(window.DKPosts.formatDate(post.date)) + '</span><span>By ' + esc(post.author || "DK Agbo Team") + '</span>';
    title.textContent = post.title;
    body.innerHTML = bodyToHtml(post.body);
    dialog.classList.add("is-open");
    dialog.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    var close = document.getElementById("postDialogClose");
    if (close) close.focus();
  }

  function closePost() {
    var dialog = document.getElementById("postDialog");
    if (!dialog || !dialog.classList.contains("is-open")) return;
    dialog.classList.remove("is-open");
    dialog.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }

  function wireDialog() {
    var dialog = document.getElementById("postDialog");
    if (!dialog) return;
    document.addEventListener("click", function (e) {
      var read = e.target.closest("[data-read-post]");
      if (read) { openPost(read.getAttribute("data-read-post")); return; }
      if (e.target === dialog) closePost();
    });
    var close = document.getElementById("postDialogClose");
    if (close) close.addEventListener("click", closePost);
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closePost();
    });
  }

  function renderHome() {
    if (!homeGrid) return;
    var latest = window.DKPosts.sort(posts).slice(0, 3);
    var section = document.getElementById("homeUpdatesSection");
    if (!latest.length) {
      if (section) section.hidden = true;
      return;
    }
    if (section) section.hidden = false;
    homeGrid.innerHTML = latest.map(function (p) { return cardMarkup(p, true); }).join("");
  }

  async function init() {
    try {
      await window.DKPosts.probe();
      posts = window.DKPosts.sort(await window.DKPosts.list());
      if (grid) {
        buildFilters();
        render();
        wireDialog();
        if (searchEl) {
          var timer;
          searchEl.addEventListener("input", function () {
            clearTimeout(timer);
            timer = setTimeout(function () {
              query = searchEl.value.trim().toLowerCase();
              render();
            }, 180);
          });
        }
        var clearEl = document.getElementById("newsClear");
        if (clearEl) {
          clearEl.addEventListener("click", function () {
            activeCategory = "all";
            query = "";
            if (searchEl) searchEl.value = "";
            if (filtersEl) {
              Array.prototype.forEach.call(filtersEl.querySelectorAll(".filter-btn"), function (b) {
                var active = b.getAttribute("data-news-filter") === "all";
                b.classList.toggle("is-active", active);
                b.setAttribute("aria-pressed", String(active));
              });
            }
            render();
            if (searchEl) searchEl.focus();
          });
        }
      }
      renderHome();
    } catch (err) {
      if (grid && emptyEl) {
        emptyEl.classList.add("is-visible");
        var p = emptyEl.querySelector("p");
        if (p) p.textContent = "Updates could not be loaded right now. Please check back shortly.";
      }
      if (homeGrid) {
        var section = document.getElementById("homeUpdatesSection");
        if (section) section.hidden = true;
      }
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
