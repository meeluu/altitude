/* ==========================================================================
   站点交互脚本（渐进增强，无依赖）
   原则：内容在 HTML 里，JS 只做增强。任何一处失败都不应影响阅读与导航。
   经典脚本（非 ES module），保证 file:// 双击打开也能运行。
   ========================================================================== */
(function () {
  "use strict";

  var doc = document;
  var root = doc.documentElement;
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  /* ---------- 工具 ---------- */
  function ready(fn) {
    if (doc.readyState === "loading") {
      doc.addEventListener("DOMContentLoaded", fn, { once: true });
    } else {
      fn();
    }
  }

  /* ---------- 1. 配色切换（十片天空） ---------- */
  var THEME_KEY = "site-theme";

  function applyTheme(id, persist) {
    if (!id) return;
    root.setAttribute("data-theme", id);
    if (persist) {
      try {
        localStorage.setItem(THEME_KEY, id);
      } catch (e) {
        /* 隐私模式下写入失败可忽略 */
      }
    }

    /* 同步读数：面板选中态、首屏高度读数、浏览器 UI 颜色 */
    var option = doc.querySelector('[data-sky-option="' + id + '"]');
    doc.querySelectorAll("[data-sky-option]").forEach(function (btn) {
      btn.setAttribute("aria-pressed", String(btn === option));
    });

    if (option) {
      var meta = option.querySelector(".sky-option__meta");
      var name = option.querySelector(".sky-option__name");
      var index = doc.querySelector("[data-sky-index]");
      var altitude = doc.querySelector("[data-sky-altitude]");
      var skyName = doc.querySelector("[data-sky-name]");

      if (meta && index && altitude) {
        var parts = meta.textContent.split("·").map(function (t) {
          return t.trim();
        });
        index.textContent = parts[0] || "";
        altitude.textContent = parts[1] || "";
      }
      if (name && skyName) {
        skyName.textContent = (name.firstChild || name).textContent.trim();
      }
    }

    var paper = window.getComputedStyle(root).getPropertyValue("--paper").trim();
    var metaTheme = doc.querySelector('meta[name="theme-color"]');
    if (paper && metaTheme) metaTheme.setAttribute("content", paper);
  }

  function initSkyPicker() {
    var dialog = doc.getElementById("sky-dialog");
    if (!dialog) return;

    var openers = doc.querySelectorAll("[data-sky-open]");
    if (typeof dialog.showModal !== "function") {
      /* 极老浏览器没有 dialog：直接隐藏入口，页面配色保持默认 */
      openers.forEach(function (btn) {
        btn.hidden = true;
      });
      return;
    }

    openers.forEach(function (btn) {
      btn.addEventListener("click", function () {
        dialog.showModal();
      });
    });

    dialog.querySelectorAll("[data-sky-close]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        dialog.close();
      });
    });

    /* 点击遮罩区域关闭 */
    dialog.addEventListener("click", function (e) {
      if (e.target === dialog) dialog.close();
    });

    dialog.querySelectorAll("[data-sky-option]").forEach(function (option) {
      option.addEventListener("click", function () {
        applyTheme(option.getAttribute("data-sky-option"), true);
        dialog.close();
      });
    });

    /* 页面加载时把读数同步成当前主题（可能是 ?theme= 预览或上次的选择） */
    applyTheme(root.getAttribute("data-theme"), false);
  }

  /* ---------- 3. 页头状态与阅读进度 ---------- */
  function initScrollChrome() {
    var header = doc.querySelector(".site-header");
    var progress = doc.querySelector(".progress");
    var ticking = false;

    function update() {
      var y = window.scrollY || window.pageYOffset;
      if (header) {
        if (y > 8) header.setAttribute("data-scrolled", "");
        else header.removeAttribute("data-scrolled");
      }
      if (progress) {
        var max = doc.documentElement.scrollHeight - window.innerHeight;
        var ratio = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
        progress.style.setProperty("--progress", ratio.toFixed(4));
      }
      ticking = false;
    }

    window.addEventListener(
      "scroll",
      function () {
        if (!ticking) {
          ticking = true;
          window.requestAnimationFrame(update);
        }
      },
      { passive: true }
    );

    update();
  }

  /* ---------- 4. 滚动出现 ---------- */
  function initReveal() {
    var items = doc.querySelectorAll("[data-reveal]");
    if (!items.length) return;

    if (reduceMotion.matches || !("IntersectionObserver" in window)) {
      items.forEach(function (el) {
        el.classList.add("is-revealed");
      });
      return;
    }

    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-revealed");
            io.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "0px 0px -10% 0px", threshold: 0.08 }
    );

    items.forEach(function (el) {
      io.observe(el);
    });
  }

  /* ---------- 5. 首屏轻量视差（仅 transform，hero 可见时才计算） ---------- */
  function initParallax() {
    var hero = doc.querySelector(".hero");
    var bg = doc.querySelector(".hero__bg");
    if (!hero || !bg || !("IntersectionObserver" in window)) return;

    var visible = true;
    var ticking = false;

    function update() {
      var y = window.scrollY || window.pageYOffset;
      /* 只在首屏范围内生效，位移上限 120px，避免内容被带离 */
      var shift = Math.max(0, Math.min(120, y * 0.18));
      bg.style.setProperty("--parallax", shift.toFixed(2));
      ticking = false;
    }

    var io = new IntersectionObserver(
      function (entries) {
        visible = entries[0].isIntersecting;
        if (visible) update();
      },
      { threshold: 0 }
    );
    io.observe(hero);

    window.addEventListener(
      "scroll",
      function () {
        if (!visible || reduceMotion.matches || ticking) return;
        ticking = true;
        window.requestAnimationFrame(update);
      },
      { passive: true }
    );

    update();
  }

  /* ---------- 6. 移动端抽屉 ---------- */
  function initDrawer() {
    var drawer = doc.getElementById("site-drawer");
    var opener = doc.querySelector("[data-drawer-open]");
    if (!drawer || !opener) return;

    if (typeof drawer.showModal !== "function") {
      /* 极老浏览器：退化为页内锚点导航 */
      opener.hidden = true;
      return;
    }

    opener.addEventListener("click", function () {
      drawer.showModal();
    });

    drawer.querySelectorAll("[data-drawer-close]").forEach(function (el) {
      el.addEventListener("click", function () {
        drawer.close();
      });
    });

    /* 点击抽屉内的锚点后自动关闭 */
    drawer.querySelectorAll("a[href]").forEach(function (link) {
      link.addEventListener("click", function () {
        drawer.close();
      });
    });

    /* 点击遮罩区域关闭 */
    drawer.addEventListener("click", function (e) {
      if (e.target === drawer) drawer.close();
    });

    /* 视口变宽后自动收起，避免残留 */
    window.matchMedia("(min-width: 768px)").addEventListener("change", function (e) {
      if (e.matches && drawer.open) drawer.close();
    });
  }

  /* ---------- 7. 分类筛选（项目 / 笔记共用） ---------- */
  function initFilter(scope) {
    if (!scope) return;
    var buttons = Array.prototype.slice.call(scope.querySelectorAll("[data-filter]"));
    var items = Array.prototype.slice.call(scope.querySelectorAll("[data-filter-item]"));
    var status = scope.querySelector("[data-filter-status]");
    var empty = scope.querySelector("[data-filter-empty]");
    if (!buttons.length || !items.length) return;

    function apply(tag) {
      var shown = 0;

      items.forEach(function (item) {
        var tags = (item.getAttribute("data-filter-item") || "").split(/\s+/);
        var match = tag === "all" || tags.indexOf(tag) !== -1;
        item.hidden = !match;
        if (match) shown++;
      });

      buttons.forEach(function (btn) {
        btn.setAttribute(
          "aria-pressed",
          String(btn.getAttribute("data-filter") === tag)
        );
      });

      if (status) {
        status.textContent = "显示 " + shown + " / " + items.length + " 项";
      }
      if (empty) empty.hidden = shown > 0;
    }

    buttons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        apply(btn.getAttribute("data-filter"));
      });
    });

    /* 支持 ?tag=xxx 直接进入某个分类 */
    var wanted = new URLSearchParams(window.location.search).get("tag");
    var exists = buttons.some(function (b) {
      return b.getAttribute("data-filter") === wanted;
    });
    apply(wanted && exists ? wanted : "all");
  }

  /* ---------- 8. 复制邮箱 ---------- */
  function initCopy() {
    var btn = doc.querySelector("[data-copy]");
    var feedback = doc.querySelector("[data-copy-feedback]");
    if (!btn) return;

    var text = btn.getAttribute("data-copy");
    if (!text) return;

    function announce(message) {
      if (feedback) feedback.textContent = message;
      btn.setAttribute("data-state", "done");
      window.setTimeout(function () {
        if (feedback) feedback.textContent = "";
        btn.removeAttribute("data-state");
      }, 2600);
    }

    function fallback() {
      var ta = doc.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      doc.body.appendChild(ta);
      ta.select();
      var ok = false;
      try {
        ok = doc.execCommand("copy");
      } catch (e) {
        ok = false;
      }
      doc.body.removeChild(ta);
      announce(ok ? "已复制 " + text : "复制失败，请手动选择邮箱地址");
    }

    btn.addEventListener("click", function () {
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(
          function () {
            announce("已复制 " + text);
          },
          fallback
        );
      } else {
        fallback();
      }
    });
  }

  /* ---------- 9. 鼠标反馈（仅在有鼠标的设备、且未开启减少动效时启用） ---------- */
  function initSpotlight() {
    var hero = doc.querySelector(".hero");
    var grid = doc.querySelector(".hero__grid");
    var spot = doc.querySelector(".hero__spot");
    if (!hero || !grid || !spot) return;

    var RADIUS = 260;
    var last = null;
    var ticking = false;

    function apply() {
      ticking = false;
      if (!last) return;
      var g = grid.getBoundingClientRect();
      var x = last.x - g.left - RADIUS;
      var y = last.y - g.top - RADIUS;
      /* 位移用 transform（合成层），再用 background-position 抵消位移，让网格线与页面网格对齐 */
      spot.style.transform =
        "translate3d(" + x.toFixed(1) + "px," + y.toFixed(1) + "px,0)";
      spot.style.backgroundPosition = (-x).toFixed(1) + "px " + (-y).toFixed(1) + "px";
    }

    hero.addEventListener(
      "pointermove",
      function (e) {
        last = { x: e.clientX, y: e.clientY };
        spot.classList.add("is-on");
        if (!ticking) {
          ticking = true;
          window.requestAnimationFrame(apply);
        }
      },
      { passive: true }
    );

    hero.addEventListener("pointerleave", function () {
      spot.classList.remove("is-on");
    });
  }

  function initTilt() {
    var MAX = 4; /* 最大倾斜角度（度），保持克制 */
    var els = doc.querySelectorAll(".card, .entry");
    if (!els.length) return;

    els.forEach(function (el) {
      var glare = doc.createElement("span");
      glare.className = "glare";
      glare.setAttribute("aria-hidden", "true");
      el.appendChild(glare);

      el.addEventListener(
        "pointermove",
        function (e) {
          var r = el.getBoundingClientRect();
          if (!r.width || !r.height) return;
          var px = (e.clientX - r.left) / r.width;
          var py = (e.clientY - r.top) / r.height;
          el.style.setProperty("--ry", ((px - 0.5) * 2 * MAX).toFixed(2) + "deg");
          el.style.setProperty("--rx", ((0.5 - py) * 2 * MAX).toFixed(2) + "deg");
          el.style.setProperty("--gx", (px * 100).toFixed(1) + "%");
          el.style.setProperty("--gy", (py * 100).toFixed(1) + "%");
          el.classList.add("is-tilting");
        },
        { passive: true }
      );

      el.addEventListener("pointerleave", function () {
        el.style.setProperty("--rx", "0deg");
        el.style.setProperty("--ry", "0deg");
        el.classList.remove("is-tilting");
      });
    });
  }

  function initMagnetic() {
    doc.querySelectorAll(".btn").forEach(function (btn) {
      btn.addEventListener(
        "pointermove",
        function (e) {
          var r = btn.getBoundingClientRect();
          var dx = e.clientX - (r.left + r.width / 2);
          var dy = e.clientY - (r.top + r.height / 2);
          btn.style.setProperty("--mx", (dx * 0.18).toFixed(1) + "px");
          btn.style.setProperty("--my", (dy * 0.3).toFixed(1) + "px");
        },
        { passive: true }
      );

      btn.addEventListener("pointerleave", function () {
        btn.style.setProperty("--mx", "0px");
        btn.style.setProperty("--my", "0px");
      });
    });
  }

  function initPointerFx() {
    var fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    if (!fine.matches || reduceMotion.matches) return;
    initSpotlight();
    initTilt();
    initMagnetic();
  }

  /* ---------- 启动 ---------- */
  ready(function () {
    /* 取消 <head> 里的兜底定时器（说明本脚本已正常接管） */
    if (window.__revealFallback) {
      window.clearTimeout(window.__revealFallback);
      window.__revealFallback = null;
    }
    root.classList.add("js");
    initSkyPicker();
    initScrollChrome();
    initReveal();
    initParallax();
    initDrawer();
    initFilter(doc.querySelector("[data-filter-scope='projects']"));
    initFilter(doc.querySelector("[data-filter-scope='notes']"));
    initCopy();
    initPointerFx();
  });
})();
