/* ==========================================================================
   各页面的 <main> 内容
   结构与 class 保持与 assets/css/styles.css 一一对应，改内容请改 content/*.json。
   ========================================================================== */

import { esc, splitEmail, linkAttrs } from "./lib/html.mjs";
import { renderMarkdown } from "./lib/markdown.mjs";
import { ARROW } from "./layout.mjs";

const LEVEL_LABEL = { 3: "熟练", 2: "掌握", 1: "了解" };

function reveal(i) {
  return i ? ` data-reveal style="--i: ${i}"` : " data-reveal";
}

function pageHead({ index, title, lede }) {
  return `        <section class="page-head" aria-labelledby="page-title">
          <p class="section__index">${esc(index)}</p>
          <h1 class="page-head__title" id="page-title">${esc(title)}</h1>
          <p class="page-head__lede">${esc(lede)}</p>
        </section>`;
}

function button(action) {
  const variant = action.variant === "primary" ? "btn--primary" : "btn--ghost";
  const arrow = action.arrow ? ` ${ARROW}` : "";
  return `<a class="btn ${variant}" href="${esc(action.href)}"${linkAttrs(action.href)}>${esc(
    action.label
  )}${arrow}</a>`;
}

/* ---------- 首页 ---------- */

export function renderHome({ site, home, themes, defaultTheme }) {
  const p = site.profile;
  const h = home.hero;
  const def = themes.find((t) => t.id === defaultTheme) || themes[0];

  const eyebrow = h.eyebrow
    .map((part, i) => (i ? `<span aria-hidden="true">/</span>` : "") + `<span>${esc(part)}</span>`)
    .join("");

  const meta = h.meta
    .map((m) => `              <div>
                <dt>${esc(m.label)}</dt>
                <dd>${esc(m.value)}</dd>
              </div>`)
    .join("\n");

  const blocks = home.dossier.blocks
    .map((b) => {
      const body = b.list
        ? `              <ul class="dossier__list">
${b.list.map((item) => `                <li>${esc(item)}</li>`).join("\n")}
              </ul>`
        : `              <p class="dossier__value">${esc(b.value)}</p>`;
      return `            <div class="dossier__block">
              <p class="dossier__label">${esc(b.label)}</p>
${body}
            </div>`;
    })
    .join("\n");

  const entries = home.index.entries
    .map(
      (e, i) => `              <a class="entry" href="${esc(e.href)}"${reveal(i)}>
                <span class="entry__index">${esc(e.no)}</span>
                <h3 class="entry__title">${esc(e.title)}</h3>
                <p class="entry__text">${esc(e.text)}</p>
                <span class="entry__more">查看 →</span>
              </a>`
    )
    .join("\n\n");

  const cta = home.index.cta;

  return `      <section class="hero" id="top" aria-labelledby="hero-title">
        <div class="hero__sky" aria-hidden="true"></div>
        <div class="hero__bg" aria-hidden="true">
          <div class="hero__aura"></div>
          <div class="hero__grid"></div>
          <div class="hero__spot"></div>
        </div>

        <div class="container hero__inner">
          <div class="hero__main">
            <p class="eyebrow" data-reveal style="--d: 0ms">
              <span class="eyebrow__dot" aria-hidden="true"></span>
              ${eyebrow}
            </p>

            <h1 class="hero__title" id="hero-title">
              <span class="hero__name mask-line"><span class="mask-line__inner">${esc(p.name)}</span></span>
              <span class="hero__name-en mask-line"><span class="mask-line__inner" style="--i: 1">${esc(p.nameEn)}</span></span>
            </h1>

            <p class="hero__claim" data-reveal style="--d: 420ms">${esc(h.claim)}</p>

            <p class="hero__lede" data-reveal style="--d: 500ms">${esc(h.lede)}</p>

            <div class="hero__actions" data-reveal style="--d: 580ms">
              ${h.actions.map(button).join("\n              ")}
            </div>

            <dl class="hero__meta" data-reveal style="--d: 660ms">
${meta}
            </dl>
          </div>

          <div class="dossier ticks" role="group" aria-label="专业定位与核心亮点" data-reveal style="--d: 420ms">
            <div class="dossier__head">
              <span>${esc(home.dossier.head[0])}</span>
              <span>${esc(home.dossier.head[1])}</span>
            </div>

${blocks}
          </div>
        </div>

        <div class="container hero__foot">
          <button
            class="altitude"
            type="button"
            data-sky-open
            aria-haspopup="dialog"
            aria-controls="sky-dialog"
          >
            <span class="altitude__swatch" aria-hidden="true"></span>
            <span class="altitude__index" data-sky-index>${esc(def.index)}</span>
            <span class="altitude__value" data-sky-altitude>${esc(def.altitude)}</span>
            <span class="altitude__name" data-sky-name>${esc(def.name)}</span>
            <span class="altitude__hint">切换配色</span>
          </button>
        </div>
      </section>

      <!-- ============ 目录入口 ============ -->
      <section class="section" id="next" aria-labelledby="next-title">
        <div class="container section__inner">
          <div class="section__rail">
            <p class="section__index">${esc(home.index.index)}</p>
            <h2 class="section__title" id="next-title">${esc(home.index.title)}</h2>
            <p class="section__lede">${esc(home.index.lede)}</p>
          </div>

          <div class="section__body">
            <div class="entry-grid">
${entries}
            </div>

            <div class="entry-cta" data-reveal>
              <div>
                <p class="eyebrow">${esc(cta.eyebrow)}</p>
                <h3 class="entry-cta__title">${esc(cta.title)}</h3>
                <p class="entry-cta__text">${esc(cta.text)}</p>
              </div>
              <div class="entry-cta__actions">
                ${cta.actions.map(button).join("\n                ")}
              </div>
            </div>
          </div>
        </div>
      </section>`;
}

