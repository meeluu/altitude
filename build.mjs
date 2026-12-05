#!/usr/bin/env node
/* ==========================================================================
   构建脚本（零依赖，需要 Node ≥ 18）
   读取 content/*.json 与 themes/*.json，生成可直接部署的 dist/ 目录。

   用法：
     node build.mjs                 构建到 ./dist
     node build.mjs --out public    指定输出目录
     node build.mjs --serve         构建后启动本地预览（默认 http://127.0.0.1:4173）
     node build.mjs --port 8080     预览端口
     node build.mjs --force         主题对比度不达标时仍然输出（默认直接报错）
   ========================================================================== */

import { readFileSync, writeFileSync, readdirSync, mkdirSync, rmSync, copyFileSync, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { join, dirname, extname, resolve, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

import { deriveTokens, renderThemesCss } from "./src/theme.mjs";
import { renderDocument } from "./src/layout.mjs";
import {
  renderHome,
  renderSkills,
  renderProjects,
  renderExperience,
  renderNotes,
  renderNote,
  renderContact,
  renderNotFound
} from "./src/pages.mjs";

const ROOT = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const option = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};

const OUT = resolve(ROOT, option("--out", "dist"));
const SERVE = flag("--serve");
const PORT = Number(option("--port", 4173));
const FORCE = flag("--force");

/* ---------- 读取 ---------- */

function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

function readDir(path, filter) {
  if (!existsSync(path)) return [];
  return readdirSync(path).filter(filter).sort();
}

const contentDir = join(ROOT, "content");
const themesDir = join(ROOT, "themes");

const site = readJson(join(contentDir, "site.json"));
const home = readJson(join(contentDir, "home.json"));
const skills = readJson(join(contentDir, "skills.json"));
const projects = readJson(join(contentDir, "projects.json"));
const experience = readJson(join(contentDir, "experience.json"));
const notes = readJson(join(contentDir, "notes.json"));
const contact = readJson(join(contentDir, "contact.json"));

const themes = readDir(themesDir, (f) => f.endsWith(".json"))
  .map((f) => readJson(join(themesDir, f)))
  .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));

/* ---------- 校验 ---------- */

const problems = [];
const warnings = [];

function fail(message) {
  problems.push(message);
}

if (!themes.length) fail("themes/ 里没有任何主题文件");
if (!site.defaultTheme) fail("content/site.json 缺少 defaultTheme");
if (site.defaultTheme && !themes.some((t) => t.id === site.defaultTheme)) {
  fail(`defaultTheme「${site.defaultTheme}」在 themes/ 里找不到`);
}
if (!site.siteUrl) fail("content/site.json 缺少 siteUrl（canonical、og:url、sitemap 都要用）");

for (const t of themes) {
  if (!t.id || !t.name) fail(`主题缺少 id 或 name：${JSON.stringify(t).slice(0, 60)}`);
  if (!Array.isArray(t.stops) || t.stops.length !== 4) {
    fail(`主题 ${t.id} 的 stops 必须是 4 个色值`);
    continue;
  }
  for (const s of t.stops) {
    if (!/^#[0-9a-fA-F]{6}$/.test(s)) fail(`主题 ${t.id} 的色值不合法：${s}`);
  }
  if (t.mode !== "light" && t.mode !== "dark") fail(`主题 ${t.id} 的 mode 必须是 light 或 dark`);
}

const navKeys = new Set();
for (const item of site.nav || []) {
  if (navKeys.has(item.key)) fail(`导航项 key 重复：${item.key}`);
  navKeys.add(item.key);
}

for (const [name, list] of [
  ["projects", projects.items || []],
  ["experience", experience.items || []]
]) {
  list.forEach((item, i) => {
    for (const link of item.links || []) {
      if (!/^(https?:\/\/|mailto:|\/|\.\/|[a-z0-9-]+\.html)/i.test(link.href || "")) {
        warnings.push(`${name}[${i}] 的链接看起来不完整：${link.href}`);
      }
    }
  });
}

/* ---------- 主题推导与对比度审计 ---------- */

const audits = themes.map((t) => ({ theme: t, ...deriveTokens(t) }));
const failed = audits.filter((a) => a.audit.some((item) => !item.ok));

if (failed.length && !FORCE) {
  for (const a of failed) {
    console.error(`\n✗ 主题「${a.theme.name}」对比度不达标：`);
    for (const item of a.audit.filter((x) => !x.ok)) {
      console.error(`    ${item.label}：${item.ratio.toFixed(2)}（需要 ≥ ${item.min}）`);
    }
  }
  console.error("\n调整 themes/*.json 的 stops / mode，或加 --force 强制输出。");
  process.exit(1);
}

/* ---------- 输出 ---------- */

if (OUT === ROOT) fail("输出目录不能是项目根目录");
if (problems.length) {
  for (const p of problems) console.error(`✗ ${p}`);
  process.exit(1);
}

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const defaultTheme = site.defaultTheme;
const defaultTokens = audits.find((a) => a.theme.id === defaultTheme).tokens;
const themeColor = defaultTokens["--paper"];
const siteUrl = String(site.siteUrl).replace(/\/$/, "");
const today = new Date().toISOString().slice(0, 10);

const written = [];
function write(relPath, content) {
  const target = join(OUT, relPath);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, content);
  written.push(relPath);
}

