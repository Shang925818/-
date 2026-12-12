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

  /* ---------- 干支纪年：按当年自动算，跨年不用改 ---------- */
  var GAN = "甲乙丙丁戊己庚辛壬癸";
  var ZHI = "子丑寅卯辰巳午未申酉戌亥";
  var gan = document.querySelectorAll("[data-ganzhi]");
  var years = document.querySelectorAll("[data-year]");
  if (gan.length || years.length) {
    var now = new Date().getFullYear();
    var idx = ((now - 4) % 60 + 60) % 60;
    var gz = GAN.charAt(idx % 10) + ZHI.charAt(idx % 12);
    gan.forEach(function (el) { el.textContent = gz; });
    years.forEach(function (el) { el.textContent = String(now); });
  }

  /* ---------- 农历与节气 ---------- */
  /* 节气：21 世纪通用公式 day = floor(Y*0.2422 + C) - floor(Y/4)，Y 为年份后两位 */
  var TERMS = [
    ["小寒", 1, 5.4055], ["大寒", 1, 20.12], ["立春", 2, 3.87], ["雨水", 2, 18.73],
    ["惊蛰", 3, 5.63],  ["春分", 3, 20.646], ["清明", 4, 4.81], ["谷雨", 4, 20.1],
    ["立夏", 5, 5.52],  ["小满", 5, 21.04], ["芒种", 6, 5.678], ["夏至", 6, 21.37],
    ["小暑", 7, 7.108], ["大暑", 7, 22.83], ["立秋", 8, 7.5],  ["处暑", 8, 23.13],
    ["白露", 9, 7.646], ["秋分", 9, 23.042], ["寒露", 10, 8.318], ["霜降", 10, 23.438],
    ["立冬", 11, 7.438], ["小雪", 11, 22.36], ["大雪", 12, 7.18], ["冬至", 12, 21.94]
  ];

  function termDate(year, term) {
    var y = year % 100;
    var day = Math.floor(y * 0.2422 + term[2]) - Math.floor(y / 4);
    return new Date(year, term[1] - 1, day);
  }

  function currentTerm(now) {
    var list = [];
    [now.getFullYear() - 1, now.getFullYear()].forEach(function (y) {
      TERMS.forEach(function (t) { list.push([t[0], termDate(y, t)]); });
    });
    var picked = list[0];
    list.forEach(function (item) { if (item[1] <= now) picked = item; });
    return picked[0];
  }

  /* 农历日：初一到三十 */
  function lunarDay(n) {
    var DIGIT = ["十", "一", "二", "三", "四", "五", "六", "七", "八", "九"];
    if (n === 10) return "初十";
    if (n === 20) return "二十";
    if (n === 30) return "三十";
    if (n < 10) return "初" + DIGIT[n];
    if (n < 20) return "十" + DIGIT[n - 10];
    return "廿" + DIGIT[n - 20];
  }

  var lunarEls = document.querySelectorAll("[data-lunar]");
  var termEls = document.querySelectorAll("[data-term]");
  if (lunarEls.length || termEls.length) {
    var today = new Date();
    if (lunarEls.length) {
      var text = "";
      try {
        var parts = new Intl.DateTimeFormat("zh-CN-u-ca-chinese", {
          month: "long", day: "numeric"
        }).formatToParts(today);
        var m = "", d = "";
        parts.forEach(function (p) {
          if (p.type === "month") m = p.value;
          if (p.type === "day") d = p.value;
        });
        if (m && d) text = m + lunarDay(Number(d));
      } catch (e) { text = ""; }
      if (text) lunarEls.forEach(function (el) { el.textContent = text; });
    }
    if (termEls.length) {
      var t = currentTerm(today);
      termEls.forEach(function (el) { el.textContent = t; });
    }
  }

  /* 时辰：按十二时辰的古称，两个钟点一档 */
  var SHICHEN = [
    "夜半", "鸡鸣", "破晓", "日出", "食时", "隅中",
    "日中", "日昳", "晡时", "悬车", "黄昏", "人定"
  ];
  var hourEls = document.querySelectorAll("[data-hour]");
  if (hourEls.length) {
    var hour = new Date().getHours();
    var idx = Math.floor(((hour + 1) % 24) / 2);   // 子时从 23 点起
    var word = SHICHEN[idx];
    hourEls.forEach(function (el) { el.textContent = word; });
  }

  /* ---------- 诗数：首页标题与页脚自动数，加了诗不用改 ---------- */
  var poemTotal = document.querySelectorAll(".poem-entry").length;
  if (poemTotal) {
    document.querySelectorAll("[data-poem-count]").forEach(function (el) {
      el.textContent = String(poemTotal);
    });
  }
})();

