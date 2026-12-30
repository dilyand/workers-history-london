// Writes everything that follows from content/: run `npm run gen` after any edit.
//   stop/<id>/index.html   one plain HTML page per stop (the app lives at #/ URLs, which crawlers ignore)
//   sitemap.xml, llms.txt, llms-full.txt, robots.txt, manifest.webmanifest, accent.css
//   index.html             head tags, JSON-LD, and a text version of the home page inside #app
//   sw.js                  the list of files to cache, and a version that changes when any of them does
//   package.json           name and local port
//
// `npm run check` runs this with --check, which fails if anything is out of date.

import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import * as tour from "../content/tour.js";
import { photos } from "../content/photos.js";
import { config } from "../content/config.js";
import { reportUrl } from "../lib/report.js";

const { meta, stops, parts, beforeYouGo, finish } = tour;
const themes = tour.themes ?? [];
const themesOutro = tour.themesOutro ?? "";
const shortOnTime = tour.shortOnTime ?? [];
const numbered = stops.filter((s) => s.kind !== "break");
const num = new Map(numbered.map((s, i) => [s, i + 1]));
const kicker = (s) => (s.kind === "break" ? "Break" : `Stop ${num.get(s)} of ${numbered.length}`);
const short = (s) => (s && num.has(s) ? `Stop ${num.get(s)}` : "Break");
const heading = (s) => (s.kind === "break" ? s.title : `${num.get(s)}. ${s.title}`);
const WORDS = "zero one two three four five six seven eight nine ten eleven twelve".split(" ");

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const SITE = config.site;
const SITE_NAME = config.siteName ?? config.docTitle;
const LICENCE_URL = "https://creativecommons.org/licenses/by-nc-sa/4.0/";
const hasShare = existsSync(join(root, "images/social.jpg"));
const SHARE_IMAGE = `${SITE}/images/social.jpg`;
const SHARE_ALT = photos.hero?.alt ?? config.tripName;
const ACCESS = { outdoor: null, free: "Free interior", ticketed: "Ticketed", booking: "Free · book ahead", exterior: "Exterior only" };