function page({ file, navKey, main, title, description, canonical, base = "", jsonLd, ogType, noindex }) {
  write(
    file,
    renderDocument({
      site,
      themes,
      defaultTheme,
      page: { title, description, canonical, ogType, noindex },
      main,
      navKey,
      base,
      jsonLd,
      themeColor
    })
  );
}

const personLd = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: site.profile.name,
  alternateName: site.profile.nameEn,
  jobTitle: site.profile.jobTitle,
  alumniOf: { "@type": "CollegeOrUniversity", name: site.profile.school },
  knowsAbout: site.profile.knowsAbout,
  email: `mailto:${site.profile.email}`,
  url: `${siteUrl}/`,
  image: `${siteUrl}/${site.seo.ogImage}`,
  sameAs: (site.links || []).map((l) => l.href)
};

const seoTitle = (name) => `${name} · ${site.profile.name}`;

page({
  file: "index.html",
  navKey: "home",
  main: renderHome({ site, home, themes, defaultTheme }),
  title: site.seo.title,
  description: site.seo.description,
  canonical: "/",
  jsonLd: personLd
});

page({
  file: "skills.html",
  navKey: "skills",
  main: renderSkills({ skills }),
  title: seoTitle(skills.head.title),
  description: skills.head.lede,
  canonical: "/skills"
});

page({
  file: "projects.html",
  navKey: "projects",
  main: renderProjects({ projects }),
  title: seoTitle(projects.head.title),
  description: projects.head.lede,
  canonical: "/projects"
});

page({
  file: "experience.html",
  navKey: "experience",
  main: renderExperience({ experience }),
  title: seoTitle(experience.head.title),
  description: experience.head.lede,
  canonical: "/experience"
});

page({
  file: "notes.html",
  navKey: "notes",
  main: renderNotes({ notes }),
  title: seoTitle(notes.head.title),
  description: notes.head.lede,
  canonical: "/notes"
});

page({
  file: "contact.html",
  navKey: "contact",
  main: renderContact({ site, contact }),
  title: seoTitle(contact.head.title),
  description: contact.head.lede,
  canonical: "/contact"
});

page({
  file: "404.html",
  navKey: "",
  main: renderNotFound({ site }),
  title: `页面不存在 · ${site.profile.name}`,
  description: "这个页面不存在。",
  base: "/",
  noindex: true
});

/* 笔记文章页 */
const notePages = [];
for (const note of notes.items || []) {
  if (note.draft) continue;
  const body = note.body ?? (note.bodyFile ? readFileSync(join(contentDir, note.bodyFile), "utf8") : "");
  if (!body) {
    warnings.push(`笔记「${note.title}」没有正文（body 或 bodyFile），已跳过文章页`);
    continue;
  }
  const file = `notes/${note.slug}.html`;
  page({
    file,
    navKey: "notes",
    main: renderNote({ note, body, base: "../" }),
    title: `${note.title} · ${site.profile.name}`,
    description: note.summary,
    canonical: `/notes/${note.slug}`,
    base: "../",
    ogType: "article",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: note.title,
      description: note.summary,
      datePublished: note.date,
      author: { "@type": "Person", name: site.profile.name, url: `${siteUrl}/` },
      mainEntityOfPage: `${siteUrl}/notes/${note.slug}`
    }
  });
  notePages.push({ path: `/notes/${note.slug}`, date: note.date });
}

