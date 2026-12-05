/* ==========================================================================
   主题推导：把「4 个渐变节点 + 明暗模式」推导成整套设计令牌
   —— 页面底色 / 文字 / 线条 / 强调色 / 首屏天空与文字对比
   每一步都用 WCAG 对比度校验，达不到就自动向黑或白收敛，直到达标。
   ========================================================================== */

import {
  mix,
  mixSrgb,
  contrast,
  rgba,
  chroma,
  hue,
  hueDistance,
  gradientAt,
  luminance,
  shape,
  rotateHue
} from "./lib/color.mjs";

export const POSITIONS = [0, 0.33, 0.67, 1];

const WHITE = "#ffffff";
const BLACK = "#000000";
const NEAR_BLACK = "#070910";

/** 对比度下限（WCAG AA 正文 4.5:1，这里留一点余量） */
const MIN_TEXT = 4.8;
/** 次级正文（ink-2）保持更高对比度，维持层级 */
const MIN_STRONG = 7.5;
/** 交互控件边框（WCAG 1.4.11 非文本对比度 3:1） */
const MIN_CONTROL = 3.1;
/** 强调色作为图形/边框时的最低对比度 */
const MIN_ACCENT = 3.0;
/** 首屏标题要留出余量，次级文字才能比标题更淡一档 */
const MIN_HERO = 6.0;

/** 从 t 起逐步减少向 toward 的混合比例，直到与 bg 的对比度达标 */
function mixUntil(base, toward, t, bg, min) {
  let cur = t;
  for (let i = 0; i < 60 && cur > 0; i++) {
    const c = mix(base, toward, cur);
    if (contrast(c, bg) >= min) return c;
    cur -= 0.01;
  }
  return base;
}

/** 二分：把 hex 向 toward 混合，直到与 bg 的对比度达标（toward 不达标时退回纯黑/纯白） */
function tuneToward(hex, toward, bg, min) {
  if (contrast(hex, bg) >= min) return hex;
  const target = contrast(toward, bg) >= min ? toward : luminance(bg) > 0.5 ? BLACK : WHITE;
  let lo = 0;
  let hi = 1;
  let best = target;
  for (let i = 0; i < 28; i++) {
    const mid = (lo + hi) / 2;
    const c = mix(hex, target, mid);
    if (contrast(c, bg) >= min) {
      best = c;
      hi = mid;
    } else {
      lo = mid;
    }
  }
  return best;
}

/** 强调色：向「同色相、更饱和」的方向收敛，而不是向黑/白收敛（避免发灰） */
function accentPair(stop, paper, dark, min) {
  const vivid = dark ? shape(stop, 0.7, 1.25) : shape(stop, -0.68, 1.7);
  return tuneToward(stop, vivid, paper, min);
}

/** 同上，但要求对一组背景（首屏天空的多个取样点）都达标 */
function tuneOver(base, toward, t, minOver, min) {
  let cur = t;
  for (let i = 0; i < 60 && cur > 0; i++) {
    const c = mix(base, toward, cur);
    if (minOver(c) >= min) return c;
    cur -= 0.01;
  }
  return base;
}

function pickAccent(stops, theme) {
  if (theme.accent) return theme.accent;
  return [...stops].sort((a, b) => chroma(b) - chroma(a))[0];
}

function pickCool(stops, theme, accentStop) {
  if (theme.cool) return theme.cool;
  const h = hue(accentStop);
  const others = stops
    .filter((s) => hueDistance(hue(s), h) >= 30 && chroma(s) >= 0.04)
    .sort((a, b) => chroma(b) - chroma(a));
  /* 四个节点同色相时，用强调色的互补色（降彩度）做次强调，而不是硬凑一个灰 */
  return others[0] || shape(rotateHue(accentStop, 180), 0, 0.55);
}