/* ---------- 技能 ---------- */

export function renderSkills({ skills }) {
  const groups = skills.groups
    .map((g, i) => {
      const items = g.items
        .map((item) => {
          const level = item.level || 2;
          return `                  <li class="skill">
                    <span class="skill__name">${esc(item.name)}</span>
                    <span class="level level--${level}"><span class="level__ticks" aria-hidden="true"><i></i><i></i><i></i></span>${LEVEL_LABEL[level]}</span>
                    <span class="skill__note">${esc(item.note)}</span>
                  </li>`;
        })
        .join("\n");

      return `              <section class="skill-group" aria-labelledby="sg-${esc(g.id)}"${reveal(i)}>
                <div class="skill-group__head">
                  <h2 class="skill-group__title" id="sg-${esc(g.id)}">${esc(g.title)}</h2>
                  <span class="skill-group__count">${g.items.length} 项</span>
                </div>
                <ul class="skill-list">
${items}
                </ul>
              </section>`;
    })
    .join("\n\n");

  return `      <div class="container">
${pageHead(skills.head)}

        <section class="section section--tight" aria-label="技能分组">
          <div class="section__body">
            <div class="skill-groups">
${groups}
            </div>
          </div>
        </section>
      </div>`;
}

/* ---------- 项目 ---------- */

export function renderProjects({ projects }) {
  const filters = projects.filters || [];
  const total = projects.items.length;

  const filterBar = filters.length
    ? `            <div class="filter" role="group" aria-label="按分类筛选项目">
              <button class="filter__btn" type="button" data-filter="all" aria-pressed="true">全部</button>
${filters
  .map(
    (f) =>
      `              <button class="filter__btn" type="button" data-filter="${esc(f)}" aria-pressed="false">${esc(f)}</button>`
  )
  .join("\n")}
              <p class="filter__status" data-filter-status role="status" aria-live="polite">显示 ${total} / ${total} 项</p>
            </div>

`
    : "";

  const cards = projects.items
    .map((item, i) => {
      const specs = (item.specs || [])
        .map((s) => {
          const body = s.chips
            ? `                    <dd class="spec__chips">
${s.chips.map((c) => `                      <span class="chip">${esc(c)}</span>`).join("\n")}
                    </dd>`
            : `                    <dd>${esc(s.value)}</dd>`;
          return `                  <div class="spec__row">
                    <dt>${esc(s.label)}</dt>
${body}
                  </div>`;
        })
        .join("\n");

      const links = (item.links || [])
        .map(
          (l) =>
            `                  <a class="link link--arrow" href="${esc(l.href)}"${linkAttrs(l.href)}>${esc(l.label)}</a>`
        )
        .join("\n");

      return `              <article class="card${item.ticks ? " ticks" : ""}" data-filter-item="${esc(
        (item.tags || []).join(" ")
      )}"${reveal(i)}>
                <div class="card__head">
                  <span class="card__index">${esc(item.index)}</span>
${item.badge ? `                  <span class="badge">${esc(item.badge)}</span>\n` : ""}                </div>
                <h2 class="card__title">${esc(item.title)}</h2>
                <p class="card__summary">${esc(item.summary)}</p>
                <dl class="spec">
${specs}
                </dl>
                <div class="card__links">
${links}
                </div>
              </article>`;
    })
    .join("\n\n");

  return `      <div class="container">
${pageHead(projects.head)}

        <section class="section section--tight" aria-label="项目列表">
          <div class="section__body" data-filter-scope="projects">
${filterBar}            <div class="project-grid">
${cards}
            </div>

            <p class="empty-state" data-filter-empty hidden>该分类下暂时没有项目。</p>
          </div>
        </section>
      </div>`;
}

