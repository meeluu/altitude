/* HTML 输出工具：所有插值都要经过这里，避免内容里的尖括号破坏结构 */

const ENTITIES = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
};

/** 转义文本节点与属性值 */
export function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ENTITIES[c]);
}

/** 拼接 class，过滤空值 */
export function cls(...parts) {
  return parts.filter(Boolean).join(" ");
}

/** 把对象安全地写进 <script type="application/ld+json"> */
export function jsonScript(data) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

/** 邮箱：本地部分 + 域名分开包，域名过长时在 @ 之后换行而不是从中间断开 */
export function splitEmail(email) {
  const at = String(email).indexOf("@");
  if (at < 0) return esc(email);
  return `${esc(email.slice(0, at + 1))}<span class="mail-domain">${esc(email.slice(at + 1))}</span>`;
}

/** 外链统一加 target / rel */
export function linkAttrs(href) {
  return /^https?:\/\//i.test(href) ? ' target="_blank" rel="noopener noreferrer"' : "";
}
