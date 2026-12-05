/* ==========================================================================
   色彩计算：sRGB ↔ OKLab 插值、WCAG 对比度、CSS 渐变取样
   零依赖。构建时用它把「4 个渐变节点」推导成整套设计令牌，并逐项校验对比度。
   ========================================================================== */

export function hexToRgb(hex) {
  const h = String(hex).replace("#", "").trim();
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) throw new Error(`不是合法的十六进制色值：${hex}`);
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex([r, g, b]) {
  return (
    "#" +
    [r, g, b]
      .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0"))
      .join("")
  );
}

const srgbToLinear = (c) => {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
};

const linearToSrgb = (v) => {
  const c = v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
  return Math.max(0, Math.min(255, Math.round(c * 255)));
};

export function rgbToOklab([r, g, b]) {
  const R = srgbToLinear(r);
  const G = srgbToLinear(g);
  const B = srgbToLinear(b);
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  ];
}

export function oklabToRgb([L, a, b]) {
  const l = Math.pow(L + 0.3963377774 * a + 0.2158037573 * b, 3);
  const m = Math.pow(L - 0.1055613458 * a - 0.0638541728 * b, 3);
  const s = Math.pow(L - 0.0894841775 * a - 1.291485548 * b, 3);
  return [
    linearToSrgb(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    linearToSrgb(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    linearToSrgb(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)
  ];
}

/** 在 OKLab 里插值（感知均匀，用来推导令牌） */
export function mix(a, b, t) {
  const A = rgbToOklab(hexToRgb(a));
  const B = rgbToOklab(hexToRgb(b));
  return rgbToHex(
    oklabToRgb([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t])
  );
}

/** 在 sRGB 里插值（与浏览器渲染渐变、叠加半透明层一致） */
export function mixSrgb(a, b, t) {
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  return rgbToHex([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t]);
}

/** WCAG 相对亮度 */
export function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map(srgbToLinear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 对比度（1 ~ 21） */
export function contrast(a, b) {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

export function rgba(hex, alpha) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** 在 OKLab 里调整明度与彩度：lightShift ∈ [-1,1]（负数变暗），chromaScale 放大/缩小彩度 */
export function shape(hex, lightShift = 0, chromaScale = 1) {
  const [L, a, b] = rgbToOklab(hexToRgb(hex));
  const nextL = lightShift >= 0 ? L + (1 - L) * lightShift : L * (1 + lightShift);
  return rgbToHex(
    oklabToRgb([Math.min(1, Math.max(0, nextL)), a * chromaScale, b * chromaScale])
  );
}

/** 在 OKLab 里旋转色相（度） */
export function rotateHue(hex, deg) {
  const [L, a, b] = rgbToOklab(hexToRgb(hex));
  const rad = (deg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return rgbToHex(oklabToRgb([L, a * cos - b * sin, a * sin + b * cos]));
}

export function chroma(hex) {
  const [, a, b] = rgbToOklab(hexToRgb(hex));
  return Math.hypot(a, b);
}

export function hue(hex) {
  const [, a, b] = rgbToOklab(hexToRgb(hex));
  return (Math.atan2(b, a) * 180) / Math.PI;
}

export function hueDistance(h1, h2) {
  const d = Math.abs(h1 - h2) % 360;
  return d > 180 ? 360 - d : d;
}

/**
 * CSS `linear-gradient(angle, stops...)` 在盒子内某点的颜色。
 * angle 遵循 CSS 约定：0deg 朝上、90deg 朝右、180deg 朝下。
 */
export function gradientAt(stops, positions, angleDeg, w, h, x, y) {
  const rad = (angleDeg * Math.PI) / 180;
  const dx = Math.sin(rad);
  const dy = -Math.cos(rad);
  const len = Math.abs(w * Math.sin(rad)) + Math.abs(h * Math.cos(rad));
  const t = Math.min(1, Math.max(0, 0.5 + ((x - w / 2) * dx + (y - h / 2) * dy) / len));
  let i = 0;
  while (i < positions.length - 2 && t > positions[i + 1]) i++;
  const span = positions[i + 1] - positions[i];
  const local = span === 0 ? 0 : (t - positions[i]) / span;
  return mixSrgb(stops[i], stops[i + 1], Math.min(1, Math.max(0, local)));
}
