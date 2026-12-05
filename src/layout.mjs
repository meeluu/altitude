/* ==========================================================================
   页面外壳：<head>、页头、导航抽屉、配色面板、页脚
   所有页面（首页 / 子页 / 文章页 / 404）共用这一份，保证结构一致。
   base：资源与内部链接的前缀。根目录页面为 ""，文章页为 "../"，404 页为 "/"。
   ========================================================================== */

import { esc, jsonScript, linkAttrs } from "./lib/html.mjs";

const ARROW = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>`;

function skyGradient(theme) {
  const [a, b, c, d] = theme.stops;
  return `linear-gradient(${theme.angle ?? 180}deg, ${a} 0%, ${b} 33%, ${c} 67%, ${d} 100%)`;
}

function renderHead({ site, themes, defaultTheme, page, base, jsonLd, themeColor }) {
  const seo = site.seo || {};
  const title = page.title || seo.title;
  const description = page.description || seo.description;
  const ogTitle = page.ogTitle || seo.ogTitle || title;
  const ogDescription = page.ogDescription || seo.ogDescription || description;
  const siteUrl = String(site.siteUrl || "").replace(/\/$/, "");
  const canonical = page.canonical ? `${siteUrl}${page.canonical}` : "";
  const ogImage = `${siteUrl}/${seo.ogImage || "assets/img/og.png"}`;
  const themeIds = themes.map((t) => t.id);

  return `    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <title>${esc(title)}</title>
    <meta name="description" content="${esc(description)}" />
    <meta name="theme-color" content="${esc(themeColor)}" />
    <meta name="color-scheme" content="light dark" />
${page.noindex ? '    <meta name="robots" content="noindex" />\n' : ""}    <!-- 社交分享 -->
    <meta property="og:type" content="${page.ogType || "website"}" />
    <meta property="og:title" content="${esc(ogTitle)}" />
    <meta property="og:description" content="${esc(ogDescription)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:image" content="${esc(ogImage)}" />
${canonical ? `    <link rel="canonical" href="${esc(canonical)}" />\n    <meta property="og:url" content="${esc(canonical)}" />\n` : ""}    <meta property="og:image" content="${esc(ogImage)}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${esc(seo.ogImageAlt || title)}" />

    <link rel="icon" href="${base}assets/img/favicon.svg" type="image/svg+xml" />
    <link rel="apple-touch-icon" href="${base}assets/img/apple-touch-icon.png" />
    <link rel="preload" as="font" type="font/woff2" href="${base}assets/fonts/bricolage-grotesque-latin-var.woff2" crossorigin />
    <link rel="stylesheet" href="${base}assets/css/styles.css" />
    <link rel="stylesheet" href="${base}assets/css/themes.css" />

    <!-- 主题与动效兜底：在首屏渲染前确定配色，避免闪烁 -->
    <script>
      (function () {
        var root = document.documentElement;
        var known = ${jsonScript(themeIds)};
        var stored = null;
        try {
          stored = localStorage.getItem("site-theme");
        } catch (e) {
          stored = null;
        }
        /* ?theme=xxx 可以临时预览某套配色（不写入本地偏好） */
        var forced = new URLSearchParams(window.location.search).get("theme");
        var theme = forced && known.indexOf(forced) !== -1
          ? forced
          : stored && known.indexOf(stored) !== -1
            ? stored
            : ${jsonScript(defaultTheme)};
        root.setAttribute("data-theme", theme);
        root.classList.add("js");

        /* 若 main.js 未能加载，1.2 秒后直接显示全部内容，保证可读 */
        window.__revealFallback = window.setTimeout(function () {
          document.querySelectorAll("[data-reveal]").forEach(function (el) {
            el.classList.add("is-revealed");
          });
        }, 1200);
      })();
    </script>

    <script src="${base}assets/js/main.js" defer></script>${
      jsonLd
        ? `
    <!-- 结构化数据：便于搜索引擎理解人物与站点 -->
    <script type="application/ld+json">${jsonScript(jsonLd)}</script>`
        : ""
    }`;
}

function renderHeader({ site, base, navKey }) {
  const p = site.profile;
  const nav = site.nav
    .map((item) => {
      const current = item.key === navKey;
      return `            <li><a class="nav__link" href="${base}${esc(item.href)}"${
        current ? ' aria-current="page"' : ""
      }>${esc(item.label)}</a></li>`;
    })
    .join("\n");

  const drawer = site.nav
    .map((item, i) => {
      const current = item.key === navKey;
      return `            <li><a class="drawer__link" href="${base}${esc(item.href)}"${
        current ? ' aria-current="page"' : ""
      }><span>${String(i + 1).padStart(2, "0")}</span>${esc(item.label)}</a></li>`;
    })
    .join("\n");

  return `    <a class="skip-link" href="#main">跳到主要内容</a>
    <div class="progress" aria-hidden="true"></div>

    <!-- ============ 页头 ============ -->
    <header class="site-header">
      <div class="container site-header__inner">
        <a class="brand" href="${base}index.html" aria-label="返回首页">
          <span class="brand__mark">${esc(p.initials)}</span>
          <span>${esc(p.name)}</span>
          <span class="brand__sub">${esc(p.brandSub)}</span>
        </a>

        <nav class="nav" aria-label="主导航">
          <ul class="nav__list">