/* ============================================================
   寻诗 / 题诗 —— 从新版「自留地」搬来的两件事
   体裁筛选、关键词搜索、本地草稿（localStorage）
   ============================================================ */
(function () {
  "use strict";

  var list = document.querySelector(".poems__list");
  if (!list) return;

  var toc = document.querySelector(".poems__toc");
  var search = document.getElementById("poemSearch");
  var found = document.getElementById("poemsFound");
  var none = document.querySelector(".poems__none");
  var workCount = document.getElementById("workCount");
  var compose = document.getElementById("compose");
  var form = document.getElementById("composeForm");
  var exportBtn = document.getElementById("exportDrafts");
  var hint = compose ? compose.querySelector(".compose__hint") : null;

  var KEY = "shiye-drafts";
  var drafts = [];
  var entries = [];
  var publicTotal = 0;
  var state = { genre: "全部", q: "" };
  var lastOpener = null;

  /* ---------- 存取 ---------- */
  function readDrafts() {
    try {
      var raw = localStorage.getItem(KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) { return []; }
  }
  function saveDrafts() {
    try { localStorage.setItem(KEY, JSON.stringify(drafts)); } catch (e) {}
  }
  function todayISO() {
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, "0");
    var day = String(d.getDate()).padStart(2, "0");
    return d.getFullYear() + "-" + m + "-" + day;
  }

  /* ---------- 索引 ---------- */
  function genreOf(el) {
    var meta = el.querySelector(".poem-entry__meta");
    if (!meta) return "";
    return (meta.textContent.split("·")[0] || "").trim();
  }

  function buildEntries() {
    entries = [];
    publicTotal = 0;
    Array.prototype.forEach.call(list.querySelectorAll(".poem-entry"), function (el) {
      var titleEl = el.querySelector(".poem-entry__title a");
      var bodyEl = el.querySelector(".poem-entry__body");
      entries.push({
        el: el,
        title: titleEl ? titleEl.textContent.trim() : "",
        text: bodyEl ? bodyEl.textContent : "",
        genre: genreOf(el),
        draft: el.classList.contains("poem-entry--draft")
      });
      if (!el.classList.contains("poem-entry--draft")) publicTotal++;
    });
    if (workCount && !state.q && state.genre === "全部") {
      workCount.textContent = String(publicTotal);
    }
  }

  /* ---------- 草稿渲染 ---------- */
  function draftArticle(d) {
    var art = document.createElement("article");
    art.className = "poem-entry poem-entry--draft in";
    art.id = "draft-" + d.id;

    var h = document.createElement("h3");
    h.className = "poem-entry__title";
    var tag = document.createElement("span");
    tag.className = "draft-tag";
    tag.textContent = "本地";
    var a = document.createElement("a");
    a.href = "#draft-" + d.id;
    a.textContent = d.title;
    h.appendChild(tag);
    h.appendChild(a);

    var p = document.createElement("p");
    p.className = "poem-entry__body";
    String(d.body || "").split(/\r?\n/).forEach(function (line) {
      line = line.trim();
      if (!line) return;
      var sp = document.createElement("span");
      sp.className = "line";
      sp.textContent = line;
      p.appendChild(sp);
    });

    var meta = document.createElement("p");
    meta.className = "poem-entry__meta";
    meta.textContent = (d.genre || "七言") + " · 本地 · " + String(d.date || "").replace(/-/g, ".");
    var del = document.createElement("button");
    del.type = "button";
    del.className = "draft-del";
    del.textContent = "删除";
    del.setAttribute("data-del", d.id);
    meta.appendChild(del);

    art.appendChild(h);
    art.appendChild(p);
    art.appendChild(meta);

    if (d.note) {
      var note = document.createElement("p");
      note.className = "draft-note";
      note.textContent = "—— " + d.note;
      art.appendChild(note);
    }
    return art;
  }

  function renderDrafts() {
    Array.prototype.forEach.call(list.querySelectorAll(".poem-entry--draft"), function (el) { el.remove(); });
    if (drafts.length) {
      var frag = document.createDocumentFragment();
      drafts.forEach(function (d) { frag.appendChild(draftArticle(d)); });
      list.insertBefore(frag, list.firstElementChild);
    }
    buildEntries();
    applyFilter();
  }

  /* ---------- 筛选 ---------- */
  function applyFilter() {
    var q = state.q.trim().toLowerCase();
    var on = q !== "" || state.genre !== "全部";
    var shown = 0;

    entries.forEach(function (it) {
      var okGenre = state.genre === "全部" || it.genre === state.genre;
      var okText = !q || (it.title + " " + it.text).toLowerCase().indexOf(q) > -1;
      var ok = okGenre && okText;
      it.el.hidden = !ok;
      if (ok) shown++;
    });

    document.body.classList.toggle("is-filtering", on);
    if (toc) toc.hidden = on;
    if (none) none.hidden = !(on && shown === 0);
    if (found) {
      found.hidden = !on;
      found.textContent = on ? "找到 " + shown + " 首" : "";
    }
    if (workCount && !on) workCount.textContent = String(publicTotal);
  }

  if (search) {
    var timer = null;
    search.addEventListener("input", function () {
      clearTimeout(timer);
      timer = setTimeout(function () {
        state.q = search.value;
        applyFilter();
      }, 120);
    });
  }

  Array.prototype.forEach.call(document.querySelectorAll(".genre"), function (btn) {
    btn.addEventListener("click", function () {
      Array.prototype.forEach.call(document.querySelectorAll(".genre"), function (b) {
        b.classList.toggle("is-on", b === btn);
      });
      state.genre = btn.getAttribute("data-genre") || "全部";
      applyFilter();
    });
  });

  /* ---------- 删草稿 ---------- */
  list.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-del]");
    if (!btn) return;
    if (!confirm("删掉这首本地草稿？删了就找不回来了。")) return;
    var id = btn.getAttribute("data-del");
    drafts = drafts.filter(function (d) { return d.id !== id; });
    saveDrafts();
    renderDrafts();
  });

  /* ---------- 题诗弹窗 ---------- */
  function openCompose(opener) {
    if (!compose) return;
    lastOpener = opener || null;
    compose.hidden = false;
    document.body.classList.add("is-locked");
    if (form && form.elements.date && !form.elements.date.value) {
      form.elements.date.value = todayISO();
    }
    window.setTimeout(function () {
      if (form && form.elements.title) form.elements.title.focus();
    }, 30);
  }

  function closeCompose() {
    if (!compose) return;
    compose.hidden = true;
    document.body.classList.remove("is-locked");
    if (lastOpener && lastOpener.focus) lastOpener.focus();
  }

  Array.prototype.forEach.call(document.querySelectorAll("[data-open-compose]"), function (btn) {
    btn.addEventListener("click", function () {
      var navToggle = document.getElementById("navToggle");
      if (navToggle && navToggle.getAttribute("aria-expanded") === "true") navToggle.click();
      openCompose(btn);
    });
  });

  Array.prototype.forEach.call(document.querySelectorAll("[data-close-compose]"), function (el) {
    el.addEventListener("click", closeCompose);
  });

  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    if (compose && !compose.hidden) { closeCompose(); return; }
    if (search && document.activeElement === search && search.value) {
      search.value = "";
      state.q = "";
      applyFilter();
    }
  });

  if (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var data = new FormData(form);
      var title = String(data.get("title") || "").trim();
      var body = String(data.get("body") || "").trim();
      if (!title || !body) return;

      drafts.unshift({
        id: String(Date.now()),
        title: title,
        genre: String(data.get("genre") || "七言"),
        date: String(data.get("date") || todayISO()),
        body: body,
        note: String(data.get("note") || "").trim()
      });
      saveDrafts();

      var newId = drafts[0].id;
      form.reset();
      if (form.elements.date) form.elements.date.value = todayISO();
      closeCompose();
      renderDrafts();

      var el = document.getElementById("draft-" + newId);
      if (el) {
        window.setTimeout(function () {
          el.scrollIntoView({ behavior: prefersReduce() ? "auto" : "smooth", block: "center" });
        }, 80);
      }
    });
  }

  function prefersReduce() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  if (exportBtn) {
    exportBtn.addEventListener("click", function () {
      if (!drafts.length) {
        if (hint) hint.textContent = "还没有本地草稿，先收录一首吧。";
        return;
      }
      var blob = new Blob([JSON.stringify(drafts, null, 2)], { type: "application/json" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = "十页-本地草稿.json";
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
    });
  }

  /* ---------- 启动 ---------- */
  drafts = readDrafts();
  if (drafts.length) {
    renderDrafts();
  } else {
    buildEntries();
    applyFilter();
  }
})();
