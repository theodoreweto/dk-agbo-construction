/* ==========================================================================
   DK Agbo Construction Ltd — site interactions
   ========================================================================== */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
  function on(el, evt, fn, opts) { if (el) el.addEventListener(evt, fn, opts || false); }

  /* ------------------------------------------------------------------ */
  /* Ambient video: autoplay everywhere and resume if paused            */
  /* ------------------------------------------------------------------ */
  var ambientVideos = $$("video[autoplay]");

  function playAmbientVideos() {
    if (document.hidden) return;
    ambientVideos.forEach(function (video) {
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      var attempt = video.play();
      if (attempt && attempt.catch) attempt.catch(function () {});
    });
  }

  if (ambientVideos.length) {
    ambientVideos.forEach(function (video) {
      video.addEventListener("pause", function () {
        if (!document.hidden) setTimeout(playAmbientVideos, 400);
      });
    });
    on(document, "visibilitychange", playAmbientVideos);
    on(window, "load", playAmbientVideos);
    playAmbientVideos();
  }

  /* ------------------------------------------------------------------ */
  /* Page loader                                                        */
  /* ------------------------------------------------------------------ */
  var pageLoader = document.getElementById("pageLoader");
  if (pageLoader) {
    document.body.classList.add("is-loading");
    var loaderStart = performance.now();
    var loaderHidden = false;

    function hidePageLoader(immediate) {
      if (loaderHidden && !immediate) return;
      loaderHidden = true;
      var wait = immediate ? 0 : Math.max(0, 500 - (performance.now() - loaderStart));
      setTimeout(function () {
        pageLoader.classList.add("is-done");
        document.body.classList.remove("is-loading");
      }, wait);
    }

    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", function () { hidePageLoader(false); });
    } else {
      hidePageLoader(false);
    }
    setTimeout(function () { hidePageLoader(false); }, 3000);
    on(window, "pageshow", function (event) {
      if (event.persisted) hidePageLoader(true);
    });
  }

  /* ------------------------------------------------------------------ */
  /* Header, mobile navigation                                          */
  /* ------------------------------------------------------------------ */
  var header = $("#siteHeader");
  var toTop = $("#toTop");

  function onScroll() {
    var y = window.scrollY || window.pageYOffset;
    if (header) header.classList.toggle("is-scrolled", y > 12);
    if (toTop) toTop.classList.toggle("is-visible", y > 600);
  }
  on(window, "scroll", onScroll, { passive: true });
  onScroll();

  on(toTop, "click", function () {
    window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
  });

  var navToggle = $("#navToggle");
  var mobileNav = $("#mobileNav");
  var overlay = $("#menuOverlay");
  var lastFocused = null;
  var focusable = [];

  function openMenu() {
    if (!mobileNav) return;
    lastFocused = document.activeElement;
    mobileNav.classList.add("is-open");
    if (overlay) overlay.classList.add("is-visible");
    if (navToggle) navToggle.setAttribute("aria-expanded", "true");
    document.body.classList.add("menu-open");
    focusable = $$("a, button", mobileNav);
    if (focusable.length) focusable[0].focus();
  }

  function closeMenu() {
    if (!mobileNav || !mobileNav.classList.contains("is-open")) return;
    mobileNav.classList.remove("is-open");
    if (overlay) overlay.classList.remove("is-visible");
    if (navToggle) navToggle.setAttribute("aria-expanded", "false");
    document.body.classList.remove("menu-open");
    if (lastFocused) lastFocused.focus();
  }

  on(navToggle, "click", function () {
    if (mobileNav.classList.contains("is-open")) closeMenu();
    else openMenu();
  });
  on(overlay, "click", closeMenu);
  $$("#mobileNav a").forEach(function (a) { on(a, "click", closeMenu); });
  on($("#mobileClose"), "click", closeMenu);

  on(document, "keydown", function (e) {
    if (e.key === "Escape") closeMenu();
    if (e.key !== "Tab" || !mobileNav || !mobileNav.classList.contains("is-open") || !focusable.length) return;
    var first = focusable[0];
    var last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  on(window, "resize", function () {
    if (window.innerWidth > 1120) closeMenu();
  });

  /* ------------------------------------------------------------------ */
  /* Reveal on scroll                                                   */
  /* ------------------------------------------------------------------ */
  var revealItems = $$("[data-reveal]");
  if (reduceMotion || !("IntersectionObserver" in window)) {
    revealItems.forEach(function (el) { el.classList.add("is-visible"); });
  } else {
    var revealObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1, rootMargin: "0px 0px -50px 0px" });
    revealItems.forEach(function (el) { revealObserver.observe(el); });
  }

  /* ------------------------------------------------------------------ */
  /* Animated counters                                                  */
  /* ------------------------------------------------------------------ */
  var counters = $$("[data-counter]");
  function animateCounter(el) {
    var target = parseFloat(el.getAttribute("data-counter")) || 0;
    var suffix = el.getAttribute("data-suffix") || "";
    var duration = 1500;
    var start = null;
    var useSep = target >= 1000;

    function frame(ts) {
      if (!start) start = ts;
      var progress = Math.min((ts - start) / duration, 1);
      var eased = 1 - Math.pow(1 - progress, 3);
      var value = Math.round(target * eased);
      el.textContent = (useSep ? value.toLocaleString("en-US") : String(value)) + suffix;
      if (progress < 1) requestAnimationFrame(frame);
    }
    if (reduceMotion) {
      el.textContent = (useSep ? target.toLocaleString("en-US") : String(target)) + suffix;
    } else {
      requestAnimationFrame(frame);
    }
  }
  if (counters.length) {
    if (reduceMotion || !("IntersectionObserver" in window)) {
      counters.forEach(animateCounter);
    } else {
      var countObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            animateCounter(entry.target);
            countObserver.unobserve(entry.target);
          }
        });
      }, { threshold: 0.5 });
      counters.forEach(function (el) { countObserver.observe(el); });
    }
  }

  /* ------------------------------------------------------------------ */
  /* FAQ accordion                                                      */
  /* ------------------------------------------------------------------ */
  $$(".faq-item").forEach(function (item) {
    var btn = $(".faq-item__q", item);
    var panel = $(".faq-item__panel", item);
    if (!btn) return;
    on(btn, "click", function () {
      var isOpen = item.classList.contains("is-open");
      var list = item.closest(".faq-list");
      if (list) {
        $$(".faq-item.is-open", list).forEach(function (other) {
          if (other !== item) {
            other.classList.remove("is-open");
            var ob = $(".faq-item__q", other);
            if (ob) ob.setAttribute("aria-expanded", "false");
          }
        });
      }
      item.classList.toggle("is-open", !isOpen);
      btn.setAttribute("aria-expanded", String(!isOpen));
      if (panel) panel.setAttribute("aria-hidden", String(isOpen));
    });
  });

  /* ------------------------------------------------------------------ */
  /* Testimonial slider                                                 */
  /* ------------------------------------------------------------------ */
  var track = $("#testimonialTrack");
  function scrollTrack(dir) {
    if (!track) return;
    var card = $(".testimonial-card", track);
    var step = card ? card.getBoundingClientRect().width + 18 : 320;
    track.scrollBy({ left: dir * step, behavior: reduceMotion ? "auto" : "smooth" });
  }
  on($("[data-slider-prev]"), "click", function () { scrollTrack(-1); });
  on($("[data-slider-next]"), "click", function () { scrollTrack(1); });

  /* ------------------------------------------------------------------ */
  /* Filterable grids                                                   */
  /* ------------------------------------------------------------------ */
  $$("[data-filter-group]").forEach(function (group) {
    var buttons = $$(".filter-btn", group);
    var gridSel = group.getAttribute("data-filter-group");
    var grid = gridSel ? $(gridSel) : null;
    if (!grid) return;
    var countEl = group.getAttribute("data-count-target") ? $(group.getAttribute("data-count-target")) : null;

    buttons.forEach(function (btn) {
      on(btn, "click", function () {
        var filter = btn.getAttribute("data-filter");
        buttons.forEach(function (b) {
          b.classList.toggle("is-active", b === btn);
          b.setAttribute("aria-pressed", String(b === btn));
        });
        var visible = 0;
        $$("[data-category]", grid).forEach(function (item) {
          var cats = (item.getAttribute("data-category") || "").split(" ");
          var show = filter === "all" || cats.indexOf(filter) !== -1;
          item.hidden = !show;
          if (show) visible++;
          if (show && !reduceMotion) {
            item.classList.remove("is-visible");
            void item.offsetWidth;
            item.classList.add("is-visible");
          }
        });
        if (countEl) {
          var strong = $("strong", countEl);
          if (strong) strong.textContent = String(visible);
        }
        var empty = $("#" + grid.id + "Empty");
        if (empty) empty.classList.toggle("is-visible", visible === 0);
      });
    });
  });

  /* ------------------------------------------------------------------ */
  /* Lightbox                                                           */
  /* ------------------------------------------------------------------ */
  var lightbox = $("#lightbox");
  var lbImg = $("#lightboxImg");
  var lbCaption = $("#lightboxCaption");
  var galleryItems = [];
  var lbIndex = 0;

  function openLightbox(items, index) {
    if (!lightbox || !lbImg) return;
    galleryItems = items;
    lbIndex = index;
    var item = galleryItems[lbIndex];
    lbImg.src = item.full;
    lbImg.alt = item.alt || "";
    if (lbCaption) lbCaption.textContent = item.caption || "";
    lightbox.classList.add("is-open");
    lightbox.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    var closeBtn = $(".lightbox__close", lightbox);
    if (closeBtn) closeBtn.focus();
  }

  function closeLightbox() {
    if (!lightbox) return;
    lightbox.classList.remove("is-open");
    lightbox.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }

  function stepLightbox(dir) {
    if (!galleryItems.length) return;
    lbIndex = (lbIndex + dir + galleryItems.length) % galleryItems.length;
    var item = galleryItems[lbIndex];
    lbImg.src = item.full;
    lbImg.alt = item.alt || "";
    if (lbCaption) lbCaption.textContent = item.caption || "";
  }

  function collectGallery(trigger) {
    var scope = trigger.getAttribute("data-gallery");
    var nodes = scope ? $$('[data-gallery="' + scope + '"]') : $$("[data-lightbox]");
    return nodes.filter(function (n) { return !n.hidden; }).map(function (n) {
      var img = $("img", n);
      return {
        el: n,
        full: n.getAttribute("data-full") || (img ? img.src : ""),
        alt: img ? img.alt : "",
        caption: n.getAttribute("data-caption") || (img ? img.alt : "")
      };
    });
  }

  function bindLightbox(root) {
    $$("[data-lightbox]", root).forEach(function (trigger) {
      if (trigger.getAttribute("data-lb-bound") === "true") return;
      trigger.setAttribute("data-lb-bound", "true");
      on(trigger, "click", function () {
        var items = collectGallery(trigger);
        var index = items.findIndex(function (i) { return i.el === trigger; });
        openLightbox(items, Math.max(index, 0));
      });
    });
  }
  bindLightbox(document);
  on($("#lightboxClose"), "click", closeLightbox);
  on($("#lightboxPrev"), "click", function () { stepLightbox(-1); });
  on($("#lightboxNext"), "click", function () { stepLightbox(1); });
  on(lightbox, "click", function (e) { if (e.target === lightbox) closeLightbox(); });
  on(document, "keydown", function (e) {
    if (!lightbox || !lightbox.classList.contains("is-open")) return;
    if (e.key === "Escape") closeLightbox();
    if (e.key === "ArrowLeft") stepLightbox(-1);
    if (e.key === "ArrowRight") stepLightbox(1);
  });

  /* ------------------------------------------------------------------ */
  /* Forms                                                              */
  /* ------------------------------------------------------------------ */
  var WA_NUMBER = "233553230369";
  var CONTACT_EMAIL = "jagbo4828@gmail.com";

  function fieldLabel(field) {
    var wrap = field.closest(".field");
    var label = wrap ? $("label", wrap) : null;
    return label ? label.textContent.replace("*", "").trim() : field.name;
  }

  function setError(field, message) {
    var wrap = field.closest(".field") || field.closest(".checkbox");
    if (!wrap) return;
    wrap.classList.add("is-invalid");
    var err = $(".field__error", wrap);
    if (err && message) err.textContent = message;
    field.setAttribute("aria-invalid", "true");
  }

  function clearError(field) {
    var wrap = field.closest(".field") || field.closest(".checkbox");
    if (wrap) wrap.classList.remove("is-invalid");
    field.removeAttribute("aria-invalid");
  }

  function validEmail(value) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
  }

  function validateForm(form) {
    var valid = true;
    var firstInvalid = null;
    $$("input, select, textarea", form).forEach(function (field) {
      clearError(field);
      if (field.disabled || field.type === "hidden") return;
      var value = (field.value || "").trim();
      if (field.hasAttribute("required")) {
        if (field.type === "checkbox" && !field.checked) {
          setError(field, "Please confirm this to continue.");
          valid = false;
          if (!firstInvalid) firstInvalid = field;
          return;
        }
        if (field.type !== "checkbox" && !value) {
          setError(field, "This field is required.");
          valid = false;
          if (!firstInvalid) firstInvalid = field;
          return;
        }
      }
      if (!value) return;
      if (field.type === "email" && !validEmail(value)) {
        setError(field, "Enter a valid email address.");
        valid = false;
        if (!firstInvalid) firstInvalid = field;
      }
      if (field.type === "tel" && value.replace(/\D/g, "").length < 7) {
        setError(field, "Enter a valid phone number.");
        valid = false;
        if (!firstInvalid) firstInvalid = field;
      }
      if (field.type === "date" && field.getAttribute("data-no-past") !== null) {
        var today = new Date(); today.setHours(0, 0, 0, 0);
        if (new Date(value + "T00:00:00") < today) {
          setError(field, "Please choose today or a future date.");
          valid = false;
          if (!firstInvalid) firstInvalid = field;
        }
      }
    });
    if (firstInvalid) {
      firstInvalid.focus();
      firstInvalid.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
    }
    return valid;
  }

  function buildMessage(form) {
    var lines = [];
    var subject = form.getAttribute("data-subject") || "Website enquiry";
    lines.push(subject);
    lines.push("");
    $$("input, select, textarea", form).forEach(function (field) {
      if (!field.name || field.type === "hidden" || field.type === "checkbox") return;
      var value = (field.value || "").trim();
      if (value) lines.push(fieldLabel(field) + ": " + value);
    });
    return lines.join("\n");
  }

  function showStatus(form, message, isError) {
    var status = $(".form-status", form);
    if (!status) return;
    status.innerHTML = "";
    var icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    icon.setAttribute("class", "icon");
    var use = document.createElementNS("http://www.w3.org/2000/svg", "use");
    use.setAttribute("href", isError ? "#i-alert" : "#i-check-circle");
    icon.appendChild(use);
    var text = document.createElement("div");
    text.textContent = message;
    status.appendChild(icon);
    status.appendChild(text);
    status.classList.add("is-visible");
    status.classList.toggle("form-status--error", !!isError);
    status.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
  }

  $$("form[data-form]").forEach(function (form) {
    var submitBtn = $('[type="submit"]', form);
    var originalLabel = submitBtn ? submitBtn.innerHTML : "";

    $$("input, select, textarea", form).forEach(function (field) {
      on(field, "input", function () { clearError(field); });
      on(field, "change", function () { clearError(field); });
    });

    on(form, "submit", function (e) {
      e.preventDefault();
      if (window.DKBackend && window.DKBackend.configured && window.DKBackend.submit(form)) return;
      if (!validateForm(form)) {
        showStatus(form, "Please check the highlighted fields and try again.", true);
        return;
      }
      var message = buildMessage(form);
      var success = $(".form-status", form);
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = "Sending…";
      }

      var endpoint = form.getAttribute("data-endpoint");
      var finish = function () {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = originalLabel;
        }
        if (success) {
          var waHref = "https://wa.me/" + WA_NUMBER + "?text=" + encodeURIComponent(message);
          success.innerHTML = "";
          var icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
          icon.setAttribute("class", "icon");
          var use = document.createElementNS("http://www.w3.org/2000/svg", "use");
          use.setAttribute("href", "#i-check-circle");
          icon.appendChild(use);
          var text = document.createElement("div");
          var strong = document.createElement("strong");
          strong.textContent = "Request received. Thank you!";
          text.appendChild(strong);
          text.appendChild(document.createTextNode(" Our dispatch desk will contact you shortly. For an instant response, send your details to us on WhatsApp."));
          var wa = document.createElement("a");
          wa.href = waHref;
          wa.target = "_blank";
          wa.rel = "noopener";
          wa.className = "btn btn--wa btn--sm";
          wa.style.marginTop = "10px";
          wa.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-whatsapp"></use></svg> Send on WhatsApp';
          var mail = document.createElement("a");
          mail.href = "mailto:" + CONTACT_EMAIL + "?subject=" + encodeURIComponent("Website enquiry — DK Agbo Construction") + "&body=" + encodeURIComponent(message);
          mail.className = "btn btn--ghost btn--sm";
          mail.style.marginTop = "10px";
          mail.style.marginLeft = "8px";
          mail.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-mail"></use></svg> Email a copy';
          success.appendChild(icon);
          success.appendChild(text);
          success.appendChild(wa);
          success.appendChild(mail);
          success.classList.add("is-visible");
          success.classList.remove("form-status--error");
          success.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
        }
        form.reset();
        $$("input[type=date]", form).forEach(function (d) { if (d.min) d.min = new Date().toISOString().split("T")[0]; });
      };

      if (endpoint) {
        fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({ message: message })
        }).then(function (res) {
          if (!res.ok) throw new Error("Request failed");
          finish();
        }).catch(function () {
          if (submitBtn) { submitBtn.disabled = false; submitBtn.innerHTML = originalLabel; }
          showStatus(form, "We could not send that automatically. Please call +233 55 323 0369 or use WhatsApp.", true);
        });
      } else {
        window.setTimeout(finish, 500);
      }
    });
  });

  /* Prefill the quote form from ?material=… links */
  (function prefillMaterial() {
    var requested = new URLSearchParams(window.location.search).get("material");
    if (!requested) return;
    var select = document.querySelector('select[name="material"]');
    if (!select) return;
    var aliases = {
      sand: "sharp sand",
      aggregates: "chippings",
      aggregate: "chippings",
      haulage: "haulage only",
      blocks: "6-inch blocks",
      "concrete blocks": "6-inch blocks",
      "quarry materials": "quarry dust",
      "mixed": "mixed materials"
    };
    var target = requested.trim().toLowerCase();
    target = aliases[target] || target;
    var match = null;
    Array.prototype.forEach.call(select.options, function (option) {
      if (match || !option.value) return;
      var label = option.textContent.trim().toLowerCase();
      if (label === target || label.indexOf(target) === 0 || target.indexOf(label) === 0) match = option;
    });
    if (match) {
      select.value = match.value || match.textContent;
      select.dispatchEvent(new Event("change", { bubbles: true }));
      var card = select.closest(".quote-form-card, .form-panel");
      if (card && window.innerWidth > 900) {
        card.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
      }
    }
  })();

  /* Today as minimum for delivery date fields */
  $$('input[type="date"]').forEach(function (d) {
    if (d.hasAttribute("data-no-past") && !d.min) d.min = new Date().toISOString().split("T")[0];
  });

  /* Newsletter */
  $$("[data-newsletter]").forEach(function (form) {
    on(form, "submit", function (e) {
      e.preventDefault();
      var input = $('input[type="email"]', form);
      var note = $("[data-newsletter-note]", form.parentNode);
      if (!input || !validEmail(input.value.trim())) {
        if (note) { note.textContent = "Please enter a valid email address."; note.style.color = "#fca5a5"; }
        if (input) input.focus();
        return;
      }
      if (note) { note.textContent = "You're subscribed. Thank you!"; note.style.color = "#fcd34d"; }
      form.reset();
    });
  });

  /* Current year */
  $$("[data-year]").forEach(function (el) { el.textContent = new Date().getFullYear(); });

  /* Public hooks used by the optional Supabase layer (js/dk-supabase.js). */
  window.DKSite = {
    validateForm: validateForm,
    showStatus: showStatus,
    buildMessage: buildMessage,
    refreshLightbox: bindLightbox,
    reduceMotion: reduceMotion
  };
})();