${nav}
          </ul>
        </nav>

        <div class="header-tools">
          <button
            class="sky-toggle"
            type="button"
            data-sky-open
            aria-haspopup="dialog"
            aria-controls="sky-dialog"
            aria-label="切换配色主题"
            title="切换配色主题"
          >
            <span class="sky-toggle__swatch" aria-hidden="true"></span>
          </button>

          <button class="icon-btn nav-toggle" type="button" data-drawer-open aria-label="打开导航菜单" aria-haspopup="dialog" aria-controls="site-drawer">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true">
              <path d="M4 7h16M4 12h16M4 17h10" />
            </svg>
          </button>
        </div>
      </div>
    </header>

    <!-- 移动端导航抽屉 -->
    <dialog class="drawer" id="site-drawer" aria-label="站点导航">
      <div class="drawer__inner">
        <div class="drawer__head">
          <span class="mono">导航</span>
          <button class="icon-btn" type="button" data-drawer-close aria-label="关闭导航菜单">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        <nav aria-label="移动端导航">
          <ul class="drawer__list">
${drawer}
          </ul>
        </nav>

        <div class="drawer__foot">
          <a class="link" href="mailto:${esc(p.email)}">${esc(p.email)}</a>
          <p>点击链接后抽屉会自动关闭。</p>
        </div>
      </div>
    </dialog>`;
}

function renderSkyDialog({ themes, defaultTheme }) {
  const options = themes
    .map((t) => {
      const meta = [t.index, t.altitude, ...(t.meta || [])].filter(Boolean).join(" · ");
      return `          <button
            class="sky-option"
            type="button"
            data-sky-option="${esc(t.id)}"
            aria-pressed="${t.id === defaultTheme ? "true" : "false"}"
          >
            <span class="sky-option__swatch" style="background: ${skyGradient(t)}" aria-hidden="true"></span>
            <span class="sky-option__text">
              <span class="sky-option__name">${esc(t.name)}${
                t.nameZh ? `<span class="sky-option__zh">${esc(t.nameZh)}</span>` : ""
              }</span>
              <span class="sky-option__meta">${esc(meta)}</span>
            </span>
            <span class="sky-option__check" aria-hidden="true">✓</span>
          </button>`;
    })
    .join("\n");

  return `    <!-- ============ 配色面板 ============ -->
    <dialog class="sky-dialog" id="sky-dialog" aria-label="选择配色主题">
      <div class="sky-dialog__inner">
        <div class="sky-dialog__head">
          <p class="eyebrow">配色 · Altitude</p>
          <button class="icon-btn" type="button" data-sky-close aria-label="关闭配色面板">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        <p class="sky-dialog__lede">每套配色取自一张天空的高度切片。选择会记在这台设备的浏览器里。</p>
        <div class="sky-list" role="group" aria-label="配色主题">
${options}
        </div>
      </div>
    </dialog>`;
}

function renderFooter({ site, base }) {
  const p = site.profile;
  const f = site.footer || {};
  return `    <!-- ============ 页脚 ============ -->
    <footer class="site-footer">
      <div class="container site-footer__inner">
        <p class="site-footer__note">${esc(f.note)}</p>
        <div class="site-footer__meta">
          <span>© ${esc(f.year)} ${esc(p.name)}</span>
          <span>${esc(f.colophon)}</span>
          <a class="to-top" href="#top">回到顶部 ↑</a>
        </div>
      </div>
    </footer>`;
}

/**
 * 生成完整页面。
 * page: { title, description, ogTitle, ogDescription, canonical, ogType, noindex }
 */
export function renderDocument({ site, themes, defaultTheme, page, main, navKey, base = "", jsonLd, themeColor }) {
  return `<!DOCTYPE html>
<html lang="${esc(site.lang || "zh-CN")}" data-theme="${esc(defaultTheme)}">
  <head>
${renderHead({ site, themes, defaultTheme, page, base, jsonLd, themeColor })}
  </head>

  <body>
${renderHeader({ site, base, navKey })}

    <main id="main">
${main}
    </main>

${renderSkyDialog({ themes, defaultTheme })}

${renderFooter({ site, base })}
  </body>
</html>
`;
}

export { ARROW };
