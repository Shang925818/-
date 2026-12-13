/* ============================================================
   十页 · 日常诗集 —— 纯 vanilla，无依赖
   移动端菜单 / 滚动入场 / 日夜切换 / 阅读进度 / 诗数统计
   ============================================================ */

(function () {
  "use strict";

  /* 一次性链接预填 Token：打开 #t=xxx 后写入本机，并清掉地址栏 */
  (function bootstrapToken() {
    var m = /(?:^|[#&])t=([A-Za-z0-9_\-]+)/.exec(location.hash || "");
    if (!m) return;
    try {
      var cfg = JSON.parse(localStorage.getItem("shiye-publish") || "{}");
      cfg.token = m[1];
      if (!cfg.repo) cfg.repo = "Shang925818/-";
      if (!cfg.branch) cfg.branch = "main";
      localStorage.setItem("shiye-publish", JSON.stringify(cfg));
    } catch (e) {}
    try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {}
  })();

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

  function switchTheme(next) {
    paintTheme(next);
    try { localStorage.setItem("shiye-theme", next); } catch (e) {}
  }

  if (themeBtn) {
    themeBtn.addEventListener("click", function () {
      var next = currentTheme() === "dark" ? "light" : "dark";
      if (document.startViewTransition) {
        document.startViewTransition(function () { switchTheme(next); });
      } else {
        switchTheme(next);
      }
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
  var BASE_GENRES = ["五言", "七言", "词", "自度曲"];
  var genreSel = form ? form.elements.genre : null;
  var editingId = null;

  function chosenGenre() {
    if (!genreSel) return "七言";
    var v = (genreSel.value || "").trim();
    return v || "七言";
  }

  function setGenre(g) {
    if (genreSel) genreSel.value = g || "七言";
  }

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
    renderGenres();
  }

  var genresBox = document.querySelector(".poems__genres");

  function renderGenres() {
    if (!genresBox) return;
    var order = BASE_GENRES;
    var found = [];
    entries.forEach(function (it) {
      if (it.genre && found.indexOf(it.genre) === -1) found.push(it.genre);
    });
    found.sort(function (a, b) {
      var ia = order.indexOf(a), ib = order.indexOf(b);
      if (ia === -1 && ib === -1) return 0;
      if (ia === -1) return 1;
      if (ib === -1) return -1;
      return ia - ib;
    });

    var list = ["全部"].concat(found);
    if (list.indexOf(state.genre) === -1) state.genre = "全部";

    genresBox.textContent = "";
    list.forEach(function (g) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "genre" + (state.genre === g ? " is-on" : "");
      b.setAttribute("data-genre", g);
      b.textContent = g;
      genresBox.appendChild(b);
    });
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
    var edit = document.createElement("button");
    edit.type = "button";
    edit.className = "draft-pub";
    edit.textContent = "改";
    edit.setAttribute("data-edit", d.id);
    meta.appendChild(edit);

    var pub = document.createElement("button");
    pub.type = "button";
    pub.className = "draft-pub";
    pub.textContent = "发布";
    pub.setAttribute("data-publish", d.id);
    meta.appendChild(pub);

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

  if (genresBox) {
    genresBox.addEventListener("click", function (e) {
      var btn = e.target.closest(".genre");
      if (!btn) return;
      state.genre = btn.getAttribute("data-genre") || "全部";
      Array.prototype.forEach.call(genresBox.querySelectorAll(".genre"), function (b) {
        b.classList.toggle("is-on", b === btn);
      });
      applyFilter();
    });
  }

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

  /* ---------- 改一首本地草稿 ---------- */
  list.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-edit]");
    if (!btn || !form) return;
    var id = btn.getAttribute("data-edit");
    var d = null;
    drafts.forEach(function (x) { if (x.id === id) d = x; });
    if (!d) return;
    window.dispatchEvent(new CustomEvent("shiye:reset-compose"));
    editingId = id;
    form.elements.title.value = d.title;
    form.elements.date.value = d.date || "";
    form.elements.body.value = d.body;
    form.elements.note.value = d.note || "";
    setGenre(d.genre || "七言");
    var heading = document.getElementById("composeTitle");
    if (heading) heading.textContent = "改诗";
    openCompose(btn);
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
    editingId = null;
    var heading = document.getElementById("composeTitle");
    if (heading) heading.textContent = "题诗";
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
    var pub = document.getElementById("publish");
    if (pub && !pub.hidden) return;   // 发布层自己处理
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
      if (compose && compose.dataset.editpub) return;   // 改线上诗：只用发布层保存
      var data = new FormData(form);
      var title = String(data.get("title") || "").trim();
      var body = String(data.get("body") || "").trim();
      var genre = chosenGenre();
      if (!title || !body) return;

      var entry = {
        id: editingId || String(Date.now()),
        title: title,
        genre: genre,
        date: String(data.get("date") || todayISO()),
        body: body,
        note: String(data.get("note") || "").trim()
      };

      if (editingId) {
        var at = -1;
        drafts.forEach(function (d, i) { if (d.id === editingId) at = i; });
        if (at > -1) drafts[at] = entry; else drafts.unshift(entry);
      } else {
        drafts.unshift(entry);
      }
      saveDrafts();

      var newId = entry.id;
      editingId = null;
      var heading = document.getElementById("composeTitle");
      if (heading) heading.textContent = "题诗";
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
  window.addEventListener("shiye:drafts-changed", function () {
    drafts = readDrafts();
    renderDrafts();
  });

  drafts = readDrafts();
  if (drafts.length) {
    renderDrafts();
  } else {
    buildEntries();
    applyFilter();
  }
})();

/* ============================================================
   发布：把一首诗写进 GitHub 仓库的 index.html
   两条路：有 token 直接提交；没有就下载改好的 index.html 自己传
   ============================================================ */
(function () {
  "use strict";

  var modal = document.getElementById("publish");
  if (!modal) return;

  var form = document.getElementById("publishForm");
  var summary = document.getElementById("publishSummary");
  var repoEl = document.getElementById("pubRepo");
  var branchEl = document.getElementById("pubBranch");
  var tokenEl = document.getElementById("pubToken");
  var rememberEl = document.getElementById("pubRemember");
  var statusEl = document.getElementById("publishStatus");
  var goBtn = document.getElementById("publishGo");
  var dlBtn = document.getElementById("publishDownload");
  var compose = document.getElementById("compose");
  var CFG = "shiye-publish";
  var pending = null;
  var lastFocus = null;
  var editingPublished = null;
  var configOnly = false;

  /* ---------- 配置 ---------- */
  function loadCfg() {
    try { return JSON.parse(localStorage.getItem(CFG) || "{}"); } catch (e) { return {}; }
  }
  function saveCfg() {
    var cfg = {
      repo: repoEl.value.trim(),
      branch: branchEl.value.trim() || "main",
      token: rememberEl.checked ? tokenEl.value.trim() : ""
    };
    try { localStorage.setItem(CFG, JSON.stringify(cfg)); } catch (e) {}
    refreshManage();
  }
  function inferRepo() {
    var host = location.hostname;
    var parts = location.pathname.split("/").filter(Boolean);
    if (/\.github\.io$/.test(host)) return host.split(".")[0] + "/" + (parts[0] || "");
    return "Shang925818/-";
  }

  function setStatus(text, ok) {
    statusEl.textContent = text || "";
    statusEl.classList.toggle("is-ok", !!ok);
  }

  /* ---------- 打开 / 关闭 ---------- */
  function openConfig() {
    pending = null;
    configOnly = true;
    lastFocus = null;
    var title = document.getElementById("publishTitle");
    if (title) title.textContent = "发布设置";
    summary.textContent = "填一次仓库和 Token，之后改删线上诗都从这里走；Token 只存本机。";
    var cfg = loadCfg();
    repoEl.value = cfg.repo || inferRepo();
    branchEl.value = cfg.branch || "main";
    tokenEl.value = cfg.token || "";
    if (goBtn) goBtn.textContent = "保存";
    if (dlBtn) dlBtn.hidden = true;
    setStatus("");
    modal.hidden = false;
    document.body.classList.add("is-locked");
    window.setTimeout(function () { tokenEl.focus(); }, 30);
  }

  function openPublish(data, opener) {
    configOnly = false;
    pending = data;
    lastFocus = opener || null;
    var title = document.getElementById("publishTitle");
    if (title) title.textContent = "发布到网站";
    if (dlBtn) dlBtn.hidden = false;
    if (goBtn) goBtn.textContent = "发布";
    summary.textContent = "《" + data.title + "》 · " + (data.genre || "七言") +
      (data.mode === "edit" ? " · 将替换线上这首" : " · 将写进线上诗集");

    var cfg = loadCfg();
    repoEl.value = cfg.repo || inferRepo();
    branchEl.value = cfg.branch || "main";
    tokenEl.value = cfg.token || "";
    setStatus("");
    modal.hidden = false;
    document.body.classList.add("is-locked");

    window.setTimeout(function () {
      if (tokenEl.value) goBtn.focus();
      else tokenEl.focus();
    }, 30);
  }

  function closePublish() {
    modal.hidden = true;
    pending = null;
    configOnly = false;
    if (!compose || compose.hidden) document.body.classList.remove("is-locked");
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  Array.prototype.forEach.call(document.querySelectorAll("[data-close-publish]"), function (el) {
    el.addEventListener("click", closePublish);
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !modal.hidden) closePublish();
  });

  /* ---------- 入口 ---------- */
  var openBtn = document.getElementById("openPublish");
  if (openBtn) {
    openBtn.addEventListener("click", function () {
      var f = document.getElementById("composeForm");
      if (!f.reportValidity()) return;
      var data = new FormData(f);
      var genre = String((f.elements.genre && f.elements.genre.value || "").trim()) || "七言";
      openPublish({
        title: String(data.get("title") || "").trim(),
        genre: genre || "七言",
        body: String(data.get("body") || "").trim(),
        note: String(data.get("note") || "").trim(),
        mode: editingPublished ? "edit" : "publish",
        id: editingPublished || null,
        from: "compose"
      }, openBtn);
    });
  }

  document.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-publish]");
    if (!btn) return;
    var id = btn.getAttribute("data-publish");
    var drafts = [];
    try { drafts = JSON.parse(localStorage.getItem("shiye-drafts") || "[]"); } catch (err) { drafts = []; }
    var d = drafts.filter(function (x) { return x.id === id; })[0];
    if (!d) return;
    openPublish({
      title: d.title,
      genre: d.genre,
      body: d.body,
      note: d.note,
      draftId: d.id,
      from: "draft"
    }, btn);
  });

  /* ---------- 生成 HTML ---------- */
  function esc(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  var CN = ["二", "三", "四", "五", "六", "七", "八", "九", "十"];

  function uniqueId(html, title) {
    var base = String(title || "无题").replace(/[\s#?]+/g, "-").replace(/[^\w\u4e00-\u9fa5-]/g, "");
    if (!base) base = "无题";
    if (html.indexOf('id="' + base + '"') === -1) return base;
    for (var i = 0; i < CN.length; i++) {
      if (html.indexOf('id="' + base + "-" + CN[i] + '"') === -1) return base + "-" + CN[i];
    }
    return base + "-" + Date.now();
  }

  function articleHTML(id, d) {
    var lines = String(d.body || "").split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
    var inner = lines.map(function (l) {
      return '            <span class="line">' + esc(l) + "</span>";
    }).join("\n");
    var cls = "poem-entry" + (d.genre === "五言" ? " poem-entry--short" : "") + " reveal";
    return '        <article id="' + id + '" class="' + cls + '">\n' +
      '          <h3 class="poem-entry__title"><a href="#' + id + '">' + esc(d.title) + "</a></h3>\n" +
      '          <p class="poem-entry__body">\n' + inner + "\n          </p>\n" +
      '          <p class="poem-entry__meta">' + esc(d.genre || "七言") + " · 新吟</p>\n" +
      "        </article>\n";
  }

  function articleRange(html, id) {
    var start = html.indexOf('<article id="' + id + '"');
    if (start === -1) return null;
    var lineStart = html.lastIndexOf("\n", start);
    lineStart = lineStart === -1 ? start : lineStart + 1;
    var close = html.indexOf("</article>", start);
    if (close === -1) return null;
    close += "</article>".length;
    if (html.charAt(close) === "\n") close++;
    return { start: lineStart, end: close };
  }

  function removeIndexLink(html, id) {
    var at = html.indexOf('<a href="#' + id + '">');
    if (at === -1) return html;
    var lineStart = html.lastIndexOf("\n", at) + 1;
    var lineEnd = html.indexOf("\n", at);
    return html.slice(0, lineStart) + html.slice(lineEnd + 1);
  }

  function replaceIndexTitle(html, id, title) {
    var needle = '<a href="#' + id + '">';
    var at = html.indexOf(needle);
    if (at === -1) return html;
    var close = html.indexOf("</a>", at);
    return html.slice(0, at) + needle + esc(title) + "</a>" + html.slice(close + 4);
  }

  function patchHTML(html, d) {
    if (d.mode === "delete") {
      var range = articleRange(html, d.id);
      if (!range) throw new Error("线上没找到这首诗，可能已经删过了。");
      html = html.slice(0, range.start) + html.slice(range.end);
      return { html: removeIndexLink(html, d.id), id: d.id };
    }

    if (d.mode === "edit") {
      var box = articleRange(html, d.id);
      if (!box) throw new Error("线上没找到这首诗，页面可能改过了。");
      var next = articleHTML(d.id, d);
      html = html.slice(0, box.start) + next + html.slice(box.end);
      return { html: replaceIndexTitle(html, d.id, d.title), id: d.id };
    }

    var id = uniqueId(html, d.title);
    var art = articleHTML(id, d);

    var markers = [
      "        <!-- 再加一首",
      "      <p class=\"poems__none\""
    ];
    var at = -1;
    for (var i = 0; i < markers.length; i++) {
      at = html.indexOf(markers[i]);
      if (at !== -1) break;
    }
    if (at === -1) throw new Error("没找到放诗的位置，页面结构可能改过了。");
    html = html.slice(0, at) + art + "\n" + html.slice(at);

    var idx = html.indexOf('aria-label="诗题目录"');
    if (idx === -1) throw new Error("没找到目录，页面结构可能改过了。");
    var navEnd = html.indexOf("</nav>", idx);
    if (navEnd === -1) throw new Error("目录没有收尾，页面结构可能改过了。");
    var link = '        <a href="#' + id + '">' + esc(d.title) + "</a>\n";
    html = html.slice(0, navEnd) + link + html.slice(navEnd);

    return { html: html, id: id };
  }

  /* ---------- base64 ---------- */
  function b64decode(b64) {
    var bin = atob(String(b64).replace(/\s/g, ""));
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder("utf-8").decode(bytes);
  }
  function b64encode(text) {
    var bytes = new TextEncoder().encode(text);
    var bin = "";
    for (var i = 0; i < bytes.length; i += 0x8000) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    }
    return btoa(bin);
  }

  function headers(token) {
    return {
      Authorization: "token " + token,
      Accept: "application/vnd.github+json"
    };
  }

  /* ---------- 发布 ---------- */
  function errorText(res) {
    if (res.status === 401) return "Token 不对或已过期（401）。";
    if (res.status === 403) return "Token 权限不够，需要 Contents 读写（403）。";
    if (res.status === 404) return "找不到这个仓库或分支，或 Token 看不到它（404）。";
    if (res.status === 409) return "刚好撞上别的改动，再点一次发布就好（409）。";
    return "GitHub 返回 HTTP " + res.status + "。";
  }

  var done = false;

  async function publish() {
    if (configOnly) {
      saveCfg();
      closePublish();
      toast(hasToken() ? "设置已保存。" : "保存了，但还没填 Token。");
      return;
    }
    if (done) return;
    var repo = repoEl.value.trim();
    var branch = branchEl.value.trim() || "main";
    var token = tokenEl.value.trim();

    if (!pending) return;
    if (!/^[^/\s]+\/[^/\s]+$/.test(repo)) { setStatus("仓库要写成 owner/repo，例如 Shang925818/-。"); return; }
    if (!token) { setStatus("先填 GitHub Token，或者用下面的「下载新版 index.html」。"); return; }

    saveCfg();
    goBtn.disabled = true;
    dlBtn.disabled = true;
    setStatus("正在读线上的 index.html…");

    var api = "https://api.github.com/repos/" + repo + "/contents/index.html";
    var qs = "?ref=" + encodeURIComponent(branch);

    try {
      for (var attempt = 0; attempt < 2; attempt++) {
        var getRes = await fetch(api + qs, { headers: headers(token), cache: "no-store" });
        if (!getRes.ok) throw new Error(errorText(getRes));
        var info = await getRes.json();
        var html = b64decode(info.content);
        var patched = patchHTML(html, pending);

        var putRes = await fetch(api, {
          method: "PUT",
          headers: Object.assign({ "Content-Type": "application/json" }, headers(token)),
          body: JSON.stringify({
            message: (pending.mode === "edit" ? "改《" : "加《") + pending.title + "》",
            content: b64encode(patched.html),
            sha: info.sha,
            branch: branch
          })
        });

        if (putRes.status === 409 && attempt === 0) {
          setStatus("刚好撞上别的改动，重试一次…");
          continue;
        }
        if (!putRes.ok) throw new Error(errorText(putRes));
        var out = await putRes.json();

        setStatus("已提交 " + out.commit.sha.slice(0, 7) + "，约半分钟上线。", true);
        done = true;
        goBtn.disabled = true;
        dlBtn.disabled = true;
        if (pending.draftId) {
          var left = [];
          try {
            left = JSON.parse(localStorage.getItem("shiye-drafts") || "[]").filter(function (x) {
              return x.id !== pending.draftId;
            });
            localStorage.setItem("shiye-drafts", JSON.stringify(left));
          } catch (e) {}
          window.dispatchEvent(new CustomEvent("shiye:drafts-changed"));
        }
        if (pending.from === "compose" && compose && !compose.hidden) {
          var closer = compose.querySelector("[data-close-compose]");
          if (closer) closer.click();
        }
        if (pending.mode === "edit") resetComposeMode();

        var reload = document.createElement("button");
        reload.type = "button";
        reload.className = "publish__cancel";
        reload.textContent = "刷新看看";
        reload.addEventListener("click", function () { location.reload(); });
        var tail = document.createElement("span");
        tail.textContent = " ";
        statusEl.appendChild(tail);
        statusEl.appendChild(reload);
        return;
      }
    } catch (err) {
      setStatus(err && err.message ? err.message : "发布失败，检查网络或 Token。");
    } finally {
      if (!done) {
        goBtn.disabled = false;
        dlBtn.disabled = false;
      }
    }
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    publish();
  });

  /* ---------- 下载改好的 index.html ---------- */
  dlBtn.addEventListener("click", async function () {
    if (!pending) return;
    setStatus("正在生成…");
    try {
      var res = await fetch("index.html?t=" + Date.now(), { cache: "no-store" });
      if (!res.ok) throw new Error("下载失败：HTTP " + res.status);
      var html = await res.text();
      var patched = patchHTML(html, pending);
      var blob = new Blob([patched.html], { type: "text/html;charset=utf-8" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = "index.html";
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
      setStatus("已下载。把它传到 GitHub 仓库根目录，覆盖原来的 index.html 即可。", true);
    } catch (err) {
      setStatus(err && err.message ? err.message : "生成失败。");
    }
  });

  /* ---------- 管理已发布的诗：改 / 删 ---------- */
  var manageBtn = document.getElementById("manageToggle");
  var toastEl = null;

  function toast(msg) {
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.className = "toast";
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add("is-on");
    window.clearTimeout(toast.t);
    toast.t = window.setTimeout(function () { toastEl.classList.remove("is-on"); }, 4500);
  }

  function refreshManage() {
    if (!manageBtn) return;
    manageBtn.setAttribute("aria-pressed", document.body.classList.contains("is-managing") ? "true" : "false");
  }

  function ensureManageButtons() {
    Array.prototype.forEach.call(document.querySelectorAll(".poem-entry:not(.poem-entry--draft)"), function (el) {
      if (!el.id || el.querySelector(".poem-op")) return;
      var meta = el.querySelector(".poem-entry__meta");
      if (!meta) return;
      var edit = document.createElement("button");
      edit.type = "button";
      edit.className = "poem-op";
      edit.textContent = "改";
      edit.setAttribute("data-editpub", el.id);
      var del = document.createElement("button");
      del.type = "button";
      del.className = "poem-op";
      del.textContent = "删";
      del.setAttribute("data-delpub", el.id);
      meta.appendChild(edit);
      meta.appendChild(del);
    });
  }

  function todayISO() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  function setGenreField(g) {
    var cform = document.getElementById("composeForm");
    if (cform && cform.elements.genre) cform.elements.genre.value = g || "七言";
  }

  function resetComposeMode() {
    editingPublished = null;
    if (!compose) return;
    compose.removeAttribute("data-editpub");
    var save = compose.querySelector(".compose__save");
    if (save) save.style.display = "";
    var open = document.getElementById("openPublish");
    if (open) open.textContent = "发布到网站";
    var heading = document.getElementById("composeTitle");
    if (heading) heading.textContent = "题诗";
  }

  function editPublished(id) {
    var el = document.getElementById(id);
    var cform = document.getElementById("composeForm");
    if (!el || !compose || !cform) return;
    var titleEl = el.querySelector(".poem-entry__title a");
    var metaEl = el.querySelector(".poem-entry__meta");
    var lines = el.querySelectorAll(".poem-entry__body .line");
    var body = Array.prototype.map.call(lines, function (l) { return l.textContent; }).join("\n");
    var genre = metaEl ? (metaEl.textContent.split("·")[0] || "七言").trim() : "七言";

    cform.elements.title.value = titleEl ? titleEl.textContent.trim() : "";
    cform.elements.body.value = body;
    cform.elements.note.value = "";
    cform.elements.date.value = todayISO();
    setGenreField(genre);

    editingPublished = id;
    compose.dataset.editpub = "1";
    var save = compose.querySelector(".compose__save");
    if (save) save.style.display = "none";
    var open = document.getElementById("openPublish");
    if (open) open.textContent = "保存修改";
    var heading = document.getElementById("composeTitle");
    if (heading) heading.textContent = "改诗";

    compose.hidden = false;
    document.body.classList.add("is-locked");
    window.setTimeout(function () { if (cform.elements.title) cform.elements.title.focus(); }, 30);
  }

  async function pushChange(change, message) {
    var cfg = loadCfg();
    var token = cfg.token || "";
    var repo = cfg.repo || inferRepo();
    var branch = cfg.branch || "main";
    if (!token) throw new Error("先填 GitHub Token。");
    if (!/^[^/\s]+\/[^/\s]+$/.test(repo)) throw new Error("仓库要写成 owner/repo。");

    var api = "https://api.github.com/repos/" + repo + "/contents/index.html";
    for (var attempt = 0; attempt < 2; attempt++) {
      var g = await fetch(api + "?ref=" + encodeURIComponent(branch), { headers: headers(token), cache: "no-store" });
      if (!g.ok) throw new Error(errorText(g));
      var info = await g.json();
      var next = patchHTML(b64decode(info.content), change).html;
      var put = await fetch(api, {
        method: "PUT",
        headers: Object.assign({ "Content-Type": "application/json" }, headers(token)),
        body: JSON.stringify({ message: message, content: b64encode(next), sha: info.sha, branch: branch })
      });
      if (put.status === 409 && attempt === 0) continue;
      if (!put.ok) throw new Error(errorText(put));
      return put.json();
    }
    throw new Error("提交失败，再试一次。");
  }

  async function removePublished(id) {
    var el = document.getElementById(id);
    var title = el ? el.querySelector(".poem-entry__title a").textContent.trim() : id;
    if (!confirm("删掉《" + title + "》？会给 GitHub 提交一次修改，删了就只剩版本历史里有了。")) return;
    try {
      toast("正在删《" + title + "》…");
      var out = await pushChange({ mode: "delete", id: id }, "删《" + title + "》");
      toast("已提交 " + out.commit.sha.slice(0, 7) + "，约半分钟上线。");
    } catch (err) {
      toast(err && err.message ? err.message : "删除失败。");
    }
  }

  function hasToken() {
    var cfg = loadCfg();
    return !!(cfg.token || "");
  }

  if (manageBtn) {
    manageBtn.addEventListener("click", function () {
      var navToggle = document.getElementById("navToggle");
      if (navToggle && navToggle.getAttribute("aria-expanded") === "true") navToggle.click();
      var on = document.body.classList.toggle("is-managing");
      manageBtn.textContent = on ? "完成" : "管理";
      manageBtn.setAttribute("aria-pressed", on ? "true" : "false");
      if (on) {
        ensureManageButtons();
        if (!hasToken()) toast("改删线上诗要先填 GitHub Token，点「改」或「删」会引导你填。");
      }
    });
  }

  document.addEventListener("click", function (e) {
    var eb = e.target.closest("[data-editpub]");
    if (eb) {
      if (!hasToken()) { toast("先在发布设置里填 GitHub Token。"); openConfig(); return; }
      editPublished(eb.getAttribute("data-editpub"));
      return;
    }
    var db = e.target.closest("[data-delpub]");
    if (db) {
      if (!hasToken()) { toast("先在发布设置里填 GitHub Token。"); openConfig(); return; }
      removePublished(db.getAttribute("data-delpub"));
    }
  });

  Array.prototype.forEach.call(document.querySelectorAll("[data-open-compose]"), function (btn) {
    btn.addEventListener("click", resetComposeMode);
  });
  window.addEventListener("shiye:reset-compose", resetComposeMode);

  refreshManage();
})();
