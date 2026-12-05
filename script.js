/* ============================================================
   十页 · 日常诗集 —— 纯 vanilla，无依赖
   移动端菜单 / 滚动入场 / 日夜切换 / 阅读进度 / 诗数统计
   ============================================================ */

(function () {
  "use strict";

  var root = document.documentElement;
  var prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- 移动端菜单 ---------- */
  var toggle = document.getElementById("navToggle");
  var menu = document.getElementById("navMenu");

  if (toggle && menu) {
    var mq = window.matchMedia("(max-width: 720px)");

    // 只有窄屏收起时才真正禁用（inert）；宽屏下这个菜单就是普通导航
    function apply(open) {
      var mobile = mq.matches;
      var expanded = mobile && open;
      menu.classList.toggle("open", expanded);
      menu.inert = mobile && !expanded;
      toggle.setAttribute("aria-expanded", expanded ? "true" : "false");
      toggle.setAttribute("aria-label", expanded ? "关闭菜单" : "打开菜单");
    }

    apply(false);

    toggle.addEventListener("click", function () {
      apply(!menu.classList.contains("open"));
    });

    // Esc 收起并把焦点还给按钮
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && menu.classList.contains("open")) {
        apply(false);
        toggle.focus();
      }
    });

    // 点导航项后自动收起
    menu.addEventListener("click", function (e) {
      if (e.target.closest("a")) apply(false);
    });

    // 视口跨过断点时复位，避免宽屏残留 inert
    var onMQ = function () { apply(false); };
    if (mq.addEventListener) mq.addEventListener("change", onMQ);
    else if (mq.addListener) mq.addListener(onMQ);
  }

  /* ---------- 日夜切换 ----------
     默认跟系统走；点过一次就记住，下次直接照办。
     主题在 <head> 里的内联脚本先定好，这里只管切换。 */
  var themeBtn = document.getElementById("themeToggle");
  var themeMeta = document.getElementById("themeColor");
  var systemDark = window.matchMedia("(prefers-color-scheme: dark)");

  function paintTheme(theme) {
    root.setAttribute("data-theme", theme);
    if (themeBtn) themeBtn.setAttribute("aria-pressed", theme === "dark" ? "true" : "false");
    if (themeBtn) themeBtn.setAttribute("aria-label", theme === "dark" ? "日间模式" : "夜间模式");
    if (themeMeta) themeMeta.setAttribute("content", theme === "dark" ? "#171613" : "#f6f1e6");
  }

  function currentTheme() {
    return root.getAttribute("data-theme") === "dark" ? "dark" : "light";
  }

  paintTheme(currentTheme());

  if (themeBtn) {
    themeBtn.addEventListener("click", function () {
      var next = currentTheme() === "dark" ? "light" : "dark";
      paintTheme(next);
      try { localStorage.setItem("shiye-theme", next); } catch (e) {}
    });
  }

  // 没手动选过，就跟着系统变（比如到点自动切夜间）
  var onScheme = function () {
    var saved = null;
    try { saved = localStorage.getItem("shiye-theme"); } catch (e) {}
    if (!saved) paintTheme(systemDark.matches ? "dark" : "light");
  };
  if (systemDark.addEventListener) systemDark.addEventListener("change", onScheme);
  else if (systemDark.addListener) systemDark.addListener(onScheme);

  /* ---------- 滚动入场（.reveal → .in） ---------- */
  var reveals = document.querySelectorAll(".reveal");

  if ("IntersectionObserver" in window && !prefersReduced) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });

    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add("in"); });
  }

  /* ---------- 悬浮回到目录 + 顶栏状态 + 阅读进度 ---------- */
  var backToWork = document.getElementById("backToWork");
  var workSection = document.getElementById("work");
  var header = document.getElementById("siteHeader");
  var ticking = false;

  if (backToWork && workSection) {
    backToWork.hidden = false;   // 样式已生效，可以露面了
  }

  function onScroll() {
    var y = window.scrollY || window.pageYOffset;
    var doc = document.documentElement;
    var max = doc.scrollHeight - window.innerHeight;
    var read = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;

    doc.style.setProperty("--read", read.toFixed(4));

    if (header) header.classList.toggle("is-stuck", y > 8);

    if (backToWork && workSection) {
      var start = workSection.offsetTop - 200;
      backToWork.classList.toggle("is-on", y > start);
    }

    ticking = false;
  }

  window.addEventListener("scroll", function () {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(onScroll);
    }
  }, { passive: true });

  window.addEventListener("resize", onScroll, { passive: true });
  onScroll();

  /* ---------- 诗数：首页标题与页脚自动数，加了诗不用改 ---------- */
  var poemTotal = document.querySelectorAll(".poem-entry").length;
  if (poemTotal) {
    document.querySelectorAll("[data-poem-count]").forEach(function (el) {
      el.textContent = String(poemTotal);
    });
  }
})();
