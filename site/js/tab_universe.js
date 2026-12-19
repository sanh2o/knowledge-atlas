/* KnowledgeAtlas (VidyaVishwa) v2.0 — Tab 1: Immersive Full-Viewport Knowledge Universe */
window.KA_TABS = window.KA_TABS || {};

(function () {
  'use strict';

  var STAGE_RANK = { S0: 0, S1: 1, S2: 2, S3: 3, S4: 4, S5: 5, S6: 6, S7: 7, S8: 8, S9: 9 };

  var PERSONA_PRESETS = [
    { id: 'none', label: 'Default Universe', board: null, maxStage: null, desc: 'Complete unbroken universe from Age 3 (S0) to Frontier (S9).' },
    { id: 'ALIEN:S0', label: 'Pre-School Alien (S0)', board: 'ALIEN', maxStage: 'S0', desc: 'Zero prior schooling. Only S0 sensory foundations are known; every S1 gate unlocks immediately.' },
    { id: 'IN_MH:S3', label: 'MH SSC Class 10', board: 'IN_MH', maxStage: 'S3', desc: 'Maharashtra SSC graduate (~age 16). Compare taught topics vs the Class 11–12 cliff and vast unseen frontier.' },
    { id: 'IN_NCERT_CBSE:S3', label: 'NCERT / CBSE Class 10', board: 'IN_NCERT_CBSE', maxStage: 'S3', desc: 'CBSE Class 10 learner (~age 16) across foundational science, math, language, and civics.' },
    { id: 'IN_NCERT_CBSE:S4', label: 'NCERT / CBSE Class 12', board: 'IN_NCERT_CBSE', maxStage: 'S4', desc: 'CBSE Class 12 graduate (~age 18) ready for undergraduate core disciplines (S5).' },
    { id: 'IN_CISCE:S3', label: 'ICSE Class 10', board: 'IN_CISCE', maxStage: 'S3', desc: 'CISCE ICSE Class 10 learner (~age 16).' },
    { id: 'IN_TN:S3', label: 'TN Class 10', board: 'IN_TN', maxStage: 'S3', desc: 'Tamil Nadu State Board SSLC Class 10 learner (~age 16).' },
    { id: 'IN_KA:S3', label: 'KA Class 10', board: 'IN_KA', maxStage: 'S3', desc: 'Karnataka SSLC Class 10 learner (~age 16).' },
    { id: 'IN_KL:S3', label: 'KL Class 10', board: 'IN_KL', maxStage: 'S3', desc: 'Kerala SCERT SSLC Class 10 learner (~age 16).' },
    { id: 'GL_SG:S3', label: 'SG Secondary (16)', board: 'GL_SG', maxStage: 'S3', desc: 'Singapore Secondary Express / O-Level benchmark learner (~age 16).' },
    { id: 'GL_KHAN:S4', label: 'US Khan Learner (18)', board: 'GL_KHAN', maxStage: 'S4', desc: 'Open self-paced Khan Academy K–12 + AP learner (~age 18).' },
    { id: 'GL_IB:S4', label: 'IB Diploma (18)', board: 'GL_IB', maxStage: 'S4', desc: 'International Baccalaureate Diploma graduate (~age 18).' },
    { id: 'GL_MIT_OCW:S6', label: 'MIT OCW Learner (22)', board: 'GL_MIT_OCW', maxStage: 'S6', desc: 'Self-directed undergraduate completing open MIT OCW core & specialization (S0–S6).' }
  ];

  var STORIES = [
    {
      id: 'story_alien',
      label: "Alien's First Step (Age 3)",
      icon: '✦',
      color: '#14B8A6',
      note: 'Start from zero formal schooling at S0 — counting, shapes, senses, and oral language branch into every science on Earth.'
    },
    {
      id: 'story_cliff',
      label: 'Class 10 → 11 Cliff (MH)',
      icon: '⚡',
      color: '#FB7185',
      note: 'Maharashtra SSC Class 10 spotlight: amber pulsing rings show the exact S4 leap into Calculus, Mechanics & Organic Chem.'
    },
    {
      id: 'story_frontier',
      label: 'Beyond Schooling (Frontier)',
      icon: '◈',
      color: '#F59E0B',
      note: 'Stage S9 Frontier: open unknowns where formal school and university curricula end — Quantum Gravity, P vs NP, AGI Alignment.'
    }
  ];

  var uState = {
    layout: 'river',
    personaId: 'none',
    overlayOn: false,
    overlayBoard: 'IN_MH',
    search: '',
    activeDomains: new Set(),
    stageMin: 'S0',
    stageMax: 'S9',
    selectedNodeId: null,
    activeStoryId: null,
    filtersOpen: false,
    explorerOpen: false,
    graph: null,
    container: null,
    ctx: null,
    resizeBound: false
  };

  function esc(v) { return window.KA_I18N.escapeHtml(v); }

  function getPreset(id) {
    for (var i = 0; i < PERSONA_PRESETS.length; i++) {
      if (PERSONA_PRESETS[i].id === id) return PERSONA_PRESETS[i];
    }
    return PERSONA_PRESETS[0];
  }

  function computeVisibleNodeIds(ctx) {
    var minR = STAGE_RANK[uState.stageMin] != null ? STAGE_RANK[uState.stageMin] : 0;
    var maxR = STAGE_RANK[uState.stageMax] != null ? STAGE_RANK[uState.stageMax] : 9;
    if (minR > maxR) { var t = minR; minR = maxR; maxR = t; }
    var filterByDom = uState.activeDomains.size > 0;
    if (!filterByDom && minR === 0 && maxR === 9) return null;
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
          if (val && String(val).toLowerCase().indexOf(q) !== -1) { hit = true; break; }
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
      } else if (!rec && preset.board === 'GL_MIT_OCW' && sr <= 4) {
        taughtSet.add(n.id);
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
        if (ready) { map[n.id] = 'unlock'; unlock++; }
        else { map[n.id] = 'unseen'; unseen++; }
      }
    });

    return { active: true, map: map, taught: taught, unlock: unlock, unseen: unseen, total: nodes.length, preset: preset };
  }

  function renderPersonaBanner(root, ctx, pState) {
    var banner = root.querySelector('#ka-persona-banner');
    if (!banner) return;
    if (!pState.active) { banner.hidden = true; return; }
    var pctTaught = pState.total ? Math.round((pState.taught / pState.total) * 100) : 0;
    var pctUnlock = pState.total ? Math.round((pState.unlock / pState.total) * 100) : 0;
    banner.hidden = false;
    banner.innerHTML =
      '<span class="persona-banner-text">' +
        '<strong>' + esc(pState.preset.label) + '</strong> · ' +
        '<span class="mono" style="color:var(--teal)"><strong>' + pctTaught + '%</strong></span> taught (' + pState.taught + ') · ' +
        '<span class="mono" style="color:var(--ochre)"><strong>' + pState.unlock + '</strong></span> unlocks ready · ' +
        '<span class="mono muted">' + pState.unseen + ' beyond</span>' +
      '</span>' +
      '<div class="persona-meter"><div class="persona-meter-taught" style="width:' + pctTaught + '%"></div><div class="persona-meter-unlock" style="width:' + pctUnlock + '%"></div></div>' +
      '<button type="button" class="btn btn-sm" id="ka-persona-clear" style="padding:2px 8px;border-radius:999px">Clear</button>';
    banner.querySelector('#ka-persona-clear').addEventListener('click', function () {
      uState.personaId = 'none';
      uState.activeStoryId = null;
      var sel = root.querySelector('#ka-persona-select');
      if (sel) sel.value = 'none';
      renderStoryUI(root);
      syncGraphAndUI(root, ctx);
    });
  }

  function renderStoryUI(root) {
    var noteEl = root.querySelector('#ka-story-note');
    var chips = root.querySelectorAll('.story-chip');
    chips.forEach(function (ch) {
      ch.classList.toggle('active', ch.getAttribute('data-story') === uState.activeStoryId);
    });
    if (!noteEl) return;
    if (!uState.activeStoryId) { noteEl.hidden = true; return; }
    var story = STORIES.find(function (s) { return s.id === uState.activeStoryId; });
    if (!story) { noteEl.hidden = true; return; }
    noteEl.hidden = false;
    noteEl.style.borderLeftColor = story.color;
    noteEl.innerHTML =
      '<span><strong>' + esc(story.icon + ' ' + story.label) + ':</strong> ' + esc(story.note) + '</span>' +
      '<button type="button" class="btn btn-ghost btn-sm" id="ka-story-close" aria-label="Dismiss story" style="padding:2px 6px">×</button>';
    noteEl.querySelector('#ka-story-close').addEventListener('click', function () {
      uState.activeStoryId = null;
      uState.selectedNodeId = null;
      if (uState.graph) uState.graph.setSelectedNode(null);
      renderStoryUI(root);
    });
  }

  function activateStory(root, ctx, storyId) {
    // Toggle off if clicking active story
    if (uState.activeStoryId === storyId) {
      uState.activeStoryId = null;
      uState.personaId = 'none';
      uState.selectedNodeId = null;
      var selOff = root.querySelector('#ka-persona-select');
      if (selOff) selOff.value = 'none';
      if (uState.graph) { uState.graph.setSelectedNode(null); uState.graph.resetView(); }
      renderStoryUI(root);
      syncGraphAndUI(root, ctx);
      return;
    }

    // Clear domain/stage filters so story always lands cleanly
    uState.activeDomains.clear();
    uState.stageMin = 'S0';
    uState.stageMax = 'S9';
    uState.explorerOpen = false;
    root.querySelector('#ka-stage-min').value = 'S0';
    root.querySelector('#ka-stage-max').value = 'S9';
    root.querySelectorAll('[data-domain-filter]').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-domain-filter') === '__all__');
    });

    uState.activeStoryId = storyId;

    if (storyId === 'story_alien') {
      uState.personaId = 'ALIEN:S0';
      uState.overlayOn = false;
      uState.selectedNodeId = ctx.nodeMap['math_s0_counting'] ? 'math_s0_counting' : null;
      root.querySelector('#ka-persona-select').value = 'ALIEN:S0';
      root.querySelector('#ka-overlay-toggle').setAttribute('aria-pressed', 'false');
      syncGraphAndUI(root, ctx);
      if (uState.graph) {
        uState.graph.setSelectedNode(uState.selectedNodeId);
        uState.graph.focusStageRange(['S0', 'S1']);
      }
    } else if (storyId === 'story_cliff') {
      uState.personaId = 'IN_MH:S3';
      uState.overlayBoard = 'IN_MH';
      uState.selectedNodeId = null;
      root.querySelector('#ka-persona-select').value = 'IN_MH:S3';
      root.querySelector('#ka-overlay-board').value = 'IN_MH';
      syncGraphAndUI(root, ctx);
      if (uState.graph) {
        uState.graph.setSelectedNode(null);
        uState.graph.focusStageRange(['S3', 'S4']);
      }
    } else if (storyId === 'story_frontier') {
      uState.personaId = 'none';
      uState.overlayOn = false;
      uState.selectedNodeId = null;
      root.querySelector('#ka-persona-select').value = 'none';
      root.querySelector('#ka-overlay-toggle').setAttribute('aria-pressed', 'false');
      syncGraphAndUI(root, ctx);
      if (uState.graph) {
        uState.graph.setSelectedNode(null);
        uState.graph.focusStageRange(['S8', 'S9']);
      }
    }
    renderStoryUI(root);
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
      parts.push('<span class="legend-item"><span class="legend-swatch" style="background:var(--ink-muted);opacity:0.35"></span>' + esc(ctx.t('legend_unseen')) + '</span>');
    } else {
      parts.push('<span class="legend-item"><span class="legend-swatch line-intra"></span>' + esc(ctx.t('prereqs')) + '</span>');
      parts.push('<span class="legend-item"><span class="legend-swatch line-cross"></span>Cross</span>');
      parts.push('<span class="legend-item"><span class="legend-swatch" style="background:var(--ochre)"></span>✦ S9</span>');
    }
    leg.innerHTML = parts.join('');
  }

  function renderExplorerList(root, ctx, visibleSet, searchSet) {
    var wrap = root.querySelector('#ka-linear-explorer');
    if (!wrap) return;
    if (!uState.explorerOpen) { wrap.hidden = true; return; }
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
      html += '<div class="explorer-stage-head"><h4><span class="mono" style="color:var(--teal)">' + esc(st.id) + '</span> · ' + esc(ctx.stageLabel(st.id)) + '</h4><span class="card-meta">' + list.length + '</span></div>';
      html += '<div class="explorer-node-grid">';
      list.forEach(function (n) {
        var col = ctx.domainColor ? ctx.domainColor(n.domain) : '#14B8A6';
        var m = mastery[n.id];
        var nat = ctx.lang !== 'en' && n.terms && n.terms[ctx.lang] ? n.terms[ctx.lang] : '';
        html +=
          '<button type="button" class="explorer-node-card" data-open-node="' + esc(n.id) + '" style="border-left-color:' + esc(col) + '">' +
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

    if (!totalShown) html += '<div class="empty-state">No topics match the active filters.</div>';
    wrap.innerHTML = html;

    wrap.querySelector('#ka-explorer-close').addEventListener('click', function () {
      uState.explorerOpen = false;
      root.querySelector('#ka-explorer-toggle').setAttribute('aria-pressed', 'false');
      wrap.hidden = true;
    });
    wrap.querySelectorAll('[data-open-node]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-open-node');
        uState.explorerOpen = false;
        root.querySelector('#ka-explorer-toggle').setAttribute('aria-pressed', 'false');
        wrap.hidden = true;
        uState.selectedNodeId = id;
        if (uState.graph) uState.graph.focusNode(id);
        ctx.openNode(id);
      });
    });
  }

  function renderSearchDropdown(root, ctx, searchSet) {
    var pop = root.querySelector('#ka-search-results');
    if (!pop) return;
    if (!uState.search.trim() || !searchSet) { pop.hidden = true; pop.innerHTML = ''; return; }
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
          '<span class="search-result-meta">' + esc(n.stage) + ' · ' + esc(ctx.domainLabel(n.domain)) + '</span>' +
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

    var filterCount = uState.activeDomains.size + ((uState.stageMin !== 'S0' || uState.stageMax !== 'S9') ? 1 : 0);
    var fBadge = root.querySelector('#ka-filter-count');
    if (fBadge) fBadge.textContent = filterCount ? (' (' + filterCount + ')') : '';

    var ovWrap = root.querySelector('#ka-overlay-board-wrap');
    if (ovWrap) ovWrap.hidden = !uState.overlayOn;

    renderPersonaBanner(root, ctx, pState);
    renderLegend(root, ctx, pState);
    renderSearchDropdown(root, ctx, searchSet);
    renderExplorerList(root, ctx, visibleSet, searchSet);
  }

  function buildHoverTooltipHtml(node, ctx) {
    var col = ctx.domainColor ? ctx.domainColor(node.domain) : '#14B8A6';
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
      '<div class="tt-kicker" style="color:' + esc(col) + '">' + esc(node.stage) + ' · ' + esc(ctx.domainLabel(node.domain)) + '</div>' +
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
        (mastery ? '<span class="tt-k">Mastery</span><span class="tt-v">' + mastery.score + '/' + mastery.total + '</span>' : '') +
      '</div>' +
      '<div class="tt-hint">Click to explore path &amp; 5Q gate →</div>'
    );
  }

  function refreshDomainPillColors(container, ctx) {
    container.querySelectorAll('[data-domain-filter]').forEach(function (btn) {
      var id = btn.getAttribute('data-domain-filter');
      if (id === '__all__') return;
      var col = ctx.domainColor ? ctx.domainColor(id) : '#14B8A6';
      btn.style.setProperty('--pill-accent', col);
      var dot = btn.querySelector('.badge-dot');
      if (dot) dot.style.background = col;
    });
  }

  function render(container, ctx, opts) {
    uState.container = container;
    uState.ctx = ctx;

    if (container.dataset.kaMounted === '1' && uState.graph) {
      if (opts && opts.focusNodeId) {
        uState.selectedNodeId = opts.focusNodeId;
        uState.graph.focusNode(opts.focusNodeId);
      } else {
        setTimeout(function () { if (uState.graph) uState.graph.resize(); }, 60);
      }
      refreshTextOnly(container, ctx);
      refreshDomainPillColors(container, ctx);
      syncGraphAndUI(container, ctx);
      return;
    }

    var nodes = ctx.data.nodes || [];
    var edges = ctx.data.edges || [];
    var curricula = ctx.data.curricula || [];
    var stages = (ctx.data.stages || []).slice().sort(function (a, b) { return a.order - b.order; });
    var domains = ctx.data.domains || [];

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
        var col = ctx.domainColor ? ctx.domainColor(d.id) : (d.color || '#14B8A6');
        return '<button type="button" class="pill-btn" data-domain-filter="' + esc(d.id) + '" style="--pill-accent:' + esc(col) + '">' +
          '<span class="badge-dot" style="background:' + esc(col) + '"></span>' +
          '<span class="dom-pill-lbl" data-dom-id="' + esc(d.id) + '">' + esc(ctx.domainLabel(d.id)) + '</span>' +
        '</button>';
      }).join('');

    var storyChipsHtml = STORIES.map(function (s) {
      return '<button type="button" class="story-chip" data-story="' + esc(s.id) + '" style="--chip-color:' + esc(s.color) + '">' +
        '<span aria-hidden="true">' + esc(s.icon) + '</span>' +
        '<span>' + esc(s.label) + '</span>' +
      '</button>';
    }).join('');

    container.innerHTML =
      '<div class="universe-viewport" id="ka-universe-viewport">' +
        '<svg id="ka-universe-svg" class="universe-svg" role="img" aria-label="Interactive syllabus knowledge universe from Pre-School to Frontier"></svg>' +

        '<!-- Floating Top Overlay: Live Pill + Glass Control Dock -->' +
        '<div class="u-overlay-top">' +
          '<div class="u-stats-pill" aria-label="Atlas statistics">' +
            '<span class="u-stats-dot" aria-hidden="true"></span>' +
            '<span><strong>' + nodes.length + '</strong> <span id="ka-stat-nodes-lbl">concepts</span></span>' +
            '<span class="muted">·</span>' +
            '<span><strong>' + edges.length + '</strong> <span id="ka-stat-edges-lbl">bridges</span></span>' +
            '<span class="muted">·</span>' +
            '<span><strong>' + curricula.length + '</strong> <span id="ka-stat-cur-lbl">curricula</span></span>' +
          '</div>' +

          '<div class="u-dock-wrap">' +
            '<div class="u-glass-dock" role="region" aria-label="Knowledge Universe controls">' +
              '<div class="segmented" role="group" aria-label="Graph layout">' +
                '<button type="button" class="seg-btn active" data-layout="river" title="Evolutionary Stream (S0→S9)">Stream</button>' +
                '<button type="button" class="seg-btn" data-layout="radial" title="Concentric Solar-System Cosmos">Cosmos</button>' +
                '<button type="button" class="seg-btn" data-layout="force" title="Interactive Galaxy Constellation">Galaxy</button>' +
              '</div>' +

              '<label for="ka-persona-select" class="sr-only">Spotlight Persona</label>' +
              '<select id="ka-persona-select" class="dock-select" title="Student Persona Spotlight">' + personaOptions + '</select>' +

              '<button type="button" id="ka-overlay-toggle" class="toggle-chip" aria-pressed="false" title="Color nodes vs Global Median age">' +
                '<span id="ka-overlay-lbl">Median Aura</span>' +
              '</button>' +

              '<span id="ka-overlay-board-wrap" hidden>' +
                '<label for="ka-overlay-board" class="sr-only">Overlay board</label>' +
                '<select id="ka-overlay-board" class="dock-select">' + boardOptions + '</select>' +
              '</span>' +

              '<div class="search-box">' +
                '<svg class="search-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>' +
                '<input type="search" id="ka-universe-search" class="text-input" placeholder="' + esc(ctx.t('search_placeholder')) + '" autocomplete="off" />' +
                '<button type="button" id="ka-search-clear" class="search-clear" aria-label="Clear search" hidden>×</button>' +
                '<div id="ka-search-results" class="search-results-pop" hidden></div>' +
              '</div>' +

              '<button type="button" id="ka-filters-toggle" class="toggle-chip" aria-expanded="false" aria-controls="ka-filters-popover">' +
                '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4"/></svg>' +
                '<span>Filters<span id="ka-filter-count"></span></span>' +
              '</button>' +
            '</div>' +

            '<!-- Collapsible Filters Popover -->' +
            '<div id="ka-filters-popover" class="u-filters-popover" role="dialog" aria-label="Domain and stage filters" hidden>' +
              '<div class="u-popover-head">' +
                '<span class="control-label" id="ka-filter-dom-lbl">' + esc(ctx.t('filter_domain')) + '</span>' +
                '<button type="button" class="btn btn-ghost btn-sm" id="ka-filters-close" style="padding:2px 7px">×</button>' +
              '</div>' +
              '<div class="domain-pills-wrap" id="ka-domain-pills">' + domainPills + '</div>' +
              '<div class="stage-range-wrap">' +
                '<span class="control-label" id="ka-stage-lbl">' + esc(ctx.t('filter_stage')) + '</span>' +
                '<select id="ka-stage-min" class="select-input" aria-label="Minimum stage">' + stageOpts + '</select>' +
                '<span class="muted">→</span>' +
                '<select id="ka-stage-max" class="select-input" aria-label="Maximum stage">' + stageOpts + '</select>' +
                '<button type="button" class="btn btn-sm" id="ka-filters-reset" style="margin-left:auto">Reset Filters</button>' +
              '</div>' +
            '</div>' +

            '<div id="ka-persona-banner" class="persona-banner" hidden></div>' +
          '</div>' +

          '<div style="width:1px" aria-hidden="true"></div>' +
        '</div>' +

        '<!-- Floating Bottom Overlay: 3 Guided Story Chips + Compact Zoom/Legend -->' +
        '<div class="u-overlay-bottom">' +
          '<div class="u-story-rail">' +
            '<div id="ka-story-note" class="u-story-note" hidden></div>' +
            '<div class="u-story-chips" role="group" aria-label="Guided stories">' + storyChipsHtml + '</div>' +
          '</div>' +

          '<div class="u-bottom-right">' +
            '<div id="ka-graph-legend" class="graph-legend-pill"></div>' +
            '<div class="zoom-toolbar" aria-label="Zoom and view controls">' +
              '<button type="button" class="zoom-btn" id="ka-explorer-toggle" aria-pressed="false" title="Open accessible syllabus list">≡ ' + esc(ctx.t('nodes_label')) + '</button>' +
              '<button type="button" class="zoom-btn" id="ka-zoom-in" title="' + esc(ctx.t('zoom_in')) + '" aria-label="' + esc(ctx.t('zoom_in')) + '">+</button>' +
              '<button type="button" class="zoom-btn" id="ka-zoom-out" title="' + esc(ctx.t('zoom_out')) + '" aria-label="' + esc(ctx.t('zoom_out')) + '">−</button>' +
              '<button type="button" class="zoom-btn" id="ka-zoom-reset" title="' + esc(ctx.t('reset_view')) + '">' + esc(ctx.t('reset_view')) + '</button>' +
              '<button type="button" class="zoom-btn" id="ka-export-svg" title="Export SVG">SVG</button>' +
              '<span class="zoom-readout" id="ka-zoom-readout">100%</span>' +
            '</div>' +
          '</div>' +
        '</div>' +

        '<!-- Accessible Linear Explorer Overlay -->' +
        '<div id="ka-linear-explorer" class="u-explorer-overlay" hidden></div>' +
      '</div>';

    container.querySelector('#ka-stage-min').value = uState.stageMin;
    container.querySelector('#ka-stage-max').value = uState.stageMax;
    container.dataset.kaMounted = '1';

    var svgEl = container.querySelector('#ka-universe-svg');
    uState.graph = window.KA_GRAPH.create(svgEl, ctx, {
      onSelectNode: function (nodeId) {
        uState.selectedNodeId = nodeId;
        uState.graph.setSelectedNode(nodeId);
        if (nodeId) ctx.openNode(nodeId);
      },
      onHoverNode: function (nodeData, evt) {
        ctx.showTooltip(buildHoverTooltipHtml(nodeData, ctx), evt);
      },
      onLeaveNode: function () { ctx.hideTooltip(); },
      onZoomChange: function (k) {
        var r = container.querySelector('#ka-zoom-readout');
        if (r) r.textContent = Math.round(k * 100) + '%';
      }
    });

    // Layout Switcher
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

    // Persona Selector
    var personaSel = container.querySelector('#ka-persona-select');
    personaSel.addEventListener('change', function () {
      uState.personaId = personaSel.value;
      uState.activeStoryId = null;
      var preset = getPreset(uState.personaId);
      if (preset.board && preset.board !== 'ALIEN' && ctx.curriculaMap[preset.board]) {
        uState.overlayBoard = preset.board;
        container.querySelector('#ka-overlay-board').value = preset.board;
      }
      renderStoryUI(container);
      syncGraphAndUI(container, ctx);
    });

    // Global Median Aura Toggle
    var overlayBtn = container.querySelector('#ka-overlay-toggle');
    overlayBtn.addEventListener('click', function () {
      uState.overlayOn = !uState.overlayOn;
      overlayBtn.setAttribute('aria-pressed', uState.overlayOn ? 'true' : 'false');
      syncGraphAndUI(container, ctx);
    });
    container.querySelector('#ka-overlay-board').addEventListener('change', function (e) {
      uState.overlayBoard = e.target.value;
      syncGraphAndUI(container, ctx);
    });

    // Search
    var searchInput = container.querySelector('#ka-universe-search');
    var searchClear = container.querySelector('#ka-search-clear');
    searchInput.addEventListener('input', function () {
      uState.search = searchInput.value;
      searchClear.hidden = !uState.search.length;
      syncGraphAndUI(container, ctx);
    });
    searchInput.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        searchInput.value = ''; uState.search = ''; searchClear.hidden = true;
        container.querySelector('#ka-search-results').hidden = true;
        syncGraphAndUI(container, ctx);
      }
    });
    searchClear.addEventListener('click', function () {
      searchInput.value = ''; uState.search = ''; searchClear.hidden = true;
      syncGraphAndUI(container, ctx); searchInput.focus();
    });

    // Filters Popover
    var fToggle = container.querySelector('#ka-filters-toggle');
    var fPop = container.querySelector('#ka-filters-popover');
    fToggle.addEventListener('click', function (e) {
      e.stopPropagation();
      uState.filtersOpen = !uState.filtersOpen;
      fPop.hidden = !uState.filtersOpen;
      fToggle.setAttribute('aria-expanded', uState.filtersOpen ? 'true' : 'false');
    });
    container.querySelector('#ka-filters-close').addEventListener('click', function () {
      uState.filtersOpen = false;
      fPop.hidden = true;
      fToggle.setAttribute('aria-expanded', 'false');
    });
    container.querySelector('#ka-filters-reset').addEventListener('click', function () {
      uState.activeDomains.clear();
      uState.stageMin = 'S0';
      uState.stageMax = 'S9';
      container.querySelector('#ka-stage-min').value = 'S0';
      container.querySelector('#ka-stage-max').value = 'S9';
      container.querySelectorAll('[data-domain-filter]').forEach(function (b) {
        b.classList.toggle('active', b.getAttribute('data-domain-filter') === '__all__');
      });
      syncGraphAndUI(container, ctx);
    });

    document.addEventListener('click', function (e) {
      if (!container.contains(e.target)) return;
      var pop = container.querySelector('#ka-search-results');
      if (pop && !e.target.closest('.search-box')) pop.hidden = true;
      if (uState.filtersOpen && !e.target.closest('#ka-filters-popover') && !e.target.closest('#ka-filters-toggle')) {
        uState.filtersOpen = false;
        fPop.hidden = true;
        fToggle.setAttribute('aria-expanded', 'false');
      }
    });

    // Domain pills
    container.querySelectorAll('[data-domain-filter]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var domId = btn.getAttribute('data-domain-filter');
        if (domId === '__all__') uState.activeDomains.clear();
        else if (uState.activeDomains.has(domId)) uState.activeDomains.delete(domId);
        else uState.activeDomains.add(domId);
        container.querySelectorAll('[data-domain-filter]').forEach(function (b) {
          var id = b.getAttribute('data-domain-filter');
          b.classList.toggle('active', id === '__all__' ? uState.activeDomains.size === 0 : uState.activeDomains.has(id));
        });
        syncGraphAndUI(container, ctx);
      });
    });

    container.querySelector('#ka-stage-min').addEventListener('change', function (e) {
      uState.stageMin = e.target.value; syncGraphAndUI(container, ctx);
    });
    container.querySelector('#ka-stage-max').addEventListener('change', function (e) {
      uState.stageMax = e.target.value; syncGraphAndUI(container, ctx);
    });

    // Guided Story Chips
    container.querySelectorAll('.story-chip').forEach(function (ch) {
      ch.addEventListener('click', function () {
        activateStory(container, ctx, ch.getAttribute('data-story'));
      });
    });

    // Accessible Index List Overlay
    container.querySelector('#ka-explorer-toggle').addEventListener('click', function (e) {
      uState.explorerOpen = !uState.explorerOpen;
      e.currentTarget.setAttribute('aria-pressed', uState.explorerOpen ? 'true' : 'false');
      syncGraphAndUI(container, ctx);
    });

    // Zoom Controls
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

    refreshTextOnly(container, ctx);
    syncGraphAndUI(container, ctx);

    if (opts && opts.focusNodeId) {
      uState.selectedNodeId = opts.focusNodeId;
      uState.graph.focusNode(opts.focusNodeId);
    }
  }

  function refreshTextOnly(container, ctx) {
    if (!container || container.dataset.kaMounted !== '1') return;
    var si = container.querySelector('#ka-universe-search');
    if (si) si.placeholder = ctx.t('search_placeholder');
    var domLbl = container.querySelector('#ka-filter-dom-lbl');
    if (domLbl) domLbl.textContent = ctx.t('filter_domain');
    var stLbl = container.querySelector('#ka-stage-lbl');
    if (stLbl) stLbl.textContent = ctx.t('filter_stage');
    var rstBtn = container.querySelector('#ka-zoom-reset');
    if (rstBtn) rstBtn.textContent = ctx.t('reset_view');
    var expBtn = container.querySelector('#ka-explorer-toggle');
    if (expBtn) expBtn.textContent = '≡ ' + ctx.t('nodes_label');
    var personaDefOpt = container.querySelector('#ka-persona-select option[value="none"]');
    if (personaDefOpt) personaDefOpt.textContent = ctx.t('persona_all', 'Default Universe');
    var allDomBtn = container.querySelector('[data-domain-filter="__all__"]');
    if (allDomBtn) allDomBtn.textContent = ctx.t('filter_all', 'All');
    container.querySelectorAll('.dom-pill-lbl').forEach(function (el) {
      el.textContent = ctx.domainLabel(el.getAttribute('data-dom-id'));
    });

    // Keep friendly Stream/Cosmos/Galaxy labels in EN; localize gracefully otherwise
    var layoutLabels = ctx.lang === 'en'
      ? { river: 'Stream', radial: 'Cosmos', force: 'Galaxy' }
      : { river: ctx.t('layout_river'), radial: ctx.t('layout_radial'), force: ctx.t('layout_force') };
    container.querySelectorAll('[data-layout]').forEach(function (b) {
      var l = b.getAttribute('data-layout');
      if (layoutLabels[l]) b.textContent = layoutLabels[l];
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
      if (uState.container && uState.ctx) {
        refreshDomainPillColors(uState.container, uState.ctx);
        syncGraphAndUI(uState.container, uState.ctx);
      }
    },
    refreshMastery: function () {
      if (uState.graph) uState.graph.refreshMastery();
      if (uState.container && uState.ctx && uState.explorerOpen) {
        syncGraphAndUI(uState.container, uState.ctx);
      }
    }
  };
})();