/** 首屏：决定文字用深色还是浅色，以及需要多厚的遮罩才能保证可读 */
function deriveHero(theme) {
  const stops = theme.stops;
  const dark = theme.mode === "dark";
  const angle = theme.angle ?? 180;

  const points = [];
  for (let iy = 0; iy <= 12; iy++) {
    for (let ix = 0; ix <= 12; ix++) points.push([ix / 12, iy / 12]);
  }
  const sky = points.map(([fx, fy]) => gradientAt(stops, POSITIONS, angle, 1000, 1000, fx * 1000, fy * 1000));

  const candidates = [
    { ink: mix(stops[3], NEAR_BLACK, 0.82), scrim: WHITE, prefer: !dark, label: "深色字 + 浅色遮罩" },
    { ink: mix(stops[0], WHITE, 0.72), scrim: BLACK, prefer: dark, label: "浅色字 + 深色遮罩" }
  ];

  let best = null;
  for (const c of candidates) {
    const ratioAt = (a) => Math.min(...sky.map((s) => contrast(mixSrgb(s, c.scrim, a), c.ink)));
    let alpha = 0;
    while (alpha <= 0.6 && ratioAt(alpha) < MIN_HERO) alpha += 0.02;
    const feasible = ratioAt(alpha) >= MIN_HERO;
    const score = alpha + (c.prefer ? 0 : 0.05);
    if (!best || score < best.score) best = { ...c, alpha, feasible, score };
  }

  const backgrounds = sky.map((s) => mixSrgb(s, best.scrim, best.alpha));
  const minOver = (color) => Math.min(...backgrounds.map((b) => contrast(color, b)));
  const worst = backgrounds.reduce((a, b) => (contrast(b, best.ink) < contrast(a, best.ink) ? b : a));

  const ink = best.ink;
  const ink2 = tuneOver(ink, worst, 0.22, minOver, MIN_TEXT + 0.8);
  const ink3 = tuneOver(ink, worst, 0.4, minOver, MIN_TEXT);
  const lineControl = tuneOver(ink, worst, 0.45, minOver, MIN_CONTROL);
  const onInk = luminance(ink) > 0.35 ? NEAR_BLACK : WHITE;

  return {
    ink,
    ink2,
    ink3,
    lineControl,
    onInk,
    scrim: best.scrim,
    alpha: best.alpha,
    label: best.label,
    feasible: best.feasible,
    backgrounds,
    minOver
  };
}

/**
 * 推导一套主题的全部颜色令牌。
 * 返回 { tokens, hero, audit }：tokens 是 CSS 自定义属性表，audit 是逐项对比度结果。
 */
