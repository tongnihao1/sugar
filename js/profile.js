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
    vTotalN:  $('#visitTotalNum'),
    vToday:   $('#visitToday'),
    vWeek:    $('#visitWeek'),
    vChart:   $('#visitChart'),
    vRecent:  $('#visitRecent')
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

  function renderReceived(list) {
    if (!list.length) {
      el.received.innerHTML = '';
      el.received.hidden = true;
      el.emptyR.hidden = false;
      return;
    }
    el.emptyR.hidden = true;
    el.received.hidden = false;
    var html = '';
    list.forEach(function (c) {
      html += '<li class="prof-line">' +
        '<b>' + esc(c.author) + '</b>' +
        '<span class="prof-line-body">' + esc(c.body) + '</span>' +
        '<span class="prof-line-time">' + esc(relTime(c.created_at)) + '</span>' +
        '</li>';
    });
    el.received.innerHTML = html;
  }

  function renderSaid(list) {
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
        '<span class="prof-line-body">' + esc(c.body) + '</span>' +
        '<span class="prof-line-time">' + esc(relTime(c.created_at)) + '</span>' +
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

  function renderChart(last7) {
    if (!el.vChart) return;
    if (!last7.length) { el.vChart.innerHTML = ''; return; }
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
    el.vChart.innerHTML = html;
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

  function loadVisits() {
    if (!el.vChart) return;
    postRpc('tree_visit_stats')
      .then(function (data) {
        if (!data) throw new Error('no stats');
        var total = Number(data.total || 0);
        var today = Number(data.today || 0);
        var last7 = Array.isArray(data.last7) ? data.last7 : [];
        var week = last7.reduce(function (s, d) { return s + Number(d.count || 0); }, 0);

        el.vTotalN.textContent = fmtNum(total);
        el.vToday.textContent = fmtNum(today);
        el.vWeek.textContent = fmtNum(week);
        renderChart(last7);
        return loadRecent();
      })
      .catch(function () {
        if (el.vChart) el.vChart.innerHTML = '<p class="prof-visit-off">读不到访问数据，过一会儿再刷新看看。</p>';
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

    var q = 'select=id,image_url,caption,created_at&author=eq.' +
      encodeURIComponent(ME) + '&order=created_at.desc&limit=200';

    apiGet('/moments', q)
      .then(function (moments) {
        moments = moments || [];
        renderGrid(moments);
        el.statM.textContent = moments.length;
        el.myCount.textContent = moments.length + ' 张';

        var ids = moments.map(function (m) { return '"' + m.id + '"'; }).join(',');

        var saidP = apiGet('/comments',
          'select=id,moment_id,body,created_at&author=eq.' + encodeURIComponent(ME) +
          '&order=created_at.desc&limit=200')
          .then(function (rows) {
            rows = rows || [];
            renderSaid(rows);
            el.statC.textContent = rows.length;
          });

        var recvP = (ids
          ? apiGet('/comments',
              'select=id,moment_id,author,body,created_at&moment_id=in.(' + ids + ')' +
              '&author=neq.' + encodeURIComponent(ME) +
              '&order=created_at.desc&limit=200')
          : Promise.resolve([]))
          .then(function (rows) {
            rows = rows || [];
            renderReceived(rows);
            el.statR.textContent = rows.length;
          });

        return Promise.all([saidP, recvP]);
      })
      .catch(function (err) {
        el.meta.textContent = '没读出来：' + humanError(err);
        el.grid.innerHTML = '';
        el.received.innerHTML = '';
        el.said.innerHTML = '';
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
  function boot() { load(); loadVisits(); }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
