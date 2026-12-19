/* KnowledgeAtlas (VidyaVishwa) — Tab 1: Interactive Knowledge Universe */
window.KA_TABS = window.KA_TABS || {};

(function () {
  'use strict';

  var STAGE_RANK = { S0: 0, S1: 1, S2: 2, S3: 3, S4: 4, S5: 5, S6: 6, S7: 7, S8: 8, S9: 9 };

  var PERSONA_PRESETS = [
    { id: 'none', label: 'Default Universe', board: null, maxStage: null, desc: 'Viewing the complete unbroken syllabus universe from Age 3 (S0) to Frontier Open Unknowns (S9).' },
    { id: 'ALIEN:S0', label: 'Pre-School Alien (S0)', board: 'ALIEN', maxStage: 'S0', desc: 'Arriving from another world with zero formal schooling. Only S0 sensory foundations are known; every S1 gate unlocks immediately.' },
    { id: 'IN_MH:S3', label: 'MH SSC Class 10', board: 'IN_MH', maxStage: 'S3', desc: 'Maharashtra State Board SSC graduate (~age 16). Compare taught foundations vs the Class 11–12 cliff and vast unseen frontier.' },
    { id: 'IN_NCERT_CBSE:S3', label: 'NCERT / CBSE Class 10', board: 'IN_NCERT_CBSE', maxStage: 'S3', desc: 'CBSE Class 10 learner (~age 16) across foundational science, math, language, and social studies.' },
    { id: 'IN_NCERT_CBSE:S4', label: 'NCERT / CBSE Class 12', board: 'IN_NCERT_CBSE', maxStage: 'S4', desc: 'CBSE Class 12 graduate (~age 18) ready for undergraduate core disciplines (S5).' },
    { id: 'IN_CISCE:S3', label: 'ICSE Class 10', board: 'IN_CISCE', maxStage: 'S3', desc: 'CISCE ICSE Class 10 learner (~age 16) with broad English-medium and analytical coverage.' },
    { id: 'IN_TN:S3', label: 'TN Class 10', board: 'IN_TN', maxStage: 'S3', desc: 'Tamil Nadu State Board SSLC Class 10 learner (~age 16).' },
    { id: 'IN_KA:S3', label: 'KA Class 10', board: 'IN_KA', maxStage: 'S3', desc: 'Karnataka SSLC Class 10 learner (~age 16).' },
    { id: 'IN_KL:S3', label: 'KL Class 10', board: 'IN_KL', maxStage: 'S3', desc: 'Kerala SCERT SSLC Class 10 learner (~age 16).' },
    { id: 'GL_SG:S3', label: 'SG Secondary (Age 16)', board: 'GL_SG', maxStage: 'S3', desc: 'Singapore Secondary Express / O-Level benchmark learner (~age 16).' },
    { id: 'GL_KHAN:S4', label: 'US Khan Learner (Age 18)', board: 'GL_KHAN', maxStage: 'S4', desc: 'Open self-paced Khan Academy K–12 + AP learner (~age 18).' },
    { id: 'GL_IB:S4', label: 'IB Diploma (Age 18)', board: 'GL_IB', maxStage: 'S4', desc: 'International Baccalaureate Diploma graduate (~age 18).' },
    { id: 'GL_MIT_OCW:S6', label: 'MIT OCW Learner (Age 22)', board: 'GL_MIT_OCW', maxStage: 'S6', desc: 'Self-directed undergraduate completing open MIT OCW core & specialization (S0–S6).' }
  ];

  var uState = {
    layout: 'river',
    personaId: 'none',
    overlayOn: false,
    overlayBoard: 'IN_MH',
    search: '',
    activeDomains: new Set(), // empty = all
    stageMin: 'S0',
    stageMax: 'S9',
    selectedNodeId: null,
    mobileFiltersOpen: false,
    explorerOpen: false,
    graph: null,
    container: null,
    ctx: null,
    resizeBound: false
  };

  function esc(v) {
    return window.KA_I18N.escapeHtml(v);
  }

  function getPreset(id) {
    for (var i = 0; i < PERSONA_PRESETS.length; i++) {
      if (PERSONA_PRESETS[i].id === id) return PERSONA_PRESETS[i];
    }
    return PERSONA_PRESETS[0];
  }

  function computeVisibleNodeIds(ctx) {
    var minR = STAGE_RANK[uState.stageMin] != null ? STAGE_RANK[uState.stageMin] : 0;
    var maxR = STAGE_RANK[uState.stageMax] != null ? STAGE_RANK[uState.stageMax] : 9;
    if (minR > maxR) {
      var tmp = minR; minR = maxR; maxR = tmp;
    }
    var filterByDom = uState.activeDomains.size > 0;
    var allStages = (minR === 0 && maxR === 9);
    if (!filterByDom && allStages) return null;

    var set = new Set();
    (ctx.data.nodes || []).forEach(function (n) {
      var sr = STAGE_RANK[n.stage] != null ? STAGE_RANK[n.stage] : 0;
      if (sr < minR || sr > maxR) return;
      if (filterByDom && !uState.activeDomains.has(n.domain)) return;
      set.add(n.id);
    });
    return set;
  }

  function computeSearchMatches(ctx) {
    var q = uState.search.trim().toLowerCase();
    if (!q) return null;
    var matches = new Set();
    (ctx.data.nodes || []).forEach(function (n) {
      var hit = false;
      if ((n.title || '').toLowerCase().indexOf(q) !== -1) hit = true;
      else if ((n.id || '').toLowerCase().indexOf(q) !== -1) hit = true;
      else if ((n.summary || '').toLowerCase().indexOf(q) !== -1) hit = true;
      else if ((ctx.domainLabel(n.domain) || '').toLowerCase().indexOf(q) !== -1) hit = true;
      else if (n.terms) {
        var keys = Object.keys(n.terms);
        for (var i = 0; i < keys.length; i++) {
          var val = n.terms[keys[i]];
          if (val && String(val).toLowerCase().indexOf(q) !== -1) {
            hit = true;
            break;
          }
        }
      }
      if (hit) matches.add(n.id);
    });
    return matches;
  }

  function computePersonaState(ctx) {
    var preset = getPreset(uState.personaId);
    if (preset.id === 'none') {
      return { active: false, map: null, taught: 0, unlock: 0, unseen: 0, total: (ctx.data.nodes || []).length, preset: preset };
    }
    var maxR = STAGE_RANK[preset.maxStage] != null ? STAGE_RANK[preset.maxStage] : 0;
    var nodes = ctx.data.nodes || [];
    var taughtSet = new Set();

    nodes.forEach(function (n) {
      var sr = STAGE_RANK[n.stage] != null ? STAGE_RANK[n.stage] : 0;
      if (sr > maxR) return;
      if (preset.board === 'ALIEN') {
        if (n.stage === 'S0') taughtSet.add(n.id);
        return;
      }
      var rec = n.boards && n.boards[preset.board];
      if (rec && (rec.status === 'covered' || rec.status === 'partial' || rec.status === 'estimated')) {
        taughtSet.add(n.id);
      } else if (!rec && sr <= maxR - 1) {
        // If a higher-ed board isn't mapped on S0-S3, count foundational stages as assumed prior schooling
        if (preset.board === 'GL_MIT_OCW' && sr <= 4) {
          taughtSet.add(n.id);
        }
      }
    });

    var map = {};
    var taught = 0, unlock = 0, unseen = 0;
    nodes.forEach(function (n) {
      if (taughtSet.has(n.id)) {
        map[n.id] = 'taught';
        taught++;
      } else {
        var prereqs = n.all_prereqs || n.prereqs || [];
        var ready = prereqs.length > 0 && prereqs.every(function (pid) { return taughtSet.has(pid); });
        if (ready) {
          map[n.id] = 'unlock';
          unlock++;
        } else {
          map[n.id] = 'unseen';
          unseen++;
        }
      }
    });

    return { active: true, map: map, taught: taught, unlock: unlock, unseen: unseen, total: nodes.length, preset: preset };
  }

  function renderPersonaBanner(root, ctx, pState) {
    var banner = root.querySelector('#ka-persona-banner');
    if (!banner) return;
    if (!pState.active) {
      banner.hidden = true;
      return;
    }
    var pctTaught = pState.total ? Math.round((pState.taught / pState.total) * 100) : 0;
    var pctUnlock = pState.total ? Math.round((pState.unlock / pState.total) * 100) : 0;
    banner.hidden = false;
    banner.innerHTML =
      '<div class="persona-banner-text">' +
        '<strong>' + esc(pState.preset.label) + ':</strong> ' +
        'You are seeing <span class="mono"><strong>' + pctTaught + '%</strong></span> of the mapped universe (' + pState.taught + '/' + pState.total + ' nodes taught) · ' +
        '<span class="mono" style="color:var(--ochre)"><strong>' + pState.unlock + '</strong></span> immediate unlocks ready · ' +
        '<span class="mono muted"><strong>' + pState.unseen + '</strong></span> beyond formal syllabus. ' +
        '<span class="muted" style="font-size:12px">' + esc(pState.preset.desc) + '</span>' +
      '</div>' +
      '<div class="persona-banner-stats">' +
        '<div class="persona-meter" title="Taught vs Immediate Unlock vs Unseen Frontier">' +
          '<div class="persona-meter-taught" style="width:' + pctTaught + '%"></div>' +
          '<div class="persona-meter-unlock" style="width:' + pctUnlock + '%"></div>' +
        '</div>' +
        '<button type="button" class="btn btn-sm" id="ka-persona-clear">Clear</button>' +
      '</div>';
    var clr = banner.querySelector('#ka-persona-clear');
    if (clr) {
      clr.addEventListener('click', function () {
        uState.personaId = 'none';
        var sel = root.querySelector('#ka-persona-select');
        if (sel) sel.value = 'none';
        syncGraphAndUI(root, ctx);
      });
    }
  }

  function renderLegend(root, ctx, pState) {
    var leg = root.querySelector('#ka-graph-legend');
    if (!leg) return;
    var parts = [];
    if (uState.overlayOn) {
      parts.push('<span class="legend-item"><span class="legend-swatch" style="background:var(--teal)"></span>' + esc(ctx.t('legend_ahead')) + '</span>');
      parts.push('<span class="legend-item"><span class="legend-swatch" style="background:var(--sage)"></span>' + esc(ctx.t('legend_at_median')) + '</span>');
      parts.push('<span class="legend-item"><span class="legend-swatch" style="background:var(--terracotta)"></span>' + esc(ctx.t('legend_behind')) + '</span>');
      parts.push('<span class="legend-item"><span class="legend-swatch ring-omitted"></span>' + esc(ctx.t('legend_omitted')) + '</span>');
    } else if (pState.active) {
      parts.push('<span class="legend-item"><span class="legend-swatch" style="background:var(--teal)"></span>' + esc(ctx.t('legend_taught')) + '</span>');
      parts.push('<span class="legend-item"><span class="legend-swatch ring-unlock"></span>' + esc(ctx.t('legend_unlock')) + '</span>');
      parts.push('<span class="legend-item"><span class="legend-swatch" style="background:var(--ink-muted);opacity:0.25"></span>' + esc(ctx.t('legend_unseen')) + '</span>');
    } else {
      parts.push('<span class="legend-item"><span class="legend-swatch" style="background:var(--teal)"></span>' + esc(ctx.t('prereqs')) + '</span>');
      parts.push('<span class="legend-item"><span class="legend-swatch" style="background:var(--ochre)"></span>' + esc(ctx.t('unlocks')) + '</span>');
      parts.push('<span class="legend-item"><span class="legend-swatch" style="background:var(--sage)"></span>' + esc(ctx.t('quiz_pass')) + '</span>');
    }
    parts.push('<span class="legend-item"><span class="legend-swatch line-intra"></span>Intra</span>');
    parts.push('<span class="legend-item"><span class="legend-swatch line-cross"></span>Cross</span>');
    leg.innerHTML = parts.join('');
  }

  function renderExplorerList(root, ctx, visibleSet, searchSet) {
    var wrap = root.querySelector('#ka-linear-explorer');
    if (!wrap) return;
    if (!uState.explorerOpen) {
      wrap.hidden = true;
      return;
    }
    wrap.hidden = false;
    var mastery = ctx.getMastery();
    var stages = (ctx.data.stages || []).slice().sort(function (a, b) { return a.order - b.order; });
    var html = '<div class="card-header"><h3 class="card-title">Accessible Syllabus Index (S0 → S9)</h3><button type="button" class="btn btn-sm" id="ka-explorer-close">' + esc(ctx.t('close')) + '</button></div>';
    var totalShown = 0;

    stages.forEach(function (st) {
      var list = (ctx.data.nodes || []).filter(function (n) {
        if (n.stage !== st.id) return false;
        if (visibleSet && !visibleSet.has(n.id)) return false;
        if (searchSet && !searchSet.has(n.id)) return false;
        return true;
      });
      if (!list.length) return;
      totalShown += list.length;
      html += '<div class="explorer-stage-block">';
      html += '<div class="explorer-stage-head"><h4><span class="mono" style="color:var(--teal)">' + esc(st.id) + '</span> · ' + esc(ctx.stageLabel(st.id)) + '</h4><span class="card-meta">' + list.length + ' topics</span></div>';
      html += '<div class="explorer-node-grid">';
      list.forEach(function (n) {
        var dom = ctx.domainMap[n.domain] || {};
        var m = mastery[n.id];
        var nat = ctx.lang !== 'en' && n.terms && n.terms[ctx.lang] ? n.terms[ctx.lang] : '';
        html +=
          '<button type="button" class="explorer-node-card" data-open-node="' + esc(n.id) + '" style="border-left-color:' + esc(dom.color || '#1A6B6D') + '">' +
            '<span class="explorer-node-title">' + esc(n.title) + '</span>' +
            (nat ? '<span class="explorer-node-native">' + esc(nat) + '</span>' : '') +
            '<span class="explorer-node-meta">' +
              '<span>' + esc(ctx.domainLabel(n.domain)) + '</span>' +
              '<span>· ' + esc(n.est_hours || '?') + 'h</span>' +
              (m ? '<span class="badge status-covered" style="padding:1px 6px">' + m.score + '/' + m.total + '</span>' : '') +
            '</span>' +
          '</button>';
      });
      html += '</div></div>';
    });

    if (!totalShown) {
      html += '<div class="empty-state">No topics match the active filters.</div>';
    }
    wrap.innerHTML = html;

    var closeBtn = wrap.querySelector('#ka-explorer-close');
    if (closeBtn) {
      closeBtn.addEventListener('click', function () {
        uState.explorerOpen = false;
        var toggle = root.querySelector('#ka-explorer-toggle');
        if (toggle) toggle.setAttribute('aria-pressed', 'false');
        wrap.hidden = true;
      });
    }
    wrap.querySelectorAll('[data-open-node]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-open-node');
        uState.selectedNodeId = id;
        if (uState.graph) uState.graph.focusNode(id);
        ctx.openNode(id);
      });
    });
  }

  function renderSearchDropdown(root, ctx, searchSet) {
    var pop = root.querySelector('#ka-search-results');
    if (!pop) return;
    if (!uState.search.trim() || !searchSet) {
      pop.hidden = true;
      pop.innerHTML = '';
      return;
    }
    var hits = (ctx.data.nodes || []).filter(function (n) { return searchSet.has(n.id); }).slice(0, 12);
    if (!hits.length) {
      pop.innerHTML = '<div class="search-result-item" style="cursor:default"><span class="muted">No matching topics found.</span></div>';
      pop.hidden = false;
      return;
    }
    pop.innerHTML = hits.map(function (n) {
      return (
        '<button type="button" class="search-result-item" data-search-node="' + esc(n.id) + '">' +
          '<span class="search-result-title">' + esc(ctx.term(n)) + '</span>' +
          '<span class="search-result-meta">' + esc(n.stage) + ' · ' + esc(ctx.domainLabel(n.domain)) + ' · ' + esc(n.id) + '</span>' +
        '</button>'
      );
    }).join('');
    pop.hidden = false;
    pop.querySelectorAll('[data-search-node]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-search-node');
        pop.hidden = true;
        uState.selectedNodeId = id;
        if (uState.graph) uState.graph.focusNode(id);
        ctx.openNode(id);
      });
    });
  }

  function syncGraphAndUI(root, ctx) {
    var visibleSet = computeVisibleNodeIds(ctx);
    var searchSet = computeSearchMatches(ctx);
    var pState = computePersonaState(ctx);

    if (uState.graph) {
      uState.graph.setFilters({
        visibleNodeIds: visibleSet,
        searchMatchIds: searchSet,
        personaActive: pState.active,
        personaMap: pState.map,
        overlayBoard: uState.overlayOn ? uState.overlayBoard : null
      });
    }

    // Update active count badge for mobile filter toggle
    var filterCount = uState.activeDomains.size + (uState.stageMin !== 'S0' || uState.stageMax !== 'S9' ? 1 : 0);
    var fBadge = root.querySelector('#ka-mobile-filter-count');
    if (fBadge) fBadge.textContent = filterCount ? (' (' + filterCount + ')') : '';

    var ovWrap = root.querySelector('#ka-overlay-board-wrap');
    if (ovWrap) ovWrap.hidden = !uState.overlayOn;

    renderPersonaBanner(root, ctx, pState);
    renderLegend(root, ctx, pState);
    renderSearchDropdown(root, ctx, searchSet);
    renderExplorerList(root, ctx, visibleSet, searchSet);
  }

  function buildHoverTooltipHtml(node, ctx) {
    var bd = uState.overlayOn && node.board_deltas ? node.board_deltas[uState.overlayBoard] : null;
    var boardInfo = uState.overlayOn && node.boards ? node.boards[uState.overlayBoard] : null;
    var medAge = node.global_median_age != null ? (node.global_median_age + 'y') : '—';
    var boardAge = boardInfo && boardInfo.age != null ? (boardInfo.age + 'y') : 'omitted';
    var issueCount = Array.isArray(node.issues) ? node.issues.length : 0;
    var nat = (ctx.lang !== 'en' && node.terms && node.terms[ctx.lang]) ? node.terms[ctx.lang] : '';

    var deltaText = '—';
    if (bd && bd.delta_years != null) {
      deltaText = (bd.delta_years > 0 ? '+' : '') + bd.delta_years + 'y (' + ctx.t(bd.status_vs_median, bd.status_vs_median) + ')';
    } else if (bd && bd.status_vs_median) {
      deltaText = ctx.t(bd.status_vs_median, bd.status_vs_median);
    }

    var mastery = ctx.getMastery()[node.id];
    return (
      '<div class="tt-kicker">' + esc(node.stage) + ' · ' + esc(ctx.domainLabel(node.domain)) + '</div>' +
      '<div class="tt-title">' + esc(node.title) + '</div>' +
      (nat ? '<div class="tt-native">' + esc(nat) + '</div>' : '') +
      '<div class="tt-grid">' +
        '<span class="tt-k">Global Median</span><span class="tt-v">' + esc(medAge) + '</span>' +
        (uState.overlayOn
          ? '<span class="tt-k">' + esc(ctx.boardName(uState.overlayBoard)) + '</span><span class="tt-v">' + esc(boardAge) + '</span>' +
            '<span class="tt-k">Delta</span><span class="tt-v">' + esc(deltaText) + '</span>'
          : '<span class="tt-k">Est. Hours</span><span class="tt-v">' + esc(node.est_hours || '—') + 'h</span>'
        ) +
        '<span class="tt-k">Flagged Issues</span><span class="tt-v">' + issueCount + '</span>' +
        (mastery ? '<span class="tt-k">Mastery Gate</span><span class="tt-v">' + mastery.score + '/' + mastery.total + '</span>' : '') +
      '</div>' +
      '<div class="tt-hint">Click to trace prerequisites &amp; take 5Q gate →</div>'
    );
  }

  function render(container, ctx, opts) {
    uState.container = container;
    uState.ctx = ctx;

    // Preserve graph if already mounted and only re-entering tab
    if (container.dataset.kaMounted === '1' && uState.graph) {
      if (opts && opts.focusNodeId) {
        uState.selectedNodeId = opts.focusNodeId;
        uState.graph.focusNode(opts.focusNodeId);
      } else {
        setTimeout(function () { if (uState.graph) uState.graph.resize(); }, 60);
      }
      refreshTextOnly(container, ctx);
      syncGraphAndUI(container, ctx);
      return;
    }

    var meta = ctx.data.meta || {};
    var nodes = ctx.data.nodes || [];
    var edges = ctx.data.edges || [];
    var curricula = ctx.data.curricula || [];
    var stages = (ctx.data.stages || []).slice().sort(function (a, b) { return a.order - b.order; });
    var domains = ctx.data.domains || [];
    var totalQuestions = meta.total_question_count || meta.total_questions || (nodes.length * 5 + stages.length * 5);

    var personaOptions = PERSONA_PRESETS.map(function (p) {
      var lbl = p.id === 'none' ? ctx.t('persona_all', p.label) : p.label;
      return '<option value="' + esc(p.id) + '"' + (p.id === uState.personaId ? ' selected' : '') + '>' + esc(lbl) + '</option>';
    }).join('');

    var boardOptions = curricula.map(function (c) {
      return '<option value="' + esc(c.id) + '"' + (c.id === uState.overlayBoard ? ' selected' : '') + '>' + esc(c.short_name || c.name) + '</option>';
    }).join('');

    var stageOpts = stages.map(function (s) {
      return '<option value="' + esc(s.id) + '">' + esc(s.id) + '</option>';
    }).join('');

    var domainPills =
      '<button type="button" class="pill-btn active" data-domain-filter="__all__">' + esc(ctx.t('filter_all', 'All')) + '</button>' +
      domains.map(function (d) {
        return '<button type="button" class="pill-btn" data-domain-filter="' + esc(d.id) + '">' +
          '<span class="badge-dot" style="background:' + esc(d.color || '#1A6B6D') + '"></span>' +
          '<span class="dom-pill-lbl" data-dom-id="' + esc(d.id) + '">' + esc(ctx.domainLabel(d.id)) + '</span>' +
        '</button>';
      }).join('');

    container.innerHTML =
      '<div class="universe-hero">' +
        '<div class="universe-hero-copy">' +
          '<div class="editorial-kicker" id="ka-hero-kicker">' + esc(ctx.t('hero_kicker')) + '</div>' +
          '<h2 id="ka-hero-headline">' + esc(ctx.t('hero_headline')) + '</h2>' +
          '<p id="ka-hero-thesis">' + esc(ctx.t('hero_thesis')) + '</p>' +
        '</div>' +
        '<div class="hero-stats" aria-label="Atlas statistics">' +
          '<div class="hero-stat"><span class="hero-stat-num">' + nodes.length + '</span><span class="hero-stat-lbl" id="ka-stat-nodes">' + esc(ctx.t('nodes_label')) + '</span></div>' +
          '<div class="hero-stat"><span class="hero-stat-num">' + edges.length + '</span><span class="hero-stat-lbl" id="ka-stat-edges">' + esc(ctx.t('edges_label')) + '</span></div>' +
          '<div class="hero-stat"><span class="hero-stat-num">' + totalQuestions + '</span><span class="hero-stat-lbl" id="ka-stat-qs">' + esc(ctx.t('questions_label')) + '</span></div>' +
          '<div class="hero-stat"><span class="hero-stat-num">' + curricula.length + '</span><span class="hero-stat-lbl" id="ka-stat-cur">' + esc(ctx.t('curricula_label')) + '</span></div>' +
        '</div>' +
      '</div>' +

      '<div class="universe-controls" role="region" aria-label="Knowledge Universe controls">' +
        '<div class="controls-primary-row">' +
          '<div class="segmented" role="group" aria-label="Graph layout">' +
            '<button type="button" class="seg-btn active" data-layout="river">' + esc(ctx.t('layout_river')) + '</button>' +
            '<button type="button" class="seg-btn" data-layout="radial">' + esc(ctx.t('layout_radial')) + '</button>' +
            '<button type="button" class="seg-btn" data-layout="force">' + esc(ctx.t('layout_force')) + '</button>' +
          '</div>' +

          '<div class="filter-group">' +
            '<label for="ka-persona-select" class="control-label" id="ka-persona-lbl">' + esc(ctx.t('persona_label')) + '</label>' +
            '<select id="ka-persona-select" class="select-input">' + personaOptions + '</select>' +
          '</div>' +

          '<button type="button" id="ka-overlay-toggle" class="toggle-chip" aria-pressed="false">' +
            '<span id="ka-overlay-lbl">' + esc(ctx.t('halo_label')) + '</span>' +
          '</button>' +

          '<div class="filter-group" id="ka-overlay-board-wrap" hidden>' +
            '<label for="ka-overlay-board" class="sr-only">Overlay curriculum</label>' +
            '<select id="ka-overlay-board" class="select-input">' + boardOptions + '</select>' +
          '</div>' +

          '<div class="search-box">' +
            '<svg class="search-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>' +
            '<input type="search" id="ka-universe-search" class="text-input" placeholder="' + esc(ctx.t('search_placeholder')) + '" autocomplete="off" />' +
            '<button type="button" id="ka-search-clear" class="search-clear" aria-label="Clear search" hidden>×</button>' +
            '<div id="ka-search-results" class="search-results-pop" hidden></div>' +
          '</div>' +

          '<button type="button" id="ka-explorer-toggle" class="btn btn-sm" aria-pressed="false">≡ ' + esc(ctx.t('nodes_label')) + '</button>' +
          '<button type="button" id="ka-mobile-filters-btn" class="btn btn-sm mobile-filter-toggle" aria-expanded="false">Filters<span id="ka-mobile-filter-count"></span></button>' +
        '</div>' +

        '<div class="controls-secondary-row mobile-collapsed" id="ka-secondary-controls">' +
          '<div class="domain-pills-scroll" id="ka-domain-pills" role="group" aria-label="Domain filter">' + domainPills + '</div>' +
          '<div class="stage-range-wrap">' +
            '<span class="control-label" id="ka-stage-lbl">' + esc(ctx.t('filter_stage')) + '</span>' +
            '<select id="ka-stage-min" class="select-input" aria-label="Minimum stage">' + stageOpts + '</select>' +
            '<span class="muted" style="font-size:11px">→</span>' +
            '<select id="ka-stage-max" class="select-input" aria-label="Maximum stage">' + stageOpts + '</select>' +
          '</div>' +
        '</div>' +
      '</div>' +

      '<div id="ka-persona-banner" class="persona-banner" hidden></div>' +

      '<div class="universe-stage">' +
        '<div class="stage-top-bar">' +
          '<div id="ka-graph-legend" class="graph-legend"></div>' +
          '<div class="zoom-toolbar" aria-label="Zoom controls">' +
            '<button type="button" class="zoom-btn" id="ka-zoom-in" title="' + esc(ctx.t('zoom_in')) + '" aria-label="' + esc(ctx.t('zoom_in')) + '">+</button>' +
            '<button type="button" class="zoom-btn" id="ka-zoom-out" title="' + esc(ctx.t('zoom_out')) + '" aria-label="' + esc(ctx.t('zoom_out')) + '">−</button>' +
            '<button type="button" class="zoom-btn" id="ka-zoom-reset" title="' + esc(ctx.t('reset_view')) + '">' + esc(ctx.t('reset_view')) + '</button>' +
            '<button type="button" class="zoom-btn" id="ka-export-svg" title="Export current view as SVG">SVG</button>' +
          '</div>' +
        '</div>' +
        '<div class="universe-svg-wrap">' +
          '<svg id="ka-universe-svg" class="universe-svg" role="img" aria-label="Interactive syllabus knowledge graph from Pre-School to Frontier"></svg>' +
        '</div>' +
        '<div class="stage-footer-hint">' +
          '<span>Drag to pan · Scroll / pinch to zoom · Click any node to trace prerequisites &amp; open its 5Q Mastery Gate</span>' +
          '<span id="ka-zoom-readout">100%</span>' +
        '</div>' +
      '</div>' +

      '<div id="ka-linear-explorer" class="folio-card linear-explorer" hidden></div>';

    container.querySelector('#ka-stage-min').value = uState.stageMin;
    container.querySelector('#ka-stage-max').value = uState.stageMax;
    container.dataset.kaMounted = '1';

    // Initialize D3 Graph Engine
    var svgEl = container.querySelector('#ka-universe-svg');
    uState.graph = window.KA_GRAPH.create(svgEl, ctx, {
      onSelectNode: function (nodeId) {
        uState.selectedNodeId = nodeId;
        uState.graph.setSelectedNode(nodeId);
        if (nodeId) {
          ctx.openNode(nodeId);
        }
      },
      onHoverNode: function (nodeData, evt) {
        ctx.showTooltip(buildHoverTooltipHtml(nodeData, ctx), evt);
      },
      onLeaveNode: function () {
        ctx.hideTooltip();
      },
      onZoomChange: function (k) {
        var r = container.querySelector('#ka-zoom-readout');
        if (r) r.textContent = Math.round(k * 100) + '%';
      }
    });

    // Wire Controls
    container.querySelectorAll('[data-layout]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var layout = btn.getAttribute('data-layout');
        uState.layout = layout;
        container.querySelectorAll('[data-layout]').forEach(function (b) {
          b.classList.toggle('active', b === btn);
        });
        uState.graph.setLayout(layout);
        syncGraphAndUI(container, ctx);
      });
    });

    var personaSel = container.querySelector('#ka-persona-select');
    personaSel.addEventListener('change', function () {
      uState.personaId = personaSel.value;
      var preset = getPreset(uState.personaId);
      if (preset.board && preset.board !== 'ALIEN' && ctx.curriculaMap[preset.board]) {
        uState.overlayBoard = preset.board;
        var ob = container.querySelector('#ka-overlay-board');
        if (ob) ob.value = preset.board;
      }
      syncGraphAndUI(container, ctx);
    });

    var overlayBtn = container.querySelector('#ka-overlay-toggle');
    overlayBtn.addEventListener('click', function () {
      uState.overlayOn = !uState.overlayOn;
      overlayBtn.setAttribute('aria-pressed', uState.overlayOn ? 'true' : 'false');
      syncGraphAndUI(container, ctx);
    });

    var overlayBoardSel = container.querySelector('#ka-overlay-board');
    overlayBoardSel.addEventListener('change', function () {
      uState.overlayBoard = overlayBoardSel.value;
      syncGraphAndUI(container, ctx);
    });

    var searchInput = container.querySelector('#ka-universe-search');
    var searchClear = container.querySelector('#ka-search-clear');
    searchInput.addEventListener('input', function () {
      uState.search = searchInput.value;
      searchClear.hidden = !uState.search.length;
      syncGraphAndUI(container, ctx);
    });
    searchInput.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        searchInput.value = '';
        uState.search = '';
        searchClear.hidden = true;
        container.querySelector('#ka-search-results').hidden = true;
        syncGraphAndUI(container, ctx);
      }
    });
    searchClear.addEventListener('click', function () {
      searchInput.value = '';
      uState.search = '';
      searchClear.hidden = true;
      syncGraphAndUI(container, ctx);
      searchInput.focus();
    });
    document.addEventListener('click', function (e) {
      if (!container.contains(e.target)) return;
      var pop = container.querySelector('#ka-search-results');
      if (pop && !e.target.closest('.search-box')) pop.hidden = true;
    });

    container.querySelectorAll('[data-domain-filter]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var domId = btn.getAttribute('data-domain-filter');
        if (domId === '__all__') {
          uState.activeDomains.clear();
        } else if (uState.activeDomains.has(domId)) {
          uState.activeDomains.delete(domId);
        } else {
          uState.activeDomains.add(domId);
        }
        container.querySelectorAll('[data-domain-filter]').forEach(function (b) {
          var id = b.getAttribute('data-domain-filter');
          if (id === '__all__') b.classList.toggle('active', uState.activeDomains.size === 0);
          else b.classList.toggle('active', uState.activeDomains.has(id));
        });
        syncGraphAndUI(container, ctx);
      });
    });

    container.querySelector('#ka-stage-min').addEventListener('change', function (e) {
      uState.stageMin = e.target.value;
      syncGraphAndUI(container, ctx);
    });
    container.querySelector('#ka-stage-max').addEventListener('change', function (e) {
      uState.stageMax = e.target.value;
      syncGraphAndUI(container, ctx);
    });

    container.querySelector('#ka-explorer-toggle').addEventListener('click', function (e) {
      uState.explorerOpen = !uState.explorerOpen;
      e.currentTarget.setAttribute('aria-pressed', uState.explorerOpen ? 'true' : 'false');
      syncGraphAndUI(container, ctx);
      if (uState.explorerOpen) {
        var ex = container.querySelector('#ka-linear-explorer');
        if (ex) ex.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    });

    container.querySelector('#ka-mobile-filters-btn').addEventListener('click', function (e) {
      uState.mobileFiltersOpen = !uState.mobileFiltersOpen;
      e.currentTarget.setAttribute('aria-expanded', uState.mobileFiltersOpen ? 'true' : 'false');
      container.querySelector('#ka-secondary-controls').classList.toggle('mobile-collapsed', !uState.mobileFiltersOpen);
    });

    container.querySelector('#ka-zoom-in').addEventListener('click', function () { uState.graph.zoomIn(); });
    container.querySelector('#ka-zoom-out').addEventListener('click', function () { uState.graph.zoomOut(); });
    container.querySelector('#ka-zoom-reset').addEventListener('click', function () { uState.graph.resetView(); });
    container.querySelector('#ka-export-svg').addEventListener('click', function () {
      uState.graph.exportSvg();
      ctx.showToast('Exported SVG snapshot');
    });

    if (!uState.resizeBound) {
      uState.resizeBound = true;
      var resizeTimer = null;
      window.addEventListener('resize', function () {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(function () {
          if (uState.graph && uState.container && !uState.container.hidden) {
            uState.graph.resize();
          }
        }, 160);
      });
    }

    syncGraphAndUI(container, ctx);

    if (opts && opts.focusNodeId) {
      uState.selectedNodeId = opts.focusNodeId;
      uState.graph.focusNode(opts.focusNodeId);
    }
  }

  function refreshTextOnly(container, ctx) {
    if (!container || container.dataset.kaMounted !== '1') return;
    var map = {
      '#ka-hero-kicker': 'hero_kicker',
      '#ka-hero-headline': 'hero_headline',
      '#ka-hero-thesis': 'hero_thesis',
      '#ka-stat-nodes': 'nodes_label',
      '#ka-stat-edges': 'edges_label',
      '#ka-stat-qs': 'questions_label',
      '#ka-stat-cur': 'curricula_label',
      '#ka-persona-lbl': 'persona_label',
      '#ka-overlay-lbl': 'halo_label',
      '#ka-stage-lbl': 'filter_stage',
      '#ka-zoom-reset': 'reset_view'
    };
    Object.keys(map).forEach(function (sel) {
      var el = container.querySelector(sel);
      if (el) el.textContent = ctx.t(map[sel]);
    });
    var si = container.querySelector('#ka-universe-search');
    if (si) si.placeholder = ctx.t('search_placeholder');

    var layoutMap = { river: 'layout_river', radial: 'layout_radial', force: 'layout_force' };
    container.querySelectorAll('[data-layout]').forEach(function (b) {
      var l = b.getAttribute('data-layout');
      if (layoutMap[l]) b.textContent = ctx.t(layoutMap[l]);
    });
    var personaDefOpt = container.querySelector('#ka-persona-select option[value="none"]');
    if (personaDefOpt) personaDefOpt.textContent = ctx.t('persona_all', 'Default Universe');
    var allDomBtn = container.querySelector('[data-domain-filter="__all__"]');
    if (allDomBtn) allDomBtn.textContent = ctx.t('filter_all', 'All');
    var expBtn = container.querySelector('#ka-explorer-toggle');
    if (expBtn) expBtn.textContent = '≡ ' + ctx.t('nodes_label');
    container.querySelectorAll('.dom-pill-lbl').forEach(function (el) {
      el.textContent = ctx.domainLabel(el.getAttribute('data-dom-id'));
    });
  }

  window.KA_TABS.universe = {
    render: render,
    focusNode: function (nodeId) {
      uState.selectedNodeId = nodeId;
      if (uState.graph) uState.graph.focusNode(nodeId);
    },
    setSelectedNode: function (nodeId) {
      uState.selectedNodeId = nodeId;
      if (uState.graph) uState.graph.setSelectedNode(nodeId);
    },
    refreshLanguage: function () {
      if (uState.container && uState.ctx) {
        refreshTextOnly(uState.container, uState.ctx);
        if (uState.graph) uState.graph.refreshLanguage();
        syncGraphAndUI(uState.container, uState.ctx);
      }
    },
    refreshTheme: function () {
      if (uState.graph) uState.graph.refreshTheme();
      if (uState.container && uState.ctx) syncGraphAndUI(uState.container, uState.ctx);
    },
    refreshMastery: function () {
      if (uState.graph) uState.graph.refreshMastery();
      if (uState.container && uState.ctx && uState.explorerOpen) {
        syncGraphAndUI(uState.container, uState.ctx);
      }
    }
  };
})();
