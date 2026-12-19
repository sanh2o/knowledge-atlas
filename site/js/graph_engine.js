/* KnowledgeAtlas (VidyaVishwa) — D3 v7 Interactive Graph Engine
 * Supports 3 layouts:
 *   1. river  — Evolutionary Time River (S0→S9 horizontal columns, 9 domain swimlanes)
 *   2. radial — Concentric Solar-System Universe (S0 origin → S9 horizon, domain angular wedges)
 *   3. force  — Interactive Force Constellation (domain cluster gravity + draggable nodes)
 */
(function () {
  'use strict';

  var STATUS_COLORS = {
    ahead: '#1A6B6D',
    at_median: '#4B7957',
    behind: '#C0553A',
    omitted: '#6C767E',
    no_benchmark: '#8A939B'
  };

  var STATUS_COLORS_NIGHT = {
    ahead: '#49A8AA',
    at_median: '#73B082',
    behind: '#E07A5F',
    omitted: '#7D8894',
    no_benchmark: '#66717D'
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

  function createGraphEngine(svgEl, ctx, callbacks) {
    var d3 = window.d3;
    var cb = callbacks || {};
    var svg = d3.select(svgEl);

    var state = {
      layout: 'river',
      selectedId: null,
      hoverId: null,
      visibleNodeIds: null, // Set or null
      searchMatchIds: null, // Set or null
      personaActive: false,
      personaMap: null,     // nodeId -> 'taught' | 'unlock' | 'unseen'
      overlayBoard: null,   // boardId or null
      zoomK: 1,
      width: 1120,
      height: 590,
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
      currentTransform: d3.zoomIdentity
    };

    var defs = svg.append('defs');
    buildDefs(defs);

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

    function buildDefs(defsSel) {
      defsSel.selectAll('*').remove();

      // Subtle glow filter for Celestial Night & active highlights
      var glow = defsSel.append('filter')
        .attr('id', 'ka-glow')
        .attr('x', '-60%').attr('y', '-60%')
        .attr('width', '220%').attr('height', '220%');
      glow.append('feGaussianBlur')
        .attr('stdDeviation', '3.5')
        .attr('result', 'blur');
      var merge = glow.append('feMerge');
      merge.append('feMergeNode').attr('in', 'blur');
      merge.append('feMergeNode').attr('in', 'SourceGraphic');

      // Arrowheads for upstream (teal) and downstream (ochre) traces
      var markers = [
        { id: 'ka-arrow-up', color: '#1A6B6D' },
        { id: 'ka-arrow-down', color: '#B58129' }
      ];
      markers.forEach(function (m) {
        defsSel.append('marker')
          .attr('id', m.id)
          .attr('viewBox', '0 -4 8 8')
          .attr('refX', 15)
          .attr('refY', 0)
          .attr('markerWidth', 5.5)
          .attr('markerHeight', 5.5)
          .attr('orient', 'auto')
          .append('path')
          .attr('d', 'M0,-3.5L7,0L0,3.5')
          .attr('fill', m.color);
      });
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
    }

    function measure() {
      var rect = svgEl.parentElement ? svgEl.parentElement.getBoundingClientRect() : null;
      var w = rect && rect.width > 120 ? Math.round(rect.width) : 1120;
      var h = rect && rect.height > 120 ? Math.round(rect.height) : 590;
      state.width = w;
      state.height = h;
      svg.attr('viewBox', '0 0 ' + w + ' ' + h)
         .attr('width', w)
         .attr('height', h);
    }

    function domainColor(domainId) {
      var dom = ctx.domainMap && ctx.domainMap[domainId];
      return (dom && dom.color) ? dom.color : '#1A6B6D';
    }

    function statusPalette() {
      return ctx.theme === 'night' ? STATUS_COLORS_NIGHT : STATUS_COLORS;
    }

    function computeAncestry(rootId) {
      var anc = new Set();
      var desc = new Set();
      if (!rootId || !state.nodeById[rootId]) {
        return { anc: anc, desc: desc };
      }
      var q = [rootId];
      while (q.length) {
        var cur = q.shift();
        var ups = state.upMap[cur] || [];
        for (var i = 0; i < ups.length; i++) {
          var u = ups[i];
          if (!anc.has(u) && u !== rootId) {
            anc.add(u);
            q.push(u);
          }
        }
      }
      q = [rootId];
      while (q.length) {
        var cur2 = q.shift();
        var dns = state.downMap[cur2] || [];
        for (var j = 0; j < dns.length; j++) {
          var d = dns[j];
          if (!desc.has(d) && d !== rootId) {
            desc.add(d);
            q.push(d);
          }
        }
      }
      return { anc: anc, desc: desc };
    }

    function nodeRadius(n) {
      var base = state.layout === 'river' ? 8.2 : (state.layout === 'radial' ? 7.6 : 8.5);
      var deg = (state.downMap[n.id] ? state.downMap[n.id].length : 0);
      var bonus = Math.min(3.4, deg * 0.48);
      return base + bonus;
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
        var remIdx = lines.length ? words.slice(lines.join(' ').split(/\s+/).length).join(' ') : cur;
        var last = lines.length ? remIdx : cur;
        lines.push(shorten(last, maxChars + 2));
      }
      return lines;
    }

    function computeRiverPositions() {
      var numStages = Math.max(1, state.stages.length);
      var numDomains = Math.max(1, state.domains.length);
      var marginLeft = 166;
      var marginRight = 28;
      var marginTop = 54;
      var marginBottom = 22;

      var innerW = Math.max(1060, numStages * 120);
      var innerH = Math.max(540, numDomains * 68);
      var colW = innerW / numStages;
      var rowH = innerH / numDomains;

      var worldW = marginLeft + innerW + marginRight;
      var worldH = marginTop + innerH + marginBottom;

      // Group nodes by (stage, domain)
      var buckets = {};
      state.nodes.forEach(function (n) {
        var k = n.stageIdx + '_' + n.domainIdx;
        if (!buckets[k]) buckets[k] = [];
        buckets[k].push(n);
      });

      Object.keys(buckets).forEach(function (k) {
        var list = buckets[k];
        list.sort(function (a, b) {
          return (a.data.topo_depth || 0) - (b.data.topo_depth || 0) || a.id.localeCompare(b.id);
        });
        var sIdx = list[0].stageIdx;
        var dIdx = list[0].domainIdx;
        var cx = marginLeft + sIdx * colW + colW * 0.5;
        var cy = marginTop + dIdx * rowH + rowH * 0.5;

        var count = list.length;
        if (count === 1) {
          list[0].tx = cx;
          list[0].ty = cy;
        } else if (count === 2) {
          list[0].tx = cx - Math.min(28, colW * 0.22);
          list[0].ty = cy - 7;
          list[1].tx = cx + Math.min(28, colW * 0.22);
          list[1].ty = cy + 7;
        } else {
          var cols = Math.min(count, 3);
          var rows = Math.ceil(count / cols);
          var dx = Math.min(34, (colW - 22) / Math.max(1, cols));
          var dy = Math.min(22, (rowH - 18) / Math.max(1, rows));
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
        worldH: worldH
      };
    }

    function computeRadialPositions() {
      var numStages = Math.max(1, state.stages.length);
      var numDomains = Math.max(1, state.domains.length);
      var maxR = 408;
      var innerR = 40;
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
        list.sort(function (a, b) { return a.id.localeCompare(b.id); });
        var sIdx = list[0].stageIdx;
        var dIdx = list[0].domainIdx;
        var rBase = sIdx === 0 ? innerR * 0.65 : innerR + (sIdx - 0.15) * ringStep;
        var startA = -Math.PI / 2 + dIdx * sectorAngle;
        var padA = Math.min(0.11, sectorAngle * 0.18);
        var usableA = sectorAngle - padA * 2;

        list.forEach(function (item, idx) {
          var frac = list.length === 1 ? 0.5 : (idx / (list.length - 1));
          var angle = startA + padA + frac * usableA;
          var rJitter = list.length > 2 ? ((idx % 2 === 0 ? -1 : 1) * Math.min(11, ringStep * 0.22)) : 0;
          var rr = Math.max(20, rBase + rJitter);
          item.tx = rr * Math.cos(angle);
          item.ty = rr * Math.sin(angle);
        });
      });

      return {
        innerR: innerR,
        maxR: maxR,
        ringStep: ringStep,
        sectorAngle: sectorAngle,
        worldW: (maxR + 135) * 2,
        worldH: (maxR + 82) * 2,
        cx: 0,
        cy: 0
      };
    }

    function stopSimulation() {
      if (state.simulation) {
        state.simulation.stop();
        state.simulation = null;
      }
    }

    function drawBackground(geom) {
      bgLayer.selectAll('*').remove();
      var gridColor = cssVar('--graph-grid', 'rgba(42,52,59,0.08)');
      var ringColor = cssVar('--graph-ring', 'rgba(42,52,59,0.14)');
      var laneOdd = cssVar('--graph-lane-odd', 'rgba(42,52,59,0.03)');
      var laneEven = cssVar('--graph-lane-even', 'rgba(255,255,255,0.2)');
      var inkMuted = cssVar('--ink-muted', '#6C767E');
      var inkPrimary = cssVar('--ink-primary', '#1F272D');

      if (state.layout === 'river') {
        // Horizontal Domain Swimlanes
        state.domains.forEach(function (dom, i) {
          var y = geom.marginTop + i * geom.rowH;
          bgLayer.append('rect')
            .attr('x', 8)
            .attr('y', y + 1)
            .attr('width', geom.worldW - 16)
            .attr('height', geom.rowH - 2)
            .attr('rx', 6)
            .attr('fill', i % 2 === 0 ? laneEven : laneOdd);

          // Color bar on left
          bgLayer.append('rect')
            .attr('x', 10)
            .attr('y', y + 8)
            .attr('width', 4)
            .attr('height', geom.rowH - 16)
            .attr('rx', 2)
            .attr('fill', dom.color || '#1A6B6D');

          var lines = wrapLines(ctx.domainLabel(dom.id), 19, 2);
          var textEl = bgLayer.append('text')
            .attr('x', 22)
            .attr('fill', inkPrimary)
            .attr('font-family', 'var(--font-sans)')
            .attr('font-size', 11)
            .attr('font-weight', 600);
          if (lines.length === 1) {
            textEl.attr('y', y + geom.rowH * 0.5 - 3).text(lines[0]);
            bgLayer.append('text')
              .attr('x', 22)
              .attr('y', y + geom.rowH * 0.5 + 11)
              .attr('fill', inkMuted)
              .attr('font-family', 'var(--font-mono)')
              .attr('font-size', 9.2)
              .text(dom.short_label || dom.id.toUpperCase());
          } else {
            textEl.attr('y', y + geom.rowH * 0.5 - 8);
            lines.forEach(function (ln, li) {
              textEl.append('tspan')
                .attr('x', 22)
                .attr('dy', li === 0 ? 0 : 13)
                .text(ln);
            });
          }
        });

        // Vertical Stage Columns (S0..S9)
        state.stages.forEach(function (st, i) {
          var x = geom.marginLeft + i * geom.colW;
          bgLayer.append('line')
            .attr('x1', x).attr('y1', geom.marginTop - 38)
            .attr('x2', x).attr('y2', geom.marginTop + geom.innerH)
            .attr('stroke', gridColor)
            .attr('stroke-width', 1)
            .attr('stroke-dasharray', i === 9 ? '4 4' : null);

          // Stage badge highlight for S9 Alien Horizon
          if (st.id === 'S9') {
            bgLayer.append('rect')
              .attr('x', x)
              .attr('y', geom.marginTop - 42)
              .attr('width', geom.colW)
              .attr('height', geom.innerH + 42)
              .attr('fill', ctx.theme === 'night' ? 'rgba(223,173,86,0.06)' : 'rgba(181,129,41,0.065)')
              .attr('rx', 6);
          }

          bgLayer.append('text')
            .attr('x', x + geom.colW * 0.5)
            .attr('y', 26)
            .attr('text-anchor', 'middle')
            .attr('fill', st.id === 'S9' ? cssVar('--ochre', '#B58129') : inkPrimary)
            .attr('font-family', 'var(--font-mono)')
            .attr('font-size', 11.5)
            .attr('font-weight', 700)
            .text(st.id);

          var ageSpan = (st.age_max && st.age_max < 99) ? (st.age_min + '–' + st.age_max + 'y') : (st.age_min + '+y');
          bgLayer.append('text')
            .attr('x', x + geom.colW * 0.5)
            .attr('y', 40)
            .attr('text-anchor', 'middle')
            .attr('fill', inkMuted)
            .attr('font-family', 'var(--font-mono)')
            .attr('font-size', 9.2)
            .text(ageSpan + (st.isced ? ' · ' + st.isced.replace('ISCED ', 'L') : ''));

          bgLayer.append('text')
            .attr('x', x + geom.colW * 0.5)
            .attr('y', 52)
            .attr('text-anchor', 'middle')
            .attr('fill', inkMuted)
            .attr('font-family', 'var(--font-sans)')
            .attr('font-size', 9)
            .text(shorten(ctx.stageLabel(st.id), 16));
        });
      } else if (state.layout === 'radial') {
        // Starfield dots in night mode
        if (ctx.theme === 'night') {
          for (var si = 0; si < 55; si++) {
            var sa = (si * 2.39996) % (Math.PI * 2);
            var sr = 120 + ((si * 73) % 460);
            bgLayer.append('circle')
              .attr('cx', Math.cos(sa) * sr)
              .attr('cy', Math.sin(sa) * sr)
              .attr('r', (si % 4 === 0) ? 1.4 : 0.9)
              .attr('fill', '#ECE8DF')
              .attr('opacity', 0.14 + (si % 3) * 0.08);
          }
        }

        // Domain Angular Wedge Dividers
        state.domains.forEach(function (dom, i) {
          var a = -Math.PI / 2 + i * geom.sectorAngle;
          var midA = a + geom.sectorAngle / 2;
          bgLayer.append('line')
            .attr('x1', 0).attr('y1', 0)
            .attr('x2', Math.cos(a) * (geom.maxR + 36))
            .attr('y2', Math.sin(a) * (geom.maxR + 36))
            .attr('stroke', gridColor)
            .attr('stroke-width', 1);

          var labelR = geom.maxR + 48;
          var lx = Math.cos(midA) * labelR;
          var ly = Math.sin(midA) * labelR;
          bgLayer.append('circle')
            .attr('cx', Math.cos(midA) * (geom.maxR + 30))
            .attr('cy', Math.sin(midA) * (geom.maxR + 30))
            .attr('r', 4.2)
            .attr('fill', dom.color || '#1A6B6D');
          var rLines = wrapLines(ctx.domainLabel(dom.id), 18, 2);
          var rAnchor = Math.cos(midA) > 0.25 ? 'start' : (Math.cos(midA) < -0.25 ? 'end' : 'middle');
          var rText = bgLayer.append('text')
            .attr('x', lx)
            .attr('y', ly - (rLines.length > 1 ? 6 : 0))
            .attr('text-anchor', rAnchor)
            .attr('dominant-baseline', 'middle')
            .attr('fill', inkPrimary)
            .attr('font-family', 'var(--font-sans)')
            .attr('font-size', 11)
            .attr('font-weight', 600);
          rLines.forEach(function (ln, li) {
            rText.append('tspan')
              .attr('x', lx)
              .attr('dy', li === 0 ? 0 : 12.5)
              .text(ln);
          });
        });

        // Concentric Stage Rings (S0..S9)
        state.stages.forEach(function (st, i) {
          var r = i === 0 ? geom.innerR * 0.85 : geom.innerR + (i - 0.15) * geom.ringStep;
          bgLayer.append('circle')
            .attr('cx', 0).attr('cy', 0)
            .attr('r', r)
            .attr('fill', 'none')
            .attr('stroke', st.id === 'S9' ? cssVar('--ochre', '#B58129') : ringColor)
            .attr('stroke-width', st.id === 'S9' ? 1.4 : 1)
            .attr('stroke-dasharray', (st.id === 'S9' || i % 2 === 1) ? '4 4' : null)
            .attr('opacity', st.id === 'S9' ? 0.72 : 0.85);

          bgLayer.append('text')
            .attr('x', 4)
            .attr('y', -r - 3)
            .attr('fill', st.id === 'S9' ? cssVar('--ochre', '#B58129') : inkMuted)
            .attr('font-family', 'var(--font-mono)')
            .attr('font-size', 9.2)
            .attr('font-weight', 600)
            .text(st.id);
        });

        // Origin Marker
        bgLayer.append('text')
          .attr('x', 0).attr('y', 4)
          .attr('text-anchor', 'middle')
          .attr('fill', inkMuted)
          .attr('font-family', 'var(--font-mono)')
          .attr('font-size', 9)
          .text('AGE 3');
      } else {
        // Force Constellation halos & pill badges are placed AFTER simulation settles in updateForceClusterDecor()
      }
    }

    function updateForceClusterDecor() {
      clusterLabelLayer.selectAll('*').remove();
      if (state.layout !== 'force') {
        state.forcePillBounds = null;
        return;
      }
      bgLayer.selectAll('*').remove();

      var inkPrimary = cssVar('--ink-primary', '#1F272D');
      var labelBg = cssVar('--graph-label-bg', 'rgba(245,242,235,0.95)');
      var numDomains = Math.max(1, state.domains.length);

      // Compute overall center of mass across all nodes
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

        var cx = 0, cy = 0;
        dNodes.forEach(function (n) { cx += n.x; cy += n.y; });
        cx /= dNodes.length;
        cy /= dNodes.length;

        var haloR = 0;
        dNodes.forEach(function (n) {
          var dist = Math.hypot(n.x - cx, n.y - cy) + nodeRadius(n);
          if (dist > haloR) haloR = dist;
        });
        haloR = Math.max(40, haloR + 14);

        bgLayer.append('circle')
          .attr('cx', cx).attr('cy', cy).attr('r', haloR)
          .attr('fill', dom.color || '#1A6B6D')
          .attr('opacity', ctx.theme === 'night' ? 0.085 : 0.055);

        // Outward radial unit vector from overall center of mass
        var dx = cx - ox;
        var dy = cy - oy;
        var len = Math.hypot(dx, dy);
        var fallbackAngle = -Math.PI / 2 + (i * Math.PI * 2) / numDomains;
        var ux = len > 1 ? dx / len : Math.cos(fallbackAngle);
        var uy = len > 1 ? dy / len : Math.sin(fallbackAngle);

        // Measure pill text accurately before placing
        var dTxt = shorten(ctx.domainLabel(dom.id), 26);
        var g = clusterLabelLayer.append('g').attr('class', 'ka-force-pill');
        var rectEl = g.append('rect')
          .attr('rx', 11)
          .attr('ry', 11)
          .attr('fill', labelBg)
          .attr('stroke', dom.color || '#1A6B6D')
          .attr('stroke-width', 1.1)
          .attr('opacity', 0.96);
        var dotEl = g.append('circle')
          .attr('r', 3.4)
          .attr('fill', dom.color || '#1A6B6D');
        var textEl = g.append('text')
          .attr('dominant-baseline', 'middle')
          .attr('text-anchor', 'middle')
          .attr('fill', inkPrimary)
          .attr('font-family', 'var(--font-mono)')
          .attr('font-size', 10)
          .attr('font-weight', 600)
          .text(dTxt);

        var tw = dTxt.length * 6.3;
        try {
          var box = textEl.node().getBBox();
          if (box && box.width > 0) tw = box.width;
        } catch (_) {}
        var lh = 22;
        var lw = Math.max(66, tw + 26);

        // Exact support distance along u so pill edge sits >= 22px outside outermost node in this cluster
        var maxProj = -Infinity;
        dNodes.forEach(function (n) {
          var p = (n.x - ox) * ux + (n.y - oy) * uy + nodeRadius(n);
          if (p > maxProj) maxProj = p;
        });
        var rectExt = Math.abs(ux) * (lw / 2) + Math.abs(uy) * (lh / 2);
        var distFromOrigin = maxProj + 22 + rectExt;

        // Nudge further outward if ANY node in the graph comes within 10px of the pill bounding box
        var lx = ox + ux * distFromOrigin;
        var ly = oy + uy * distFromOrigin;
        for (var step = 0; step < 12; step++) {
          var x1 = lx - lw / 2 - 10, x2 = lx + lw / 2 + 10;
          var y1 = ly - lh / 2 - 10, y2 = ly + lh / 2 + 10;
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

        rectEl
          .attr('x', lx - lw / 2)
          .attr('y', ly - lh / 2)
          .attr('width', lw)
          .attr('height', lh);
        dotEl
          .attr('cx', lx - lw / 2 + 10.5)
          .attr('cy', ly);
        textEl
          .attr('x', lx + 5)
          .attr('y', ly + 0.5);

        if (lx - lw / 2 < bMinX) bMinX = lx - lw / 2;
        if (lx + lw / 2 > bMaxX) bMaxX = lx + lw / 2;
        if (ly - lh / 2 < bMinY) bMinY = ly - lh / 2;
        if (ly + lh / 2 > bMaxY) bMaxY = ly + lh / 2;
      });

      if (isFinite(bMinX)) {
        state.forcePillBounds = { minX: bMinX, maxX: bMaxX, minY: bMinY, maxY: bMaxY };
      } else {
        state.forcePillBounds = null;
      }
    }

    function edgePath(e) {
      var sx = e.source.x, sy = e.source.y;
      var tx = e.target.x, ty = e.target.y;
      if (state.layout === 'river') {
        var dx = tx - sx;
        var curve = Math.max(36, Math.abs(dx) * 0.45);
        if (dx >= 0) {
          return 'M' + sx + ',' + sy + ' C' + (sx + curve) + ',' + sy + ' ' + (tx - curve) + ',' + ty + ' ' + tx + ',' + ty;
        }
        return 'M' + sx + ',' + sy + ' C' + (sx + 28) + ',' + (sy - 28) + ' ' + (tx - 28) + ',' + (ty - 28) + ' ' + tx + ',' + ty;
      }
      if (state.layout === 'radial') {
        var mx = (sx + tx) * 0.42;
        var my = (sy + ty) * 0.42;
        return 'M' + sx + ',' + sy + ' Q' + mx + ',' + my + ' ' + tx + ',' + ty;
      }
      // Subtle curve for force layout
      var fmx = (sx + tx) * 0.5;
      var fmy = (sy + ty) * 0.5;
      var nx = -(ty - sy) * 0.08;
      var ny = (tx - sx) * 0.08;
      return 'M' + sx + ',' + sy + ' Q' + (fmx + nx) + ',' + (fmy + ny) + ' ' + tx + ',' + ty;
    }

    var edgeSel, nodeSel, labelSel;

    function buildScene() {
      stopSimulation();
      measure();

      var geom;
      if (state.layout === 'river') {
        geom = computeRiverPositions();
        state.nodes.forEach(function (n) { n.x = n.tx; n.y = n.ty; n.fx = null; n.fy = null; });
      } else if (state.layout === 'radial') {
        geom = computeRadialPositions();
        state.nodes.forEach(function (n) { n.x = n.tx; n.y = n.ty; n.fx = null; n.fy = null; });
      } else {
        geom = { worldW: 860, worldH: 760 };
        var numDomains = Math.max(1, state.domains.length);
        var clusterR = 235;
        state.nodes.forEach(function (n, idx) {
          var a = -Math.PI / 2 + (n.domainIdx * Math.PI * 2) / numDomains;
          var spread = 24 + (n.stageIdx * 5);
          n.x = Math.cos(a) * clusterR + Math.cos(idx * 1.7) * spread;
          n.y = Math.sin(a) * clusterR + Math.sin(idx * 1.7) * spread;
          n.fx = null; n.fy = null;
        });
      }

      drawBackground(geom);

      // Edges
      edgeLayer.selectAll('*').remove();
      edgeSel = edgeLayer.selectAll('path.ka-edge')
        .data(state.edges, function (d) { return d.id; })
        .enter()
        .append('path')
        .attr('class', function (d) { return 'ka-edge ' + d.kind; })
        .attr('stroke-width', function (d) { return d.kind === 'intra' ? 1.2 : 1.05; })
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

      // Outer halo / spotlight ring
      nodeSel.append('circle')
        .attr('class', 'ka-node-halo')
        .attr('r', function (d) { return nodeRadius(d) + 5; })
        .attr('fill', 'none')
        .attr('stroke', 'none')
        .attr('stroke-width', 2.4);

      // Mastery progress arc (sage green)
      nodeSel.append('circle')
        .attr('class', 'ka-node-mastery')
        .attr('r', function (d) { return nodeRadius(d) + 3; })
        .attr('fill', 'none')
        .attr('stroke', '#4B7957')
        .attr('stroke-width', 2.2)
        .attr('transform', 'rotate(-90)')
        .style('display', 'none');

      // Core node circle
      nodeSel.append('circle')
        .attr('class', 'ka-node-core')
        .attr('r', function (d) { return nodeRadius(d); })
        .attr('fill', function (d) { return domainColor(d.data.domain); })
        .attr('stroke', cssVar('--graph-node-stroke', '#F2EFE8'))
        .attr('stroke-width', 1.8);

      // Crisp inner dot for S9 Alien Horizon frontier nodes
      nodeSel.filter(function (d) { return d.data.stage === 'S9'; })
        .append('circle')
        .attr('class', 'ka-node-frontier-dot')
        .attr('r', 2.3)
        .attr('fill', '#F2EFE8')
        .attr('pointer-events', 'none');

      // Drag behavior only active in Force layout
      if (state.layout === 'force') {
        nodeSel.call(d3.drag()
          .on('start', function (event, d) {
            if (!event.active && state.simulation) state.simulation.alphaTarget(0.25).restart();
            d.fx = d.x; d.fy = d.y;
          })
          .on('drag', function (event, d) {
            d.fx = event.x; d.fy = event.y;
          })
          .on('end', function (event, d) {
            if (!event.active && state.simulation) state.simulation.alphaTarget(0);
            d.fx = null; d.fy = null;
            updateForceClusterDecor();
          }));
      }

      // Labels
      labelLayer.selectAll('*').remove();
      labelSel = labelLayer.selectAll('g.ka-label-g')
        .data(state.nodes, function (d) { return d.id; })
        .enter()
        .append('g')
        .attr('class', 'ka-label-g')
        .attr('transform', function (d) { return 'translate(' + d.x + ',' + (d.y + nodeRadius(d) + 12) + ')'; })
        .style('pointer-events', 'none');

      labelSel.append('rect')
        .attr('class', 'ka-node-label-bg')
        .attr('rx', 2.5)
        .attr('ry', 2.5);

      labelSel.append('text')
        .attr('class', 'ka-node-label')
        .attr('text-anchor', 'middle')
        .attr('dominant-baseline', 'central');

      refreshLabels();

      // Force simulation setup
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
          }).strength(0.28))
          .on('tick', function () {
            edgeSel.attr('d', edgePath);
            nodeSel.attr('transform', function (d) { return 'translate(' + d.x + ',' + d.y + ')'; });
            labelSel.attr('transform', function (d) { return 'translate(' + d.x + ',' + (d.y + nodeRadius(d) + 12) + ')'; });
          })
          .on('end', function () {
            updateForceClusterDecor();
          });

        // Pre-settle fully before placing halos, pill badges & framing camera (zero post-fit drift)
        state.simulation.stop();
        for (var t = 0; t < 160; t++) state.simulation.tick();
        edgeSel.attr('d', edgePath);
        nodeSel.attr('transform', function (d) { return 'translate(' + d.x + ',' + d.y + ')'; });
        labelSel.attr('transform', function (d) { return 'translate(' + d.x + ',' + (d.y + nodeRadius(d) + 12) + ')'; });
        updateForceClusterDecor();
      } else {
        clusterLabelLayer.selectAll('*').remove();
        state.forcePillBounds = null;
      }

      svg.on('click', function () {
        if (cb.onSelectNode) cb.onSelectNode(null);
      });

      applyVisualState();
      fitToView(false);
    }

    function refreshLabels() {
      if (!labelSel) return;
      labelSel.each(function (d) {
        var g = d3.select(this);
        var txt = shorten(ctx.term(d.data), 20);
        var textEl = g.select('text').text(txt);
        var w = Math.max(24, txt.length * 5.7 + 8);
        try {
          var box = textEl.node().getBBox();
          if (box && box.width > 0) w = box.width + 8;
        } catch (_) {}
        d._labelW = w;
        d._labelH = 15;
        g.select('rect')
          .attr('x', -w / 2)
          .attr('y', -7.5)
          .attr('width', w)
          .attr('height', 15);
      });
      updateLabelVisibility();
    }

    function updateLabelVisibility() {
      if (!labelSel) return;
      var activeId = state.hoverId || state.selectedId;
      var anc = activeId ? computeAncestry(activeId) : null;
      var tr = state.currentTransform || d3.zoomIdentity;
      var k = tr.k || state.zoomK || 1;

      // Priority-ordered bounding-box collision suppressor so labels NEVER overlap at any zoom or persona state
      var candidates = [];
      state.nodes.forEach(function (d) {
        if (state.visibleNodeIds && !state.visibleNodeIds.has(d.id)) return;
        var prio = 0;
        if (d.id === state.hoverId) prio = 100;
        else if (d.id === state.selectedId) prio = 95;
        else if (state.searchMatchIds && state.searchMatchIds.has(d.id)) prio = 80;
        else if (anc && (anc.anc.size + anc.desc.size <= 20) && (anc.anc.has(d.id) || anc.desc.has(d.id))) prio = 70;
        else if (state.personaActive && state.personaMap && state.personaMap[d.id] === 'unlock' && k >= 0.68) prio = 60;
        else if (state.layout === 'river' && k >= 1.15) prio = 30;
        else if (state.layout === 'radial' && k >= 1.35) prio = 30;
        else if (state.layout === 'force' && k >= 1.25) prio = 30;
        if (prio > 0) candidates.push({ d: d, prio: prio });
      });

      candidates.sort(function (a, b) {
        return b.prio - a.prio || a.d.stageIdx - b.d.stageIdx || a.d.domainIdx - b.d.domainIdx;
      });

      var placed = [];
      var showIds = new Set();
      candidates.forEach(function (c) {
        var d = c.d;
        var w = (d._labelW || 88) * k;
        var h = (d._labelH || 15) * k;
        var sx = d.x * k + tr.x;
        var sy = (d.y + nodeRadius(d) + 12) * k + tr.y;
        var rect = { x1: sx - w / 2 - 2, x2: sx + w / 2 + 2, y1: sy - h / 2 - 1, y2: sy + h / 2 + 1 };

        // Hover and selected labels always render
        if (c.prio >= 95) {
          placed.push(rect);
          showIds.add(d.id);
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
      var isNight = ctx.theme === 'night';
      var strokeBase = cssVar('--graph-node-stroke', '#F2EFE8');

      nodeSel
        .style('display', function (d) {
          if (state.visibleNodeIds && !state.visibleNodeIds.has(d.id)) return 'none';
          return null;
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

      nodeSel.select('.ka-node-core')
        .attr('fill', function (d) {
          if (state.overlayBoard) {
            var bd = d.data.board_deltas && d.data.board_deltas[state.overlayBoard];
            var st = bd ? bd.status_vs_median : 'omitted';
            if (st === 'omitted') return isNight ? '#1E2733' : '#F2EFE8';
            return palette[st] || palette.no_benchmark;
          }
          if (state.personaActive && state.personaMap && state.personaMap[d.id] === 'unseen') {
            return domainColor(d.data.domain);
          }
          return domainColor(d.data.domain);
        })
        .attr('stroke', function (d) {
          if (state.overlayBoard) {
            var bd = d.data.board_deltas && d.data.board_deltas[state.overlayBoard];
            var st = bd ? bd.status_vs_median : 'omitted';
            if (st === 'omitted') return palette.omitted;
          }
          if (d.id === activeId) return isNight ? '#FFFFFF' : '#1F272D';
          return strokeBase;
        })
        .attr('stroke-width', function (d) {
          return d.id === activeId ? 2.8 : 1.7;
        })
        .attr('stroke-dasharray', function (d) {
          if (state.overlayBoard) {
            var bd = d.data.board_deltas && d.data.board_deltas[state.overlayBoard];
            if (!bd || bd.status_vs_median === 'omitted') return '3 2';
          }
          return null;
        });

      nodeSel.select('.ka-node-halo')
        .attr('stroke', function (d) {
          if (d.id === activeId) return isNight ? '#FFFFFF' : '#1F272D';
          if (trace && trace.anc.has(d.id)) return cssVar('--teal', '#1A6B6D');
          if (trace && trace.desc.has(d.id)) return cssVar('--ochre', '#B58129');
          if (state.personaActive && state.personaMap && state.personaMap[d.id] === 'unlock') {
            return cssVar('--ochre', '#B58129');
          }
          if (state.searchMatchIds && state.searchMatchIds.has(d.id)) {
            return cssVar('--teal', '#1A6B6D');
          }
          if (d.id === state.hoverId) return isNight ? '#8FC7C6' : '#2A343B';
          return 'none';
        })
        .attr('stroke-width', function (d) {
          if (d.id === activeId) return 3;
          if (state.personaActive && state.personaMap && state.personaMap[d.id] === 'unlock') return 2.6;
          return 2.2;
        })
        .attr('filter', function (d) {
          if (d.id === activeId || (isNight && state.personaActive && state.personaMap && state.personaMap[d.id] === 'unlock')) {
            return 'url(#ka-glow)';
          }
          return null;
        });

      // Mastery rings
      nodeSel.select('.ka-node-mastery').each(function (d) {
        var rec = mastery[d.id];
        var el = d3.select(this);
        if (!rec || !rec.total) {
          el.style('display', 'none');
          return;
        }
        var r = nodeRadius(d) + 3;
        var circ = 2 * Math.PI * r;
        var frac = Math.max(0.08, Math.min(1, rec.score / rec.total));
        el.style('display', null)
          .attr('stroke', rec.score >= 4 ? cssVar('--sage', '#4B7957') : cssVar('--ochre', '#B58129'))
          .attr('stroke-dasharray', (circ * frac).toFixed(1) + ' ' + circ.toFixed(1));
      });

      // Edges
      edgeSel
        .style('display', function (e) {
          if (state.visibleNodeIds && (!state.visibleNodeIds.has(e.fromId) || !state.visibleNodeIds.has(e.toId))) {
            return 'none';
          }
          return null;
        })
        .classed('hl-up', function (e) {
          if (!trace) return false;
          var inUp = (e.toId === activeId || trace.anc.has(e.toId)) && (trace.anc.has(e.fromId));
          return inUp;
        })
        .classed('hl-down', function (e) {
          if (!trace) return false;
          var inDown = (e.fromId === activeId || trace.desc.has(e.fromId)) && (trace.desc.has(e.toId));
          return inDown;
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
        .attr('marker-end', function (e) {
          if (!trace) return null;
          if ((e.toId === activeId || trace.anc.has(e.toId)) && trace.anc.has(e.fromId)) return 'url(#ka-arrow-up)';
          if ((e.fromId === activeId || trace.desc.has(e.fromId)) && trace.desc.has(e.toId)) return 'url(#ka-arrow-down)';
          return null;
        });

      updateLabelVisibility();
    }

    function fitToView(animate) {
      if (!state.nodes.length) return;
      var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      state.nodes.forEach(function (n) {
        if (state.visibleNodeIds && !state.visibleNodeIds.has(n.id)) return;
        if (n.x < minX) minX = n.x;
        if (n.x > maxX) maxX = n.x;
        if (n.y < minY) minY = n.y;
        if (n.y > maxY) maxY = n.y;
      });
      if (!isFinite(minX)) return;

      // Match actual drawn background bounds per layout for tight, balanced framing
      if (state.layout === 'river') {
        minX = 0;
        minY = 6;
        maxX = Math.max(maxX + 34, 166 + Math.max(1060, state.stages.length * 120) + 20);
        maxY = Math.max(maxY + 26, 54 + Math.max(540, state.domains.length * 68) + 12);
      } else if (state.layout === 'radial') {
        minX = -565; maxX = 565;
        minY = -475; maxY = 475;
      } else {
        if (state.forcePillBounds) {
          minX = Math.min(minX - 20, state.forcePillBounds.minX) - 24;
          maxX = Math.max(maxX + 20, state.forcePillBounds.maxX) + 24;
          minY = Math.min(minY - 20, state.forcePillBounds.minY) - 20;
          maxY = Math.max(maxY + 20, state.forcePillBounds.maxY) + 20;
        } else {
          minX -= 130; maxX += 130;
          minY -= 100; maxY += 100;
        }
      }

      var bw = Math.max(200, maxX - minX);
      var bh = Math.max(200, maxY - minY);
      var scale = Math.min(state.width / bw, state.height / bh) * 0.96;
      var minScale = state.width < 520 ? 0.22 : 0.34;
      scale = Math.max(minScale, Math.min(1.35, scale));
      var tx = state.width / 2 - ((minX + maxX) / 2) * scale;
      var ty = state.height / 2 - ((minY + maxY) / 2) * scale;
      var transform = d3.zoomIdentity.translate(tx, ty).scale(scale);

      if (animate) {
        svg.transition().duration(420).call(zoomBehavior.transform, transform);
      } else {
        svg.call(zoomBehavior.transform, transform);
      }
    }

    function focusNode(nodeId) {
      var n = state.nodeById[nodeId];
      if (!n) return;
      state.selectedId = nodeId;
      applyVisualState();
      var targetScale = Math.max(1.25, Math.min(1.9, state.zoomK));
      var tx = state.width / 2 - n.x * targetScale;
      var ty = state.height / 2 - n.y * targetScale;
      svg.transition().duration(480).call(
        zoomBehavior.transform,
        d3.zoomIdentity.translate(tx, ty).scale(targetScale)
      );
    }

    function exportSvg() {
      var clone = svgEl.cloneNode(true);
      clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      var bg = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      bg.setAttribute('width', '100%');
      bg.setAttribute('height', '100%');
      bg.setAttribute('fill', cssVar('--bg-canvas-plot', '#F5F2EB'));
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
      refreshMastery: function () {
        applyVisualState();
      },
      refreshLanguage: function () {
        if (state.layout === 'force') {
          updateForceClusterDecor();
          fitToView(false);
        } else {
          var geom = state.layout === 'river' ? computeRiverPositions() : computeRadialPositions();
          drawBackground(geom);
        }
        refreshLabels();
      },
      refreshTheme: function () {
        if (state.layout === 'force') {
          updateForceClusterDecor();
        } else {
          var geom = state.layout === 'river' ? computeRiverPositions() : computeRadialPositions();
          drawBackground(geom);
        }
        applyVisualState();
      },
      zoomIn: function () {
        svg.transition().duration(220).call(zoomBehavior.scaleBy, 1.32);
      },
      zoomOut: function () {
        svg.transition().duration(220).call(zoomBehavior.scaleBy, 0.76);
      },
      resetView: function () {
        fitToView(true);
      },
      focusNode: focusNode,
      resize: function () {
        measure();
        fitToView(false);
      },
      exportSvg: exportSvg,
      destroy: function () {
        stopSimulation();
        svg.on('.zoom', null);
        svg.selectAll('*').remove();
      },
      getLayout: function () {
        return state.layout;
      }
    };
  }

  window.KA_GRAPH = {
    create: createGraphEngine
  };
})();
