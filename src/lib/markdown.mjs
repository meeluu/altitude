/* ==========================================================================
   极简 Markdown → HTML（零依赖）
   支持：标题（自动降一级，页面标题已是 h1）、段落、粗体/斜体/行内代码/链接、
        围栏代码块、引用、无序与有序列表、分割线。
   不支持：表格、图片、HTML 标签（内容里写 HTML 会被转义，避免注入）。
   ========================================================================== */

import { esc } from "./html.mjs";

function inline(text) {
  const codes = [];
  /* 先把行内代码摘出来，避免里面的 * 和 [] 被当成语法 */
  let s = esc(text).replace(/`([^`]+)`/g, (_, code) => {
    codes.push(code);
    return `\u0000${codes.length - 1}\u0000`;
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  s = s.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, href) => `<a href="${href}">${label}</a>`);
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${codes[Number(i)]}</code>`);
}

/**
 * 返回 { html, headings }。
 * headings 用于生成文章页目录：[{ level, text, id }]
 */
export function renderMarkdown(source) {
  const lines = String(source ?? "").replace(/\r\n?/g, "\n").split("\n");
  const out = [];
  const headings = [];
  let counter = 0;
  let i = 0;

  const heading = (level, text) => {
    counter += 1;
    const id = `h-${counter}`;
    /* 页面标题已经是 h1，正文标题从 h2 开始；# 与 ## 都渲染成 h2 */
    const tag = `h${Math.min(4, Math.max(2, level))}`;
    headings.push({ level, text, id });
    out.push(`<${tag} id="${id}">${inline(text)}</${tag}>`);
  };

  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) {
      i += 1;
      continue;
    }

    const fence = line.match(/^```(\w*)\s*$/);
    if (fence) {
      const lang = fence[1] || "";
      const buf = [];
      i += 1;
      while (i < lines.length && !/^```\s*$/.test(lines[i])) {
        buf.push(lines[i]);
        i += 1;
      }
      i += 1;
      const attr = lang ? ` data-lang="${esc(lang)}"` : "";
      out.push(`<pre class="code"${attr}><code>${esc(buf.join("\n"))}</code></pre>`);
      continue;
    }

    const h = line.match(/^(#{1,4})\s+(.*)$/);
    if (h) {
      heading(h[1].length, h[2].trim());
      i += 1;
      continue;
    }

    if (/^(-{3,}|\*{3,}|_{3,})$/.test(line.trim())) {
      out.push("<hr />");
      i += 1;
      continue;
    }

    if (line.startsWith(">")) {
      const buf = [];
      while (i < lines.length && lines[i].startsWith(">")) {
        buf.push(lines[i].replace(/^>\s?/, ""));
        i += 1;
      }
      out.push(`<blockquote>${renderMarkdown(buf.join("\n")).html}</blockquote>`);
      continue;
    }

    if (/^\s*([-*+]|\d+\.)\s+/.test(line)) {
      const ordered = /^\s*\d+\.\s+/.test(line);
      const items = [];
      while (i < lines.length && /^\s*([-*+]|\d+\.)\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*([-*+]|\d+\.)\s+/, ""));
        i += 1;
      }
      const tag = ordered ? "ol" : "ul";
      out.push(`<${tag}>${items.map((t) => `<li>${inline(t)}</li>`).join("")}</${tag}>`);
      continue;
    }

    const buf = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{1,4}\s|```|>|\s*([-*+]|\d+\.)\s)/.test(lines[i])
    ) {
      buf.push(lines[i].trim());
      i += 1;
    }
    out.push(`<p>${inline(buf.join(" "))}</p>`);
  }

  return { html: out.join("\n"), headings };
}
