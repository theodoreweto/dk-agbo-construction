/* ==========================================================================
   Documentation build
   --------------------------------------------------------------------------
   Converts the Markdown handover documents into print-ready HTML reports and,
   when a supported browser is available, PDF copies.

   Run: npm run docs
   ========================================================================== */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const docsDir = path.join(root, "docs");

const DOCS = [
  {
    input: "client-handover.md",
    output: "client-handover.html",
    pdf: "client-handover.pdf",
    kicker: "Client Handover Documentation",
    title: "Website & Staff Portal",
    subtitle: "A plain-English guide to the DK Agbo Construction Ltd website, staff dashboard and day-to-day operations",
    audience: "Management and office staff",
    version: "1.0",
    date: "December 2026",
    accent: "#b45309",
  },
  {
    input: "technical-documentation.md",
    output: "technical-documentation.html",
    pdf: "technical-documentation.pdf",
    kicker: "Technical Documentation",
    title: "Website, Database & Deployment",
    subtitle: "Architecture, schema, security model, build pipeline and maintenance reference for developers",
    audience: "Developers and technical administrators",
    version: "1.0",
    date: "December 2026",
    accent: "#0f766e",
  },
];

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function stripMarkdown(value) {
  return String(value ?? "")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[*_]{1,2}([^*_]+)[*_]{1,2}/g, "$1")
    .replace(/<[^>]+>/g, "")
    .trim();
}

function slugify(value, used) {
  let base = stripMarkdown(value)
    .toLowerCase()
    .replace(/&amp;/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (!base) base = "section";
  let id = base;
  let n = 2;
  while (used.has(id)) {
    id = `${base}-${n}`;
    n += 1;
  }
  used.add(id);
  return id;
}

function inline(text) {
  const placeholders = [];
  const stash = (html) => {
    placeholders.push(html);
    return `\u0000${placeholders.length - 1}\u0000`;
  };

  let value = String(text ?? "");

  value = value.replace(/`([^`]+)`/g, (_match, code) => stash(`<code>${escapeHtml(code)}</code>`));
  value = value.replace(/<(https?:\/\/[^>\s]+)>/g, (_match, url) =>
    stash(`<a href="${escapeHtml(url)}">${escapeHtml(url)}</a>`),
  );
  value = escapeHtml(value);
  value = value.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_match, label, href) => {
    const safeHref = href.replace(/&amp;/g, "&");
    return `<a href="${safeHref}">${label}</a>`;
  });
  value = value.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  value = value.replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>");
  value = value.replace(/\u0000(\d+)\u0000/g, (_match, index) => placeholders[Number(index)] ?? "");
  return value;
}

function splitRow(row) {
  return row
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

function isTableSeparator(line) {
  return /^\s*\|?[\s:-]+\|[\s:|-]*$/.test(line) && line.includes("-");
}

function listItemMatch(line) {
  const unordered = line.match(/^\s*[-*+]\s+(.*)$/);
  if (unordered) return { type: "ul", text: unordered[1] };
  const ordered = line.match(/^\s*\d+\.\s+(.*)$/);
  if (ordered) return { type: "ol", text: ordered[1] };
  return null;
}

function isBlockStart(line, nextLine) {
  const trimmed = line.trim();
  return (
    /^#{1,4}\s+/.test(line) ||
    /^```/.test(trimmed) ||
    /^>\s?/.test(trimmed) ||
    /^---+$/.test(trimmed) ||
    trimmed === "<!-- pagebreak -->" ||
    Boolean(listItemMatch(line)) ||
    (trimmed.startsWith("|") && nextLine !== undefined && isTableSeparator(nextLine))
  );
}