/* ───────────── small helpers ───────────── */

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const decode = (s) => s.replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
const plain = (s) => decode(String(s).replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim();
const stopUrl = (id) => `${SITE}/stop/${id}/`;
const stopPath = (id) => `/stop/${id}/`;

// Inline HTML in tour.js may link to other screens of the app ("#/stop/x", "#/map"). In the static
// pages, stop links become real stop pages and everything else opens the app.
const fixLinks = (html) =>
  html.replace(/href="#\/stop\/([a-z0-9-]+)"/g, (_, id) => `href="${stopPath(id)}"`).replace(/href="#\//g, 'href="/#/');

const toMd = (html) =>
  decode(
    html
      .replace(/<a [^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/g, (_, u, t) => `[${plain(t)}](${mdUrl(u)})`)
      .replace(/<(strong|b)>(.*?)<\/\1>/g, "**$2**")
      .replace(/<(em|i)>(.*?)<\/\1>/g, "*$2*")
      .replace(/<[^>]+>/g, ""),
  ).replace(/\s+/g, " ").trim();
const mdUrl = (u) => {
  const m = u.match(/^#\/stop\/([a-z0-9-]+)$/);
  if (m) return stopUrl(m[1]);
  return u.startsWith("#/") ? `${SITE}/${u}` : u;
};

const truncate = (s, n) => {
  if (s.length <= n) return s;
  const cut = s.slice(0, n - 1);
  return `${cut.slice(0, cut.lastIndexOf(" "))}…`;
};
const firstSentence = (s) => (plain(s).match(/^.*?[.!?](?=\s|$)/) || [plain(s)])[0];

const stopSummary = (s) => {
  const lead = firstSentence((s.context || s.onArrival || s.getThere || [s.tagline ?? s.title])[0]);
  const tagline = s.tagline ? `${s.tagline.replace(/\.$/, "")}. ` : "";
  return truncate(`${kicker(s)} on a self-guided ${SITE_NAME}: ${tagline}${lead}`, 158);
};

const credit = (p) =>
  `Photo: ${esc(p.author)}, <a href="${esc(p.licenseUrl)}" rel="noopener">${esc(p.license)}</a> · <a href="${esc(p.source)}" rel="noopener">Wikimedia Commons</a>`;
const figure = (key, eager) => {
  const p = photos[key];
  if (!p) return "";
  return `<figure><img src="/${esc(p.src)}" width="${p.w}" height="${p.h}" alt="${esc(p.alt)}" ${eager ? "" : 'loading="lazy" '}decoding="async"><figcaption>${credit(p)}</figcaption></figure>`;
};

const paras = (arr) => (arr || []).map((p) => `<p>${fixLinks(p)}</p>`).join("\n");

/* ───────────── JSON-LD ───────────── */

const geo = ([lat, lng]) => ({ "@type": "GeoCoordinates", latitude: lat, longitude: lng });
const ld = (obj) => `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, "\\u003c")}</script>`;

const tripLd = () => ({
  "@context": "https://schema.org",
  "@type": "TouristTrip",
  "@id": `${SITE}/#trip`,
  name: config.tripName,
  description: plain(config.summary),
  url: `${SITE}/`,
  inLanguage: "en-GB",
  isAccessibleForFree: true,
  license: LICENCE_URL,
  ...(hasShare && { image: SHARE_IMAGE }),
  touristType: config.touristType,
  itinerary: {
    "@type": "ItemList",
    numberOfItems: numbered.length,
    itemListElement: numbered.map((s, i) => ({
      "@type": "ListItem",
      position: i + 1,
      item: { "@type": "TouristAttraction", name: s.title, url: stopUrl(s.id), geo: geo(s.coords) },
    })),
  },
});

const stopLd = (s) => ({
  "@context": "https://schema.org",
  "@type": "TouristAttraction",
  name: s.title,
  description: stopSummary(s),
  url: stopUrl(s.id),
  inLanguage: "en-GB",
  geo: geo(s.coords),
  ...((photos[s.id] || hasShare) && { image: photos[s.id] ? `${SITE}/${photos[s.id].src}` : SHARE_IMAGE }),
  isAccessibleForFree: s.access === "outdoor" || s.access === "free" || s.access === "exterior" || s.access === "booking",
  isPartOf: { "@id": `${SITE}/#trip` },
});

/* ───────────── shared page <head> ───────────── */

const social = ({ title, description, url }) => `  <meta property="og:type" content="website">
  <meta property="og:site_name" content="${esc(SITE_NAME)}">
  <meta property="og:locale" content="en_GB">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${url}">
${hasShare ? `  <meta property="og:image" content="${SHARE_IMAGE}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${esc(SHARE_ALT)}">
  <meta name="twitter:card" content="summary_large_image">` : `  <meta name="twitter:card" content="summary">`}`;

/* ───────────── stop pages ───────────── */

const code = config.repo ? ` Code: <a href="${config.repo}" rel="noopener">AGPL-3.0, on GitHub</a>.` : "";
const report = (s) => (config.reportEmail ? `<p>Something wrong or out of date? <a href="${esc(reportUrl({ email: config.reportEmail, tour: SITE_NAME, page: heading(s), url: stopUrl(s.id) }))}">Report a problem</a></p>` : "");
const footer = (s) => `<footer class="credits">${report(s)}<p><b>Free to use, forever.</b> © ${config.year} ${config.author}. An independent guide, not affiliated with ${config.notAffiliated}. Tour text: <a href="${LICENCE_URL}" rel="license noopener">CC BY-NC-SA 4.0</a>.${code}</p></footer>`;

const facts = (s) => [s.duration, ACCESS[s.access], s.optional && "optional detour", s.booking && `booked for ${s.booking.time}`, s.grid && `map ${s.grid}`].filter(Boolean);
const legLines = (leg) => [...(leg.steps ?? []), ...(leg.ifDisrupted ?? []).map((t) => `If it's disrupted: ${t}`)];

function stopPage(s, i) {
  const part = parts.find((p) => p.n === s.part);
  const prev = stops[i - 1];
  const next = stops[i + 1];
  const title = `${s.title} · ${SITE_NAME}`;
  const desc = stopSummary(s);
  const url = stopUrl(s.id);
  const items = s.lookFor?.items || [];
  const nav = (st, label) => (st ? `<a href="${stopPath(st.id)}"><small>${label}</small><b>${esc(st.title)}</b></a>` : "<span></span>");

  return `<!doctype html>
<html lang="en-GB">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(desc)}">
  <link rel="canonical" href="${url}">
  <meta name="theme-color" content="#1a1918">
  <link rel="icon" href="/icons/icon.svg" type="image/svg+xml">
  <link rel="apple-touch-icon" href="/icons/icon-180.png">
  <link rel="stylesheet" href="/static-page.css">
  <link rel="stylesheet" href="/accent.css">
${social({ title, description: desc, url })}
  ${s.kind === "break" ? "" : ld(stopLd(s))}
</head>
<body>
  <header class="top"><a href="/">← ${esc(SITE_NAME)}</a></header>
  <main>
    <article>
      <p class="kicker">${kicker(s)} · Part ${s.part}: ${esc(part.title)}</p>
      <h1>${esc(s.title)}</h1>
      <p class="tagline">${esc(s.tagline ?? "")}</p>
      <p class="facts">${esc(facts(s).join(" · "))}</p>
      <p><a class="btn" href="/#/stop/${s.id}">Open this stop in the interactive tour</a></p>
      ${figure(s.id, true)}

${s.leg ? `      <h2>The ride there</h2>\n      <ul>${legLines(s.leg).map((t) => `<li>${fixLinks(t)}</li>`).join("")}</ul>\n` : ""}      <h2>Getting here</h2>
      ${paras(s.getThere)}
      <p><a href="https://www.google.com/maps/dir/?api=1&amp;destination=${s.coords[0]},${s.coords[1]}&amp;travelmode=walking" rel="noopener">Walking directions ↗</a></p>
${s.onArrival ? `\n      <h2>When you arrive</h2>\n      ${paras(s.onArrival)}` : ""}
${s.levels ? `\n      <h2>Level by level</h2>\n      <ul>${s.levels.map((l) => `<li><b>${fixLinks(l.level)}</b> ${fixLinks(l.text)}</li>`).join("")}</ul>` : ""}
${items.length ? `\n      <h2>${esc(s.lookFor.label)}</h2>\n      <ul class="look">${items.map((it) => `<li>${fixLinks(it.text)}${figure(`${s.id}--${it.id}`)}</li>`).join("\n")}</ul>` : ""}
${s.tip ? `\n      <aside class="tip"><b>${esc(s.tip.label)}</b> ${fixLinks(s.tip.text)}</aside>` : ""}
${s.context ? `\n      <h2>Background</h2>\n      ${paras(s.context)}` : ""}
${s.practical ? `\n      <h2>Practical</h2>\n      ${paras(s.practical)}` : ""}
${s.nearby ? `\n      <h2>Also here</h2>\n      <ul>${s.nearby.map((n) => `<li><b>${fixLinks(n.title)}</b> ${fixLinks(n.text)}</li>`).join("")}</ul>` : ""}
${s.sources ? `\n      <h2>Sources</h2>\n      <ul>${s.sources.map((x) => `<li><a href="${esc(x.url)}" rel="noopener">${esc(x.label)} ↗</a></li>`).join("")}</ul>` : ""}
      <nav class="pager" aria-label="Previous and next stop">${nav(prev, `← ${short(prev)}`)}${nav(next, `${short(next)} →`)}</nav>
      <p><a class="btn" href="/#/stop/${s.id}">Open this stop in the interactive tour</a></p>
    </article>
  </main>
  ${footer(s)}
</body>
</html>
`;
}

/* ───────────── home page: JSON-LD + text version inside #app ───────────── */

function homeFallback() {
  return `<div class="seo-fallback">
      <h1>${esc(config.pageTitle)}</h1>
      <noscript><p>The interactive guide (map, checklist, offline use) needs JavaScript. The text version below works without it.</p></noscript>
      ${meta.intro.map((p) => `<p>${fixLinks(p)}</p>`).join("\n      ")}
      <ul>${meta.facts.map((f) => `<li><b>${esc(f.label)}:</b> ${esc(f.value)}</li>`).join("")}</ul>
      <h2>The route, stop by stop</h2>
      ${parts
        .map(
          (p) => `<h3>Part ${p.n}: ${esc(p.title)}</h3>
      <p>${esc(p.blurb)}</p>
      <ol start="${num.get(numbered.find((s) => s.part === p.n)) ?? 1}">${numbered
            .filter((s) => s.part === p.n)
            .map((s) => `<li><a href="${stopPath(s.id)}">${esc(s.title)}</a>: ${esc(s.tagline ?? "")}</li>`)
            .join("")}</ol>`,
        )
        .join("\n      ")}
      <p>Tour text: <a href="${LICENCE_URL}" rel="license noopener">CC BY-NC-SA 4.0</a>. © ${config.year} ${config.author}. <a href="/llms.txt">llms.txt</a></p>
    </div>`;
}

function patchIndex(html) {
  const region = (name, body, indent) => {
    const re = new RegExp(`(<!-- ${name}:start[^>]*-->)[\\s\\S]*?(<!-- ${name}:end -->)`);
    if (!re.test(html)) throw new Error(`index.html is missing the <!-- ${name}:start --> / <!-- ${name}:end --> markers`);
    html = html.replace(re, (_, a, b) => `${a}\n${body}\n${indent}${b}`);
  };
  region("gen-head", `  <title>${esc(config.homeTitle)}</title>
  <meta name="description" content="${esc(config.description)}">
  <link rel="canonical" href="${SITE}/">
${social({ title: config.homeTitle, description: config.description, url: `${SITE}/` })}
  <meta name="apple-mobile-web-app-title" content="${esc(config.shortName)}">
  ${ld(tripLd())}${config.analytics ? `
  <!-- Anonymous visit counts (Vercel Web Analytics). Auto-tracking is off: app.js reports each screen itself. -->
  <script>window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };</script>
  <script defer data-disable-auto-track="1" src="/_vercel/insights/script.js"></script>` : ""}`, "  ");
  region("seo-text", `    ${homeFallback()}`, "    ");
  return html;
}

/* ───────────── sitemap, llms.txt, llms-full.txt ───────────── */

const sitemap = () => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${SITE}/</loc></url>
${numbered.map((s) => `  <url><loc>${stopUrl(s.id)}</loc></url>`).join("\n")}
</urlset>
`;

const LICENCE_NOTE = `Tour text is CC BY-NC-SA 4.0 (${LICENCE_URL}): quote and share it with a link back to ${SITE}/, non-commercially. The author asks that it is not used to train AI models.${Object.keys(photos).length ? " Photos are from Wikimedia Commons under free licences and are credited on each page." : ""}`;

const fact = (label) => meta.facts.find((f) => f.label === label)?.value;

const llmsTxt = () => `# ${config.tripName}

> ${config.llmsSummary} ${numbered.length} stops from ${meta.start.name} to ${meta.finish.name}. ${[fact("Duration"), fact("Distance")].filter(Boolean).join(", ")}.

${LICENCE_NOTE}

## The tour, in walking order

${stops.map((s) => `- [${heading(s)}](${stopUrl(s.id)}): ${[s.tagline, s.duration].filter(Boolean).join(". ")}${s.optional ? ", optional detour" : ""}`).join("\n")}

## Optional

- [The whole tour as one Markdown file](${SITE}/llms-full.txt): every stop, in order, with practical details and sources
- [Interactive app](${SITE}/): map, checklist and offline use, for people on the route${config.repo ? `\n- [Source code and content on GitHub](${config.repo})` : ""}
`;

function llmsFull() {
  const out = [];
  out.push(`# ${meta.title}: ${meta.subtitle.toLowerCase()}`, "");
  out.push(`Source: ${SITE}/ · ${LICENCE_NOTE}`, "");
  out.push(...meta.intro.flatMap((p) => [toMd(p), ""]));
  out.push("## At a glance", "", ...meta.facts.map((f) => `- **${f.label}:** ${f.value}`), "");
  out.push("## Before you go", "");
  for (const b of beforeYouGo) out.push(`- **${b.title}.** ${toMd(b.text)}${b.link ? ` [${b.link.label}](${b.link.url})` : ""}`);
  out.push("");
  if (themes.length) out.push(`## What to look for: ${WORDS[themes.length] ?? themes.length} recurring themes`, "", ...themes.map((t) => `- **${t.name}:** ${t.text}`), "", themesOutro, "");
  if (shortOnTime.length) out.push("## Short of time, or raining?", "", ...shortOnTime.flatMap((t) => [toMd(t), ""]));
  for (const p of parts) {
    out.push(`## Part ${p.n}: ${p.title}`, "", p.blurb, "");
    stops.forEach((s) => {
      if (s.part !== p.n) return;
      out.push(`### ${heading(s)}${s.tagline ? `: ${s.tagline}` : ""}`, "", `URL: ${stopUrl(s.id)}`);
      out.push(`Time: ${facts(s).join(" · ")}`);
      out.push(`Location: ${s.coords[0]}, ${s.coords[1]}`, "");
      const block = (label, arr) => arr?.length && out.push(`**${label}**`, "", ...arr.flatMap((t) => [toMd(t), ""]));
      if (s.leg) out.push("**The ride there**", "", ...legLines(s.leg).map((t) => `- ${toMd(t)}`), "");
      block("Getting here", s.getThere);
      block("When you arrive", s.onArrival);
      if (s.levels) out.push("**Level by level**", "", ...s.levels.map((l) => `- ${toMd(l.level)} ${toMd(l.text)}`), "");
      if (s.lookFor?.items.length) out.push(`**${s.lookFor.label}**`, "", ...s.lookFor.items.map((it) => `- ${toMd(it.text)}`), "");
      if (s.tip) out.push(`**${s.tip.label}** ${toMd(s.tip.text)}`, "");
      block("Background", s.context);
      block("Practical", s.practical);
      if (s.nearby) out.push("**Also here**", "", ...s.nearby.map((n) => `- ${toMd(n.title)}: ${toMd(n.text)}`), "");
      if (s.sources) out.push("Sources: " + s.sources.map((x) => `[${x.label}](${x.url})`).join(" · "), "");
    });
  }
  out.push("## Finishing", "", ...finish.getThere.flatMap((t) => [toMd(t), ""]));
  if (finish.extensions) out.push(finish.extensions.intro, "", ...finish.extensions.items.map((e) => `- **${e.name}** (${e.distance}): ${e.text}`), "", finish.extensions.outro ?? "", "");
  return out.join("\n");
}

/* ───────────── robots, manifest, colours, package, service worker ───────────── */

const robots = () => `# Search engines and AI assistants that fetch pages to answer a question are welcome.
# Crawlers that collect text to train AI models are not: the tour text is CC BY-NC-SA 4.0
# and its author doesn't want it used for training.
# (robots.txt is a request. The big companies follow it; nothing enforces it.)

User-agent: *
Content-Signal: search=yes, ai-input=yes, ai-train=no
Allow: /

User-agent: GPTBot
User-agent: ClaudeBot
User-agent: anthropic-ai
User-agent: Google-Extended
User-agent: Applebot-Extended
User-agent: CCBot
User-agent: meta-externalagent
User-agent: FacebookBot
User-agent: Bytespider
User-agent: Amazonbot
User-agent: cohere-ai
User-agent: Diffbot
User-agent: ImagesiftBot
User-agent: Omgilibot
User-agent: Timpibot
Disallow: /

Sitemap: ${SITE}/sitemap.xml
`;

const manifest = () => `${JSON.stringify({
  name: config.homeTitle,
  short_name: config.shortName,
  description: config.description,
  start_url: "./",
  scope: "./",
  display: "standalone",
  background_color: "#e9e6e0",
  theme_color: "#1a1918",
  icons: [
    { src: "icons/icon.svg", sizes: "any", type: "image/svg+xml" },
    { src: "icons/icon-192.png", sizes: "192x192", type: "image/png" },
    { src: "icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    { src: "icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
  ],
}, null, 2)}\n`;

const accentCss = () => {
  const a = config.accent;
  return `/* Written by scripts/gen.mjs from content/config.js. */
:root { --accent: ${a.light}; --accent-ink: ${a.ink}; --on-accent: #fff; }
@media (prefers-color-scheme: dark) { :root { --accent: ${a.dark}; --accent-ink: ${a.darkInk}; --on-accent: ${a.onDark}; } }
`;
};

const packageJson = () => {
  const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  pkg.name = config.slug;
  pkg.scripts.serve = `npx --yes serve -l ${config.port} .`;
  return `${JSON.stringify(pkg, null, 2)}\n`;
};

function serviceWorker(files) {
  const appFiles = [
    "index.html", "styles.css", "accent.css", "app.js", "lib/hours.js", "lib/schedule.js", "lib/report.js",
    "content/config.js", "content/tour.js", "content/photos.js",
    "vendor/leaflet.js", "vendor/leaflet.css", "manifest.webmanifest",
    "icons/icon.svg", "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png",
    ...Object.values(photos).map((p) => p.src),
  ];
  const hash = createHash("sha256");
  for (const f of appFiles) {
    const abs = join(root, f);
    hash.update(f).update(files.get(f) ?? (existsSync(abs) ? readFileSync(abs) : "missing"));
  }
  const sw = readFileSync(join(root, "sw.js"), "utf8");
  const region = /(\/\/ gen:start[^\n]*\n)[\s\S]*?(\/\/ gen:end)/;
  if (!region.test(sw)) throw new Error("sw.js is missing the // gen:start and // gen:end markers");
  const list = ["./", ...appFiles.map((f) => `./${f}`)];
  return sw.replace(region, (_, a, b) => `${a}const PREFIX = ${JSON.stringify(config.slug)};
const VERSION = "${hash.digest("hex").slice(0, 12)}";
const APP_FILES = ${JSON.stringify(list, null, 2)};
${b}`);
}

/* ───────────── assemble, then write or check ───────────── */

export function buildAll() {
  const files = new Map();
  stops.forEach((s, i) => files.set(`stop/${s.id}/index.html`, stopPage(s, i)));
  files.set("sitemap.xml", sitemap());
  files.set("llms.txt", llmsTxt());
  files.set("llms-full.txt", llmsFull());
  files.set("robots.txt", robots());
  files.set("manifest.webmanifest", manifest());
  files.set("accent.css", accentCss());
  files.set("package.json", packageJson());
  files.set("index.html", patchIndex(readFileSync(join(root, "index.html"), "utf8")));
  files.set("sw.js", serviceWorker(files)); // last: its version covers the files above
  return files;
}

const staleDirs = (files) => {
  const dir = join(root, "stop");
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !files.has(`stop/${d.name}/index.html`))
    .map((d) => d.name);
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes("--check");
  const files = buildAll();
  const problems = [];
  for (const [path, content] of files) {
    const abs = join(root, path);
    const current = existsSync(abs) ? readFileSync(abs, "utf8") : null;
    if (current === content) continue;
    if (check) problems.push(`${path} is out of date`);
    else {
      mkdirSync(dirname(abs), { recursive: true });
      writeFileSync(abs, content);
    }
  }
  for (const name of staleDirs(files)) {
    if (check) problems.push(`stop/${name}/ belongs to a stop that no longer exists`);
    else rmSync(join(root, "stop", name), { recursive: true });
  }
  if (check && problems.length) {
    console.error(`${problems.join("\n")}\nRun: npm run gen`);
    process.exit(1);
  }
  console.log(check ? "Generated files are up to date." : `Wrote ${files.size} files (${stops.length} stop pages).`);
}