/* ---------- 经历 ---------- */

export function renderExperience({ experience }) {
  const items = experience.items
    .map((item, i) => {
      const periods = item.periods
        .map(
          (p, k) =>
            `${k ? '                  <span aria-hidden="true">—</span>\n' : ""}                  <time datetime="${esc(p)}">${esc(p.replace("-", "."))}</time>`
        )
        .join("\n");

      const points = (item.points || []).map((pt) => `                  <li>${esc(pt)}</li>`).join("\n");
      const links = (item.links || [])
        .map(
          (l) =>
            `                  <a class="link link--arrow" href="${esc(l.href)}"${linkAttrs(l.href)}>${esc(l.label)}</a>`
        )
        .join("\n");

      return `              <li class="timeline__item"${reveal(i)}>
                <p class="timeline__meta">
                  <span class="timeline__kind">${esc(item.kind)}</span>
${periods}
                </p>
                <h2 class="timeline__title">${esc(item.title)}</h2>
                <p class="timeline__role">${esc(item.role)}</p>
                <ul class="timeline__points">
${points}
                </ul>
                <p class="timeline__result"><strong>成果</strong>${esc(item.result)}</p>
                <div class="timeline__links">
${links}
                </div>
              </li>`;
    })
    .join("\n\n");

  return `      <div class="container">
${pageHead(experience.head)}

        <section class="section section--tight" aria-label="实践经历时间线">
          <div class="section__body">
            <ol class="timeline">
${items}
            </ol>
          </div>
        </section>
      </div>`;
}

/* ---------- 笔记 ---------- */

export function renderNotes({ notes }) {
  const items = notes.items || [];

  if (!items.length) {
    return `      <div class="container">
${pageHead(notes.head)}

        <section class="section section--tight" aria-label="笔记列表">
          <div class="section__body">
            <p class="empty-state">${esc(notes.empty)}</p>
          </div>
        </section>
      </div>`;
  }

  const tags = [...new Set(items.flatMap((n) => n.tags || []))];
  const filterBar =
    tags.length > 1
      ? `            <div class="filter" role="group" aria-label="按标签筛选笔记">
              <button class="filter__btn" type="button" data-filter="all" aria-pressed="true">全部</button>
${tags
  .map(
    (t) =>
      `              <button class="filter__btn" type="button" data-filter="${esc(t)}" aria-pressed="false">${esc(t)}</button>`
  )
  .join("\n")}
              <p class="filter__status" data-filter-status role="status" aria-live="polite">显示 ${items.length} / ${items.length} 项</p>
            </div>

`
      : "";

  const rows = items
    .map((n, i) => {
      const title = n.draft
        ? `<h2 class="note__title">${esc(n.title)}</h2>`
        : `<h2 class="note__title"><a class="note__link" href="notes/${esc(n.slug)}.html">${esc(n.title)}</a></h2>`;
      const side = [
        ...(n.draft ? ['<span class="chip">撰写中</span>'] : []),
        ...(n.tags || []).map((t) => `<span class="chip">${esc(t)}</span>`)
      ].join("");
      return `              <li class="note${n.draft ? " note--draft" : ""}" data-filter-item="${esc(
        (n.tags || []).join(" ")
      )}"${reveal(i)}>
                <span class="note__date"><time datetime="${esc(n.date)}">${esc(n.date.replace(/-/g, "."))}</time></span>
                <div>
                  ${title}
                  <p class="note__excerpt">${esc(n.summary)}</p>
                </div>
                <span class="note__side">${side}</span>
              </li>`;
    })
    .join("\n");

  return `      <div class="container">
${pageHead(notes.head)}

        <section class="section section--tight" aria-label="笔记列表">
          <div class="section__body" data-filter-scope="notes">
${filterBar}            <ul class="note-list">
${rows}
            </ul>

            <p class="empty-state" data-filter-empty hidden>该标签下暂时没有笔记。</p>
          </div>
        </section>
      </div>`;
}