/* 主题样式表 */
write("assets/css/themes.css", renderThemesCss(themes, defaultTheme));

/* robots / sitemap / _headers */
write(
  "robots.txt",
  `User-agent: *
Allow: /
Disallow: /*?theme=

Sitemap: ${siteUrl}/sitemap.xml
`
);

const urls = [
  { path: "/", date: today, priority: "1.0", changefreq: "monthly" },
  { path: "/skills", date: today, priority: "0.8", changefreq: "monthly" },
  { path: "/projects", date: today, priority: "0.9", changefreq: "monthly" },
  { path: "/experience", date: today, priority: "0.8", changefreq: "yearly" },
  { path: "/notes", date: today, priority: "0.7", changefreq: "weekly" },
  { path: "/contact", date: today, priority: "0.6", changefreq: "yearly" },
  ...notePages.map((n) => ({ path: n.path, date: n.date, priority: "0.6", changefreq: "yearly" }))
];

write(
  "sitemap.xml",
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (u) => `  <url>
    <loc>${siteUrl}${u.path}</loc>
    <lastmod>${u.date}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`
  )
  .join("\n")}
</urlset>
`
);

const headersFile = join(ROOT, "_headers");
if (existsSync(headersFile)) write("_headers", readFileSync(headersFile, "utf8"));

/* 静态资源：逐文件复制（不用 fs.cpSync，Windows 上递归复制会崩溃） */
function copyDir(from, to) {
  mkdirSync(to, { recursive: true });
  for (const entry of readdirSync(from, { withFileTypes: true })) {
    const src = join(from, entry.name);
    const dst = join(to, entry.name);
    if (entry.isDirectory()) copyDir(src, dst);
    else copyFileSync(src, dst);
  }
}
copyDir(join(ROOT, "assets"), join(OUT, "assets"));

/* ---------- 报告 ---------- */

const sizeOf = (p) => statSync(p).size;
let total = 0;
for (const f of written) total += sizeOf(join(OUT, f));

console.log(`✓ 构建完成 → ${relative(ROOT, OUT) || "."}${sep}`);
console.log(`  页面 ${written.filter((f) => f.endsWith(".html")).length} 个，其他文件 ${written.length - written.filter((f) => f.endsWith(".html")).length} 个`);
console.log(`  主题 ${themes.length} 套（默认 ${defaultTheme}），对比度审计 ${audits.length * audits[0].audit.length - failed.length * audits[0].audit.length}/${audits.length * audits[0].audit.length} 通过`);
for (const a of audits) {
  const min = Math.min(...a.audit.map((x) => x.ratio));
  console.log(
    `    ${a.theme.id.padEnd(14)} ${a.theme.mode.padEnd(5)} 首屏遮罩 ${a.hero.alpha.toFixed(2)}  最低对比度 ${min.toFixed(2)}`
  );
}
for (const w of warnings) console.warn(`  ⚠ ${w}`);
if (failed.length) console.warn(`  ⚠ 有 ${failed.length} 套主题对比度不达标（已按 --force 输出）`);

/* ---------- 本地预览 ---------- */

if (SERVE) {
  const MIME = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".woff2": "font/woff2",
    ".txt": "text/plain; charset=utf-8",
    ".xml": "application/xml; charset=utf-8"
  };

  createServer((req, res) => {
    const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
    let rel = decodeURIComponent(url.pathname).replace(/^\/+/, "");
    if (rel.endsWith("/")) rel += "index.html";
    let file = join(OUT, rel);
    if (!file.startsWith(OUT)) {
      res.writeHead(403).end("Forbidden");
      return;
    }
    if (!existsSync(file) || statSync(file).isDirectory()) {
      const asHtml = `${file}.html`;
      file = existsSync(asHtml) ? asHtml : join(OUT, "404.html");
      res.writeHead(existsSync(asHtml) ? 200 : 404, { "Content-Type": MIME[".html"] });
      res.end(readFileSync(file));
      return;
    }
    res.writeHead(200, { "Content-Type": MIME[extname(file)] || "application/octet-stream" });
    res.end(readFileSync(file));
  }).listen(PORT, "127.0.0.1", () => {
    console.log(`\n  预览：http://127.0.0.1:${PORT}/   （Ctrl+C 结束）`);
  });
}