export function deriveTokens(theme) {
  const stops = theme.stops;
  const [s1, s2, , s4] = stops;
  const dark = theme.mode === "dark";

  const paper = dark ? mix(s4, NEAR_BLACK, 0.72) : mix(s1, WHITE, 0.82);
  const paperRaised = dark ? mix(paper, s2, 0.2) : mix(paper, WHITE, 0.6);
  const paperSunken = dark ? mix(paper, BLACK, 0.4) : mix(paper, s1, 0.4);

  const inkBase = dark ? mix(s1, WHITE, 0.72) : mix(s4, NEAR_BLACK, 0.8);
  const ink = tuneToward(inkBase, dark ? WHITE : BLACK, paper, 12);
  const ink2 = mixUntil(ink, paper, 0.3, paper, MIN_STRONG);
  const ink3 = mixUntil(ink, paper, 0.46, paper, MIN_TEXT);

  const line = mix(ink, paper, 0.86);
  const lineStrong = mix(ink, paper, 0.72);
  const lineControl = mixUntil(ink, paper, 0.52, paper, MIN_CONTROL);

  const accentStop = pickAccent(stops, theme);
  const accent = accentPair(accentStop, paper, dark, MIN_ACCENT);
  const accentWash = mix(accent, paper, 0.92);
  /* 强调文字要同时在页面底色和强调底纹上可读：底纹更接近强调色，所以按底纹收敛更严格 */
  const accentInk = accentPair(accentStop, accentWash, dark, MIN_TEXT);

  const coolStop = pickCool(stops, theme, accentStop);
  const coolWash = mix(accentPair(coolStop, paper, dark, MIN_ACCENT), paper, 0.92);
  const cool = accentPair(coolStop, coolWash, dark, MIN_TEXT);

  const ok = tuneToward(dark ? "#57bc80" : "#007e46", dark ? WHITE : BLACK, paper, MIN_TEXT);
  const onInk = paper;

  const hero = deriveHero(theme);

  const tokens = {
    "--paper": paper,
    "--paper-raised": paperRaised,
    "--paper-sunken": paperSunken,
    "--ink": ink,
    "--ink-2": ink2,
    "--ink-3": ink3,
    "--line": line,
    "--line-strong": lineStrong,
    "--line-control": lineControl,
    "--accent": accent,
    "--accent-ink": accentInk,
    "--accent-wash": accentWash,
    "--cool": cool,
    "--cool-wash": coolWash,
    "--ok": ok,
    "--ok-wash": rgba(ok, 0.22),
    "--on-ink": onInk,

    "--sky-1": stops[0],
    "--sky-2": stops[1],
    "--sky-3": stops[2],
    "--sky-4": stops[3],
    "--sky-angle": `${theme.angle ?? 180}deg`,

    "--hero-ink": hero.ink,
    "--hero-ink-2": hero.ink2,
    "--hero-ink-3": hero.ink3,
    "--hero-on-ink": hero.onInk,
    "--hero-line": rgba(hero.ink, 0.24),
    "--hero-line-strong": rgba(hero.ink, 0.42),
    "--hero-line-control": hero.lineControl,
    "--hero-scrim": rgba(hero.scrim, Number(hero.alpha.toFixed(2))),
    "--hero-grid": rgba(hero.ink, 0.1),
    "--hero-grid-lit": rgba(hero.ink, 0.3),
    "--spot-glow": "rgba(255, 255, 255, 0.1)",
    "--glare": "rgba(255, 255, 255, 0.2)",
    "--backdrop": "rgba(8, 10, 16, 0.45)",

    "--grid-line": rgba(hero.ink, 0.1),
    "--grid-lit": rgba(hero.ink, 0.3),
    "--aura-1": dark ? rgba(s1, 0.34) : "rgba(255, 255, 255, 0.55)",
    "--aura-2": dark ? rgba(stops[2], 0.24) : "rgba(255, 255, 255, 0.32)"
  };

  if (theme.tokens) Object.assign(tokens, theme.tokens);

  const audit = [
    { label: "正文 / 页面底色", ratio: contrast(tokens["--ink"], tokens["--paper"]), min: 12 },
    { label: "次级正文 / 页面底色", ratio: contrast(tokens["--ink-2"], tokens["--paper"]), min: MIN_STRONG },
    { label: "元信息 / 页面底色", ratio: contrast(tokens["--ink-3"], tokens["--paper"]), min: MIN_TEXT },
    { label: "强调文字 / 页面底色", ratio: contrast(tokens["--accent-ink"], tokens["--paper"]), min: MIN_TEXT },
    { label: "次强调 / 页面底色", ratio: contrast(tokens["--cool"], tokens["--paper"]), min: MIN_TEXT },
    { label: "状态点 / 页面底色", ratio: contrast(tokens["--ok"], tokens["--paper"]), min: MIN_TEXT },
    { label: "反白文字 / 墨色底", ratio: contrast(tokens["--on-ink"], tokens["--ink"]), min: MIN_TEXT },
    { label: "强调色 / 页面底色", ratio: contrast(tokens["--accent"], tokens["--paper"]), min: MIN_ACCENT },
    {
      label: "强调文字 / 强调底纹",
      ratio: contrast(tokens["--accent-ink"], tokens["--accent-wash"]),
      min: MIN_TEXT
    },
    { label: "次强调 / 次强调底纹", ratio: contrast(tokens["--cool"], tokens["--cool-wash"]), min: MIN_TEXT },
    { label: "控件边框 / 页面底色", ratio: contrast(tokens["--line-control"], tokens["--paper"]), min: MIN_CONTROL },
    {
      label: "首屏标题 / 天空（最差点）",
      ratio: hero.minOver(tokens["--hero-ink"]),
      min: MIN_TEXT
    },
    { label: "首屏次级文字 / 天空", ratio: hero.minOver(tokens["--hero-ink-2"]), min: MIN_TEXT },
    { label: "首屏元信息 / 天空", ratio: hero.minOver(tokens["--hero-ink-3"]), min: MIN_TEXT },
    {
      label: "首屏控件边框 / 天空",
      ratio: hero.minOver(tokens["--hero-line-control"]),
      min: MIN_CONTROL
    },
    {
      label: "首屏按钮文字 / 按钮底",
      ratio: contrast(tokens["--hero-on-ink"], tokens["--hero-ink"]),
      min: MIN_TEXT
    }
  ].map((item) => ({ ...item, ok: item.ratio >= item.min }));

  return { tokens, hero, audit };
}