function convert(markdown, config) {
  const lines = markdown.replace(/\r\n?/g, "\n").split("\n");
  const out = [];
  const toc = [];
  const usedIds = new Set();
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    if (trimmed === "<!-- pagebreak -->") {
      out.push('<div class="page-break"></div>');
      i += 1;
      continue;
    }

    if (/^```/.test(trimmed)) {
      const language = trimmed.replace(/^```/, "").trim();
      const code = [];
      i += 1;
      while (i < lines.length && !/^```/.test(lines[i].trim())) {
        code.push(lines[i]);
        i += 1;
      }
      i += 1;
      const cls = language ? ` class="language-${escapeHtml(language)}"` : "";
      out.push(`<pre><code${cls}>${escapeHtml(code.join("\n"))}</code></pre>`);
      continue;
    }

    const heading = line.match(/^(#{1,4})\s+(.*)$/);
    if (heading) {
      const level = heading[1].length;
      const text = heading[2].trim();
      const id = slugify(text, usedIds);
      out.push(`<h${level} id="${id}">${inline(text)}</h${level}>`);
      if (level <= 2) toc.push({ level, text, id });
      i += 1;
      continue;
    }

    if (/^---+$/.test(trimmed)) {
      out.push("<hr>");
      i += 1;
      continue;
    }

    if (trimmed.startsWith("|") && isTableSeparator(lines[i + 1] ?? "")) {
      const header = splitRow(line);
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        rows.push(splitRow(lines[i]));
        i += 1;
      }
      const head = header.map((cell) => `<th>${inline(cell)}</th>`).join("");
      const body = rows
        .map((row) => `<tr>${row.map((cell) => `<td>${inline(cell)}</td>`).join("")}</tr>`)
        .join("\n");
      out.push(`<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`);
      continue;
    }

    if (/^>\s?/.test(trimmed)) {
      const quote = [];
      while (i < lines.length && /^>\s?/.test(lines[i].trim())) {
        quote.push(lines[i].trim().replace(/^>\s?/, ""));
        i += 1;
      }
      out.push(`<blockquote>${quote.map((item) => `<p>${inline(item)}</p>`).join("")}</blockquote>`);
      continue;
    }

    const list = listItemMatch(line);
    if (list) {
      const items = [];
      const type = list.type;
      while (i < lines.length) {
        const current = listItemMatch(lines[i]);
        if (!current || current.type !== type) break;
        let text = current.text;
        i += 1;
        while (
          i < lines.length &&
          lines[i].trim() &&
          !listItemMatch(lines[i]) &&
          !isBlockStart(lines[i], lines[i + 1])
        ) {
          text += ` ${lines[i].trim()}`;
          i += 1;
        }
        items.push(`<li>${inline(text)}</li>`);
        while (i < lines.length && !lines[i].trim()) {
          const next = lines[i + 1];
          if (next && listItemMatch(next)?.type === type) {
            i += 1;
          } else {
            break;
          }
        }
      }
      const tag = type === "ol" ? "ol" : "ul";
      out.push(`<${tag}>${items.join("\n")}</${tag}>`);
      continue;
    }

    const paragraph = [trimmed];
    i += 1;
    while (i < lines.length && lines[i].trim() && !isBlockStart(lines[i], lines[i + 1])) {
      paragraph.push(lines[i].trim());
      i += 1;
    }
    out.push(`<p>${inline(paragraph.join(" "))}</p>`);
  }

  const tocHtml = toc
    .map(
      (item) =>
        `<a class="toc__item toc__item--h${item.level}" href="#${item.id}">${inline(item.text)}</a>`,
    )
    .join("\n");

  return { body: out.join("\n"), toc: tocHtml, headingCount: toc.length };
}

const REPORT_CSS = `
:root {
  --ink: #1f2933;
  --muted: #52606d;
  --line: #d9e2ec;
  --soft: #f5f7fa;
  --accent: #b45309;
  --accent-soft: #fff7ed;
  --dark: #101820;
}
* { box-sizing: border-box; }
html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body {
  margin: 0;
  font-family: "Segoe UI", "Helvetica Neue", Arial, sans-serif;
  font-size: 10.6pt;
  line-height: 1.58;
  color: var(--ink);
  background: #fff;
}
a { color: var(--accent); text-decoration: none; }
a:hover { text-decoration: underline; }
p { margin: 0 0 9pt; }
strong { color: #111827; }
h1, h2, h3, h4 {
  font-family: Georgia, "Times New Roman", serif;
  color: #111827;
  line-height: 1.2;
  break-after: avoid;
}
h1 {
  font-size: 21pt;
  margin: 0 0 14pt;
  padding-bottom: 7pt;
  border-bottom: 2.5pt solid var(--accent);
  break-before: page;
}
h2 { font-size: 13.5pt; margin: 22pt 0 7pt; color: var(--accent); }
h3 { font-size: 11.4pt; margin: 15pt 0 5pt; }
h4 { font-size: 10.6pt; margin: 12pt 0 4pt; }
hr { border: 0; border-top: 1pt solid var(--line); margin: 18pt 0; }
ul, ol { margin: 0 0 10pt; padding-left: 18pt; }
li { margin: 0 0 3.5pt; }
blockquote {
  margin: 12pt 0;
  padding: 9pt 12pt;
  background: var(--accent-soft);
  border-left: 3pt solid var(--accent);
  color: #3e4c59;
  break-inside: avoid;
}
blockquote p:last-child { margin-bottom: 0; }
code {
  font-family: Consolas, "SFMono-Regular", "Liberation Mono", monospace;
  font-size: 0.88em;
  background: #eef2f6;
  padding: 1pt 3pt;
  border-radius: 2pt;
}
pre {
  margin: 10pt 0 12pt;
  padding: 10pt 12pt;
  background: var(--soft);
  border: 0.8pt solid var(--line);
  border-left: 3pt solid var(--accent);
  border-radius: 3pt;
  overflow: visible;
  white-space: pre-wrap;
  word-break: normal;
  break-inside: avoid;
}
pre code {
  background: transparent;
  padding: 0;
  font-size: 8.5pt;
  line-height: 1.42;
}
table {
  width: 100%;
  border-collapse: collapse;
  margin: 10pt 0 14pt;
  font-size: 9.25pt;
  line-height: 1.4;
}
thead { display: table-header-group; }
tr { break-inside: avoid; }
th, td {
  border: 0.7pt solid var(--line);
  padding: 5pt 6.5pt;
  text-align: left;
  vertical-align: top;
}
th {
  background: #eef2f6;
  color: #111827;
  font-weight: 600;
}
tbody tr:nth-child(even) td { background: #fafbfc; }
.page-break { break-after: page; }

/* Cover */
.cover {
  min-height: 250mm;
  border: 1pt solid var(--line);
  padding: 0;
  display: flex;
  flex-direction: column;
  break-after: page;
  position: relative;
}
.cover__band {
  background: var(--dark);
  color: #fff;
  padding: 20mm 18mm 16mm;
}
.cover__brand {
  display: flex;
  align-items: center;
  gap: 12pt;
  margin-bottom: 20mm;
}
.cover__brand img {
  width: 58pt;
  height: 58pt;
  object-fit: contain;
  background: #fff;
  border-radius: 8pt;
  padding: 5pt;
}
.cover__brand-text { font-size: 10pt; letter-spacing: 0.02em; line-height: 1.35; color: #d9e2ec; }
.cover__brand-text strong { display: block; color: #fff; font-size: 12pt; letter-spacing: 0.04em; }
.cover__kicker {
  font-size: 9pt;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--accent);
  font-weight: 700;
  margin-bottom: 7mm;
}
.cover h1.cover__title {
  border: 0;
  padding: 0;
  margin: 0 0 7mm;
  color: #fff;
  font-size: 33pt;
  line-height: 1.08;
  break-before: auto;
}
.cover__subtitle {
  font-size: 12pt;
  line-height: 1.45;
  color: #cbd5e1;
  max-width: 135mm;
  margin: 0;
}
.cover__body { padding: 14mm 18mm 0; flex: 1; }
.cover__meta {
  width: 100%;
  font-size: 9.5pt;
  border-collapse: collapse;
  margin: 0;
}
.cover__meta td {
  border: 0;
  border-bottom: 0.7pt solid var(--line);
  padding: 6pt 0;
  background: transparent !important;
}
.cover__meta td:first-child { width: 42mm; color: var(--muted); }
.cover__note {
  margin-top: 10mm;
  padding: 8pt 10pt;
  background: var(--soft);
  border-left: 3pt solid var(--accent);
  font-size: 9pt;
  color: var(--muted);
}
.cover__footer {
  padding: 10mm 18mm;
  font-size: 8.5pt;
  color: var(--muted);
  border-top: 0.7pt solid var(--line);
}

/* Contents */
.toc-page { padding-top: 2mm; }
.toc-title {
  font-size: 19pt;
  border-bottom: 2.5pt solid var(--accent);
  padding-bottom: 7pt;
  margin: 0 0 14pt;
  break-before: auto;
}
.toc { columns: 2; column-gap: 14mm; }
.toc__item {
  display: block;
  color: var(--ink);
  font-size: 9.2pt;
  line-height: 1.45;
  padding: 1.6pt 0;
  break-inside: avoid;
}
.toc__item--h1 { font-weight: 700; margin-top: 5pt; color: #111827; }
.toc__item--h2 { padding-left: 9pt; color: var(--muted); font-size: 8.7pt; }

/* Report body */
.doc { counter-reset: none; }
.doc > h1:first-child { break-before: auto; }
.doc h1 { page-break-before: always; }

@media screen {
  body { background: #e9edf2; padding: 24px 12px; }
  .cover, .toc-page, .doc {
    width: 210mm;
    min-height: 297mm;
    margin: 0 auto 24px;
    background: #fff;
    box-shadow: 0 8px 28px rgba(15, 23, 42, 0.16);
    padding: 18mm 18mm 20mm;
  }
  .cover { padding: 0; }
  .cover__body { padding: 14mm 18mm 0; }
}

@media print {
  body { background: #fff; padding: 0; }
  .cover, .toc-page, .doc { width: auto; margin: 0; box-shadow: none; padding: 0; }
  a { color: var(--ink); }
  h1 { page-break-before: always; }
  .doc > h1:first-child { page-break-before: auto; }
  .cover { page-break-after: always; min-height: auto; }
  .cover__band { padding: 18mm 16mm 14mm; }
  .toc-page { page-break-after: always; }
  pre, blockquote, table, tr { page-break-inside: avoid; }
  thead { display: table-header-group; }
}
`;

function coverHtml(config) {
  return `
<section class="cover">
  <div class="cover__band">
    <div class="cover__brand">
      <img src="../images/dk-agbo-logo.png" alt="DK Agbo Construction Ltd logo">
      <div class="cover__brand-text">
        <strong>DK AGBO CONSTRUCTION LTD</strong>
        Sand winning, blocks, aggregates and haulage
      </div>
    </div>
    <div class="cover__kicker">${escapeHtml(config.kicker)}</div>
    <h1 class="cover__title">${escapeHtml(config.title)}</h1>
    <p class="cover__subtitle">${escapeHtml(config.subtitle)}</p>
  </div>
  <div class="cover__body">
    <table class="cover__meta">
      <tr><td>Prepared for</td><td>${escapeHtml(config.audience)}</td></tr>
      <tr><td>Document version</td><td>${escapeHtml(config.version)}</td></tr>
      <tr><td>Date</td><td>${escapeHtml(config.date)}</td></tr>
      <tr><td>Live website</td><td>https://theodoreweto.github.io/dk-agbo-construction/</td></tr>
      <tr><td>Staff portal</td><td>https://theodoreweto.github.io/dk-agbo-construction/admin.html</td></tr>
      <tr><td>Repository</td><td>https://github.com/theodoreweto/dk-agbo-construction</td></tr>
    </table>
    <div class="cover__note">
      This report is supplied as part of the project handover. Confidential business and
      customer information should be handled in line with the company's data-protection practice.
      Screenshots referenced in the report are captured separately during handover.
    </div>
  </div>
  <div class="cover__footer">
    DK Agbo Construction Ltd · P.O Box HP 101, Ho · GPS VA-2656-6053 · +233 55 323 0369 · jagbo4828@gmail.com
  </div>
</section>`;
}

function buildHtml(markdown, config) {
  const { body, toc } = convert(markdown, config);
  const css = REPORT_CSS.replace(/--accent: #b45309;/g, `--accent: ${config.accent};`).replace(
    /--accent-soft: #fff7ed;/g,
    `--accent-soft: ${config.accent}12;`,
  );
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(config.kicker)} — DK Agbo Construction Ltd</title>
<meta name="description" content="${escapeHtml(config.subtitle)}">
<style>${css}</style>
</head>
<body>
${coverHtml(config)}
<section class="toc-page">
  <h2 class="toc-title">Contents</h2>
  <nav class="toc" aria-label="Table of contents">
    ${toc}
  </nav>
</section>
<main class="doc">
${body}
</main>
</body>
</html>
`;
}

function findBrowser() {
  const candidates = [
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/usr/bin/microsoft-edge",
  ];
  return candidates.find((candidate) => fs.existsSync(candidate)) ?? null;
}

function printPdf(browser, htmlPath, pdfPath) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "dk-agbo-docs-"));
  const args = [
    "--headless=new",
    "--disable-gpu",
    "--no-first-run",
    "--no-default-browser-check",
    `--user-data-dir=${profile}`,
    "--no-pdf-header-footer",
    "--print-to-pdf-no-header",
    "--virtual-time-budget=4000",
    `--print-to-pdf=${pdfPath}`,
    pathToFileURL(htmlPath).href,
  ];
  const result = spawnSync(browser, args, { stdio: "pipe", encoding: "utf8", timeout: 120000 });
  fs.rmSync(profile, { recursive: true, force: true });
  if (result.status !== 0 || !fs.existsSync(pdfPath)) {
    const detail = [result.error?.message, result.stderr, result.stdout].filter(Boolean).join("\n").trim();
    return { ok: false, detail: detail || `browser exited with status ${result.status}` };
  }
  return { ok: true, bytes: fs.statSync(pdfPath).size };
}

function buildIndex(results) {
  const cards = results
    .map(
      (item) => `
      <article class="card">
        <span class="card__kicker">${escapeHtml(item.config.kicker)}</span>
        <h2>${escapeHtml(item.config.title)}</h2>
        <p>${escapeHtml(item.config.subtitle)}</p>
        <div class="card__links">
          <a class="button" href="./${item.config.output}">Open report</a>
          ${
            item.pdf?.ok
              ? `<a class="button button--ghost" href="./${item.config.pdf}">Download PDF</a>`
              : ""
          }
        </div>
      </article>`,
    )
    .join("\n");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Project Documentation — DK Agbo Construction Ltd</title>
<style>
  :root { --ink:#16202a; --muted:#5b6773; --line:#dde3ea; --accent:#b45309; --dark:#101820; }
  * { box-sizing: border-box; }
  body { margin:0; font-family:"Segoe UI","Helvetica Neue",Arial,sans-serif; color:var(--ink); background:#f2f5f8; }
  header { background:var(--dark); color:#fff; padding:52px 24px 44px; }
  .wrap { max-width:900px; margin:0 auto; }
  .brand { display:flex; align-items:center; gap:14px; margin-bottom:30px; }
  .brand img { width:54px; height:54px; object-fit:contain; background:#fff; border-radius:8px; padding:5px; }
  .brand span { font-size:13px; color:#cbd5e1; line-height:1.4; }
  .brand strong { display:block; font-size:15px; color:#fff; letter-spacing:.04em; }
  h1 { font-family:Georgia,"Times New Roman",serif; font-size:clamp(2rem,5vw,3rem); margin:0 0 12px; line-height:1.1; }
  header p { color:#cbd5e1; font-size:1.05rem; max-width:640px; margin:0; }
  main { padding:36px 24px 70px; }
  .grid { display:grid; gap:22px; grid-template-columns:repeat(auto-fit,minmax(320px,1fr)); }
  .card { background:#fff; border:1px solid var(--line); border-radius:12px; padding:28px; box-shadow:0 6px 20px rgba(15,23,42,.06); display:flex; flex-direction:column; }
  .card__kicker { font-size:.72rem; letter-spacing:.16em; text-transform:uppercase; color:var(--accent); font-weight:700; }
  .card h2 { font-family:Georgia,"Times New Roman",serif; font-size:1.35rem; margin:8px 0 10px; }
  .card p { color:var(--muted); line-height:1.55; flex:1; }
  .card__links { display:flex; gap:10px; flex-wrap:wrap; margin-top:18px; }
  .button { display:inline-block; padding:10px 16px; border-radius:7px; background:var(--dark); color:#fff; text-decoration:none; font-size:.9rem; font-weight:600; }
  .button--ghost { background:#fff; color:var(--dark); border:1px solid var(--line); }
  .note { margin-top:32px; background:#fff; border:1px solid var(--line); border-radius:12px; padding:24px 28px; }
  .note h2 { margin-top:0; font-size:1.1rem; }
  .note p, .note li { color:var(--muted); line-height:1.6; }
  code { background:#eef2f6; padding:2px 5px; border-radius:3px; font-size:.9em; }
  footer { border-top:1px solid var(--line); color:var(--muted); font-size:.85rem; padding-top:20px; margin-top:34px; }
</style>
</head>
<body>
<header>
  <div class="wrap">
    <div class="brand">
      <img src="../images/dk-agbo-logo.png" alt="">
      <span><strong>DK AGBO CONSTRUCTION LTD</strong>Website &amp; staff portal handover</span>
    </div>
    <h1>Project Documentation</h1>
    <p>Two companion reports covering the client handover and the technical reference for the DK Agbo Construction Ltd website, staff dashboard, database and deployment pipeline.</p>
  </div>
</header>
<main class="wrap">
  <div class="grid">
    ${cards}
  </div>
  <section class="note">
    <h2>Exporting to Word or PDF</h2>
    <p>The HTML reports are self-contained and print-ready. Open either report and use <strong>Print → Save as PDF</strong> for a fresh PDF, or use the PDF buttons above where a copy has already been generated.</p>
    <p>To create a Word document, open the HTML file in Microsoft Word and choose <strong>File → Save As → Word Document (.docx)</strong>. Review the page breaks and table widths after conversion.</p>
    <p>To regenerate everything from the Markdown sources, run <code>npm run docs</code>.</p>
  </section>
  <footer>
    Generated from <code>docs/client-handover.md</code> and <code>docs/technical-documentation.md</code>. Version 1.0 · December 2026.
  </footer>
</main>
</body>
</html>
`;
}

fs.mkdirSync(docsDir, { recursive: true });
const browser = findBrowser();
const results = [];

for (const config of DOCS) {
  const sourcePath = path.join(docsDir, config.input);
  if (!fs.existsSync(sourcePath)) {
    console.error(`  Missing source: ${config.input}`);
    process.exitCode = 1;
    continue;
  }
  const markdown = fs.readFileSync(sourcePath, "utf8");
  const html = buildHtml(markdown, config);
  const htmlPath = path.join(docsDir, config.output);
  fs.writeFileSync(htmlPath, html, "utf8");

  let pdf = null;
  if (browser) {
    const pdfPath = path.join(docsDir, config.pdf);
    pdf = printPdf(browser, htmlPath, pdfPath);
  }
  results.push({ config, htmlPath, pdf });
  console.log(`  ${config.output}  ${(Buffer.byteLength(html) / 1024).toFixed(0)} KB`);
  if (pdf?.ok) console.log(`  ${config.pdf}  ${(pdf.bytes / 1024).toFixed(0)} KB`);
  else if (pdf) console.log(`  ${config.pdf}  skipped (${pdf.detail.split("\n")[0] || "print failed"})`);
}

fs.writeFileSync(path.join(docsDir, "index.html"), buildIndex(results), "utf8");
console.log("  docs/index.html");
if (!browser) {
  console.log("  No supported browser found — HTML generated; open it and print to PDF manually.");
}
console.log("");
