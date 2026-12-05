/* sugar-lane · 个人主页
   只读自己这一份：贴过的照片、回过的话、收到的话。
   数据来自 Supabase，前端只带 publishable key。 */
(function () {
  'use strict';

  var SB_URL = 'https://oblpvxkrnpfnanetkzpz.supabase.co';
  var SB_KEY = 'sb_publishable_qUWvcjrwBF9qfJNA98qNTg_30cztdQe';
  var API    = SB_URL + '/rest/v1';

  var ME = (function () {
    try { return sessionStorage.getItem('sugar-lane:user') || ''; } catch (e) { return ''; }
  })();

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var el = {
    whoami:   $('#whoami'),
    logout:   $('#logoutBtn'),
    av:       $('#profAv'),
    name:     $('#profName'),
    meta:     $('#profMeta'),
    statM:    $('#statMoments'),
    statC:    $('#statComments'),
    statR:    $('#statReceived'),
    grid:     $('#profGrid'),
    emptyM:   $('#profEmpty'),
    myCount:  $('#myCount'),
    received: $('#profReceived'),
    emptyR:   $('#recvEmpty'),
    said:     $('#profSaid'),
    emptyS:   $('#saidEmpty'),
    toast:    $('#toast'),
    vTotal:   $('#visitTotal'),
    vGrid:    $('#visitGrid'),
    vRecent:  $('#visitRecent'),
    contentM: $('#contentStatM'),
    contentC: $('#contentStatC'),
    contentR: $('#contentStatR'),
    pubM:     $('#pubMomentCount'),
    pubC:     $('#pubCommentCount'),
    pubR:     $('#pubReplyCount'),
    ambience: $('#settingAmbience'),
    compact:  $('#settingCompact'),
    sort:     $('#settingSort'),
    resetSettings: $('#resetSettings'),
    settingsHint: $('#settingsHint')
  };

  var toastTimer = null;
  function toast(msg, bad) {
    if (!el.toast) return;
    el.toast.textContent = msg;
    el.toast.className = 'fri-toast is-show' + (bad ? ' is-bad' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.toast.className = 'fri-toast'; }, 3200);
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function relTime(iso) {
    var t = new Date(iso).getTime();
    if (!t || isNaN(t)) return '';
    var d = Math.floor((Date.now() - t) / 1000);
    if (d < 60) return '刚刚';
    if (d < 3600) return Math.floor(d / 60) + ' 分钟前';
    if (d < 86400) return Math.floor(d / 3600) + ' 小时前';
    if (d < 86400 * 30) return Math.floor(d / 86400) + ' 天前';
    var dt = new Date(t);
    return dt.getFullYear() + ' 年 ' + (dt.getMonth() + 1) + ' 月';
  }

  function humanError(err) {
    var s = (err && err.message) ? err.message : String(err);
    if (/Failed to fetch|NetworkError/i.test(s)) return '连不上服务器，等一下再试';
    if (/permission denied/i.test(s)) return '没有权限读这张表，让站主看一下授权';
    if (/parent_id.*does not exist|parent_id.*could not be found/i.test(s)) return '评论回复还没启用，请先执行 add-comment-replies.sql';
    return s.slice(0, 120);
  }

  function headers() {
    return { 'apikey': SB_KEY, 'Authorization': 'Bearer ' + SB_KEY };
  }

  function apiGet(path, query) {
    return fetch(API + path + (query ? '?' + query : ''), { headers: headers() })
      .then(function (r) {
        if (!r.ok) return r.text().then(function (t) { throw new Error(t.slice(0, 200)); });
        return r.json();
      });
  }

  function apiGetAll(path, query) {
    var pageSize = 200;
    var offset = 0;
    var all = [];
    function nextPage() {
      var q = (query ? query + '&' : '') + 'limit=' + pageSize + '&offset=' + offset;
      return apiGet(path, q).then(function (rows) {
        rows = rows || [];
        all = all.concat(rows);
        if (rows.length < pageSize) return all;
        offset += rows.length;
        return nextPage();
      });
    }
    return nextPage();
  }

  function byBatches(ids, fetchBatch) {
    var jobs = [];
    for (var i = 0; i < ids.length; i += 50) {
      jobs.push(fetchBatch(ids.slice(i, i + 50)));
    }
    return Promise.all(jobs).then(function (groups) {
      return Array.prototype.concat.apply([], groups);
    });
  }

  function quotedIds(ids) {
    return ids.map(function (id) { return '"' + id + '"'; }).join(',');
  }

  function directReplies(ids) {
    if (!ids.length) return Promise.resolve([]);
    return byBatches(ids, function (batch) {
      return apiGetAll('/comments',
        'select=id,moment_id,author,body,created_at,parent_id&parent_id=in.(' + quotedIds(batch) + ')' +
        '&author=neq.' + encodeURIComponent(ME) + '&order=created_at.desc');
    }).then(function (rows) {
      var seen = {};
      return rows.filter(function (row) {
        if (seen[row.id]) return false;
        seen[row.id] = true;
        return true;
      }).sort(function (a, b) {
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });
    });
  }

  function momentMap(comments, replies) {
    var seen = {};
    comments.concat(replies).forEach(function (c) { seen[c.moment_id] = true; });
    var ids = Object.keys(seen);
    if (!ids.length) return Promise.resolve({});
    return byBatches(ids, function (batch) {
      return apiGetAll('/moments',
        'select=id,caption,created_at&id=in.(' + quotedIds(batch) + ')&order=created_at.desc');
    }).then(function (rows) {
      var map = {};
      rows.forEach(function (m) { map[m.id] = m; });
      return map;
    });
  }

  function sourceText(comment, moments) {
    var moment = moments[comment.moment_id];
    var caption = moment && (moment.caption || '').trim();
    return '来源朋友圈：' + (caption || '一条照片动态');
  }

  /* ---------- 渲染 ---------- */

  function renderGrid(moments) {
    if (!moments.length) {
      el.grid.innerHTML = '';
      el.grid.hidden = true;
      el.emptyM.hidden = false;
      return;
    }
    el.emptyM.hidden = true;
    el.grid.hidden = false;
    var html = '';
    moments.forEach(function (m) {
      var cap = (m.caption || '').trim();
      html += '<a class="prof-cell" href="' + esc(m.image_url) + '" target="_blank" rel="noopener">' +
        '<img src="' + esc(m.image_url) + '" alt="' + esc(cap || '贴过的照片') + '" loading="lazy">' +
        (cap ? '<span class="prof-cell-cap">' + esc(cap) + '</span>' : '') +
        '<span class="prof-cell-time">' + esc(relTime(m.created_at)) + '</span>' +
        '</a>';
    });
    el.grid.innerHTML = html;
  }

  function renderReceived(list, myComments, moments) {
    if (!list.length) {
      el.received.innerHTML = '';
      el.received.hidden = true;
      el.emptyR.hidden = false;
      return;
    }
    el.emptyR.hidden = true;
    el.received.hidden = false;
    var mine = {};
    myComments.forEach(function (c) { mine[c.id] = c; });
    var html = '';
    list.forEach(function (c) {
      var parent = mine[c.parent_id];
      html += '<li class="prof-line">' +
        '<b>' + esc(c.author) + '</b>' +
        '<span class="prof-line-kind">回复我</span>' +
        '<span class="prof-line-body">' + esc(c.body) + '</span>' +
        '<span class="prof-line-time">' + esc(relTime(c.created_at)) + '</span>' +
        '<span class="prof-line-context">我的原话：' + esc(parent ? parent.body : '原评论') + '</span>' +
        '<span class="prof-line-source">' + esc(sourceText(c, moments)) + '</span>' +
        '</li>';
    });
    el.received.innerHTML = html;
  }

  function renderSaid(list, moments) {
    if (!list.length) {
      el.said.innerHTML = '';
      el.said.hidden = true;
      el.emptyS.hidden = false;
      return;
    }
    el.emptyS.hidden = true;
    el.said.hidden = false;
    var html = '';
    list.forEach(function (c) {
      html += '<li class="prof-line">' +
        '<span class="prof-line-kind">' + (c.parent_id ? '回复' : '评论') + '</span>' +
        '<span class="prof-line-body">' + esc(c.body) + '</span>' +
        '<span class="prof-line-time">' + esc(relTime(c.created_at)) + '</span>' +
        '<span class="prof-line-source">' + esc(sourceText(c, moments)) + '</span>' +
        '</li>';
    });
    el.said.innerHTML = html;
  }

  /* ---------- 圣诞树的访客 ---------- */

  function fmtNum(n) {
    return Number(n || 0).toLocaleString('zh-CN');
  }

  function pageName(p) {
    var s = String(p || '');
    if (s.indexOf('/christmas') > -1) return '圣诞树';
    if (s.indexOf('page-friends') > -1) return '朋友圈';
    if (s.indexOf('page-profile') > -1) return '我的主页';
    if (s.indexOf('page-gallery') > -1) return '照片桌';
    if (s.indexOf('login') > -1) return '登录页';
    return '首页';
  }

  function dayLabel(iso) {
    var p = String(iso || '').split('-');
    return p.length === 3 ? (Number(p[1])) + '/' + (Number(p[2])) : '';
  }

  function barsHtml(last7) {
    if (!last7.length) return '';
    var max = 1;
    last7.forEach(function (d) { max = Math.max(max, Number(d.count || 0)); });
    var todayIso = last7[last7.length - 1].day;
    var html = '';
    last7.forEach(function (d) {
      var c = Number(d.count || 0);
      var h = c ? Math.max(9, Math.round(c / max * 100)) : 3;
      html += '<div class="prof-bar' + (d.day === todayIso ? ' is-today' : '') + '">' +
        '<span class="prof-bar-track"><i style="height:' + h + '%" title="' +
        esc(d.day + ' · ' + c + ' 次') + '"></i></span>' +
        '<em>' + esc(dayLabel(d.day)) + '</em>' +
        '</div>';
    });
    return html;
  }

  /* 一块统计卡：标题 + 三个数 + 近七天柱状图 */
  function panel(scope, title, hint, data) {
    var last7 = Array.isArray(data.last7) ? data.last7 : [];
    var total = Number(data.total || 0);
    var today = Number(data.today || 0);
    var week = last7.reduce(function (s, d) { return s + Number(d.count || 0); }, 0);
    return '<article class="prof-visit is-' + scope + '">' +
      '<h3 class="prof-visit-title">' + esc(title) + '</h3>' +
      '<div class="prof-visit-nums">' +
        '<div><b>' + fmtNum(total) + '</b><span>一共打开</span></div>' +
        '<div><b>' + fmtNum(today) + '</b><span>今天</span></div>' +
        '<div><b>' + fmtNum(week) + '</b><span>近七天</span></div>' +
      '</div>' +
      '<div class="prof-visit-chart" role="img" aria-label="近七天每天的打开次数">' +
        barsHtml(last7) +
      '</div>' +
      '<p class="prof-visit-sub">' + esc(hint) + '</p>' +
      '</article>';
  }

  function postRpc(name, payload) {
    return fetch(API + '/rpc/' + name, {
      method: 'POST',
      headers: Object.assign({ 'Content-Type': 'application/json' }, headers()),
      body: JSON.stringify(payload || {})
    }).then(function (r) {
      if (!r.ok) return null;
      return r.json().catch(function () { return null; });
    });
  }

  /* 明细（可选）：库里建了 tree_visit_recent 才会显示，没建就安静跳过 */
  function loadRecent() {
    return postRpc('tree_visit_recent', { p_limit: 6 })
      .then(function (rows) {
        if (!Array.isArray(rows) || !rows.length || !el.vRecent) return;
        el.vRecent.innerHTML = rows.map(function (v) {
          var sc = v.screen ? String(v.screen).replace('x', '×') : '';
          return '<li class="prof-line">' +
            '<b>' + esc(pageName(v.path)) + '</b>' +
            '<span class="prof-line-body">' + esc(sc) + '</span>' +
            '<span class="prof-line-time">' + esc(relTime(v.created_at)) + '</span>' +
            '</li>';
        }).join('');
        el.vRecent.hidden = false;
      })
      .catch(function () {});
  }

  function sumTotal(a, b) {
    return fmtNum(Number(a && a.total || 0) + Number(b && b.total || 0));
  }

  function loadVisits() {
    if (!el.vGrid) return;

    postRpc('visit_stats_split')
      .then(function (rows) {
        if (!Array.isArray(rows) || !rows.length) throw new Error('no split');
        var tree = null, site = null;
        rows.forEach(function (r) {
          if (r.scope === 'tree') tree = r;
          else if (r.scope === 'site') site = r;
        });
        tree = tree || { total: 0, today: 0, last7: [] };
        site = site || { total: 0, today: 0, last7: [] };

        el.vGrid.innerHTML =
          panel('tree', '圣诞树', '打开 christmas 那棵树才算这里。', tree) +
          panel('site', '网站', '首页、朋友圈、照片桌这些页面算这里。', site);
        if (el.vTotal) el.vTotal.textContent = '共 ' + sumTotal(tree, site) + ' 次';
        return loadRecent();
      })
      .catch(function () {
        /* 库里还没有分开统计的函数时，先退回全站总数，不空着 */
        postRpc('tree_visit_stats')
          .then(function (data) {
            if (!data) throw new Error('no stats');
            el.vGrid.innerHTML = panel('site', '全站', '分开统计的函数还没建，这里先显示总数。', data);
            if (el.vTotal) el.vTotal.textContent = '共 ' + fmtNum(Number(data.total || 0)) + ' 次';
            return loadRecent();
          })
          .catch(function () {
            el.vGrid.innerHTML = '<p class="prof-visit-off">读不到访问数据，过一会儿再刷新看看。</p>';
          });
      });
  }

  /* ---------- 面板与本地设置 ---------- */

  function showPanel(name) {
    if (!/^(settings|about|stats|publications)$/.test(name)) name = 'publications';
    $$('[data-panel]').forEach(function (panel) {
      panel.hidden = panel.dataset.panel !== name;
    });
    $$('[data-panel-link]').forEach(function (tab) {
      var active = tab.dataset.panelLink === name;
      tab.setAttribute('aria-selected', active ? 'true' : 'false');
      tab.tabIndex = active ? 0 : -1;
    });
  }

  function bindTabs(selector, onSelect) {
    var tabs = $$(selector);
    tabs.forEach(function (tab, index) {
      tab.addEventListener('keydown', function (ev) {
        var next = -1;
        if (ev.key === 'ArrowRight' || ev.key === 'ArrowDown') next = (index + 1) % tabs.length;
        if (ev.key === 'ArrowLeft' || ev.key === 'ArrowUp') next = (index - 1 + tabs.length) % tabs.length;
        if (ev.key === 'Home') next = 0;
        if (ev.key === 'End') next = tabs.length - 1;
        if (next < 0) return;
        ev.preventDefault();
        tabs[next].focus();
        onSelect(tabs[next]);
      });
    });
  }

  function bindPanels() {
    var tabs = $$('[data-panel-link]');
    tabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        showPanel(tab.dataset.panelLink);
      });
    });
    bindTabs('[data-panel-link]', function (tab) { tab.click(); });
    window.addEventListener('hashchange', function () {
      showPanel(location.hash.slice(1));
    });
    showPanel(location.hash.slice(1));

    var sideTabs = $('.prof-tabs');
    function syncOrientation() {
      if (sideTabs) sideTabs.setAttribute('aria-orientation', window.innerWidth <= 820 ? 'horizontal' : 'vertical');
    }
    window.addEventListener('resize', syncOrientation);
    syncOrientation();
  }

  function showPublication(name) {
    if (!/^(moments|comments|replies)$/.test(name)) name = 'moments';
    $$('[data-publication]').forEach(function (panel) {
      panel.hidden = panel.dataset.publication !== name;
    });
    $$('[data-pub-tab]').forEach(function (tab) {
      var active = tab.dataset.pubTab === name;
      tab.classList.toggle('is-on', active);
      tab.setAttribute('aria-selected', active ? 'true' : 'false');
      tab.tabIndex = active ? 0 : -1;
    });
  }

  function bindPublicationTabs() {
    $$('[data-pub-tab]').forEach(function (tab) {
      tab.addEventListener('click', function () { showPublication(tab.dataset.pubTab); });
    });
    bindTabs('[data-pub-tab]', function (tab) { showPublication(tab.dataset.pubTab); });
    showPublication('moments');
  }

  function syncSettings(settings) {
    if (!el.ambience) return;
    el.ambience.checked = settings.ambience;
    el.compact.checked = settings.compactPhotos;
    el.sort.value = settings.momentSort;
  }

  function saveSettings() {
    try {
      var next = window.SugarSettings.set({
        ambience: el.ambience.checked,
        compactPhotos: el.compact.checked,
        momentSort: el.sort.value
      });
      syncSettings(next);
      el.settingsHint.textContent = '已保存，回到首页后自动生效。';
    } catch (e) {
      el.settingsHint.textContent = '浏览器不让保存设置，这次修改只在当前页面有效。';
      toast('设置没有保存下来', true);
    }
  }

  function bindSettings() {
    if (!el.ambience) return;
    if (!window.SugarSettings) {
      el.settingsHint.textContent = '设置模块没有加载，请刷新后再试。';
      return;
    }
    syncSettings(window.SugarSettings.get());
    [el.ambience, el.compact, el.sort].forEach(function (input) {
      input.addEventListener('change', saveSettings);
    });
    el.resetSettings.addEventListener('click', function () {
      try {
        syncSettings(window.SugarSettings.reset());
        el.settingsHint.textContent = '已恢复默认设置，本地照片和收藏都没有动。';
      } catch (e) {
        el.settingsHint.textContent = '浏览器不让保存设置，暂时没有重置成功。';
        toast('设置没有重置成功', true);
      }
    });
  }

  /* ---------- 主流程 ---------- */

  function load() {
    if (!ME) {
      el.meta.textContent = '没认出来你是谁，回登录页重新进来一下。';
      toast('没有读到登录身份', true);
      return;
    }

    el.whoami.textContent = ME;
    el.av.textContent = ME.charAt(0).toUpperCase();
    el.name.textContent = ME;
    el.meta.textContent = ME === 'wusha'
      ? '站主 · 这个罐子是你起的头'
      : '来串门的朋友 · 随手留一句就走';

    var momentsP = apiGetAll('/moments',
      'select=id,image_url,caption,created_at&author=eq.' + encodeURIComponent(ME) +
      '&order=created_at.desc');
    var saidP = apiGetAll('/comments',
      'select=id,moment_id,body,created_at,parent_id&author=eq.' + encodeURIComponent(ME) +
      '&order=created_at.desc');

    Promise.all([momentsP, saidP])
      .then(function (result) {
        var moments = result[0] || [];
        var said = result[1] || [];
        var myIds = said.map(function (c) { return c.id; });
        return directReplies(myIds).then(function (received) {
          return momentMap(said, received).then(function (momentsById) {
            return { moments: moments, said: said, received: received, momentsById: momentsById };
          });
        });
      })
      .then(function (data) {
        renderGrid(data.moments);
        renderSaid(data.said, data.momentsById);
        renderReceived(data.received, data.said, data.momentsById);

        [el.statM, el.contentM, el.pubM].forEach(function (node) {
          node.textContent = fmtNum(data.moments.length);
        });
        [el.statC, el.contentC, el.pubC].forEach(function (node) {
          node.textContent = fmtNum(data.said.length);
        });
        [el.statR, el.contentR, el.pubR].forEach(function (node) {
          node.textContent = fmtNum(data.received.length);
        });
        el.myCount.textContent = fmtNum(data.moments.length) + ' 张';
      })
      .catch(function (err) {
        var message = humanError(err);
        el.meta.textContent = '没读出来：' + message;
        el.grid.hidden = false;
        el.grid.innerHTML = '<p class="prof-empty">没读出来：' + esc(message) + '<br>请刷新后再试。</p>';
        el.emptyM.hidden = true;
        el.said.hidden = false;
        el.said.innerHTML = '<li class="prof-empty">评论没有读出来，请刷新后再试。</li>';
        el.emptyS.hidden = true;
        el.received.hidden = false;
        el.received.innerHTML = '<li class="prof-empty">回复没有读出来，请刷新后再试。</li>';
        el.emptyR.hidden = true;
        [el.statM, el.statC, el.statR, el.contentM, el.contentC, el.contentR, el.pubM, el.pubC, el.pubR].forEach(function (node) {
          node.textContent = '—';
        });
        el.myCount.textContent = '—';
        toast('加载失败，等一下再试', true);
      });
  }

  function logout() {
    try {
      sessionStorage.removeItem('sugar-lane:key');
      sessionStorage.removeItem('sugar-lane:user');
    } catch (e) {}
    location.replace('login.html');
  }

  if (el.logout) el.logout.addEventListener('click', logout);
  function boot() {
    bindPanels();
    bindPublicationTabs();
    bindSettings();
    load();
    loadVisits();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
