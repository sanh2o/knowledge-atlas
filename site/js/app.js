/* KnowledgeAtlas (VidyaVishwa) v2.0 — Main Runtime, Theme, Routing & Vivid Inspector Drawer */
window.KA_TABS = window.KA_TABS || {};

(function () {
  'use strict';

  var STORAGE_MASTERY = 'ka_mastery_v1';
  var STORAGE_LANG = 'ka_lang_v1';
  var STORAGE_BRIDGE = 'ka_bridge_v1';
  var STORAGE_THEME = 'ka_theme_v2'; // v2.0 defaults to Luminous Deep Cosmos ('night')

  var VALID_TABS = ['universe', 'compare', 'harness', 'audit', 'sources'];
  var i18nLib = window.KA_I18N;
  var esc = i18nLib.escapeHtml;

  var langListeners = [];
  var themeListeners = [];
  var activeTab = 'universe';
  var activeDrawerNodeId = null;
  var quizAnswers = {};
  var toastTimer = null;

  function safeGet(key, fallback) {
    try {
      var val = localStorage.getItem(key);
      return val !== null ? val : fallback;
    } catch (_) { return fallback; }
  }

  function safeSet(key, val) {
    try { localStorage.setItem(key, val); } catch (_) {}
  }

  function hexToRgba(hex, alpha) {
    if (!hex || hex.charAt(0) !== '#') return 'rgba(20,184,166,' + alpha + ')';
    var r = parseInt(hex.slice(1, 3), 16);
    var g = parseInt(hex.slice(3, 5), 16);
    var b = parseInt(hex.slice(5, 7), 16);
    return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')';
  }

  function domainColor(domainId) {
    if (window.KA_GRAPH && window.KA_GRAPH.getDomainColor) {
      return window.KA_GRAPH.getDomainColor(domainId, window.KA ? window.KA.theme : 'night');
    }
    var dom = window.KA && window.KA.domainMap && window.KA.domainMap[domainId];
    return (dom && dom.color) ? dom.color : '#14B8A6';
  }

  function getMastery() {
    try {
      var parsed = JSON.parse(safeGet(STORAGE_MASTERY, '{}'));
      return (parsed && typeof parsed === 'object') ? parsed : {};
    } catch (_) { return {}; }
  }

  function setMastery(nodeId, score, total) {
    var m = getMastery();
    m[nodeId] = { score: Number(score) || 0, total: Number(total) || 5, updated_at: new Date().toISOString() };
    safeSet(STORAGE_MASTERY, JSON.stringify(m));
    if (window.KA_TABS.universe && window.KA_TABS.universe.refreshMastery) {
      window.KA_TABS.universe.refreshMastery();
    }
    return m;
  }

  function clearMastery() {
    safeSet(STORAGE_MASTERY, '{}');
    if (window.KA_TABS.universe && window.KA_TABS.universe.refreshMastery) {
      window.KA_TABS.universe.refreshMastery();
    }
  }

  function showToast(msg) {
    var el = document.getElementById('ka-toast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 2600);
  }

  function showTooltip(html, evt) {
    var tt = document.getElementById('ka-tooltip');
    if (!tt) return;
    tt.innerHTML = html;
    tt.hidden = false;
    var pad = 14;
    var x = (evt && evt.clientX != null ? evt.clientX : 100) + pad;
    var y = (evt && evt.clientY != null ? evt.clientY : 100) + pad;
    var rect = tt.getBoundingClientRect();
    if (x + rect.width > window.innerWidth - 10) x = Math.max(10, (evt.clientX || 0) - rect.width - pad);
    if (y + rect.height > window.innerHeight - 10) y = Math.max(10, (evt.clientY || 0) - rect.height - pad);
    tt.style.left = x + 'px';
    tt.style.top = y + 'px';
  }

  function hideTooltip() {
    var tt = document.getElementById('ka-tooltip');
    if (tt) tt.hidden = true;
  }

  function parseRoute() {
    var rawHash = (window.location.hash || '').replace(/^#/, '');
    var tabPart = rawHash;
    var hashQuery = '';
    var qIdx = rawHash.indexOf('?');
    if (qIdx !== -1) { tabPart = rawHash.slice(0, qIdx); hashQuery = rawHash.slice(qIdx + 1); }
    var tab = VALID_TABS.indexOf(tabPart) !== -1 ? tabPart : 'universe';
    var params = new URLSearchParams(window.location.search || '');
    var hParams = new URLSearchParams(hashQuery);
    var nodeId = hParams.get('node') || params.get('node') || null;
    return { tab: tab, nodeId: nodeId };
  }

  function setHash(tabId, nodeId) {
    var target = '#' + tabId + (nodeId ? '?node=' + encodeURIComponent(nodeId) : '');
    if (window.location.hash !== target) {
      try { history.replaceState(null, '', target); } catch (_) { window.location.hash = target; }
    }
  }

  function applyTheme(theme) {
    var t = theme === 'mineral' ? 'mineral' : 'night';
    window.KA.theme = t;
    document.documentElement.setAttribute('data-theme', t);
    safeSet(STORAGE_THEME, t);

    var moon = document.getElementById('theme-icon-moon');
    var sun = document.getElementById('theme-icon-sun');
    if (moon && sun) {
      // In Cosmos (night), show Sun icon (click to switch to Daylight); in Daylight (mineral), show Moon icon
      sun.classList.toggle('hidden', t !== 'night');
      moon.classList.toggle('hidden', t === 'night');
    }
    var metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', t === 'night' ? '#0A1020' : '#F8F5EE');

    if (window.KA_TABS.universe && window.KA_TABS.universe.refreshTheme) {
      window.KA_TABS.universe.refreshTheme();
    }
    if (activeDrawerNodeId) renderInspector(activeDrawerNodeId);
    themeListeners.forEach(function (fn) {
      try { fn(t); } catch (_) {}
    });
  }

  function applyChromeTranslations() {
    var ctx = window.KA;
    var titleEl = document.getElementById('app-title');
    var subEl = document.getElementById('app-subtitle');
    var bridgeLbl = document.getElementById('bilingual-toggle-label');
    if (titleEl) titleEl.textContent = ctx.t('app_title');
    if (subEl) subEl.textContent = ctx.t('app_subtitle');
    if (bridgeLbl) bridgeLbl.textContent = ctx.t('bilingual_bridge');

    document.querySelectorAll('.tab-btn .tab-label[data-i18n]').forEach(function (el) {
      el.textContent = ctx.t(el.getAttribute('data-i18n'));
    });

    var langMeta = i18nLib.getLangMeta(ctx.i18n, ctx.lang);
    document.documentElement.setAttribute('lang', ctx.lang);
    document.documentElement.setAttribute('dir', langMeta.dir || 'ltr');
  }

  function notifyLangChange() {
    applyChromeTranslations();
    if (window.KA_TABS.universe && window.KA_TABS.universe.refreshLanguage) {
      window.KA_TABS.universe.refreshLanguage();
    }
    if (activeTab !== 'universe') renderTabPanel(activeTab, null);
    if (activeDrawerNodeId) renderInspector(activeDrawerNodeId);
    langListeners.forEach(function (fn) {
      try { fn(window.KA.lang, window.KA.bilingualBridge); } catch (_) {}
    });
  }

  function renderTabPanel(tabId, opts) {
    var panelEl = document.getElementById('panel-' + tabId);
    if (!panelEl) return;
    var mod = window.KA_TABS[tabId];
    if (mod && typeof mod.render === 'function') {
      try {
        mod.render(panelEl, window.KA, opts || {});
      } catch (err) {
        panelEl.innerHTML =
          '<div class="folio-card error-state">' +
            '<h3 class="serif">Unable to render ' + esc(tabId) + '</h3>' +
            '<p class="mono" style="font-size:12px">' + esc(err && err.message ? err.message : String(err)) + '</p>' +
          '</div>';
      }
    } else {
      panelEl.innerHTML = '<div class="folio-card empty-state"><p>Module <code>tab_' + esc(tabId) + '.js</code> not loaded.</p></div>';
    }
  }

  function navigateTab(tabId, opts) {
    var target = VALID_TABS.indexOf(tabId) !== -1 ? tabId : 'universe';
    activeTab = target;

    var mainEl = document.getElementById('main-content');
    var footerEl = document.getElementById('site-footer');
    if (mainEl) mainEl.classList.toggle('is-universe', target === 'universe');
    if (footerEl) footerEl.classList.toggle('is-universe-hidden', target === 'universe');

    document.querySelectorAll('.tab-btn').forEach(function (btn) {
      var isMatch = btn.getAttribute('data-tab') === target;
      btn.classList.toggle('active', isMatch);
      btn.setAttribute('aria-selected', isMatch ? 'true' : 'false');
    });

    VALID_TABS.forEach(function (id) {
      var p = document.getElementById('panel-' + id);
      if (!p) return;
      p.hidden = (id !== target);
      p.classList.toggle('active', id === target);
    });

    hideTooltip();
    setHash(target, opts && opts.nodeId ? opts.nodeId : null);
    renderTabPanel(target, opts);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  /* ==================== VIVID DOMAIN-BANNER INSPECTOR DRAWER ==================== */
  function statusBadgeClass(status) {
    if (status === 'ahead') return 'status-ahead';
    if (status === 'at_median' || status === 'covered') return 'status-at';
    if (status === 'behind') return 'status-behind';
    if (status === 'partial' || status === 'estimated') return 'status-partial';
    return 'status-omitted';
  }

  function transBadgeClass(t) {
    if (t === 'OPEN_FULL') return 'trans-open';
    if (t === 'OPEN_PARTIAL') return 'trans-partial';
    if (t === 'FRAGMENTED') return 'trans-fragmented';
    return 'trans-proprietary';
  }

  function transLabel(t) {
    var ctx = window.KA;
    if (t === 'OPEN_FULL') return ctx.t('open_full');
    if (t === 'OPEN_PARTIAL') return ctx.t('open_partial');
    if (t === 'FRAGMENTED') return ctx.t('fragmented');
    return ctx.t('proprietary_estimated');
  }

  function closeDrawer() {
    activeDrawerNodeId = null;
    var drawer = document.getElementById('node-drawer');
    var bd = document.getElementById('drawer-backdrop');
    if (drawer) drawer.hidden = true;
    if (bd) bd.hidden = true;
    if (window.KA_TABS.universe && window.KA_TABS.universe.setSelectedNode) {
      window.KA_TABS.universe.setSelectedNode(null);
    }
  }

  function openNode(nodeId, opts) {
    var ctx = window.KA;
    if (!ctx.nodeMap || !ctx.nodeMap[nodeId]) return;
    if (opts && opts.focusGraph && activeTab !== 'universe') {
      navigateTab('universe', { focusNodeId: nodeId });
    } else if (opts && opts.focusGraph && window.KA_TABS.universe && window.KA_TABS.universe.focusNode) {
      window.KA_TABS.universe.focusNode(nodeId);
    } else if (window.KA_TABS.universe && window.KA_TABS.universe.setSelectedNode) {
      window.KA_TABS.universe.setSelectedNode(nodeId);
    }

    activeDrawerNodeId = nodeId;
    var drawer = document.getElementById('node-drawer');
    var bd = document.getElementById('drawer-backdrop');
    if (drawer) drawer.hidden = false;
    if (bd) bd.hidden = false;
    renderInspector(nodeId);
    var body = document.getElementById('drawer-body');
    if (body) body.scrollTop = 0;
  }

  function ageToPct(age) {
    var minAge = 3, maxAge = 28;
    return ((Math.max(minAge, Math.min(maxAge, age)) - minAge) / (maxAge - minAge)) * 100;
  }

  function renderInspector(nodeId) {
    var ctx = window.KA;
    var node = ctx.nodeMap[nodeId];
    if (!node) return;
    var col = domainColor(node.domain);
    var mastery = getMastery()[node.id];

    var drawerEl = document.getElementById('node-drawer');
    if (drawerEl) {
      drawerEl.style.setProperty('--drawer-accent', col);
      drawerEl.style.setProperty('--drawer-accent-soft', hexToRgba(col, ctx.theme === 'mineral' ? 0.13 : 0.22));
    }

    var pillsEl = document.getElementById('drawer-pills');
    var titleEl = document.getElementById('drawer-title');
    var natEl = document.getElementById('drawer-native-term');
    var quickEl = document.getElementById('drawer-quick-actions');
    var bodyEl = document.getElementById('drawer-body');

    pillsEl.innerHTML =
      '<span class="badge" style="border-color:' + esc(col) + ';color:' + esc(col) + '"><span class="badge-dot" style="background:' + esc(col) + '"></span>' + esc(ctx.domainLabel(node.domain)) + '</span>' +
      '<span class="badge mono">' + esc(node.stage) + ' · ' + esc(ctx.stageLabel(node.stage)) + '</span>' +
      '<span class="badge mono">' + esc(node.est_hours || '—') + 'h</span>' +
      (node.global_median_age != null ? '<span class="badge status-at mono">Median ' + esc(node.global_median_age) + 'y</span>' : '') +
      (mastery ? '<span class="badge ' + (mastery.score >= 4 ? 'status-covered' : 'status-partial') + ' mono">' + mastery.score + '/' + mastery.total + ' ' + esc(ctx.t('quiz_pass')) + '</span>' : '');

    titleEl.textContent = node.title;
    var nativeTxt = (ctx.lang !== 'en' && node.terms && node.terms[ctx.lang]) ? node.terms[ctx.lang] : '';
    var altScripts = node.terms ? Object.keys(node.terms).filter(function (k) { return k === 'hi' || k === 'ta' || k === 'zh' || k === 'ja'; }) : [];
    if (nativeTxt) {
      natEl.textContent = nativeTxt;
      natEl.hidden = false;
    } else if (altScripts.length) {
      natEl.innerHTML = '<span class="muted" style="font-size:12px;font-weight:400">' + altScripts.map(function (k) { return esc(node.terms[k]); }).join(' · ') + '</span>';
      natEl.hidden = false;
    } else {
      natEl.hidden = true;
    }

    if (quickEl) {
      quickEl.innerHTML =
        '<button type="button" class="btn btn-sm btn-primary" id="dq-trace-btn">✦ Trace from Age 3</button>' +
        '<button type="button" class="btn btn-sm" id="dq-quiz-btn">✓ Jump to 5Q Gate</button>' +
        '<button type="button" class="btn btn-sm" id="dq-translate-btn">Translate</button>';
      quickEl.querySelector('#dq-trace-btn').addEventListener('click', function () {
        navigateTab('harness', { nodeId: node.id });
        closeDrawer();
      });
      quickEl.querySelector('#dq-quiz-btn').addEventListener('click', function () {
        var qsEl = bodyEl.querySelector('#drawer-quiz-section');
        if (qsEl) qsEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      quickEl.querySelector('#dq-translate-btn').addEventListener('click', function () {
        openTranslateHelper(node.title + '\n\n' + (node.summary || '') + '\n\nWhy it matters: ' + (node.why_it_matters || ''));
      });
    }

    var intraSet = new Set(node.prereqs || []);
    var allPrereqs = node.all_prereqs || node.prereqs || [];
    var prereqHtml = allPrereqs.length
      ? '<div class="chip-cloud">' + allPrereqs.map(function (pid) {
          var pn = ctx.nodeMap[pid];
          if (!pn) return '';
          var isCross = !intraSet.has(pid);
          return '<button type="button" class="node-jump-pill' + (isCross ? ' is-cross' : '') + '" data-jump-node="' + esc(pid) + '">' +
            '<span class="stage-tag">' + esc(pn.stage) + '</span>' +
            '<span>' + esc(ctx.term(pn)) + '</span>' +
          '</button>';
        }).join('') + '</div>'
      : '<p class="muted" style="font-size:12.5px">' + esc(ctx.t('no_prereqs')) + '</p>';

    var unlocks = node.unlocks || [];
    var unlocksHtml = unlocks.length
      ? '<div class="chip-cloud">' + unlocks.map(function (uid) {
          var un = ctx.nodeMap[uid];
          if (!un) return '';
          var isCross = un.domain !== node.domain;
          return '<button type="button" class="node-jump-pill' + (isCross ? ' is-cross' : '') + '" data-jump-node="' + esc(uid) + '">' +
            '<span class="stage-tag">' + esc(un.stage) + '</span>' +
            '<span>' + esc(ctx.term(un)) + '</span>' +
          '</button>';
        }).join('') + '</div>'
      : '<p class="muted" style="font-size:12.5px">Frontier / terminal concept — open research horizon.</p>';

    var boardsObj = node.boards || {};
    var boardIds = Object.keys(boardsObj).sort(function (a, b) {
      var ca = ctx.curriculaMap[a] || {};
      var cb = ctx.curriculaMap[b] || {};
      if (ca.region !== cb.region) return ca.region === 'india' ? -1 : 1;
      return (ca.short_name || a).localeCompare(cb.short_name || b);
    });
    var medPct = node.global_median_age != null ? ageToPct(node.global_median_age) : null;
    var boardsHtml = boardIds.length
      ? '<div class="board-bars-list">' + boardIds.map(function (bid) {
          var rec = boardsObj[bid];
          var bd = (node.board_deltas && node.board_deltas[bid]) || {};
          var status = bd.status_vs_median || rec.status || 'omitted';
          var dotColor = status === 'ahead' ? 'var(--teal)' : (status === 'at_median' ? 'var(--sage)' : (status === 'behind' ? 'var(--terracotta)' : 'var(--ink-muted)'));
          var depth = Math.max(0, Math.min(3, Number(rec.depth) || 0));
          var pips = '';
          for (var d = 1; d <= 3; d++) pips += '<span class="depth-pip' + (d <= depth ? ' filled' : '') + '"></span>';
          var deltaTxt = bd.delta_years != null ? ((bd.delta_years > 0 ? '+' : '') + bd.delta_years + 'y') : ctx.t(status, status);

          return (
            '<div class="board-bar-row">' +
              '<div class="board-bar-top">' +
                '<span class="board-bar-name">' + esc(ctx.boardName(bid)) + '</span>' +
                '<span class="board-bar-meta">' +
                  (rec.grade ? '<span class="mono muted" style="font-size:10.5px">' + esc(rec.grade) + '</span>' : '') +
                  '<span class="depth-pips" title="Depth ' + depth + '/3">' + pips + '</span>' +
                  '<span class="badge ' + statusBadgeClass(status) + '" style="padding:1.5px 6px;font-size:10px">' + esc(deltaTxt) + '</span>' +
                '</span>' +
              '</div>' +
              '<div class="age-track">' +
                (medPct != null ? '<div class="age-median-line" style="left:' + medPct.toFixed(1) + '%" title="Global Median: ' + esc(node.global_median_age) + 'y"></div>' : '') +
                (rec.age != null ? '<div class="age-dot" style="left:' + ageToPct(rec.age).toFixed(1) + '%;background:' + dotColor + '" title="Age ' + esc(rec.age) + '"></div>' : '') +
              '</div>' +
              '<div class="age-scale-labels"><span>3y</span><span>' + (rec.age != null ? ('Age ' + rec.age) : 'Not taught / omitted') + '</span><span>28y+</span></div>' +
              (rec.note ? '<div class="board-note">' + esc(rec.note) + '</div>' : '') +
            '</div>'
          );
        }).join('') + '</div>'
      : '<p class="muted" style="font-size:12.5px">No formal board mappings recorded (Frontier horizon).</p>';

    var issues = node.issues || [];
    var issuesHtml = issues.length
      ? issues.map(function (iss) {
          var sevCls = iss.severity === 'high' ? 'sev-high' : (iss.severity === 'medium' ? 'sev-medium' : 'sev-low');
          var brdTxt = (iss.boards || []).map(function (b) { return ctx.boardName(b); }).join(', ');
          return (
            '<div class="issue-item">' +
              '<div class="issue-item-head">' +
                '<span class="badge ' + sevCls + '">' + esc((iss.severity || 'low').toUpperCase()) + '</span>' +
                '<span class="badge">' + esc(ctx.issueLabel(iss.type)) + '</span>' +
              '</div>' +
              '<div>' + esc(iss.detail) + '</div>' +
              (brdTxt ? '<div class="muted mono" style="font-size:10px;margin-top:4px">' + esc(brdTxt) + '</div>' : '') +
            '</div>'
          );
        }).join('')
      : '<p class="muted" style="font-size:12.5px">No major curricular friction issues flagged for this concept.</p>';

    var sources = node.sources || [];
    var sourcesHtml = sources.length
      ? sources.map(function (s) {
          return (
            '<div class="source-item">' +
              '<a href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer">' + esc(s.label) + ' ↗</a>' +
              '<span class="badge ' + transBadgeClass(s.transparency) + '">' + esc(transLabel(s.transparency)) + '</span>' +
            '</div>'
          );
        }).join('')
      : '<p class="muted" style="font-size:12.5px">No primary source URLs listed.</p>';

    var qs = node.mastery_5q || [];
    if (!quizAnswers[node.id]) quizAnswers[node.id] = {};
    var ansMap = quizAnswers[node.id];
    var answeredCount = Object.keys(ansMap).length;
    var correctCount = 0;
    qs.forEach(function (q, idx) { if (ansMap[idx] === q.answer_idx) correctCount++; });

    var quizHtml = '';
    if (qs.length) {
      quizHtml +=
        '<div class="quiz-score-banner">' +
          '<span><strong>Score:</strong> <span class="mono" id="drawer-quiz-score">' + correctCount + '/' + qs.length + '</span> (' + answeredCount + ' answered)</span>' +
          '<button type="button" class="btn btn-sm" id="drawer-quiz-reset">Reset Quiz</button>' +
        '</div>';

      qs.forEach(function (q, qIdx) {
        var chosen = ansMap[qIdx];
        var isAnswered = chosen !== undefined;
        var isCorrect = isAnswered && chosen === q.answer_idx;
        var remNode = q.remediation_node_id ? ctx.nodeMap[q.remediation_node_id] : null;
        var letters = ['A', 'B', 'C', 'D'];
        var cardCls = 'quiz-card' + (isAnswered ? (isCorrect ? ' answered-correct' : ' answered-wrong') : '');

        quizHtml +=
          '<div class="' + cardCls + '" data-q-idx="' + qIdx + '">' +
            '<div class="quiz-card-head">' +
              '<span class="badge mono">Q' + (qIdx + 1) + ' · L' + esc(q.level || (qIdx + 1)) + '</span>' +
              (isAnswered
                ? '<span class="badge ' + (isCorrect ? 'status-covered' : 'status-behind') + '">' + (isCorrect ? 'Correct' : 'Needs Review') + '</span>'
                : '') +
            '</div>' +
            '<p class="quiz-q">' + esc(q.q) + '</p>' +
            '<div class="quiz-options">' +
              (q.options || []).map(function (opt, oIdx) {
                var cls = 'quiz-option';
                if (isAnswered) {
                  if (oIdx === q.answer_idx) cls += ' correct';
                  else if (oIdx === chosen) cls += ' wrong';
                }
                return '<button type="button" class="' + cls + '" data-quiz-opt="' + qIdx + ':' + oIdx + '"' + (isAnswered ? ' disabled' : '') + '>' +
                  '<span class="quiz-opt-key">' + letters[oIdx] + '.</span><span>' + esc(opt) + '</span></button>';
              }).join('') +
            '</div>' +
            (isAnswered
              ? '<div class="quiz-explain' + (isCorrect ? '' : ' is-wrong') + '">' + esc(q.explanation || '') + '</div>' +
                (!isCorrect && remNode && remNode.id !== node.id
                  ? '<button type="button" class="btn quiz-trace-btn" data-jump-node="' + esc(remNode.id) + '">' +
                      '<span>' + esc(ctx.t('quiz_trace_prereq')) + ' → <strong>' + esc(remNode.title) + '</strong></span>' +
                      '<span class="mono">' + esc(remNode.stage) + '</span>' +
                    '</button>'
                  : '')
              : '') +
          '</div>';
      });
    }

    bodyEl.innerHTML =
      '<div class="drawer-section">' +
        '<p>' + esc(node.summary || '') + '</p>' +
        (node.why_it_matters ? '<div class="drawer-why-box"><strong>' + esc(ctx.t('why_it_matters')) + '</strong>' + esc(node.why_it_matters) + '</div>' : '') +
      '</div>' +
      '<div class="drawer-section"><h3><span>' + esc(ctx.t('prereqs')) + '</span><span class="mono">' + allPrereqs.length + '</span></h3>' + prereqHtml + '</div>' +
      '<div class="drawer-section"><h3><span>' + esc(ctx.t('unlocks')) + '</span><span class="mono">' + unlocks.length + '</span></h3>' + unlocksHtml + '</div>' +
      '<div class="drawer-section"><h3><span>' + esc(ctx.t('boards_coverage')) + '</span><span class="mono">' + (node.global_median_age != null ? ('Median ' + node.global_median_age + 'y') : 'No benchmark') + '</span></h3>' + boardsHtml + '</div>' +
      '<div class="drawer-section"><h3><span>' + esc(ctx.t('issues')) + '</span><span class="mono">' + issues.length + '</span></h3>' + issuesHtml + '</div>' +
      '<div class="drawer-section"><h3><span>' + esc(ctx.t('sources')) + '</span><span class="mono">' + sources.length + '</span></h3>' + sourcesHtml + '</div>' +
      '<div class="drawer-section" id="drawer-quiz-section"><h3><span>' + esc(ctx.t('quiz_title')) + '</span><span class="mono">' + qs.length + ' Qs</span></h3>' + quizHtml + '</div>';

    bodyEl.querySelectorAll('[data-jump-node]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        openNode(btn.getAttribute('data-jump-node'), { focusGraph: activeTab === 'universe' });
      });
    });

    bodyEl.querySelectorAll('[data-quiz-opt]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var parts = btn.getAttribute('data-quiz-opt').split(':');
        var qIdx = parseInt(parts[0], 10);
        var oIdx = parseInt(parts[1], 10);
        ansMap[qIdx] = oIdx;
        var score = 0;
        qs.forEach(function (q, i) { if (ansMap[i] === q.answer_idx) score++; });
        setMastery(node.id, score, qs.length);
        var scrollPos = bodyEl.scrollTop;
        renderInspector(node.id);
        bodyEl.scrollTop = scrollPos;
      });
    });

    var resetBtn = bodyEl.querySelector('#drawer-quiz-reset');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        quizAnswers[node.id] = {};
        var scrollPos = bodyEl.scrollTop;
        renderInspector(node.id);
        bodyEl.scrollTop = scrollPos;
      });
    }
  }

  /* ==================== TRANSLATE HELPER MODAL ==================== */
  function openTranslateHelper(sampleText) {
    var bd = document.getElementById('translate-modal-backdrop');
    var body = document.getElementById('translate-modal-body');
    if (!bd || !body) return;
    body.innerHTML = i18nLib.buildTranslateHelperHtml(window.KA, sampleText);
    bd.hidden = false;

    var copyBtn = document.getElementById('translate-copy-btn');
    var box = document.getElementById('translate-copy-box');
    if (copyBtn && box) {
      copyBtn.addEventListener('click', function () {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(box.value).then(function () { showToast('Copied text to clipboard'); })
            .catch(function () { box.select(); try { document.execCommand('copy'); showToast('Copied text'); } catch (_) {} });
        } else {
          box.select(); try { document.execCommand('copy'); showToast('Copied text'); } catch (_) {}
        }
      });
    }
  }

  function closeTranslateHelper() {
    var bd = document.getElementById('translate-modal-backdrop');
    if (bd) bd.hidden = true;
  }

  /* ==================== BOOTSTRAP ==================== */
  function initGlobalContract(universeData, i18nData) {
    var nodeMap = {}, curriculaMap = {}, stageMap = {}, domainMap = {};
    (universeData.nodes || []).forEach(function (n) { nodeMap[n.id] = n; });
    (universeData.curricula || []).forEach(function (c) { curriculaMap[c.id] = c; });
    (universeData.stages || []).forEach(function (s) { stageMap[s.id] = s; });
    (universeData.domains || []).forEach(function (d) { domainMap[d.id] = d; });

    var savedLang = safeGet(STORAGE_LANG, 'en');
    var savedBridge = safeGet(STORAGE_BRIDGE, '1') === '1';
    var savedTheme = safeGet(STORAGE_THEME, 'night');

    window.KA = {
      data: universeData,
      i18n: i18nData || {},
      lang: savedLang,
      bilingualBridge: savedBridge,
      theme: savedTheme === 'mineral' ? 'mineral' : 'night',
      nodeMap: nodeMap,
      curriculaMap: curriculaMap,
      stageMap: stageMap,
      domainMap: domainMap,
      domainColor: domainColor,
      escapeHtml: esc,
      t: function (key, fallback) { return i18nLib.t(window.KA.i18n, window.KA.lang, key, fallback); },
      term: function (node) { return i18nLib.term(node, window.KA.lang, window.KA.bilingualBridge); },
      stageLabel: function (stageId) { return i18nLib.stageLabel(window.KA.i18n, stageMap, window.KA.lang, stageId); },
      domainLabel: function (domainId) { return i18nLib.domainLabel(window.KA.i18n, domainMap, window.KA.lang, domainId); },
      boardName: function (boardId) { var c = curriculaMap[boardId]; return c ? (c.short_name || c.name) : boardId; },
      issueLabel: function (type) { return i18nLib.issueLabel(window.KA.i18n, window.KA.lang, type); },
      openNode: openNode,
      navigateTab: navigateTab,
      getMastery: getMastery,
      setMastery: setMastery,
      clearMastery: clearMastery,
      onLangChange: function (fn) { if (typeof fn === 'function') langListeners.push(fn); },
      onThemeChange: function (fn) { if (typeof fn === 'function') themeListeners.push(fn); },
      openTranslateHelper: openTranslateHelper,
      showToast: showToast,
      showTooltip: showTooltip,
      hideTooltip: hideTooltip
    };
  }

  function wireShellControls() {
    var ctx = window.KA;
    var langSel = document.getElementById('lang-select');
    var langs = i18nLib.getLanguages(ctx.i18n);
    if (langSel) {
      langSel.innerHTML = langs.map(function (l) {
        return '<option value="' + esc(l.code) + '"' + (l.code === ctx.lang ? ' selected' : '') + '>' + esc(l.native) + ' (' + esc(l.code.toUpperCase()) + ')</option>';
      }).join('');
      langSel.addEventListener('change', function () {
        ctx.lang = langSel.value; safeSet(STORAGE_LANG, ctx.lang); notifyLangChange();
      });
    }

    var bridgeBtn = document.getElementById('bilingual-toggle');
    if (bridgeBtn) {
      bridgeBtn.setAttribute('aria-pressed', ctx.bilingualBridge ? 'true' : 'false');
      bridgeBtn.addEventListener('click', function () {
        ctx.bilingualBridge = !ctx.bilingualBridge;
        safeSet(STORAGE_BRIDGE, ctx.bilingualBridge ? '1' : '0');
        bridgeBtn.setAttribute('aria-pressed', ctx.bilingualBridge ? 'true' : 'false');
        notifyLangChange();
      });
    }

    document.getElementById('translate-help-btn').addEventListener('click', function () { openTranslateHelper(''); });
    document.getElementById('theme-toggle').addEventListener('click', function () {
      applyTheme(ctx.theme === 'night' ? 'mineral' : 'night');
    });

    document.querySelectorAll('.tab-btn').forEach(function (btn) {
      btn.addEventListener('click', function () { navigateTab(btn.getAttribute('data-tab')); });
    });

    document.getElementById('drawer-close').addEventListener('click', closeDrawer);
    document.getElementById('drawer-backdrop').addEventListener('click', closeDrawer);
    document.getElementById('translate-modal-close').addEventListener('click', closeTranslateHelper);
    document.getElementById('translate-modal-backdrop').addEventListener('click', function (e) {
      if (e.target.id === 'translate-modal-backdrop') closeTranslateHelper();
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (!document.getElementById('translate-modal-backdrop').hidden) closeTranslateHelper();
        else if (!document.getElementById('node-drawer').hidden) closeDrawer();
      }
    });

    window.addEventListener('hashchange', function () {
      var r = parseRoute();
      if (r.tab !== activeTab) navigateTab(r.tab, r.nodeId ? { nodeId: r.nodeId } : null);
      if (r.nodeId && ctx.nodeMap[r.nodeId]) openNode(r.nodeId, { focusGraph: r.tab === 'universe' });
    });
  }

  function boot() {
    var loadingEl = document.getElementById('app-loading');
    var errorEl = document.getElementById('app-error');

    Promise.all([
      fetch('data/universe.json').then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status + ' loading data/universe.json');
        return r.json();
      }),
      fetch('data/i18n.json').then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; })
    ])
    .then(function (results) {
      initGlobalContract(results[0], results[1]);
      applyTheme(window.KA.theme);
      applyChromeTranslations();
      wireShellControls();
      if (loadingEl) loadingEl.hidden = true;

      var route = parseRoute();
      navigateTab(route.tab, route.nodeId ? { focusNodeId: route.nodeId, nodeId: route.nodeId } : null);
      if (route.nodeId && window.KA.nodeMap[route.nodeId]) {
        setTimeout(function () { openNode(route.nodeId, { focusGraph: route.tab === 'universe' }); }, 140);
      }
    })
    .catch(function (err) {
      if (loadingEl) loadingEl.hidden = true;
      if (errorEl) {
        errorEl.classList.remove('hidden');
        errorEl.innerHTML =
          '<h3 class="serif" style="margin-top:0">Could not load KnowledgeAtlas dataset</h3>' +
          '<p>' + esc(err && err.message ? err.message : String(err)) + '</p>';
      }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