/* ---------- 文章页 ---------- */

function countWords(markdown) {
  const text = String(markdown)
    .replace(/```[\s\S]*?```/g, "")
    .replace(/[#>*`_\-\[\]()]/g, "")
    .replace(/\s+/g, "");
  return text.length;
}

export function renderNote({ note, body, base = "../" }) {
  const { html, headings } = renderMarkdown(body);
  const words = countWords(body);
  const toc =
    headings.length > 1
      ? `        <div class="article__aside">
          <h2>目录</h2>
          <nav class="toc" aria-label="文章目录">
${headings.map((h) => `            <a href="#${h.id}">${esc(h.text)}</a>`).join("\n")}
          </nav>
        </div>`
      : "";

  return `      <article class="article">
        <div class="container article__inner">
          <div>
            <header class="article__header">
              <a class="article__back" href="${base}notes.html">← 全部笔记</a>
              <h1 class="article__title">${esc(note.title)}</h1>
              <p class="article__meta">
                <time datetime="${esc(note.date)}">${esc(note.date.replace(/-/g, "."))}</time>
${(note.tags || []).map((t) => `                <span>${esc(t)}</span>`).join("\n")}
                <span>约 ${words} 字</span>
              </p>
            </header>
            <div class="prose">
${html}
            </div>
          </div>
${toc}
        </div>
      </article>`;
}

/* ---------- 联系 ---------- */

export function renderContact({ site, contact }) {
  const p = site.profile;
  const links = (site.links || [])
    .map(
      (l) =>
        `                  <li><a class="link-list__item" href="${esc(l.href)}"${linkAttrs(l.href)}><span class="link-list__name">${esc(
          l.name
        )}</span><span class="link-list__handle">${esc(l.handle)} ↗</span></a></li>`
    )
    .join("\n");

  return `      <div class="container">
${pageHead(contact.head)}

        <section class="section section--tight" aria-label="邮箱与社交主页">
          <div class="section__body">
            <div class="contact">
              <div class="contact__lead" data-reveal>
                <p class="eyebrow">邮箱</p>
                <a class="contact__mail link" href="mailto:${esc(p.email)}">${splitEmail(p.email)}</a>
              </div>

              <div class="contact__body">
                <div data-reveal style="--i: 1">
                  <p class="contact__hint">${esc(contact.hint)}</p>
                  <div class="contact__actions">
                    <button class="btn btn--primary" type="button" data-copy="${esc(p.email)}">复制邮箱</button>
                    <a class="btn btn--ghost" href="mailto:${esc(p.email)}">写邮件</a>
                    <span class="copy-feedback" data-copy-feedback role="status" aria-live="polite"></span>
                  </div>
                </div>

                <div data-reveal style="--i: 2">
                  <p class="eyebrow">${esc(contact.linksHeading)}</p>
                  <ul class="link-list">
${links}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>`;
}

/* ---------- 404 ---------- */

export function renderNotFound({ site }) {
  return `      <div class="container">
        <section class="page-head" aria-labelledby="notfound-title">
          <p class="section__index">404 · Not found</p>
          <h1 class="page-head__title" id="notfound-title">这个页面不存在</h1>
          <p class="page-head__lede">
            链接可能已经失效，或者地址输入有误。如果你是从别处点进来的，可以回首页重新找。
          </p>
          <div class="hero__actions">
            <a class="btn btn--primary" href="/">返回首页</a>
            <a class="btn btn--ghost" href="mailto:${esc(site.profile.email)}">邮件联系</a>
          </div>
        </section>
      </div>`;
}