/** 生成 dist/assets/css/themes.css */
export function renderThemesCss(themes, defaultId) {
  const order = [...themes].sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
  const fallback = order[0];
  const def = themes.find((t) => t.id === defaultId) || fallback;

  const body = (t) => {
    const { tokens } = deriveTokens(t);
    const lines = Object.entries(tokens).map(([k, v]) => `  ${k}: ${v};`);
    return [`  color-scheme: ${t.mode === "dark" ? "dark" : "light"};`, ...lines].join("\n");
  };

  const out = [];
  out.push("/* ==========================================================================");
  out.push("   由 build.mjs 生成，请勿手改。");
  out.push("   改 themes/*.json 后重新运行构建即可重新生成。");
  out.push("   每套主题的颜色令牌都经过 WCAG 对比度校验（正文 ≥ 4.8:1）。");
  out.push("   ========================================================================== */");
  out.push("");
  out.push(`/* 默认主题：${def.name}（${def.id}） */`);
  out.push(`:root {\n${body(def)}\n}`);
  for (const t of order) {
    if (t.id === def.id) continue;
    out.push("");
    out.push(`/* ${t.name}（${t.id}） */`);
    out.push(`html[data-theme="${t.id}"] {\n${body(t)}\n}`);
  }

  out.push("");
  out.push("/* 打印：一律用白底黑字，不打印天空 */");
  out.push("@media print {");
  out.push("  html,");
  out.push("  html[data-theme] {");
  out.push("    color-scheme: light;");
  for (const [k, v] of Object.entries({
    "--paper": "#ffffff",
    "--paper-raised": "#ffffff",
    "--paper-sunken": "#ffffff",
    "--ink": "#000000",
    "--ink-2": "#333333",
    "--ink-3": "#555555",
    "--line": "#999999",
    "--line-strong": "#999999",
    "--line-control": "#666666",
    "--accent": "#000000",
    "--accent-ink": "#000000",
    "--accent-wash": "transparent",
    "--cool": "#333333",
    "--cool-wash": "transparent",
    "--ok": "#000000",
    "--on-ink": "#ffffff",
    "--sky-1": "#ffffff",
    "--sky-2": "#ffffff",
    "--sky-3": "#ffffff",
    "--sky-4": "#ffffff",
    "--hero-ink": "#000000",
    "--hero-ink-2": "#333333",
    "--hero-ink-3": "#555555",
    "--hero-on-ink": "#ffffff",
    "--hero-line": "#999999",
    "--hero-line-strong": "#999999",
    "--hero-line-control": "#666666",
    "--hero-scrim": "transparent",
    "--hero-grid": "transparent",
    "--hero-grid-lit": "transparent",
    "--grid-line": "transparent",
    "--grid-lit": "transparent",
    "--aura-1": "transparent",
    "--aura-2": "transparent",
    "--spot-glow": "transparent",
    "--glare": "transparent"
  })) {
    out.push(`    ${k}: ${v};`);
  }
  out.push("  }");
  out.push("}");

  return out.join("\n") + "\n";
}
