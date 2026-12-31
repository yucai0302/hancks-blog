/* 复刻 trinkle23897.github.io 的本地 demo 脚本：hash 路由 + 原生渲染
   数据来自 ../demo/data.js（由线上 API 全量导出：71 篇文章 + 项目列表） */
(function () {
  'use strict';

  var DATA = window.__DEMO_DATA__;
  if (!DATA) {
    document.getElementById('app').innerHTML = '<p style="padding:4rem 1.5rem">数据加载失败：缺少 data.js</p>';
    return;
  }

  var SITE_NAME = "Hancks ' s blog";
  var GITHUB_OWNER = 'yucai0302';
  var GITHUB_PROFILE = 'https://github.com/' + GITHUB_OWNER;
  var CONTACT_EMAIL = 'liuhancks@gmail.com';
  var WECHAT_ID = 'AC_goldenLegend';
  var SITE_LAUNCH = '2026-08-17';
  /* 真实阅读量计数：Abacus 免费计数器（按 slug 累加，data.js 里的 views 作为历史基数） */
  var VIEWS_API = 'https://abacus.jasoncameron.dev';
  var VIEWS_NS = 'hancks-blog';
  var VIEWS_CACHE_KEY = 'hancks_views_v1';
  var VIEWS_TTL = 3 * 60 * 1000; // 列表页计数缓存 3 分钟，避免频繁请求

  var articles = DATA.articles.slice();
  var bySlug = {};
  articles.forEach(function (a) { bySlug[a.slug] = a; });
  var catLabel = { other: '其他' };
  DATA.categories.forEach(function (c) { catLabel[c.key] = c.label; });

  /* ---------------- 阅读量本地缓存 + 基数 ---------------- */
  var viewCache = {}; // slug -> { delta: 真实计数, at: 最近同步时间 }
  try {
    var rawCache = JSON.parse(localStorage.getItem(VIEWS_CACHE_KEY) || '{}');
    if (rawCache && typeof rawCache === 'object') viewCache = rawCache;
  } catch (e) { /* ignore */ }
  function saveViewCache() {
    try { localStorage.setItem(VIEWS_CACHE_KEY, JSON.stringify(viewCache)); } catch (e) { /* ignore */ }
  }
  articles.forEach(function (a) {
    var base = Number(a.views) || 0;
    a.baseViews = base;
    var c = viewCache[a.slug];
    if (c && Number.isFinite(c.delta) && c.delta >= 0) a.views = base + c.delta;
  });

  var app = document.getElementById('app');
  var dialog = document.getElementById('search-dialog');
  var currentBlobUrl = '';
  var tocCleanup = null;

  /* ---------------- 工具 ---------------- */
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function fmtDate(iso) {
    var d = new Date(iso);
    var p = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '.' + p(d.getMonth() + 1) + '.' + p(d.getDate());
  }
  function ymd(iso) {
    var d = new Date(iso);
    var p = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  function mdDate(iso) {
    var d = new Date(iso);
    var p = function (n) { return String(n).padStart(2, '0'); };
    return p(d.getMonth() + 1) + '.' + p(d.getDate());
  }
  function catOf(a) { return a.category || 'other'; }
  function labelOf(a) { return catLabel[catOf(a)] || '其他'; }
  function postHref(a) { return '#/post/' + encodeURIComponent(a.slug); }
  function catHref(key) { return '#/tags/' + encodeURIComponent(key); }

  var plainCache = {};
  function plainContent(a) {
    if (plainCache[a.slug] != null) return plainCache[a.slug];
    var t = a.content || '';
    if (a.type === 'html') {
      t = t.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ');
    } else {
      t = t
        .replace(/```[\s\S]*?```/g, ' ')
        .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
        .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
        .replace(/[#>*_`|~\-]/g, ' ');
    }
    t = t.replace(/\s+/g, ' ').trim();
    plainCache[a.slug] = t;
    return t;
  }

  /* ---------------- 图标（与参考站同一套线性图标） ---------------- */
  var ICONS = {
    archive: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="4.5" rx="1"/><path d="M4.5 8.5V19a1 1 0 0 0 1 1h13a1 1 0 0 0 1-1V8.5M10 12.5h4"/></svg>',
    tag: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4.5A1.5 1.5 0 0 1 4.5 3h7l9 9a1.5 1.5 0 0 1 0 2.1l-6.4 6.4a1.5 1.5 0 0 1-2.1 0l-9-9Z"/><circle cx="7.7" cy="7.7" r="1.1"/></svg>',
    person: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="7.7" r="4"/><path d="M4.5 20c.5-3.8 3.1-5.7 7.5-5.7s7 1.9 7.5 5.7"/></svg>',
    code: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m8 7-5 5 5 5M16 7l5 5-5 5M13.5 5l-3 14"/></svg>',
    search: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/></svg>',
    moon: '<svg aria-hidden="true" class="moon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M20.9 13.5A9.1 9.1 0 0 1 10.5 3 9.1 9.1 0 1 0 20.9 13.5Z"/></svg>',
    sun: '<svg aria-hidden="true" class="sun" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5"/></svg>',
    heart: '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21.2l7.8-7.8 1-1a5.5 5.5 0 0 0 0-7.8Z"/></svg>',
  };

  /* ---------------- 点赞（demo 本地模拟；正式版调用 /api/likes） ---------------- */
  var likeKey = 'demo_likes_total';
  var likesTotal = (function () {
    try {
      var v = Number(localStorage.getItem(likeKey));
      return Number.isFinite(v) && v > 0 ? v : DATA.likesTotal;
    } catch (e) { return DATA.likesTotal; }
  })();
  var likeCooldown = false;

  function toast(msg) {
    var el = document.getElementById('like-toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(el.__t);
    el.__t = setTimeout(function () { el.classList.remove('show'); }, 2400);
  }

  /* ---------------- 页面片段 ---------------- */
  function masthead(route) {
    var current = function (p) { return route === p ? ' aria-current="page"' : ''; };
    return (
      '<header class="masthead">' +
        '<a class="brand" href="#/" title="首页">' + SITE_NAME + '</a>' +
        '<nav class="site-nav" aria-label="主导航">' +
          '<a href="#/archive" aria-label="归档" title="归档"' + current('/archive') + '>' + ICONS.archive + '</a>' +
          '<a href="#/tags" aria-label="分类" title="分类"' + (route === '/tags' ? ' aria-current="page"' : '') + '>' + ICONS.tag + '</a>' +
          '<a href="#/projects" aria-label="Github" title="Github"' + current('/projects') + '>' + ICONS.code + '</a>' +
          '<a href="#/about" aria-label="关于" title="关于"' + current('/about') + '>' + ICONS.person + '</a>' +
          '<button id="find" aria-label="搜索文章" title="搜索文章 (/)">' + ICONS.search + '</button>' +
          '<button id="theme" class="theme-toggle" aria-label="夜间模式" title="切换明暗模式">' + ICONS.moon + ICONS.sun + '</button>' +
        '</nav>' +
      '</header>'
    );
  }

  function footer() {
    return (
      '<footer>' +
        '<span>Copyleft ' + new Date().getFullYear() + ' · ' + SITE_NAME + '</span>' +
        '<button type="button" class="like-btn" id="like-btn" title="给博主一点鼓励" aria-label="点赞">' + ICONS.heart + '<span id="like-count">' + likesTotal + '</span></button>' +
        '<a href="' + GITHUB_PROFILE + '" target="_blank" rel="noreferrer">GitHub</a>' +
        '<a href="mailto:' + CONTACT_EMAIL + '">邮件</a>' +
        '<a href="#/about">关于</a>' +
        '<a href="#top" class="to-top">回到顶部 ↑</a>' +
      '</footer>'
    );
  }

  function fmtViews(n) {
    return Number(n || 0).toLocaleString('en-US');
  }

  function metaHtml(a) {
    return (
      '<div class="meta">' +
        '<time datetime="' + ymd(a.createdAt) + '">' + fmtDate(a.createdAt) + '</time>' +
        '<a href="' + catHref(catOf(a)) + '" rel="tag">' + esc(labelOf(a)) + '</a>' +
        '<span>约 ' + a.readMin + ' 分钟</span>' +
        '<span class="views" data-views-slug="' + esc(a.slug) + '">' + fmtViews(a.views) + ' 次阅读</span>' +
      '</div>'
    );
  }

  /* ---------------- 真实阅读量计数 ---------------- */
  function viewsRequest(path) {
    if (typeof fetch !== 'function') return Promise.resolve(null);
    var ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 6000) : 0;
    return fetch(VIEWS_API + path, { signal: ctrl ? ctrl.signal : undefined, cache: 'no-store' })
      .then(function (res) {
        if (res.status === 404) return 0; // 新文章还没有被计数过
        if (!res.ok) return null;
        return res.json().then(function (data) {
          return data && typeof data.value === 'number' ? data.value : null;
        });
      })
      .catch(function () { return null; })
      .then(function (v) { if (timer) clearTimeout(timer); return v; });
  }

  function applyViewsDelta(slug, delta) {
    var a = bySlug[slug];
    if (!a) return;
    a.views = a.baseViews + delta;
    viewCache[slug] = { delta: delta, at: Date.now() };
    saveViewCache();
    app.querySelectorAll('[data-views-slug]').forEach(function (el) {
      if (el.getAttribute('data-views-slug') === slug) el.textContent = fmtViews(a.views) + ' 次阅读';
    });
  }

  // 打开文章详情页：计数 +1，并用服务端返回的真实计数刷新显示
  function countArticleView(slug) {
    viewsRequest('/hit/' + encodeURIComponent(VIEWS_NS) + '/' + encodeURIComponent(slug))
      .then(function (v) { if (v != null) applyViewsDelta(slug, v); });
  }

  // 列表页：对滚动进入视口的文章按需拉取最新计数（带 TTL 缓存与并发限制）
  var viewSyncQueue = [];
  var viewSyncActive = 0;
  var viewObserver = null;
  function pumpViewSync() {
    while (viewSyncActive < 2 && viewSyncQueue.length) {
      (function (slug) {
        viewSyncActive++;
        viewsRequest('/get/' + encodeURIComponent(VIEWS_NS) + '/' + encodeURIComponent(slug))
          .then(function (v) {
            if (v != null) applyViewsDelta(slug, v);
            viewSyncActive--;
            setTimeout(pumpViewSync, 120);
          });
      })(viewSyncQueue.shift());
    }
  }
  function enqueueViewSync(slug) {
    var c = viewCache[slug];
    if (c && c.at && Date.now() - c.at < VIEWS_TTL) return;
    if (viewSyncQueue.indexOf(slug) >= 0) return;
    viewSyncQueue.push(slug);
    pumpViewSync();
  }
  function observeViewCounters() {
    if (viewObserver) { viewObserver.disconnect(); viewObserver = null; }
    var els = app.querySelectorAll('.views[data-views-slug]');
    if (!els.length || typeof IntersectionObserver !== 'function') return;
    viewObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        viewObserver.unobserve(en.target);
        enqueueViewSync(en.target.getAttribute('data-views-slug'));
      });
    }, { rootMargin: '200px' });
    els.forEach(function (el) { viewObserver.observe(el); });
  }

  function postListHtml(list) {
    return (
      '<ul class="posts">' +
        list.map(function (a) {
          return (
            '<li>' +
              '<a class="entry" href="' + postHref(a) + '">' +
                '<h2>' + esc(a.title) + '</h2>' +
                (a.summary ? '<p>' + esc(a.summary) + '</p>' : '') +
              '</a>' +
              metaHtml(a) +
            '</li>'
          );
        }).join('') +
      '</ul>'
    );
  }

  /* ---------------- 路由渲染 ---------------- */
  function parseRoute() {
    var raw = (location.hash || '').replace(/^#/, '') || '/';
    if (raw.charAt(0) !== '/') return { path: '/', parts: [] };
    var parts = raw.split('/').filter(Boolean).map(function (s) {
      try { return decodeURIComponent(s); } catch (e) { return s; }
    });
    return { path: '/' + parts.join('/'), parts: parts };
  }

  function pageHome() {
    return (
      '<main id="main">' +
        '<h1 class="sr-only">' + SITE_NAME + '</h1>' +
        postListHtml(articles) +
      '</main>'
    );
  }

  function pageArchive() {
    var years = [];
    var byYear = {};
    articles.forEach(function (a) {
      var d = new Date(a.createdAt);
      var y = String(d.getFullYear());
      var m = d.getMonth() + 1;
      if (!byYear[y]) { byYear[y] = { months: [], byMonth: {} }; years.push(y); }
      if (!byYear[y].byMonth[m]) { byYear[y].byMonth[m] = []; byYear[y].months.push(m); }
      byYear[y].byMonth[m].push(a);
    });
    return (
      '<main id="main">' +
        '<h1 class="sr-only">归档</h1>' +
        years.map(function (y) {
          var yg = byYear[y];
          var months = yg.months.slice().sort(function (a, b) { return b - a; });
          return (
            '<section class="archive">' +
              '<h2>' + y + '</h2>' +
              '<div class="archive-months">' +
                months.map(function (m) {
                  return (
                    '<section class="archive-month">' +
                      '<h3>' + m + '月</h3>' +
                      '<ul>' +
                        yg.byMonth[m].map(function (a) {
                          return '<li><time datetime="' + ymd(a.createdAt) + '">' + mdDate(a.createdAt) + '</time><a href="' + postHref(a) + '">' + esc(a.title) + '</a></li>';
                        }).join('') +
                      '</ul>' +
                    '</section>'
                  );
                }).join('') +
              '</div>' +
            '</section>'
          );
        }).join('') +
      '</main>'
    );
  }

  function pageTags(activeKey) {
    var counts = {};
    articles.forEach(function (a) { var k = catOf(a); counts[k] = (counts[k] || 0) + 1; });
    var tabs = DATA.categories.filter(function (c) { return counts[c.key]; });
    var list = activeKey && counts[activeKey] ? articles.filter(function (a) { return catOf(a) === activeKey; }) : articles;
    var topics =
      '<nav aria-label="按分类浏览" class="topics">' +
        '<a href="#/tags"' + (!activeKey ? ' aria-current="page"' : '') + '>全部 <span>' + articles.length + '</span></a>' +
        tabs.map(function (c) {
          return '<a href="' + catHref(c.key) + '"' + (activeKey === c.key ? ' aria-current="page"' : '') + '>' + esc(c.label) + ' <span>' + counts[c.key] + '</span></a>';
        }).join('') +
      '</nav>';
    return (
      '<main id="main">' +
        '<h1 class="sr-only">分类</h1>' +
        topics +
        postListHtml(list) +
      '</main>'
    );
  }

  function sortedRepos() {
    return DATA.repos.slice().sort(function (x, y) {
      if (y.stars !== x.stars) return y.stars - x.stars;
      return new Date(y.createdAt || y.pushedAt || 0) - new Date(x.createdAt || x.pushedAt || 0);
    });
  }

  function projectsListHtml() {
    var repos = sortedRepos();
    return (
      '<ul class="posts">' +
        repos.map(function (r) {
          var meta = [];
          meta.push('<span>★ ' + r.stars + '</span>');
          meta.push('<span>Fork ' + r.forks + '</span>');
          if (r.language) meta.push('<span>' + esc(r.language) + '</span>');
          if (r.license) meta.push('<span>' + esc(r.license) + '</span>');
          if (r.pushedAt) meta.push('<span>' + fmtDate(r.pushedAt) + ' 更新</span>');
          return (
            '<li>' +
              '<a class="entry" href="' + GITHUB_PROFILE + '/' + esc(r.name) + '" target="_blank" rel="noreferrer">' +
                '<h2><span class="repo-owner">' + GITHUB_OWNER + '/</span>' + esc(r.name) + '</h2>' +
                '<p>' + esc(r.description || '暂无描述') + '</p>' +
              '</a>' +
              '<div class="meta">' + meta.join('') + '</div>' +
            '</li>'
          );
        }).join('') +
      '</ul>'
    );
  }

  function pageProjects() {
    return (
      '<main id="main">' +
        '<h1 class="sr-only">Github</h1>' +
        '<div id="projects-list">' + projectsListHtml() + '</div>' +
      '</main>'
    );
  }

  // 进入 Github 页时用公开 API 刷新一次 star/fork/时间（失败则沿用内嵌数据）
  var reposFetchStarted = false;
  function refreshProjectsFromGithub() {
    if (reposFetchStarted || typeof fetch !== 'function') return;
    reposFetchStarted = true;
    fetch('https://api.github.com/users/' + GITHUB_OWNER + '/repos?per_page=100&sort=pushed')
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (list) {
        if (!Array.isArray(list)) return;
        var changed = false;
        DATA.repos.forEach(function (r) {
          var d = list.find(function (x) { return x.name === r.name; });
          if (!d) return;
          var next = {
            description: d.description || r.description || '',
            language: d.language || null,
            stars: d.stargazers_count,
            forks: d.forks_count,
            createdAt: d.created_at || r.createdAt,
            pushedAt: d.pushed_at || r.pushedAt,
            license: d.license ? d.license.spdx_id : r.license,
            topics: Array.isArray(d.topics) ? d.topics.slice(0, 5) : r.topics,
          };
          if (next.stars !== r.stars || next.forks !== r.forks || next.createdAt !== r.createdAt || next.pushedAt !== r.pushedAt) changed = true;
          Object.assign(r, next);
        });
        var box = document.getElementById('projects-list');
        if (box) box.innerHTML = projectsListHtml();
        else if (changed) { /* 已离开页面，无需重绘 */ }
      })
      .catch(function () { /* 忽略网络失败 */ });
  }

  function pageAbout() {
    var days = Math.max(1, Math.floor((Date.now() - new Date(SITE_LAUNCH + 'T00:00:00').getTime()) / 86400000));
    return (
      '<div class="about-head">' +
        '<div class="about-intro">' +
          '<h1>Hancks</h1>' +
          '<p class="about-tagline">把工程写进博客，把好奇心写进代码。</p>' +
          '<p class="about-desc">这里记录 AI 工程、Agent 实践、论文阅读和一些日常的折腾。喜欢把复杂的东西拆开看明白，再用大白话讲出来。</p>' +
          '<ul class="about-tags"><li>AI 工程</li><li>Agent 实践</li><li>Loop Engineering</li><li>独立开发</li></ul>' +
        '</div>' +
        '<img class="about-avatar" src="./images/avatar.jpg" alt="Hancks 的头像" loading="lazy">' +
      '</div>' +
      '<main id="main">' +
        '<article class="prose">' +
          '<h2>在这些地方找到我</h2>' +
          '<ul class="contact-list">' +
            '<li><span class="who">GitHub</span><a href="' + GITHUB_PROFILE + '" target="_blank" rel="noreferrer">github.com/' + GITHUB_OWNER + '</a><span class="via">我的代码基地</span></li>' +
            '<li><span class="who">Trae 社区</span><a href="https://forum.trae.cn/u/hancksliu/summary" target="_blank" rel="noreferrer">forum.trae.cn/u/hancksliu</a><span class="via">我在社区的主页</span></li>' +
            '<li><span class="who">视频网站</span><a href="https://hancksliu-ctv-collection.traesite.cn/" target="_blank" rel="noreferrer">hancksliu-ctv-collection.traesite.cn</a><span class="via">我的个人视频网站</span></li>' +
            '<li><span class="who">邮箱</span><a href="mailto:' + CONTACT_EMAIL + '">' + CONTACT_EMAIL + '</a><span class="via">最可靠的联系渠道</span></li>' +
            '<li><span class="who">微信</span><span class="via">' + WECHAT_ID + '</span><button type="button" class="copy-btn" data-copy="' + WECHAT_ID + '">复制</button><span class="via">加好友请备注来意</span></li>' +
          '</ul>' +
          '<h2>关于一台服务器的自我修养</h2>' +
          '<ul>' +
            '<li>本站已稳定运行 <strong>' + days + '</strong> 天——比大多数人的新年计划坚持得久。</li>' +
            '<li>所有文章均由人类亲自撰写、AI 亲自校对，如有错误，责任归算力。</li>' +
            '<li>点赞不需要登录，感谢也不重样（感受 AI 彩虹屁的臭味）。</li>' +
            '<li>站点不接受付费推广，因为没人与我联系（邮箱是真的，欢迎打破）。</li>' +
            '<li>如果页面加载变慢，请刷新一下；如果内容让你变强，请常来。</li>' +
          '</ul>' +
        '</article>' +
      '</main>'
    );
  }

  /* HTML 文章在沙箱 iframe 里的兼容垫片（与正式站 PostPage 逻辑一致） */
  function withIframeCompat(html) {
    var shim = '<script>(function(){' +
      'function mk(){var m={};return{getItem:function(k){return Object.prototype.hasOwnProperty.call(m,k)?m[k]:null},setItem:function(k,v){m[k]=String(v)},removeItem:function(k){delete m[k]},clear:function(){m={}},key:function(i){var ks=Object.keys(m);return i<ks.length?ks[i]:null},get length(){return Object.keys(m).length}}}' +
      'function patch(n){var ok=false;try{window[n].getItem("__probe__");ok=true}catch(e){}if(!ok){try{Object.defineProperty(window,n,{value:mk(),configurable:true})}catch(e){}}}' +
      'patch("localStorage");patch("sessionStorage");' +
      'function findEl(id){var t=null;try{t=document.getElementById(id)||document.getElementById(decodeURIComponent(id))}catch(e){t=document.getElementById(id)}if(!t){try{t=document.getElementsByName(id)[0]||null}catch(e){}}return t}' +
      'window.addEventListener("click",function(e){var el=e.target;while(el&&el.nodeType===1&&el.tagName!=="A")el=el.parentNode;if(!el||el.nodeType!==1)return;var href=el.getAttribute("href")||"";var p=href.indexOf("#");if(p<0)return;var pre=href.slice(0,p);if(pre&&pre!=="."&&pre!=="./"){if(/^(mailto|javascript|tel):/i.test(pre))return;if(/^https?:/i.test(pre)){try{var u=new URL(href,location.href);e.preventDefault();window.open(u.href,"_blank","noopener")}catch(x){e.preventDefault()}return}}e.preventDefault();var f=href.slice(p+1);if(f===""){window.scrollTo({top:0,behavior:"smooth"});return}var t=findEl(f);if(t){try{t.scrollIntoView({behavior:"smooth",block:"start"})}catch(err){t.scrollIntoView(true)}}},true);' +
      '})();<\/script>';
    if (/<head[^>]*>/i.test(html)) return html.replace(/<head[^>]*>/i, function (m) { return m + shim; });
    return shim + html;
  }

  function pagePost(slug) {
    var a = bySlug[slug];
    if (!a) {
      return (
        '<main id="main"><div class="missing">' +
          '<h1>404</h1><p>文章不存在，<a href="#/">回首页</a> 看看别的。</p>' +
        '</div></main>'
      );
    }
    var idx = articles.indexOf(a);
    var prev = idx > 0 ? articles[idx - 1] : null; // 更新的一篇
    var next = idx < articles.length - 1 ? articles[idx + 1] : null; // 更早的一篇
    var adjacent =
      '<nav class="adjacent" aria-label="相邻文章">' +
        (prev ? '<a href="' + postHref(prev) + '" rel="prev"><small>上一篇</small>' + esc(prev.title) + '</a>' : '<span></span>') +
        (next ? '<a href="' + postHref(next) + '" rel="next"><small>下一篇</small>' + esc(next.title) + '</a>' : '') +
      '</nav>';
    var head =
      '<div class="post-head">' +
        '<h1 id="post-title">' + esc(a.title) + '</h1>' +
        (a.summary ? '<p>' + esc(a.summary) + '</p>' : '') +
        metaHtml(a) +
      '</div>';

    if (a.type === 'html') {
      return {
        hasToc: false,
        title: a.title + ' · ' + SITE_NAME,
        html:
          head +
          '<main id="main"><article aria-labelledby="post-title">' +
            '<div class="prose" id="prose"></div>' +
            '<div class="html-note" id="html-note" hidden></div>' +
            '<iframe class="html-frame" id="html-frame" title="' + esc(a.title) + '" sandbox="allow-scripts allow-popups"></iframe>' +
            adjacent +
          '</article></main>',
        after: function () {
          var iframe = document.getElementById('html-frame');
          var note = document.getElementById('html-note');
          currentBlobUrl = URL.createObjectURL(new Blob([withIframeCompat(a.content)], { type: 'text/html' }));
          iframe.src = currentBlobUrl;
          note.hidden = false;
          note.innerHTML = '<span>这篇文章是一个独立 HTML 作品，以内嵌窗口展示</span><a href="' + currentBlobUrl + '" target="_blank" rel="noreferrer">新窗口打开</a>';
        },
      };
    }

    return {
      hasToc: true,
      title: a.title + ' · ' + SITE_NAME,
      html:
        head +
        '<nav class="toc" aria-labelledby="toc-title">' +
          '<a class="skip-toc" href="#main">跳到正文 ↓</a>' +
          '<h2 id="toc-title">文章目录</h2>' +
          '<ul id="toc-list"></ul>' +
        '</nav>' +
        '<main id="main"><article aria-labelledby="post-title">' +
          '<div class="prose" id="prose"></div>' +
          adjacent +
        '</article></main>',
      after: function () { renderPostBody(a); },
    };
  }

  function renderPostBody(a) {
    var prose = document.getElementById('prose');
    prose.innerHTML = window.marked.parse(a.content || '', { gfm: true, breaks: false });

    // 代码高亮
    if (window.hljs) {
      prose.querySelectorAll('pre code').forEach(function (el) {
        try { window.hljs.highlightElement(el); } catch (e) { /* ignore */ }
      });
    }
    // 数学公式
    if (window.renderMathInElement) {
      try {
        window.renderMathInElement(prose, {
          // 只识别 $$ / \[ \] / \( \)：文章里有大量价格（$0.77 … $1.00），单 $ 会误伤
          delimiters: [
            { left: '$$', right: '$$', display: true },
            { left: '\\[', right: '\\]', display: true },
            { left: '\\(', right: '\\)', display: false },
          ],
          ignoredTags: ['script', 'noscript', 'style', 'textarea', 'pre', 'code', 'option'],
          throwOnError: false,
        });
      } catch (e) { /* ignore */ }
    }
    // 图片懒加载 + 外链新窗口
    prose.querySelectorAll('img').forEach(function (img) { img.loading = 'lazy'; img.decoding = 'async'; });
    prose.querySelectorAll('a[href^="http"]').forEach(function (link) {
      link.target = '_blank';
      link.rel = 'noreferrer';
    });

    // 生成目录（h2 / h3）
    var heads = prose.querySelectorAll('h2, h3');
    var tocList = document.getElementById('toc-list');
    if (!heads.length || !tocList) {
      var tocNav = document.querySelector('.toc');
      if (tocNav) tocNav.remove();
      document.body.classList.remove('has-toc');
      return;
    }
    var used = {};
    var links = [];
    var rootUl = tocList;
    var curH2li = null;
    var curSubUl = null;
    heads.forEach(function (h) {
      var text = (h.textContent || '').trim();
      var base = text.toLowerCase()
        .replace(/[^\w\u4e00-\u9fff]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'section';
      var id = base;
      var n = 1;
      while (used[id]) { id = base + '-' + (++n); }
      used[id] = true;
      h.id = id;

      var li = document.createElement('li');
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = text;
      btn.dataset.target = id;
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        var target = document.getElementById(id);
        if (!target) return;
        target.style.scrollMarginTop = '2rem';
        try { target.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (err) { target.scrollIntoView(true); }
      });
      li.appendChild(btn);

      if (h.tagName === 'H2' || !curH2li) {
        rootUl.appendChild(li);
        curH2li = li;
        curSubUl = null;
      } else {
        if (!curSubUl) {
          curSubUl = document.createElement('ul');
          curH2li.appendChild(curSubUl);
        }
        curSubUl.appendChild(li);
      }
      links.push({ id: id, btn: btn });
    });

    // 滚动高亮当前小节
    var raf = 0;
    function onScroll() {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(function () {
        var cur = 0;
        heads.forEach(function (h, i) {
          if (h.getBoundingClientRect().top <= 96) cur = i;
        });
        links.forEach(function (l, i) {
          if (i === cur) l.btn.setAttribute('aria-current', 'true');
          else l.btn.removeAttribute('aria-current');
        });
      });
    }
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    tocCleanup = function () {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(raf);
    };
  }

  /* ---------------- 渲染入口 ---------------- */
  function render() {
    if (tocCleanup) { tocCleanup(); tocCleanup = null; }
    if (currentBlobUrl) { URL.revokeObjectURL(currentBlobUrl); currentBlobUrl = ''; }
    if (viewObserver) { viewObserver.disconnect(); viewObserver = null; }

    var r = parseRoute();
    var routeKey = r.path;
    var content, title, hasToc = false, after = null;

    if (r.parts[0] === 'post') {
      var post = pagePost(r.parts[1] || '');
      if (typeof post === 'string') {
        content = post;
        title = '文章不存在 · ' + SITE_NAME;
      } else {
        content = post.html;
        title = post.title;
        hasToc = post.hasToc;
        after = post.after;
      }
      routeKey = '/post';
    } else if (r.parts[0] === 'archive') {
      content = pageArchive();
      title = '归档 · ' + SITE_NAME;
    } else if (r.parts[0] === 'tags') {
      content = pageTags(r.parts[1] || '');
      title = '分类 · ' + SITE_NAME;
      routeKey = '/tags';
    } else if (r.parts[0] === 'projects') {
      content = pageProjects();
      title = 'Github · ' + SITE_NAME;
    } else if (r.parts[0] === 'about') {
      content = pageAbout();
      title = '关于 · ' + SITE_NAME;
    } else if (r.parts.length === 0) {
      content = pageHome();
      title = SITE_NAME;
    } else {
      content = '<main id="main"><div class="missing"><h1>404</h1><p>页面不存在，<a href="#/">回首页</a> 看看别的。</p></div></main>';
      title = '404 · ' + SITE_NAME;
      routeKey = '/404';
    }

    document.title = title;
    document.body.classList.toggle('has-toc', hasToc);
    app.innerHTML = masthead(routeKey) + content + footer();

    // 重新绑定头部按钮
    var findBtn = document.getElementById('find');
    if (findBtn) findBtn.addEventListener('click', openSearch);
    var themeBtn = document.getElementById('theme');
    if (themeBtn) themeBtn.addEventListener('click', toggleTheme);
    var likeBtn = document.getElementById('like-btn');
    if (likeBtn) likeBtn.addEventListener('click', onLike);
    app.querySelectorAll('.copy-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var text = btn.getAttribute('data-copy') || '';
        if (navigator.clipboard) {
          navigator.clipboard.writeText(text).then(function () { btn.textContent = '已复制'; setTimeout(function () { btn.textContent = '复制'; }, 1500); }).catch(function () {});
        }
      });
    });

    if (after) after();
    if (routeKey === '/projects') refreshProjectsFromGithub();
    if (r.parts[0] === 'post' && bySlug[r.parts[1] || '']) countArticleView(r.parts[1] || '');
    else observeViewCounters();
    window.scrollTo(0, 0);
  }

  /* ---------------- 主题 / 点赞 ---------------- */
  function toggleTheme() {
    var root = document.documentElement;
    var next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch (e) { /* ignore */ }
  }

  function onLike() {
    if (likeCooldown) return;
    likeCooldown = true;
    likesTotal += 1;
    try { localStorage.setItem(likeKey, String(likesTotal)); } catch (e) { /* ignore */ }
    var btn = document.getElementById('like-btn');
    var count = document.getElementById('like-count');
    if (count) count.textContent = String(likesTotal);
    if (btn) {
      btn.classList.add('burst');
      setTimeout(function () { btn.classList.remove('burst'); }, 350);
    }
    toast('谢谢你！你是第 ' + likesTotal + ' 位点赞的朋友');
    setTimeout(function () { likeCooldown = false; }, 1200);
  }

  /* ---------------- 搜索 ---------------- */
  var searchInput = dialog ? dialog.querySelector('input') : null;
  var resultsEl = dialog ? dialog.querySelector('.results') : null;

  function openSearch() {
    if (!dialog) return;
    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) dialog.showModal();
      if (searchInput) { searchInput.value = ''; searchInput.focus(); }
      renderResults('');
    }
  }

  function renderResults(q) {
    if (!resultsEl) return;
    var kw = q.trim().toLowerCase();
    var list;
    if (!kw) {
      list = articles.slice(0, 8).map(function (a) { return { a: a, snippet: a.summary || '' }; });
    } else {
      var hits = [];
      articles.forEach(function (a) {
        var title = a.title.toLowerCase();
        var summary = (a.summary || '').toLowerCase();
        var plain = plainContent(a);
        var plainLower = plain.toLowerCase();
        var score = 0;
        var snippet = '';
        if (title.indexOf(kw) >= 0) score += 4;
        if (summary.indexOf(kw) >= 0) score += 2;
        var pos = plainLower.indexOf(kw);
        if (pos >= 0) {
          score += 1;
          var start = Math.max(0, pos - 36);
          var end = Math.min(plain.length, pos + kw.length + 56);
          snippet = (start > 0 ? '…' : '') + plain.slice(start, end) + (end < plain.length ? '…' : '');
        }
        if (score > 0) hits.push({ a: a, score: score, snippet: snippet || a.summary || '' });
      });
      hits.sort(function (x, y) { return y.score - x.score || (new Date(y.a.createdAt) - new Date(x.a.createdAt)); });
      list = hits.slice(0, 20);
    }
    if (!list.length) {
      resultsEl.innerHTML = '<p class="none">没有找到匹配的文章</p>';
      return;
    }
    resultsEl.innerHTML = list.map(function (it) {
      return '<a href="' + postHref(it.a) + '"><strong>' + esc(it.a.title) + '</strong>' +
        (it.snippet ? '<small>' + esc(it.snippet) + '</small>' : '') + '</a>';
    }).join('');
    resultsEl.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () { if (dialog.open) dialog.close(); });
    });
  }

  var searchTimer = 0;
  if (searchInput && dialog) {
    searchInput.addEventListener('input', function () {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(function () { renderResults(searchInput.value); }, 100);
    });
    dialog.addEventListener('click', function (e) {
      if (e.target === dialog) dialog.close();
    });
  }

  /* ---------------- 键盘快捷键 & 事件 ---------------- */
  window.addEventListener('keydown', function (e) {
    var tag = (e.target && e.target.tagName) || '';
    var typing = tag === 'INPUT' || tag === 'TEXTAREA' || (e.target && e.target.isContentEditable);
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openSearch();
      return;
    }
    if (e.key === '/' && !typing && !(dialog && dialog.open)) {
      e.preventDefault();
      openSearch();
    }
  });

  window.addEventListener('hashchange', render);
  if (!location.hash) location.hash = '#/';
  render();
})();
