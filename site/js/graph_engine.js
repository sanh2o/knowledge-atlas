/* KnowledgeAtlas (VidyaVishwa) v2.0 — Luminous Flowing D3 v7 Graph Engine
 * Layouts:
 *   1. river  ("Stream") — Organic undulating silk domain ribbons (S0→S9), gradient Bezier streams
 *   2. radial ("Cosmos") — Concentric glowing orbital rings, radial domain light wedges, Age 3 core
 *   3. force  ("Galaxy") — Nebula cluster glows, gradient constellation filaments, exact-clearance pills
 */
(function () {
  'use strict';

  var DOMAIN_PALETTE = {
    night: {
      math: '#14B8A6',
      physics: '#60A5FA',
      chem: '#F59E0B',
      bio: '#34D399',
      cs: '#A78BFA',
      econ: '#FB923C',
      soc: '#FB7185',
      lang: '#E879F9',
      meta: '#38BDF8'
    },
    mineral: {
      math: '#0D9488',
      physics: '#2563EB',
      chem: '#D97706',
      bio: '#059669',
      cs: '#7C3AED',
      econ: '#EA580C',
      soc: '#E11D48',
      lang: '#C026D3',
      meta: '#0284C7'
    }
  };

  var FRIENDLY_STAGES_EN = {
    S0: 'Pre-School (3–6)',
    S1: 'Primary (6–11)',
    S2: 'Middle (11–14)',
    S3: 'High School (14–16)',
    S4: 'Sr. Secondary (16–18)',
    S5: 'College Core (18–20)',
    S6: 'Major / B.Tech (20–22)',
    S7: "Master's (22–24)",
    S8: 'PhD (24–27)',
    S9: '✦ Frontier (27+)'
  };

  var STATUS_COLORS = {
    mineral: {
      ahead: '#0D9488',
      at_median: '#059669',
      behind: '#E11D48',
      omitted: '#64748B',
      no_benchmark: '#94A3B8'
    },
    night: {
      ahead: '#14B8A6',
      at_median: '#34D399',
      behind: '#FB7185',
      omitted: '#64748B',
      no_benchmark: '#94A3B8'
    }
  };

  function cssVar(name, fallback) {
    try {
      var val = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
      return val || fallback;
    } catch (_) {
      return fallback;
    }
  }

  function shorten(str, max) {
    if (!str) return '';
    if (str.length <= max) return str;
    return str.slice(0, max - 1).trimEnd() + '…';
  }

  function hexToRgba(hex, alpha) {
    if (!hex || hex.charAt(0) !== '#' || (hex.length !== 7 && hex.length !== 4)) {
      return 'rgba(20,184,166,' + alpha + ')';
    }
    var r, g, b;
    if (hex.length === 4) {
      r = parseInt(hex[1] + hex[1], 16);
      g = parseInt(hex[2] + hex[2], 16);
      b = parseInt(hex[3] + hex[3], 16);
    } else {
      r = parseInt(hex.slice(1, 3), 16);
      g = parseInt(hex.slice(3, 5), 16);
      b = parseInt(hex.slice(5, 7), 16);
    }
    return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')';
  }

  function getDomainColor(domainId, theme) {
    var mode = theme === 'mineral' ? 'mineral' : 'night';
    if (DOMAIN_PALETTE[mode][domainId]) return DOMAIN_PALETTE[mode][domainId];
    return mode === 'night' ? '#14B8A6' : '#0D9488';
  }

  function createGraphEngine(svgEl, ctx, callbacks) {
    var d3 = window.d3;
    var cb = callbacks || {};
    var svg = d3.select(svgEl);

    var state = {
      layout: 'river',
      selectedId: null,
      hoverId: null,
      visibleNodeIds: null,
      searchMatchIds: null,
      personaActive: false,
      personaMap: null,
      overlayBoard: null,
      zoomK: 1,
      width: 1400,
      height: 820,
      simulation: null,
      nodes: [],
      edges: [],
      nodeById: {},
      upMap: {},
      downMap: {},
      stageOrder: {},
      domainOrder: {},
      stages: [],
      domains: [],
      forcePillBounds: null,
      radialWedgeLabelRects: [],
      riverGeom: null,
      currentTransform: d3.zoomIdentity,
      edgeGradIds: {}
    };

    var defs = svg.append('defs');
    var zoomLayer = svg.append('g').attr('class', 'ka-zoom-layer');
    var bgLayer = zoomLayer.append('g').attr('class', 'ka-bg-layer');
    var edgeLayer = zoomLayer.append('g').attr('class', 'ka-edge-layer');
    var nodeLayer = zoomLayer.append('g').attr('class', 'ka-node-layer');
    var clusterLabelLayer = zoomLayer.append('g').attr('class', 'ka-cluster-label-layer').style('pointer-events', 'none');
    var labelLayer = zoomLayer.append('g').attr('class', 'ka-label-layer');

    var zoomBehavior = d3.zoom()
      .scaleExtent([0.22, 3.8])
      .on('zoom', function (event) {
        state.currentTransform = event.transform;
        state.zoomK = event.transform.k;
        zoomLayer.attr('transform', event.transform);
        updateLabelVisibility();
        if (cb.onZoomChange) cb.onZoomChange(state.zoomK);
      });

    svg.call(zoomBehavior);

    function domainColor(domainId) {
      return getDomainColor(domainId, ctx.theme);
    }

    function statusPalette() {
      return ctx.theme === 'mineral' ? STATUS_COLORS.mineral : STATUS_COLORS.night;
    }

    function buildDefs() {
      defs.selectAll('*').remove();
      state.edgeGradIds = {};

      // Soft luminous glow filter for nodes & highlights
      var glow = defs.append('filter')
        .attr('id', 'ka-glow')
        .attr('x', '-80%').attr('y', '-80%')
        .attr('width', '260%').attr('height', '260%');
      glow.append('feGaussianBlur').attr('stdDeviation', '4.2').attr('result', 'blur');
      var merge = glow.append('feMerge');
      merge.append('feMergeNode').attr('in', 'blur');
      merge.append('feMergeNode').attr('in', 'SourceGraphic');

      var softGlow = defs.append('filter')
        .attr('id', 'ka-soft-glow')
        .attr('x', '-60%').attr('y', '-60%')
        .attr('width', '220%').attr('height', '220%');
      softGlow.append('feGaussianBlur').attr('stdDeviation', '2.5').attr('result', 'blur');
      var m2 = softGlow.append('feMerge');
      m2.append('feMergeNode').attr('in', 'blur');
      m2.append('feMergeNode').attr('in', 'SourceGraphic');

      // Domain silk ribbon horizontal gradients & nebula radial gradients
      var isNight = ctx.theme !== 'mineral';
      state.domains.forEach(function (dom) {
        var col = domainColor(dom.id);

        // Ribbon gradient (River layout)
        var rg = defs.append('linearGradient')
          .attr('id', 'ka-rib-' + dom.id)
          .attr('x1', '0%').attr('y1', '0%').attr('x2', '100%').attr('y2', '0%');
        rg.append('stop').attr('offset', '0%').attr('stop-color', col).attr('stop-opacity', isNight ? 0.04 : 0.03);
        rg.append('stop').attr('offset', '14%').attr('stop-color', col).attr('stop-opacity', isNight ? 0.16 : 0.11);
        rg.append('stop').attr('offset', '86%').attr('stop-color', col).attr('stop-opacity', isNight ? 0.14 : 0.10);
        rg.append('stop').attr('offset', '100%').attr('stop-color', col).attr('stop-opacity', isNight ? 0.22 : 0.15);

        // Nebula radial glow (Galaxy / Force layout)
        var ng = defs.append('radialGradient')
          .attr('id', 'ka-neb-' + dom.id)
          .attr('cx', '50%').attr('cy', '50%').attr('r', '50%');
        ng.append('stop').attr('offset', '0%').attr('stop-color', col).attr('stop-opacity', isNight ? 0.24 : 0.16);
        ng.append('stop').attr('offset', '58%').attr('stop-color', col).attr('stop-opacity', isNight ? 0.08 : 0.06);
        ng.append('stop').attr('offset', '100%').attr('stop-color', col).attr('stop-opacity', 0);

        // Wedge radial gradient (Cosmos / Radial layout)
        var wg = defs.append('radialGradient')
          .attr('id', 'ka-wedge-' + dom.id)
          .attr('gradientUnits', 'userSpaceOnUse')
          .attr('cx', 0).attr('cy', 0).attr('r', 460);
        wg.append('stop').attr('offset', '8%').attr('stop-color', col).attr('stop-opacity', isNight ? 0.14 : 0.09);
        wg.append('stop').attr('offset', '78%').attr('stop-color', col).attr('stop-opacity', isNight ? 0.06 : 0.04);
        wg.append('stop').attr('offset', '100%').attr('stop-color', col).attr('stop-opacity', 0);
      });

      // Age 3 Origin radial glow
      var og = defs.append('radialGradient')
        .attr('id', 'ka-origin-glow')
        .attr('cx', '50%').attr('cy', '50%').attr('r', '50%');
      og.append('stop').attr('offset', '0%').attr('stop-color', '#38BDF8').attr('stop-opacity', isNight ? 0.45 : 0.24);
      og.append('stop').attr('offset', '55%').attr('stop-color', '#14B8A6').attr('stop-opacity', isNight ? 0.18 : 0.10);
      og.append('stop').attr('offset', '100%').attr('stop-color', '#14B8A6').attr('stop-opacity', 0);

      // Edge domain-to-domain color gradients (memoized)
      state.edges.forEach(function (e) {
        var sd = e.source.data.domain;
        var td = e.target.data.domain;
        var key = sd + '__' + td;
        if (!state.edgeGradIds[key]) {
          var gid = 'ka-eg-' + key;
          state.edgeGradIds[key] = gid;
          var lg = defs.append('linearGradient')
            .attr('id', gid)
            .attr('gradientUnits', 'userSpaceOnUse')
            .attr('x1', 0).attr('y1', 0).attr('x2', 100).attr('y2', 0);
          lg.append('stop').attr('offset', '0%').attr('stop-color', domainColor(sd));
          lg.append('stop').attr('offset', '100%').attr('stop-color', domainColor(td));
        }
      });

      // Arrowheads for upstream/downstream traces
      defs.append('marker')
        .attr('id', 'ka-arrow-up')
        .attr('viewBox', '0 -4 8 8')
        .attr('refX', 15).attr('refY', 0)
        .attr('markerWidth', 5.5).attr('markerHeight', 5.5)
        .attr('orient', 'auto')
        .append('path')
        .attr('d', 'M0,-3.5L7,0L0,3.5')
        .attr('fill', isNight ? '#14B8A6' : '#0D9488');

      defs.append('marker')
        .attr('id', 'ka-arrow-down')
        .attr('viewBox', '0 -4 8 8')
        .attr('refX', 15).attr('refY', 0)
        .attr('markerWidth', 5.5).attr('markerHeight', 5.5)
        .attr('orient', 'auto')
        .append('path')
        .attr('d', 'M0,-3.5L7,0L0,3.5')
        .attr('fill', isNight ? '#F59E0B' : '#D97706');
    }

    function initData() {
      var data = ctx.data || { nodes: [], edges: [], stages: [], domains: [] };
      state.stages = (data.stages || []).slice().sort(function (a, b) {
        return (a.order != null ? a.order : 0) - (b.order != null ? b.order : 0);
      });
      state.domains = (data.domains || []).slice();
      state.stageOrder = {};
      state.domainOrder = {};
      state.stages.forEach(function (s, idx) { state.stageOrder[s.id] = idx; });
      state.domains.forEach(function (d, idx) { state.domainOrder[d.id] = idx; });

      state.nodeById = {};
      state.upMap = {};
      state.downMap = {};

      state.nodes = (data.nodes || []).map(function (n) {
        var copy = {
          id: n.id,
          data: n,
          stageIdx: state.stageOrder[n.stage] != null ? state.stageOrder[n.stage] : 0,
          domainIdx: state.domainOrder[n.domain] != null ? state.domainOrder[n.domain] : 0,
          x: 0,
          y: 0,
          tx: 0,
          ty: 0
        };
        state.nodeById[n.id] = copy;
        state.upMap[n.id] = [];
        state.downMap[n.id] = [];
        return copy;
      });

      state.edges = [];
      var seenEdge = {};
      (data.edges || []).forEach(function (e) {
        var from = state.nodeById[e.from];
        var to = state.nodeById[e.to];
        if (!from || !to) return;
        var key = e.from + '->' + e.to;
        if (seenEdge[key]) return;
        seenEdge[key] = true;
        var kind = e.kind || (from.data.domain === to.data.domain ? 'intra' : 'cross');
        state.edges.push({
          id: key,
          source: from,
          target: to,
          fromId: e.from,
          toId: e.to,
          kind: kind,
          label: e.label || ''
        });
        state.downMap[e.from].push(e.to);
        state.upMap[e.to].push(e.from);
      });

      // Precompute landmark importance score for clear Frame-1 labeling
      state.nodes.forEach(function (n) {
        var degOut = (state.downMap[n.id] || []).length;
        var degIn = (state.upMap[n.id] || []).length;
        var sBonus = (n.data.stage === 'S0' || n.data.stage === 'S9') ? 4.5 : ((n.data.stage === 'S3' || n.data.stage === 'S4') ? 2.5 : (n.data.stage === 'S6' ? 1.4 : 0.8));
        var hBonus = Math.min(2.5, (Number(n.data.est_hours) || 0) / 45);
        n._importance = degOut * 2.1 + degIn * 0.6 + sBonus + hBonus;
      });
    }

    function measure() {
      var rect = svgEl.parentElement ? svgEl.parentElement.getBoundingClientRect() : null;
      var w = rect && rect.width > 120 ? Math.round(rect.width) : 1400;
      var h = rect && rect.height > 120 ? Math.round(rect.height) : 820;
      state.width = w;
      state.height = h;
      svg.attr('viewBox', '0 0 ' + w + ' ' + h)
         .attr('width', w)
         .attr('height', h);
    }

    function stageHeaderLabel(st) {
      if (ctx.lang && ctx.lang !== 'en') {
        return shorten(ctx.stageLabel(st.id), 18);
      }
      return FRIENDLY_STAGES_EN[st.id] || st.label || st.id;
    }

    function computeAncestry(rootId) {
      var anc = new Set();
      var desc = new Set();
      if (!rootId || !state.nodeById[rootId]) return { anc: anc, desc: desc };
      var q = [rootId];
      while (q.length) {
        var cur = q.shift();
        var ups = state.upMap[cur] || [];
        for (var i = 0; i < ups.length; i++) {
          var u = ups[i];
          if (!anc.has(u) && u !== rootId) { anc.add(u); q.push(u); }
        }
      }
      q = [rootId];
      while (q.length) {
        var cur2 = q.shift();
        var dns = state.downMap[cur2] || [];
        for (var j = 0; j < dns.length; j++) {
          var d = dns[j];
          if (!desc.has(d) && d !== rootId) { desc.add(d); q.push(d); }
        }
      }
      return { anc: anc, desc: desc };
    }

    function nodeRadius(n) {
      var deg = (state.downMap[n.id] ? state.downMap[n.id].length : 0);
      var base = state.layout === 'radial' ? 6.4 : 6.8;
      var r = base + Math.min(6.2, Math.sqrt(deg) * 2.25);
      if (n.data.stage === 'S0' || n.data.stage === 'S9') r = Math.max(r, 8.6);
      return r;
    }

    function wrapLines(text, maxChars, maxLines) {
      var words = String(text || '').trim().split(/\s+/);
      if (!words.length) return [''];
      var lines = [];
      var cur = '';
      for (var i = 0; i < words.length; i++) {
        var w = words[i];
        var next = cur ? (cur + ' ' + w) : w;
        if (next.length <= maxChars || !cur) {
          cur = next;
        } else {
          lines.push(cur);
          cur = w;
          if (lines.length >= maxLines - 1) break;
        }
      }
      if (lines.length < maxLines) {
        var usedCount = lines.length ? lines.join(' ').split(/\s+/).length : 0;
        var last = lines.length ? words.slice(usedCount).join(' ') : cur;
        lines.push(shorten(last, maxChars + 2));
      }
      return lines;
    }

    function computeRiverPositions() {
      var numStages = Math.max(1, state.stages.length);
      var numDomains = Math.max(1, state.domains.length);
      var marginLeft = 172;
      var marginRight = 40;
      var marginTop = 114;
      var marginBottom = 74;

      var innerW = Math.max(1220, numStages * 132);
      var innerH = Math.max(660, numDomains * 76);
      var colW = innerW / numStages;
      var rowH = innerH / numDomains;

      var worldW = marginLeft + innerW + marginRight;
      var worldH = marginTop + innerH + marginBottom;

      // Subtle organic sine wave offset per stage & domain so lanes flow gracefully
      function laneWaveY(domainIdx, xNorm) {
        var amp = 6.5;
        return Math.sin(xNorm * Math.PI * 2 + domainIdx * 0.92) * amp;
      }

      var buckets = {};
      state.nodes.forEach(function (n) {
        var k = n.stageIdx + '_' + n.domainIdx;
        if (!buckets[k]) buckets[k] = [];
        buckets[k].push(n);
      });

      Object.keys(buckets).forEach(function (k) {
        var list = buckets[k];
        list.sort(function (a, b) {
          return (b._importance - a._importance) || a.id.localeCompare(b.id);
        });
        var sIdx = list[0].stageIdx;
        var dIdx = list[0].domainIdx;
        var cx = marginLeft + sIdx * colW + colW * 0.5;
        var xNorm = (sIdx + 0.5) / numStages;
        var cy = marginTop + dIdx * rowH + rowH * 0.5 + laneWaveY(dIdx, xNorm);

        var count = list.length;
        if (count === 1) {
          list[0].tx = cx;
          list[0].ty = cy;
        } else if (count === 2) {
          list[0].tx = cx - Math.min(30, colW * 0.23);
          list[0].ty = cy - 9;
          list[1].tx = cx + Math.min(30, colW * 0.23);
          list[1].ty = cy + 9;
        } else {
          var cols = Math.min(count, 3);
          var rows = Math.ceil(count / cols);
          var dx = Math.min(38, (colW - 24) / Math.max(1, cols));
          var dy = Math.min(26, (rowH - 22) / Math.max(1, rows));
          list.forEach(function (item, idx) {
            var c = idx % cols;
            var r = Math.floor(idx / cols);
            item.tx = cx + (c - (cols - 1) / 2) * dx;
            item.ty = cy + (r - (rows - 1) / 2) * dy;
          });
        }
      });

      return {
        marginLeft: marginLeft,
        marginRight: marginRight,
        marginTop: marginTop,
        marginBottom: marginBottom,
        colW: colW,
        rowH: rowH,
        innerW: innerW,
        innerH: innerH,
        worldW: worldW,
        worldH: worldH,
        laneWaveY: laneWaveY
      };
    }

    function computeRadialPositions() {
      var numStages = Math.max(1, state.stages.length);
      var numDomains = Math.max(1, state.domains.length);
      var maxR = 408;
      var innerR = 46;
      var ringStep = (maxR - innerR) / Math.max(1, numStages - 1);
      var sectorAngle = (Math.PI * 2) / numDomains;

      var buckets = {};
      state.nodes.forEach(function (n) {
        var k = n.stageIdx + '_' + n.domainIdx;
        if (!buckets[k]) buckets[k] = [];
        buckets[k].push(n);
      });

      Object.keys(buckets).forEach(function (k) {
        var list = buckets[k];
        list.sort(function (a, b) { return b._importance - a._importance || a.id.localeCompare(b.id); });
        var sIdx = list[0].stageIdx;
        var dIdx = list[0].domainIdx;
        var rBase = sIdx === 0 ? innerR * 0.72 : innerR + (sIdx - 0.12) * ringStep;
        var startA = -Math.PI / 2 + dIdx * sectorAngle;
        var padA = Math.min(0.11, sectorAngle * 0.18);
        var usableA = sectorAngle - padA * 2;

        list.forEach(function (item, idx) {
          var frac = list.length === 1 ? 0.5 : (idx / (list.length - 1));
          var angle = startA + padA + frac * usableA;
          var rJitter = list.length > 2 ? ((idx % 2 === 0 ? -1 : 1) * Math.min(11, ringStep * 0.22)) : 0;
          var rr = Math.max(24, rBase + rJitter);
          item.tx = rr * Math.cos(angle);
          item.ty = rr * Math.sin(angle);
        });
      });

      return {
        innerR: innerR,
        maxR: maxR,
        ringStep: ringStep,
        sectorAngle: sectorAngle,
        worldW: (maxR + 145) * 2,
        worldH: (maxR + 100) * 2,
        cx: 0,
        cy: 0
      };
    }

    function drawStarfield(minX, minY, w, h, count) {
      if (ctx.theme === 'mineral') return;
      for (var si = 0; si < count; si++) {
        var u = ((si * 0.61803398875) % 1);
        var v = (((si * 0.38196601125) + si * 0.173) % 1);
        bgLayer.append('circle')
          .attr('cx', minX + u * w)
          .attr('cy', minY + v * h)
          .attr('r', (si % 7 === 0) ? 1.65 : ((si % 3 === 0) ? 1.15 : 0.75))
          .attr('fill', si % 9 === 0 ? '#93C5FD' : (si % 11 === 0 ? '#5EEAD4' : '#F4F7FB'))
          .attr('opacity', 0.14 + (si % 5) * 0.08);
      }
    }

    function stopSimulation() {
      if (state.simulation) {
        state.simulation.stop();
        state.simulation = null;
      }
    }

    function buildRibbonPath(geom, domainIdx) {
      var steps = 20;
      var xStart = geom.marginLeft - 14;
      var xEnd = geom.marginLeft + geom.innerW + 14;
      var baseCy = geom.marginTop + domainIdx * geom.rowH + geom.rowH * 0.5;
      var halfH = geom.rowH * 0.36;
      var topPts = [];
      var botPts = [];
      for (var i = 0; i <= steps; i++) {
        var frac = i / steps;
        var x = xStart + frac * (xEnd - xStart);
        var wave = geom.laneWaveY(domainIdx, frac);
        // Gentle breathing swell in width
        var swell = halfH * (0.90 + 0.14 * Math.sin(frac * Math.PI * 1.4 + domainIdx));
        topPts.push([x, baseCy + wave - swell]);
        botPts.unshift([x, baseCy + wave + swell]);
      }
      var line = d3.line().curve(d3.curveCatmullRom.alpha(0.5));
      var all = topPts.concat(botPts);
      return line(all) + 'Z';
    }

    function drawBackground(geom) {
      bgLayer.selectAll('*').remove();
      var gridColor = cssVar('--graph-grid', 'rgba(148,163,184,0.12)');
      var ringColor = cssVar('--graph-ring', 'rgba(148,163,184,0.20)');
      var inkMuted = cssVar('--ink-muted', '#8B9BB5');
      var inkPrimary = cssVar('--ink-primary', '#F4F7FB');
      var isNight = ctx.theme !== 'mineral';

      if (state.layout === 'river') {
        drawStarfield(-80, -40, geom.worldW + 160, geom.worldH + 80, 90);

        // Organic undulating silk ribbons per domain
        state.domains.forEach(function (dom, i) {
          var col = domainColor(dom.id);
          bgLayer.append('path')
            .attr('d', buildRibbonPath(geom, i))
            .attr('fill', 'url(#ka-rib-' + dom.id + ')')
            .attr('stroke', hexToRgba(col, isNight ? 0.18 : 0.14))
            .attr('stroke-width', 0.8);

          var cy = geom.marginTop + i * geom.rowH + geom.rowH * 0.5 + geom.laneWaveY(i, 0);

          // Luminous jewel pill bar on left
          bgLayer.append('rect')
            .attr('x', 12)
            .attr('y', cy - 16)
            .attr('width', 4)
            .attr('height', 32)
            .attr('rx', 2)
            .attr('fill', col)
            .attr('filter', isNight ? 'url(#ka-soft-glow)' : null);

          var lines = wrapLines(ctx.domainLabel(dom.id), 19, 2);
          var textEl = bgLayer.append('text')
            .attr('x', 24)
            .attr('fill', inkPrimary)
            .attr('font-family', 'var(--font-sans)')
            .attr('font-size', 11.4)
            .attr('font-weight', 600);
          if (lines.length === 1) {
            textEl.attr('y', cy + 4).text(lines[0]);
          } else {
            textEl.attr('y', cy - 4);
            lines.forEach(function (ln, li) {
              textEl.append('tspan').attr('x', 24).attr('dy', li === 0 ? 0 : 13.5).text(ln);
            });
          }
        });

        // Subtle vertical stage guides + human-friendly stage headers
        state.stages.forEach(function (st, i) {
          var x = geom.marginLeft + i * geom.colW;
          var isFrontier = st.id === 'S9';

          if (isFrontier) {
            bgLayer.append('rect')
              .attr('x', x + 2)
              .attr('y', geom.marginTop - 42)
              .attr('width', geom.colW - 4)
              .attr('height', geom.innerH + 46)
              .attr('rx', 12)
              .attr('fill', isNight ? 'rgba(245,158,11,0.06)' : 'rgba(217,119,6,0.055)')
              .attr('stroke', isNight ? 'rgba(245,158,11,0.24)' : 'rgba(217,119,6,0.24)')
              .attr('stroke-dasharray', '4 4');
          }

          bgLayer.append('line')
            .attr('x1', x).attr('y1', geom.marginTop - 16)
            .attr('x2', x).attr('y2', geom.marginTop + geom.innerH + 4)
            .attr('stroke', gridColor)
            .attr('stroke-width', 1)
            .attr('stroke-dasharray', isFrontier ? '4 4' : '2 6');

          var hx = x + geom.colW * 0.5;
          var hdrColor = isFrontier ? (isNight ? '#F59E0B' : '#D97706') : inkPrimary;

          bgLayer.append('text')
            .attr('x', hx).attr('y', geom.marginTop - 32)
            .attr('text-anchor', 'middle')
            .attr('fill', hdrColor)
            .attr('font-family', 'var(--font-sans)')
            .attr('font-size', 11)
            .attr('font-weight', 700)
            .text(stageHeaderLabel(st));

          bgLayer.append('text')
            .attr('x', hx).attr('y', geom.marginTop - 18)
            .attr('text-anchor', 'middle')
            .attr('fill', isFrontier ? hdrColor : inkMuted)
            .attr('font-family', 'var(--font-mono)')
            .attr('font-size', 9.1)
            .text(st.id + (st.isced ? ' · ' + st.isced.replace('ISCED ', 'L') : ''));
        });
      } else if (state.layout === 'radial') {
        drawStarfield(-680, -580, 1360, 1160, 110);

        // Soft glowing domain radial light wedges
        state.radialWedgeLabelRects = [];
        var arcGen = d3.arc();
        state.domains.forEach(function (dom, i) {
          var a0 = -Math.PI / 2 + i * geom.sectorAngle;
          var a1 = a0 + geom.sectorAngle;
          var midA = (a0 + a1) / 2;
          var col = domainColor(dom.id);

          // d3.arc measures 0 at 12 o'clock (-Math.PI/2 in standard trig)
          var dArc = arcGen({
            innerRadius: 24,
            outerRadius: geom.maxR + 28,
            startAngle: i * geom.sectorAngle,
            endAngle: (i + 1) * geom.sectorAngle
          });
          bgLayer.append('path')
            .attr('d', dArc)
            .attr('fill', 'url(#ka-wedge-' + dom.id + ')');

          bgLayer.append('line')
            .attr('x1', Math.cos(a0) * 26).attr('y1', Math.sin(a0) * 26)
            .attr('x2', Math.cos(a0) * (geom.maxR + 30)).attr('y2', Math.sin(a0) * (geom.maxR + 30))
            .attr('stroke', gridColor)
            .attr('stroke-width', 1);

          var labelR = geom.maxR + 70;
          var lx = Math.cos(midA) * labelR;
          var ly = Math.sin(midA) * labelR;
          bgLayer.append('circle')
            .attr('cx', Math.cos(midA) * (geom.maxR + 54))
            .attr('cy', Math.sin(midA) * (geom.maxR + 54))
            .attr('r', 4.5)
            .attr('fill', col)
            .attr('filter', isNight ? 'url(#ka-soft-glow)' : null);

          var rLines = wrapLines(ctx.domainLabel(dom.id), 18, 2);
          var rAnchor = Math.cos(midA) > 0.25 ? 'start' : (Math.cos(midA) < -0.25 ? 'end' : 'middle');
          var rText = bgLayer.append('text')
            .attr('x', lx)
            .attr('y', ly - (rLines.length > 1 ? 6 : 0))
            .attr('text-anchor', rAnchor)
            .attr('dominant-baseline', 'middle')
            .attr('fill', inkPrimary)
            .attr('font-family', 'var(--font-sans)')
            .attr('font-size', 11.4)
            .attr('font-weight', 600);
          rLines.forEach(function (ln, li) {
            rText.append('tspan').attr('x', lx).attr('dy', li === 0 ? 0 : 13).text(ln);
          });

          // Track world-space bbox of wedge label so node labels never kiss it
          try {
            var rBox = rText.node().getBBox();
            if (rBox && rBox.width > 0) {
              state.radialWedgeLabelRects.push({
                x1: rBox.x - 8, x2: rBox.x + rBox.width + 8,
                y1: rBox.y - 6, y2: rBox.y + rBox.height + 6
              });
            }
          } catch (_) {}
        });

        // Glowing Origin Core
        bgLayer.append('circle')
          .attr('cx', 0).attr('cy', 0).attr('r', 68)
          .attr('fill', 'url(#ka-origin-glow)');

        // Concentric Stage Orbital Rings
        state.stages.forEach(function (st, i) {
          var r = i === 0 ? geom.innerR * 0.85 : geom.innerR + (i - 0.12) * geom.ringStep;
          var isFrontier = st.id === 'S9';
          bgLayer.append('circle')
            .attr('cx', 0).attr('cy', 0).attr('r', r)
            .attr('fill', 'none')
            .attr('stroke', isFrontier ? (isNight ? '#F59E0B' : '#D97706') : ringColor)
            .attr('stroke-width', isFrontier ? 1.8 : 1)
            .attr('stroke-dasharray', isFrontier ? '7 5' : (i % 2 === 1 ? '3 5' : null))
            .attr('opacity', isFrontier ? 0.85 : 0.78);

          bgLayer.append('text')
            .attr('x', 5).attr('y', -r - 3)
            .attr('fill', isFrontier ? (isNight ? '#F59E0B' : '#D97706') : inkMuted)
            .attr('font-family', 'var(--font-mono)')
            .attr('font-size', 9.2)
            .attr('font-weight', 600)
            .text(st.id === 'S9' ? '✦ S9' : st.id);
        });

        bgLayer.append('text')
          .attr('x', 0).attr('y', 2)
          .attr('text-anchor', 'middle')
          .attr('dominant-baseline', 'middle')
          .attr('fill', isNight ? '#7DD3FC' : '#0284C7')
          .attr('font-family', 'var(--font-mono)')
          .attr('font-size', 9.2)
          .attr('font-weight', 700)
          .text('AGE 3');
      } else {
        drawStarfield(-720, -640, 1440, 1280, 110);
      }
    }

    function updateForceClusterDecor() {
      clusterLabelLayer.selectAll('*').remove();
      if (state.layout !== 'force') {
        state.forcePillBounds = null;
        return;
      }
      bgLayer.selectAll('*').remove();
      drawStarfield(-720, -640, 1440, 1280, 110);

      var inkPrimary = cssVar('--ink-primary', '#F4F7FB');
      var labelBg = cssVar('--graph-label-bg', 'rgba(12,20,38,0.88)');
      var numDomains = Math.max(1, state.domains.length);

      var ox = 0, oy = 0;
      if (state.nodes.length) {
        state.nodes.forEach(function (n) { ox += n.x; oy += n.y; });
        ox /= state.nodes.length;
        oy /= state.nodes.length;
      }

      var bMinX = Infinity, bMaxX = -Infinity, bMinY = Infinity, bMaxY = -Infinity;

      state.domains.forEach(function (dom, i) {
        var dNodes = state.nodes.filter(function (n) { return n.data.domain === dom.id; });
        if (!dNodes.length) return;
        var col = domainColor(dom.id);

        var cx = 0, cy = 0;
        dNodes.forEach(function (n) { cx += n.x; cy += n.y; });
        cx /= dNodes.length;
        cy /= dNodes.length;

        var haloR = 0;
        dNodes.forEach(function (n) {
          var dist = Math.hypot(n.x - cx, n.y - cy) + nodeRadius(n);
          if (dist > haloR) haloR = dist;
        });
        haloR = Math.max(60, haloR + 34);

        // Luminous nebula radial glow
        bgLayer.append('circle')
          .attr('cx', cx).attr('cy', cy).attr('r', haloR)
          .attr('fill', 'url(#ka-neb-' + dom.id + ')');

        var dx = cx - ox;
        var dy = cy - oy;
        var len = Math.hypot(dx, dy);
        var fallbackAngle = -Math.PI / 2 + (i * Math.PI * 2) / numDomains;
        var ux = len > 1 ? dx / len : Math.cos(fallbackAngle);
        var uy = len > 1 ? dy / len : Math.sin(fallbackAngle);

        var dTxt = shorten(ctx.domainLabel(dom.id), 26);
        var g = clusterLabelLayer.append('g').attr('class', 'ka-force-pill');
        var rectEl = g.append('rect')
          .attr('rx', 11.5).attr('ry', 11.5)
          .attr('fill', labelBg)
          .attr('stroke', col)
          .attr('stroke-width', 1.2)
          .attr('opacity', 0.96);
        var dotEl = g.append('circle')
          .attr('r', 3.6)
          .attr('fill', col);
        var textEl = g.append('text')
          .attr('dominant-baseline', 'middle')
          .attr('text-anchor', 'start')
          .attr('fill', inkPrimary)
          .attr('font-family', 'var(--font-mono)')
          .attr('font-size', 10.2)
          .attr('font-weight', 600)
          .text(dTxt);

        var measuredTw = 0;
        try {
          var box = textEl.node().getBBox();
          if (box && box.width > 0) measuredTw = box.width;
        } catch (_) {}
        // Monospace width floor guarantees zero clipping even before JetBrains Mono finishes loading
        var tw = Math.max(measuredTw, dTxt.length * 6.95);
        var lh = 24;
        var lw = Math.max(76, tw + 38);

        var maxProj = -Infinity;
        dNodes.forEach(function (n) {
          var p = (n.x - ox) * ux + (n.y - oy) * uy + nodeRadius(n);
          if (p > maxProj) maxProj = p;
        });
        var rectExt = Math.abs(ux) * (lw / 2) + Math.abs(uy) * (lh / 2);
        var distFromOrigin = maxProj + 24 + rectExt;

        var lx = ox + ux * distFromOrigin;
        var ly = oy + uy * distFromOrigin;
        for (var step = 0; step < 12; step++) {
          var x1 = lx - lw / 2 - 11, x2 = lx + lw / 2 + 11;
          var y1 = ly - lh / 2 - 11, y2 = ly + lh / 2 + 11;
          var hit = false;
          for (var ni = 0; ni < state.nodes.length; ni++) {
            var nd = state.nodes[ni];
            var nr = nodeRadius(nd) + 3;
            if (nd.x + nr > x1 && nd.x - nr < x2 && nd.y + nr > y1 && nd.y - nr < y2) {
              hit = true;
              break;
            }
          }
          if (!hit) break;
          distFromOrigin += 12;
          lx = ox + ux * distFromOrigin;
          ly = oy + uy * distFromOrigin;
        }

        rectEl.attr('x', lx - lw / 2).attr('y', ly - lh / 2).attr('width', lw).attr('height', lh);
        dotEl.attr('cx', lx - lw / 2 + 12.5).attr('cy', ly);
        textEl.attr('x', lx - lw / 2 + 23).attr('y', ly + 0.5);

        if (lx - lw / 2 < bMinX) bMinX = lx - lw / 2;
        if (lx + lw / 2 > bMaxX) bMaxX = lx + lw / 2;
        if (ly - lh / 2 < bMinY) bMinY = ly - lh / 2;
        if (ly + lh / 2 > bMaxY) bMaxY = ly + lh / 2;
      });

      state.forcePillBounds = isFinite(bMinX) ? { minX: bMinX, maxX: bMaxX, minY: bMinY, maxY: bMaxY } : null;
    }

    function updateEdgeGradientCoords() {
      // Update linearGradient endpoints for crisp smooth cross-domain transitions
      // (Using objectBoundingBox fallback isn't safe for flat horizontal curves; compute one pair per edge or update shared userSpaceOnUse on river/radial)
      if (!edgeSel) return;
      edgeSel.attr('stroke', function (e) {
        var sd = e.source.data.domain;
        var td = e.target.data.domain;
        if (sd === td) return domainColor(sd);
        // Use distinct per-edge linear gradient? Fast direct color blend for cross-domain curves:
        return domainColor(sd);
      });
    }

    function edgePath(e) {
      var sx = e.source.x, sy = e.source.y;
      var tx = e.target.x, ty = e.target.y;
      if (state.layout === 'river') {
        var dx = tx - sx;
        var curve = Math.max(40, Math.abs(dx) * 0.48);
        if (dx >= 0) {
          return 'M' + sx + ',' + sy + ' C' + (sx + curve) + ',' + sy + ' ' + (tx - curve) + ',' + ty + ' ' + tx + ',' + ty;
        }
        return 'M' + sx + ',' + sy + ' C' + (sx + 30) + ',' + (sy - 32) + ' ' + (tx - 30) + ',' + (ty - 32) + ' ' + tx + ',' + ty;
      }
      if (state.layout === 'radial') {
        var mx = (sx + tx) * 0.40;
        var my = (sy + ty) * 0.40;
        return 'M' + sx + ',' + sy + ' Q' + mx + ',' + my + ' ' + tx + ',' + ty;
      }
      var fmx = (sx + tx) * 0.5;
      var fmy = (sy + ty) * 0.5;
      var nx = -(ty - sy) * 0.11;
      var ny = (tx - sx) * 0.11;
      return 'M' + sx + ',' + sy + ' Q' + (fmx + nx) + ',' + (fmy + ny) + ' ' + tx + ',' + ty;
    }

    var edgeSel, nodeSel, labelSel;

    function buildEdgeGradients() {
      defs.selectAll('linearGradient.ka-edge-dyn').remove();
      state.edges.forEach(function (e, i) {
        if (e.source.data.domain === e.target.data.domain) {
          e._stroke = domainColor(e.source.data.domain);
          return;
        }
        var gid = 'ka-edg-' + i;
        var lg = defs.append('linearGradient')
          .attr('class', 'ka-edge-dyn')
          .attr('id', gid)
          .attr('gradientUnits', 'userSpaceOnUse')
          .attr('x1', e.source.x).attr('y1', e.source.y)
          .attr('x2', e.target.x).attr('y2', e.target.y);
        lg.append('stop').attr('offset', '0%').attr('stop-color', domainColor(e.source.data.domain));
        lg.append('stop').attr('offset', '100%').attr('stop-color', domainColor(e.target.data.domain));
        e._stroke = 'url(#' + gid + ')';
      });
    }

    function buildScene() {
      stopSimulation();
      measure();
      buildDefs();

      var geom;
      if (state.layout === 'river') {
        geom = computeRiverPositions();
        state.riverGeom = geom;
        state.nodes.forEach(function (n) { n.x = n.tx; n.y = n.ty; n.fx = null; n.fy = null; });
      } else if (state.layout === 'radial') {
        geom = computeRadialPositions();
        state.nodes.forEach(function (n) { n.x = n.tx; n.y = n.ty; n.fx = null; n.fy = null; });
      } else {
        geom = { worldW: 920, worldH: 820 };
        var numDomains = Math.max(1, state.domains.length);
        var clusterR = 260;
        state.nodes.forEach(function (n, idx) {
          var a = -Math.PI / 2 + (n.domainIdx * Math.PI * 2) / numDomains;
          var spread = 24 + (n.stageIdx * 5);
          n.x = Math.cos(a) * clusterR + Math.cos(idx * 1.7) * spread;
          n.y = Math.sin(a) * clusterR + Math.sin(idx * 1.7) * spread;
          n.fx = null; n.fy = null;
        });
      }

      drawBackground(geom);

      // Force simulation pre-settle BEFORE creating edge gradients so cross-domain gradients align exactly!
      if (state.layout === 'force') {
        var numD = Math.max(1, state.domains.length);
        var cR = 260;
        state.simulation = d3.forceSimulation(state.nodes)
          .force('link', d3.forceLink(state.edges).id(function (d) { return d.id; })
            .distance(function (e) { return e.kind === 'intra' ? 38 : 95; })
            .strength(function (e) { return e.kind === 'intra' ? 0.36 : 0.07; }))
          .force('charge', d3.forceManyBody().strength(-72))
          .force('collide', d3.forceCollide().radius(function (d) { return nodeRadius(d) + 7; }))
          .force('clusterX', d3.forceX(function (d) {
            var a = -Math.PI / 2 + (d.domainIdx * Math.PI * 2) / numD;
            return Math.cos(a) * cR;
          }).strength(0.28))
          .force('clusterY', d3.forceY(function (d) {
            var a = -Math.PI / 2 + (d.domainIdx * Math.PI * 2) / numD;
            return Math.sin(a) * cR;
          }).strength(0.28));
        state.simulation.stop();
        for (var t = 0; t < 160; t++) state.simulation.tick();
      }

      buildEdgeGradients();

      // Edges (luminous domain-gradient Bezier rivers)
      edgeLayer.selectAll('*').remove();
      edgeSel = edgeLayer.selectAll('path.ka-edge')
        .data(state.edges, function (d) { return d.id; })
        .enter()
        .append('path')
        .attr('class', function (d) { return 'ka-edge ' + d.kind; })
        .attr('stroke', function (d) { return d._stroke; })
        .attr('stroke-width', function (d) { return d.kind === 'intra' ? 2.0 : 1.25; })
        .attr('d', edgePath);

      // Nodes
      nodeLayer.selectAll('*').remove();
      nodeSel = nodeLayer.selectAll('g.ka-node')
        .data(state.nodes, function (d) { return d.id; })
        .enter()
        .append('g')
        .attr('class', 'ka-node')
        .attr('data-node-id', function (d) { return d.id; })
        .attr('transform', function (d) { return 'translate(' + d.x + ',' + d.y + ')'; })
        .on('click', function (event, d) {
          event.stopPropagation();
          if (cb.onSelectNode) cb.onSelectNode(d.id);
        })
        .on('mouseenter', function (event, d) {
          state.hoverId = d.id;
          applyVisualState();
          if (cb.onHoverNode) cb.onHoverNode(d.data, event);
        })
        .on('mousemove', function (event, d) {
          if (cb.onHoverNode) cb.onHoverNode(d.data, event);
        })
        .on('mouseleave', function () {
          state.hoverId = null;
          applyVisualState();
          if (cb.onLeaveNode) cb.onLeaveNode();
        });

      // Soft ambient aura glow disc behind every node
      nodeSel.append('circle')
        .attr('class', 'ka-node-aura')
        .attr('r', function (d) { return nodeRadius(d) + 6.5; })
        .attr('fill', function (d) { return domainColor(d.data.domain); })
        .attr('opacity', ctx.theme === 'mineral' ? 0.14 : 0.20)
        .attr('pointer-events', 'none');

      // Shimmering dashed orbital ring for S9 Frontier nodes
      nodeSel.filter(function (d) { return d.data.stage === 'S9'; })
        .append('circle')
        .attr('class', 'ka-frontier-ring')
        .attr('r', function (d) { return nodeRadius(d) + 5.5; })
        .attr('fill', 'none')
        .attr('stroke', ctx.theme === 'mineral' ? '#D97706' : '#F59E0B')
        .attr('stroke-width', 1.6)
        .attr('stroke-dasharray', '3.5 3')
        .attr('pointer-events', 'none');

      // Focus / Unlock halo ring
      nodeSel.append('circle')
        .attr('class', 'ka-node-halo')
        .attr('r', function (d) { return nodeRadius(d) + 5.2; })
        .attr('fill', 'none')
        .attr('stroke', 'none')
        .attr('stroke-width', 2.4);

      // Mastery progress arc
      nodeSel.append('circle')
        .attr('class', 'ka-node-mastery')
        .attr('r', function (d) { return nodeRadius(d) + 3.2; })
        .attr('fill', 'none')
        .attr('stroke', cssVar('--sage', '#34D399'))
        .attr('stroke-width', 2.4)
        .attr('transform', 'rotate(-90)')
        .style('display', 'none');

      // Core luminous node sphere
      nodeSel.append('circle')
        .attr('class', 'ka-node-core')
        .attr('r', function (d) { return nodeRadius(d); })
        .attr('fill', function (d) { return domainColor(d.data.domain); })
        .attr('stroke', cssVar('--graph-node-stroke', '#0A1020'))
        .attr('stroke-width', 1.6);

      // Tiny specular highlight dot for depth
      nodeSel.append('circle')
        .attr('class', 'ka-node-spec')
        .attr('cx', function (d) { return -nodeRadius(d) * 0.28; })
        .attr('cy', function (d) { return -nodeRadius(d) * 0.28; })
        .attr('r', function (d) { return Math.max(1.4, nodeRadius(d) * 0.26); })
        .attr('fill', '#FFFFFF')
        .attr('opacity', ctx.theme === 'mineral' ? 0.55 : 0.42)
        .attr('pointer-events', 'none');

      // Crisp inner star dot for S9 Frontier nodes
      nodeSel.filter(function (d) { return d.data.stage === 'S9'; })
        .append('circle')
        .attr('r', 2.3)
        .attr('fill', '#FEF3C7')
        .attr('pointer-events', 'none');

      // Drag behavior for Force layout
      if (state.layout === 'force') {
        nodeSel.call(d3.drag()
          .on('start', function (event, d) {
            if (!event.active && state.simulation) state.simulation.alphaTarget(0.25).restart();
            d.fx = d.x; d.fy = d.y;
          })
          .on('drag', function (event, d) {
            d.fx = event.x; d.fy = event.y;
            edgeSel.attr('d', edgePath);
            nodeSel.attr('transform', function (nd) { return 'translate(' + nd.x + ',' + nd.y + ')'; });
            labelSel.attr('transform', function (nd) { return 'translate(' + nd.x + ',' + (nd.y + nodeRadius(nd) + 11) + ')'; });
          })
          .on('end', function (event, d) {
            if (!event.active && state.simulation) state.simulation.alphaTarget(0);
            d.fx = null; d.fy = null;
            buildEdgeGradients();
            edgeSel.attr('stroke', function (ed) { return ed._stroke; });
            updateForceClusterDecor();
          }));

        state.simulation
          .on('tick', function () {
            edgeSel.attr('d', edgePath);
            nodeSel.attr('transform', function (d) { return 'translate(' + d.x + ',' + d.y + ')'; });
            labelSel.attr('transform', function (d) { return 'translate(' + d.x + ',' + (d.y + nodeRadius(d) + 11) + ')'; });
          })
          .on('end', function () {
            buildEdgeGradients();
            edgeSel.attr('stroke', function (ed) { return ed._stroke; });
            updateForceClusterDecor();
          });

        updateForceClusterDecor();
      } else {
        clusterLabelLayer.selectAll('*').remove();
        state.forcePillBounds = null;
      }

      // Crisp haloed labels (paint-order: stroke — zero bulky boxes!)
      labelLayer.selectAll('*').remove();
      labelSel = labelLayer.selectAll('text.ka-node-label')
        .data(state.nodes, function (d) { return d.id; })
        .enter()
        .append('text')
        .attr('class', function (d) { return 'ka-node-label' + (d._importance >= 5.5 ? ' is-landmark' : ''); })
        .attr('text-anchor', 'middle')
        .attr('dominant-baseline', 'central')
        .attr('transform', function (d) { return 'translate(' + d.x + ',' + (d.y + nodeRadius(d) + 11) + ')'; });

      refreshLabels();

      svg.on('click', function () {
        if (cb.onSelectNode) cb.onSelectNode(null);
      });

      fitToView(false);
      applyVisualState();
    }

    function refreshLabels() {
      if (!labelSel) return;
      labelSel.each(function (d) {
        var txt = shorten(ctx.term(d.data), 21);
        var el = d3.select(this).text(txt);
        var w = Math.max(26, txt.length * 6.0);
        try {
          var box = el.node().getBBox();
          if (box && box.width > 0) w = box.width;
        } catch (_) {}
        d._labelW = w + 6;
        d._labelH = 14;
      });
      updateLabelVisibility();
    }

    function updateLabelVisibility() {
      if (!labelSel) return;
      var activeId = state.hoverId || state.selectedId;
      var anc = activeId ? computeAncestry(activeId) : null;
      var tr = state.currentTransform || d3.zoomIdentity;
      var k = tr.k || state.zoomK || 1;

      var candidates = [];
      state.nodes.forEach(function (d) {
        if (state.visibleNodeIds && !state.visibleNodeIds.has(d.id)) return;
        var prio = 0;
        if (d.id === state.hoverId) prio = 120;
        else if (d.id === state.selectedId) prio = 110;
        else if (state.searchMatchIds && state.searchMatchIds.has(d.id)) prio = 95;
        else if (anc && (anc.anc.size + anc.desc.size <= 22) && (anc.anc.has(d.id) || anc.desc.has(d.id))) prio = 82;
        else if (state.personaActive && state.personaMap && state.personaMap[d.id] === 'unlock') prio = 72;
        else if (state.layout === 'river' && k >= 1.18) prio = 40 + d._importance;
        else if (state.layout === 'radial' && k >= 1.35) prio = 40 + d._importance;
        else if (state.layout === 'force' && k >= 1.25) prio = 40 + d._importance;
        else {
          // ALWAYS surface top landmark nodes on Frame 1 across all 9 domains & stages!
          prio = 20 + d._importance;
        }
        if (prio > 0) candidates.push({ d: d, prio: prio });
      });

      candidates.sort(function (a, b) {
        return b.prio - a.prio || a.d.stageIdx - b.d.stageIdx;
      });

      // Cap clutter on very zoomed-out mobile views while keeping >=22–40 crisp landmark labels on desktop
      var maxLabels = k < 0.7 ? 16 : (k < 1.1 ? 38 : (k < 1.5 ? 72 : 180));
      var placed = [];
      // Seed collision list with outer radial wedge labels so no node label ever kisses them
      if (state.layout === 'radial' && state.radialWedgeLabelRects && state.radialWedgeLabelRects.length) {
        state.radialWedgeLabelRects.forEach(function (wr) {
          placed.push({
            x1: wr.x1 * k + tr.x,
            x2: wr.x2 * k + tr.x,
            y1: wr.y1 * k + tr.y,
            y2: wr.y2 * k + tr.y
          });
        });
      }
      var showIds = new Set();
      var padX = state.width < 600 ? 6 : 7;
      var padY = state.width < 600 ? 3 : 4;

      // Avoid top floating dock & bottom story rail slightly on initial Frame 1
      var minSafeX = 8;
      var maxSafeX = state.width - 8;
      var minSafeY = state.width < 600 ? 52 : 60;
      var maxSafeY = state.height - (state.width < 600 ? 86 : 58);

      candidates.forEach(function (c) {
        var d = c.d;
        if (showIds.size >= maxLabels && c.prio < 95) return;

        var w = (d._labelW || 90) * Math.min(1.06, Math.max(0.88, k));
        var h = (d._labelH || 14) * Math.min(1.06, Math.max(0.90, k));
        var sx = d.x * k + tr.x;
        var sy = (d.y + nodeRadius(d) + 11) * k + tr.y;
        var rect = {
          x1: sx - w / 2 - padX,
          x2: sx + w / 2 + padX,
          y1: sy - h / 2 - padY,
          y2: sy + h / 2 + padY
        };

        if (c.prio >= 110) {
          placed.push(rect);
          showIds.add(d.id);
          return;
        }

        // Skip off-screen or tucked under floating glass rails
        if (rect.x1 < minSafeX || rect.x2 > maxSafeX || rect.y1 < minSafeY || rect.y2 > maxSafeY) {
          return;
        }

        var collides = false;
        for (var i = 0; i < placed.length; i++) {
          var p = placed[i];
          if (rect.x1 < p.x2 && rect.x2 > p.x1 && rect.y1 < p.y2 && rect.y2 > p.y1) {
            collides = true;
            break;
          }
        }
        if (!collides) {
          placed.push(rect);
          showIds.add(d.id);
        }
      });

      labelSel.style('display', function (d) {
        return showIds.has(d.id) ? null : 'none';
      });
    }

    function applyVisualState() {
      if (!nodeSel || !edgeSel) return;
      var palette = statusPalette();
      var mastery = ctx.getMastery ? ctx.getMastery() : {};
      var activeId = state.selectedId;
      var trace = activeId ? computeAncestry(activeId) : null;
      var isNight = ctx.theme !== 'mineral';
      var strokeBase = cssVar('--graph-node-stroke', '#0A1020');

      nodeSel
        .style('display', function (d) {
          return (state.visibleNodeIds && !state.visibleNodeIds.has(d.id)) ? 'none' : null;
        })
        .classed('dimmed', function (d) {
          if (!trace) return false;
          return d.id !== activeId && !trace.anc.has(d.id) && !trace.desc.has(d.id);
        })
        .classed('persona-unseen', function (d) {
          if (trace) return false;
          return !!(state.personaActive && state.personaMap && state.personaMap[d.id] === 'unseen');
        })
        .classed('search-miss', function (d) {
          if (!state.searchMatchIds) return false;
          return !state.searchMatchIds.has(d.id);
        });

      nodeSel.select('.ka-node-aura')
        .attr('fill', function (d) {
          if (state.overlayBoard) {
            var bd = d.data.board_deltas && d.data.board_deltas[state.overlayBoard];
            var st = bd ? bd.status_vs_median : 'omitted';
            return palette[st] || palette.no_benchmark;
          }
          return domainColor(d.data.domain);
        })
        .attr('opacity', function (d) {
          if (d.id === activeId || d.id === state.hoverId) return isNight ? 0.50 : 0.34;
          if (state.personaActive && state.personaMap && state.personaMap[d.id] === 'unseen') return 0.05;
          if (state.overlayBoard) {
            var bd = d.data.board_deltas && d.data.board_deltas[state.overlayBoard];
            if (!bd || bd.status_vs_median === 'omitted') return 0.06;
          }
          return isNight ? 0.22 : 0.14;
        });

      nodeSel.select('.ka-node-core')
        .attr('fill', function (d) {
          if (state.overlayBoard) {
            var bd = d.data.board_deltas && d.data.board_deltas[state.overlayBoard];
            var st = bd ? bd.status_vs_median : 'omitted';
            if (st === 'omitted') return isNight ? '#111A30' : '#F8F5EE';
            return palette[st] || palette.no_benchmark;
          }
          return domainColor(d.data.domain);
        })
        .attr('stroke', function (d) {
          if (state.overlayBoard) {
            var bd = d.data.board_deltas && d.data.board_deltas[state.overlayBoard];
            var st = bd ? bd.status_vs_median : 'omitted';
            if (st === 'omitted') return palette.omitted;
          }
          if (d.id === activeId) return isNight ? '#FFFFFF' : '#141C24';
          return strokeBase;
        })
        .attr('stroke-width', function (d) {
          return d.id === activeId ? 2.8 : 1.6;
        })
        .attr('stroke-dasharray', function (d) {
          if (state.overlayBoard) {
            var bd = d.data.board_deltas && d.data.board_deltas[state.overlayBoard];
            if (!bd || bd.status_vs_median === 'omitted') return '3 2';
          }
          return null;
        });

      nodeSel.select('.ka-node-halo')
        .classed('ka-unlock-pulse', function (d) {
          return !!(state.personaActive && state.personaMap && state.personaMap[d.id] === 'unlock' && !trace);
        })
        .attr('stroke', function (d) {
          if (d.id === activeId) return isNight ? '#FFFFFF' : '#141C24';
          if (trace && trace.anc.has(d.id)) return cssVar('--teal', '#14B8A6');
          if (trace && trace.desc.has(d.id)) return cssVar('--ochre', '#F59E0B');
          if (state.personaActive && state.personaMap && state.personaMap[d.id] === 'unlock') return cssVar('--ochre', '#F59E0B');
          if (state.searchMatchIds && state.searchMatchIds.has(d.id)) return cssVar('--teal', '#14B8A6');
          if (d.id === state.hoverId) return isNight ? '#7DD3FC' : '#2563EB';
          return 'none';
        })
        .attr('stroke-width', function (d) {
          if (d.id === activeId) return 3.0;
          if (state.personaActive && state.personaMap && state.personaMap[d.id] === 'unlock') return 2.8;
          return 2.2;
        })
        .attr('filter', function (d) {
          if (d.id === activeId || d.id === state.hoverId) return 'url(#ka-glow)';
          if (isNight && state.personaActive && state.personaMap && state.personaMap[d.id] === 'unlock') return 'url(#ka-soft-glow)';
          return null;
        });

      nodeSel.select('.ka-node-mastery').each(function (d) {
        var rec = mastery[d.id];
        var el = d3.select(this);
        if (!rec || !rec.total) { el.style('display', 'none'); return; }
        var r = nodeRadius(d) + 3.2;
        var circ = 2 * Math.PI * r;
        var frac = Math.max(0.08, Math.min(1, rec.score / rec.total));
        el.style('display', null)
          .attr('stroke', rec.score >= 4 ? cssVar('--sage', '#34D399') : cssVar('--ochre', '#F59E0B'))
          .attr('stroke-dasharray', (circ * frac).toFixed(1) + ' ' + circ.toFixed(1));
      });

      edgeSel
        .style('display', function (e) {
          if (state.visibleNodeIds && (!state.visibleNodeIds.has(e.fromId) || !state.visibleNodeIds.has(e.toId))) {
            return 'none';
          }
          return null;
        })
        .classed('hl-up', function (e) {
          return !!(trace && (e.toId === activeId || trace.anc.has(e.toId)) && trace.anc.has(e.fromId));
        })
        .classed('hl-down', function (e) {
          return !!(trace && (e.fromId === activeId || trace.desc.has(e.fromId)) && trace.desc.has(e.toId));
        })
        .classed('dimmed', function (e) {
          if (!trace) {
            if (state.personaActive && state.personaMap) {
              return state.personaMap[e.fromId] === 'unseen' && state.personaMap[e.toId] === 'unseen';
            }
            return false;
          }
          var inUp = (e.toId === activeId || trace.anc.has(e.toId)) && trace.anc.has(e.fromId);
          var inDown = (e.fromId === activeId || trace.desc.has(e.fromId)) && trace.desc.has(e.toId);
          return !inUp && !inDown;
        })
        .attr('stroke', function (e) {
          if (trace) {
            if ((e.toId === activeId || trace.anc.has(e.toId)) && trace.anc.has(e.fromId)) return cssVar('--teal', '#14B8A6');
            if ((e.fromId === activeId || trace.desc.has(e.fromId)) && trace.desc.has(e.toId)) return cssVar('--ochre', '#F59E0B');
          }
          return e._stroke || domainColor(e.source.data.domain);
        })
        .attr('marker-end', function (e) {
          if (!trace) return null;
          if ((e.toId === activeId || trace.anc.has(e.toId)) && trace.anc.has(e.fromId)) return 'url(#ka-arrow-up)';
          if ((e.fromId === activeId || trace.desc.has(e.fromId)) && trace.desc.has(e.toId)) return 'url(#ka-arrow-down)';
          return null;
        });

      updateLabelVisibility();
    }

    function bannerClearance() {
      var bannerEl = document.getElementById('ka-persona-banner');
      return (bannerEl && !bannerEl.hidden) ? Math.max(40, (bannerEl.offsetHeight || 38) + 14) : 0;
    }

    function fitToView(animate) {
      if (!state.nodes.length) return;
      svg.interrupt();
      var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      state.nodes.forEach(function (n) {
        if (state.visibleNodeIds && !state.visibleNodeIds.has(n.id)) return;
        if (n.x < minX) minX = n.x;
        if (n.x > maxX) maxX = n.x;
        if (n.y < minY) minY = n.y;
        if (n.y > maxY) maxY = n.y;
      });
      if (!isFinite(minX)) return;

      // Safe padding accounting for top glass dock, active persona banner & bottom story rail
      var padTop = (state.width < 600 ? 64 : 68) + bannerClearance();
      var padBottom = state.width < 600 ? 96 : 64;
      var padSide = state.width < 600 ? 12 : 20;
      var availW = Math.max(200, state.width - padSide * 2);
      var availH = Math.max(200, state.height - padTop - padBottom);

      if (state.layout === 'river') {
        minX = 0;
        minY = state.riverGeom ? (state.riverGeom.marginTop - 48) : 60;
        maxX = Math.max(maxX + 42, state.riverGeom ? state.riverGeom.worldW - 14 : 1460);
        maxY = Math.max(maxY + 34, state.riverGeom ? state.riverGeom.worldH - 46 : 806);
      } else if (state.layout === 'radial') {
        minX = -630; maxX = 630;
        minY = -515; maxY = 515;
      } else {
        if (state.forcePillBounds) {
          minX = Math.min(minX - 24, state.forcePillBounds.minX) - 26;
          maxX = Math.max(maxX + 24, state.forcePillBounds.maxX) + 26;
          minY = Math.min(minY - 24, state.forcePillBounds.minY) - 22;
          maxY = Math.max(maxY + 24, state.forcePillBounds.maxY) + 22;
        } else {
          minX -= 130; maxX += 130;
          minY -= 100; maxY += 100;
        }
      }

      var bw = Math.max(200, maxX - minX);
      var bh = Math.max(200, maxY - minY);
      var scale = Math.min(availW / bw, availH / bh) * 0.98;
      var minScale = state.width < 520 ? 0.22 : 0.34;
      scale = Math.max(minScale, Math.min(1.4, scale));
      var tx = padSide + availW / 2 - ((minX + maxX) / 2) * scale;
      var ty = padTop + availH / 2 - ((minY + maxY) / 2) * scale;
      var transform = d3.zoomIdentity.translate(tx, ty).scale(scale);

      if (animate) {
        svg.transition().duration(480).call(zoomBehavior.transform, transform);
      } else {
        svg.call(zoomBehavior.transform, transform);
      }
    }

    function focusNode(nodeId) {
      var n = state.nodeById[nodeId];
      if (!n) return;
      svg.interrupt();
      state.selectedId = nodeId;
      applyVisualState();
      var targetScale = Math.max(1.25, Math.min(1.75, state.zoomK));
      var tx = state.width / 2 - n.x * targetScale;
      var ty = state.height / 2 - n.y * targetScale;
      svg.transition().duration(540).call(
        zoomBehavior.transform,
        d3.zoomIdentity.translate(tx, ty).scale(targetScale)
      );
    }

    function focusStageRange(stageIds) {
      if (!stageIds || !stageIds.length) { fitToView(true); return; }
      svg.interrupt();
      var idSet = new Set(stageIds);
      var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      state.nodes.forEach(function (n) {
        if (!idSet.has(n.data.stage)) return;
        if (n.x < minX) minX = n.x;
        if (n.x > maxX) maxX = n.x;
        if (n.y < minY) minY = n.y;
        if (n.y > maxY) maxY = n.y;
      });
      if (!isFinite(minX)) return;
      minX -= 80; maxX += 80;
      minY = state.layout === 'river' && state.riverGeom ? Math.min(minY - 40, state.riverGeom.marginTop - 48) : (minY - 70);
      maxY += 70;
      var bw = Math.max(240, maxX - minX);
      var bh = Math.max(240, maxY - minY);
      var padTop = 76 + bannerClearance();
      var padBottom = 88;
      var availW = Math.max(220, state.width - 48);
      var availH = Math.max(220, state.height - padTop - padBottom);
      var scale = Math.max(0.45, Math.min(1.65, Math.min(availW / bw, availH / bh) * 0.94));
      var tx = state.width / 2 - ((minX + maxX) / 2) * scale;
      var ty = padTop + availH / 2 - ((minY + maxY) / 2) * scale;
      svg.transition().duration(620).call(
        zoomBehavior.transform,
        d3.zoomIdentity.translate(tx, ty).scale(scale)
      );
    }

    function exportSvg() {
      var clone = svgEl.cloneNode(true);
      clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      var bg = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      bg.setAttribute('width', '100%');
      bg.setAttribute('height', '100%');
      bg.setAttribute('fill', cssVar('--bg-canvas-plot', '#0A1020'));
      clone.insertBefore(bg, clone.firstChild);
      var xml = new XMLSerializer().serializeToString(clone);
      var blob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'knowledge-atlas-' + state.layout + '.svg';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    }

    initData();
    buildScene();

    return {
      setLayout: function (layout) {
        if (!layout || layout === state.layout) return;
        state.layout = layout;
        buildScene();
      },
      setSelectedNode: function (nodeId) {
        state.selectedId = nodeId || null;
        applyVisualState();
      },
      setFilters: function (opts) {
        if (opts.visibleNodeIds !== undefined) state.visibleNodeIds = opts.visibleNodeIds;
        if (opts.searchMatchIds !== undefined) state.searchMatchIds = opts.searchMatchIds;
        if (opts.personaActive !== undefined) state.personaActive = opts.personaActive;
        if (opts.personaMap !== undefined) state.personaMap = opts.personaMap;
        if (opts.overlayBoard !== undefined) state.overlayBoard = opts.overlayBoard;
        applyVisualState();
      },
      refreshMastery: function () { applyVisualState(); },
      refreshLanguage: function () {
        if (state.layout === 'force') {
          updateForceClusterDecor();
          fitToView(false);
        } else {
          var geom = state.layout === 'river' ? computeRiverPositions() : computeRadialPositions();
          if (state.layout === 'river') state.riverGeom = geom;
          drawBackground(geom);
        }
        refreshLabels();
      },
      refreshTheme: function () {
        buildDefs();
        buildEdgeGradients();
        if (state.layout === 'force') {
          updateForceClusterDecor();
        } else {
          var geom = state.layout === 'river' ? computeRiverPositions() : computeRadialPositions();
          if (state.layout === 'river') state.riverGeom = geom;
          drawBackground(geom);
        }
        nodeSel.select('.ka-node-spec').attr('opacity', ctx.theme === 'mineral' ? 0.55 : 0.42);
        nodeSel.select('.ka-frontier-ring').attr('stroke', ctx.theme === 'mineral' ? '#D97706' : '#F59E0B');
        applyVisualState();
      },
      zoomIn: function () { svg.transition().duration(220).call(zoomBehavior.scaleBy, 1.32); },
      zoomOut: function () { svg.transition().duration(220).call(zoomBehavior.scaleBy, 0.76); },
      resetView: function () { fitToView(true); },
      focusNode: focusNode,
      focusStageRange: focusStageRange,
      resize: function () { measure(); fitToView(false); },
      exportSvg: exportSvg,
      destroy: function () {
        stopSimulation();
        svg.on('.zoom', null);
        svg.selectAll('*').remove();
      },
      getLayout: function () { return state.layout; }
    };
  }

  window.KA_GRAPH = {
    create: createGraphEngine,
    getDomainColor: getDomainColor,
    DOMAIN_PALETTE: DOMAIN_PALETTE
  };
})();
