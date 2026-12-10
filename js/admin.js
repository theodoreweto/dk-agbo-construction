/* ==========================================================================
   DK Agbo — Admin content manager
   ========================================================================== */
(function () {
  "use strict";

  var store = window.DKPosts;
  if (!store) return;

  var loginView = document.getElementById("loginView");
  var appView = document.getElementById("appView");
  var loginForm = document.getElementById("loginForm");
  var loginError = document.getElementById("loginError");
  var loginSubmit = document.getElementById("loginSubmit");
  var passwordInput = document.getElementById("adminPassword");
  var passwordToggle = document.getElementById("passwordToggle");
  var loginMode = document.getElementById("loginMode");
  var appMode = document.getElementById("appMode");
  var demoHint = document.getElementById("demoHint");
  var resetDemoBtn = document.getElementById("resetDemoBtn");

  var postList = document.getElementById("postList");
  var adminSearch = document.getElementById("adminSearch");
  var statTotal = document.getElementById("statTotal");
  var statPublished = document.getElementById("statPublished");
  var statDrafts = document.getElementById("statDrafts");

  var editorEmpty = document.getElementById("editorEmpty");
  var editor = document.getElementById("editor");
  var editorKicker = document.getElementById("editorKicker");
  var editorTitle = document.getElementById("editorTitle");
  var editorState = document.getElementById("editorState");
  var form = document.getElementById("postForm");
  var formError = document.getElementById("formError");
  var savedNote = document.getElementById("savedNote");
  var postUpdated = document.getElementById("postUpdated");

  var postId = document.getElementById("postId");
  var postTitle = document.getElementById("postTitle");
  var postCategory = document.getElementById("postCategory");
  var postDate = document.getElementById("postDate");
  var postAuthor = document.getElementById("postAuthor");
  var postExcerpt = document.getElementById("postExcerpt");
  var postBody = document.getElementById("postBody");
  var postImage = document.getElementById("postImage");
  var postPublished = document.getElementById("postPublished");
  var postPinned = document.getElementById("postPinned");
  var imagePreview = document.getElementById("imagePreview");
  var excerptCount = document.getElementById("excerptCount");
  var deleteBtn = document.getElementById("deleteBtn");
  var saveBtn = document.getElementById("saveBtn");

  var previewModal = document.getElementById("previewModal");
  var previewMeta = document.getElementById("previewMeta");
  var previewTitle = document.getElementById("previewTitle");
  var previewBody = document.getElementById("previewBody");
  var confirmModal = document.getElementById("confirmModal");
  var confirmTitle = document.getElementById("confirmTitle");
  var confirmText = document.getElementById("confirmText");
  var confirmYes = document.getElementById("confirmYes");
  var toastEl = document.getElementById("adminToast");

  var posts = [];
  var editing = null;
  var query = "";
  var pendingConfirm = null;
  var toastTimer = null;
  var savedTimer = null;
  var dirty = false;

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function bodyToHtml(body) {
    return String(body || "").split(/\n{2,}/).map(function (para) {
      return "<p>" + esc(para.trim()).replace(/\n/g, "<br>") + "</p>";
    }).join("");
  }

  function today() {
    var d = new Date();
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().split("T")[0];
  }

  function toast(message, isError) {
    if (!toastEl) return;
    clearTimeout(toastTimer);
    toastEl.className = "admin-toast" + (isError ? " is-error" : "");
    toastEl.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-' + (isError ? "alert" : "check-circle") + '"></use></svg><span>' + esc(message) + "</span>";
    toastEl.classList.add("is-open");
    toastTimer = setTimeout(function () { toastEl.classList.remove("is-open"); }, 3600);
  }

  function setModeUi() {
    var mode = store.getMode();
    var server = mode === "server";
    if (loginMode) {
      loginMode.className = "admin-mode " + (server ? "is-server" : "is-local");
      loginMode.innerHTML = '<span class="admin-mode__dot"></span> ' + (server ? "Connected to server — posts are saved to the site" : "Local preview — posts are saved in this browser");
    }
    if (appMode) {
      appMode.className = "admin-mode admin-mode--bar " + (server ? "is-server" : "is-local");
      appMode.innerHTML = '<span class="admin-mode__dot"></span> ' + (server ? "Server mode" : "Local preview");
    }
    if (demoHint) demoHint.hidden = server;
    if (resetDemoBtn) resetDemoBtn.hidden = server;
  }

  function showLogin(message) {
    if (appView) appView.hidden = true;
    if (loginView) loginView.hidden = false;
    if (message && loginError) {
      loginError.textContent = message;
      loginError.hidden = false;
    }
    if (passwordInput) {
      passwordInput.value = "";
      passwordInput.focus();
    }
    document.title = "Admin sign in | DK Agbo Construction Ltd";
  }

  function showApp() {
    if (loginView) loginView.hidden = true;
    if (appView) appView.hidden = false;
    document.title = "Content manager | DK Agbo Construction Ltd";
  }

  /* ---------- List ---------- */
  function filteredPosts() {
    if (!query) return posts;
    return posts.filter(function (p) {
      return [p.title, p.category, p.excerpt, p.author, p.body].join(" ").toLowerCase().indexOf(query) !== -1;
    });
  }

  function renderStats() {
    var published = posts.filter(function (p) { return p.published; }).length;
    if (statTotal) statTotal.textContent = posts.length;
    if (statPublished) statPublished.textContent = published;
    if (statDrafts) statDrafts.textContent = Math.max(0, posts.length - published);
  }

  function renderList() {
    if (!postList) return;
    var visible = filteredPosts();
    if (!visible.length) {
      postList.innerHTML = '<p class="admin-list__empty">' + (posts.length ? "No posts match your search." : "No posts yet. Write your first update.") + "</p>";
      return;
    }
    postList.innerHTML = visible.map(function (p) {
      var flags = "";
      if (p.pinned) flags += '<span class="admin-flag admin-flag--pin"><svg class="icon" aria-hidden="true"><use href="#i-pin"></use></svg> Pinned</span>';
      if (p.published) flags += '<span class="admin-flag admin-flag--live">Published</span>';
      else flags += '<span class="admin-flag admin-flag--draft">Draft</span>';
      return '<button class="admin-post' + (editing && editing.id === p.id ? " is-active" : "") + '" type="button" data-edit="' + esc(p.id) + '">' +
        '<span class="admin-post__top"><span class="admin-post__cat">' + esc(p.category) + '</span><span class="admin-post__date">' + esc(store.formatDate(p.date)) + "</span></span>" +
        '<span class="admin-post__title">' + esc(p.title) + "</span>" +
        '<span class="admin-post__flags">' + flags + "</span>" +
      "</button>";
    }).join("");
    if (editing) {
      var active = postList.querySelector(".admin-post.is-active");
      if (active) active.scrollIntoView({ block: "nearest" });
    }
  }

  async function loadPosts() {
    try {
      posts = store.sort(await store.list({ includeDrafts: true }));
      renderStats();
      renderList();
    } catch (err) {
      if (err.status === 401) {
        store.logout();
        showLogin("Your session has expired. Please sign in again.");
        return;
      }
      toast(err.message || "Could not load posts.", true);
    }
  }

  /* ---------- Editor ---------- */
  function updateImagePreview() {
    if (!imagePreview) return;
    var src = postImage ? postImage.value.trim() : "";
    if (src) {
      imagePreview.innerHTML = '<img src="' + esc(src) + '" alt="">';
      var img = imagePreview.querySelector("img");
      img.addEventListener("error", function () {
        imagePreview.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-image"></use></svg>';
      }, { once: true });
    } else {
      imagePreview.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-image"></use></svg>';
    }
  }

  function updateEditorState() {
    if (!editorState) return;
    var pinned = postPinned && postPinned.checked;
    var published = postPublished && postPublished.checked;
    var labels = [];
    labels.push('<span class="admin-flag ' + (published ? "admin-flag--live" : "admin-flag--draft") + '">' + (published ? "Published" : "Draft") + "</span>");
    if (pinned) labels.push('<span class="admin-flag admin-flag--pin"><svg class="icon" aria-hidden="true"><use href="#i-pin"></use></svg> Pinned</span>');
    editorState.innerHTML = labels.join("");
  }

  function clearErrors() {
    if (!form) return;
    Array.prototype.forEach.call(form.querySelectorAll(".field.is-invalid"), function (f) { f.classList.remove("is-invalid"); });
    if (formError) { formError.hidden = true; formError.textContent = ""; }
  }

  function markInvalid(id) {
    var el = document.getElementById(id);
    if (!el) return;
    var field = el.closest(".field");
    if (field) field.classList.add("is-invalid");
    el.focus();
  }

  function showFormError(message) {
    if (!formError) return;
    formError.textContent = message;
    formError.hidden = false;
  }

  function fillForm(post) {
    clearErrors();
    editing = post || null;
    var isNew = !post;
    if (postId) postId.value = post ? post.id : "";
    if (postTitle) postTitle.value = post ? post.title : "";
    if (postCategory) postCategory.value = post ? post.category : "";
    if (postDate) postDate.value = post ? post.date : today();
    if (postAuthor) postAuthor.value = post ? (post.author || "") : "DK Agbo Team";
    if (postExcerpt) postExcerpt.value = post ? (post.excerpt || "") : "";
    if (postBody) postBody.value = post ? (post.body || "") : "";
    if (postImage) postImage.value = post ? (post.image || "") : "";
    if (postPublished) postPublished.checked = post ? post.published !== false : true;
    if (postPinned) postPinned.checked = post ? !!post.pinned : false;
    if (excerptCount) excerptCount.textContent = String((postExcerpt && postExcerpt.value.length) || 0);
    if (deleteBtn) deleteBtn.hidden = isNew;
    if (editorKicker) editorKicker.textContent = isNew ? "New post" : "Editing post";
    if (editorTitle) editorTitle.textContent = isNew ? "Write a new update" : post.title;
    if (postUpdated) {
      postUpdated.textContent = post && post.updatedAt
        ? "Last saved " + new Date(post.updatedAt).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })
        : (isNew ? "Not saved yet." : "");
    }
    if (savedNote) savedNote.hidden = true;
    updateImagePreview();
    updateEditorState();
    dirty = false;
    if (editorEmpty) editorEmpty.hidden = true;
    if (editor) editor.hidden = false;
    renderList();
    if (isNew && postTitle) postTitle.focus();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function closeEditor() {
    editing = null;
    dirty = false;
    if (editor) editor.hidden = true;
    if (editorEmpty) editorEmpty.hidden = false;
    if (form) form.reset();
    clearErrors();
    renderList();
  }

  /* ---------- Save / delete ---------- */
  function gather() {
    return {
      title: postTitle.value.trim(),
      category: postCategory.value.trim(),
      date: postDate.value,
      author: postAuthor.value.trim() || "DK Agbo Team",
      excerpt: postExcerpt.value.trim(),
      body: postBody.value.trim(),
      image: postImage.value.trim(),
      published: !!postPublished.checked,
      pinned: !!postPinned.checked
    };
  }

  function validate(values) {
    clearErrors();
    if (!values.title) { markInvalid("postTitle"); showFormError("Please add a title."); return false; }
    if (!values.category) { markInvalid("postCategory"); showFormError("Please add a category."); return false; }
    if (!values.date) { markInvalid("postDate"); showFormError("Please choose a date."); return false; }
    if (!values.excerpt) { markInvalid("postExcerpt"); showFormError("Please write a short summary."); return false; }
    if (!values.body) { markInvalid("postBody"); showFormError("Please write the full update."); return false; }
    return true;
  }

  async function onSave(e) {
    e.preventDefault();
    var values = gather();
    if (!validate(values)) return;

    var payload = Object.assign({}, editing || {}, values, { id: editing ? editing.id : undefined });
    saveBtn.disabled = true;
    saveBtn.classList.add("is-loading");
    try {
      var saved = await store.save(payload);
      editing = saved;
      dirty = false;
      posts = posts.filter(function (p) { return p.id !== saved.id; });
      posts.push(saved);
      posts = store.sort(posts);
      renderStats();
      fillForm(saved);
      if (savedNote) {
        savedNote.hidden = false;
        clearTimeout(savedTimer);
        savedTimer = setTimeout(function () { savedNote.hidden = true; }, 2600);
      }
      toast(values.published ? "Post published." : "Draft saved.");
    } catch (err) {
      if (err.status === 401) {
        store.logout();
        showLogin("Your session has expired. Please sign in again.");
        return;
      }
      showFormError(err.message || "The post could not be saved.");
      toast("Could not save the post.", true);
    } finally {
      saveBtn.disabled = false;
      saveBtn.classList.remove("is-loading");
    }
  }

  function openConfirm(title, text, action) {
    if (!confirmModal) return;
    pendingConfirm = action;
    if (confirmTitle) confirmTitle.textContent = title;
    if (confirmText) confirmText.textContent = text;
    confirmModal.classList.add("is-open");
    confirmModal.setAttribute("aria-hidden", "false");
    if (confirmYes) confirmYes.focus();
  }

  function closeConfirm() {
    pendingConfirm = null;
    if (!confirmModal) return;
    confirmModal.classList.remove("is-open");
    confirmModal.setAttribute("aria-hidden", "true");
  }

  function requestDelete() {
    if (!editing) return;
    var id = editing.id;
    var title = editing.title;
    openConfirm("Delete this post?", '"' + title + '" will be permanently removed from the website. This cannot be undone.', async function () {
      try {
        await store.remove(id);
        posts = posts.filter(function (p) { return p.id !== id; });
        renderStats();
        closeEditor();
        toast("Post deleted.");
      } catch (err) {
        toast(err.message || "The post could not be deleted.", true);
      }
    });
  }

  /* ---------- Preview ---------- */
  function openPreview() {
    if (!previewModal) return;
    var values = gather();
    if (previewMeta) {
      previewMeta.innerHTML = '<span class="update-card__cat">' + esc(values.category || "Uncategorised") + "</span><span>" + esc(store.formatDate(values.date || today())) + "</span><span>By " + esc(values.author) + "</span>";
    }
    if (previewTitle) previewTitle.textContent = values.title || "Untitled update";
    if (previewBody) previewBody.innerHTML = values.body ? bodyToHtml(values.body) : "<p>No content yet.</p>";
    previewModal.classList.add("is-open");
    previewModal.setAttribute("aria-hidden", "false");
  }

  function closePreview() {
    if (!previewModal) return;
    previewModal.classList.remove("is-open");
    previewModal.setAttribute("aria-hidden", "true");
  }

  /* ---------- Login ---------- */
  async function onLogin(e) {
    e.preventDefault();
    if (loginError) loginError.hidden = true;
    var password = passwordInput.value;
    if (!password) {
      if (loginError) { loginError.textContent = "Please enter the admin password."; loginError.hidden = false; }
      passwordInput.focus();
      return;
    }
    loginSubmit.disabled = true;
    loginSubmit.innerHTML = "Signing in…";
    try {
      await store.login(password);
      setModeUi();
      showApp();
      await loadPosts();
      toast("Welcome back.");
    } catch (err) {
      if (loginError) {
        loginError.textContent = err.message || "Sign in failed. Please try again.";
        loginError.hidden = false;
      }
      passwordInput.select();
    } finally {
      loginSubmit.disabled = false;
      loginSubmit.innerHTML = 'Sign in <svg class="icon" aria-hidden="true"><use href="#i-arrow-right"></use></svg>';
    }
  }

  function logout() {
    store.logout();
    editing = null;
    posts = [];
    showLogin();
    toast("Signed out.");
  }

  /* ---------- Wire up ---------- */
  function wire() {
    var yearEls = document.querySelectorAll("[data-year]");
    Array.prototype.forEach.call(yearEls, function (el) { el.textContent = new Date().getFullYear(); });

    if (loginForm) loginForm.addEventListener("submit", onLogin);
    if (passwordToggle) {
      passwordToggle.addEventListener("click", function () {
        var showing = passwordInput.type === "text";
        passwordInput.type = showing ? "password" : "text";
        passwordToggle.setAttribute("aria-pressed", String(!showing));
        passwordToggle.setAttribute("aria-label", showing ? "Show password" : "Hide password");
        passwordInput.focus();
      });
    }

    var logoutBtn = document.getElementById("logoutBtn");
    if (logoutBtn) logoutBtn.addEventListener("click", logout);

    if (newPostBtn) newPostBtn.addEventListener("click", function () { fillForm(null); });
    var welcomeNewBtn = document.getElementById("welcomeNewBtn");
    if (welcomeNewBtn) welcomeNewBtn.addEventListener("click", function () { fillForm(null); });
    var cancelBtn = document.getElementById("cancelBtn");
    if (cancelBtn) cancelBtn.addEventListener("click", closeEditor);

    if (postList) {
      postList.addEventListener("click", function (e) {
        var btn = e.target.closest("[data-edit]");
        if (!btn) return;
        var id = btn.getAttribute("data-edit");
        var post = posts.filter(function (p) { return p.id === id; })[0];
        if (post) fillForm(post);
      });
    }

    if (adminSearch) {
      adminSearch.addEventListener("input", function () {
        query = adminSearch.value.trim().toLowerCase();
        renderList();
      });
    }

    if (form) {
      form.addEventListener("submit", onSave);
      form.addEventListener("input", function () { dirty = true; });
      form.addEventListener("change", function () { dirty = true; });
    }
    if (postImage) {
      postImage.addEventListener("input", updateImagePreview);
      postImage.addEventListener("change", updateImagePreview);
    }
    if (postExcerpt) {
      postExcerpt.addEventListener("input", function () {
        if (excerptCount) excerptCount.textContent = String(postExcerpt.value.length);
      });
    }
    if (postPublished) postPublished.addEventListener("change", updateEditorState);
    if (postPinned) postPinned.addEventListener("change", updateEditorState);
    if (deleteBtn) deleteBtn.addEventListener("click", requestDelete);

    var previewBtn = document.getElementById("previewBtn");
    if (previewBtn) previewBtn.addEventListener("click", openPreview);

    Array.prototype.forEach.call(document.querySelectorAll("[data-close-modal]"), function (btn) {
      btn.addEventListener("click", closePreview);
    });
    if (previewModal) {
      previewModal.addEventListener("click", function (e) { if (e.target === previewModal) closePreview(); });
    }
    if (confirmModal) {
      confirmModal.addEventListener("click", function (e) { if (e.target === confirmModal) closeConfirm(); });
    }
    if (confirmYes) {
      confirmYes.addEventListener("click", function () {
        var action = pendingConfirm;
        closeConfirm();
        if (action) action();
      });
    }
    var confirmNo = document.getElementById("confirmNo");
    if (confirmNo) confirmNo.addEventListener("click", closeConfirm);

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { closePreview(); closeConfirm(); }
    });

    if (resetDemoBtn) {
      resetDemoBtn.addEventListener("click", function () {
        openConfirm("Reset demo posts?", "This replaces all posts in this browser with the original six demo posts. Changes you made locally will be lost.", async function () {
          try {
            await store.resetDemo();
            editing = null;
            closeEditor();
            await loadPosts();
            toast("Demo posts restored.");
          } catch (err) {
            toast(err.message || "Could not reset the demo posts.", true);
          }
        });
      });
    }

    // Warn before losing unsaved edits.
    window.addEventListener("beforeunload", function (e) {
      if (!dirty || !editor || editor.hidden) return;
      e.preventDefault();
      e.returnValue = "";
    });
  }

  async function init() {
    wire();
    await store.probe();
    setModeUi();
    if (store.isSignedIn()) {
      showApp();
      await loadPosts();
    } else {
      showLogin();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
