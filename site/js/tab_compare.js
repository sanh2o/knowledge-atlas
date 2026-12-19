/* KnowledgeAtlas (VidyaVishwa) — Tab 2: Board vs Global Median Comparison (v2.0) */
window.KA_TABS = window.KA_TABS || {};

(function () {
  'use strict';

  const STATE = {
    boardA: 'IN_MH',
    boardB: 'GL_SG',
    domain: 'all',
    stage: 'all',
    status: 'all',
    search: '',
    chartMode: 'nodes', // 'nodes' | 'domains'
    sortCol: 'median_age',
    sortDir: 'asc',
    bound: false,
    lastContainer: null,
    lastCtx: null,
  };

  const STYLE_ID = 'ka-tab-compare-styles';

  function esc(val) {
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function injectStyles() {
    let style = document.getElementById(STYLE_ID);
    if (!style) {
      style = document.createElement('style');
      style.id = STYLE_ID;
      document.head.appendChild(style);
    }
    style.textContent = `
      .ka-cmp-root { display: flex; flex-direction: column; gap: 1.05rem; max-width: 100%; box-sizing: border-box; }
      .ka-cmp-root *, .ka-cmp-root *::before, .ka-cmp-root *::after { box-sizing: border-box; }
      .ka-cmp-selectors { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); gap: 0.75rem; align-items: end; }
      .ka-cmp-field { display: flex; flex-direction: column; gap: 0.35rem; min-width: 0; }
      .ka-cmp-label { font-size: 0.73rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.07em; color: var(--ink-secondary, #C3CEE0); display: inline-flex; align-items: center; gap: 0.42rem; }
      .ka-cmp-dot { width: 10px; height: 10px; border-radius: 999px; display: inline-block; flex-shrink: 0; }
      .ka-cmp-dot-a { background: var(--teal, #14B8A6); box-shadow: 0 0 8px var(--teal-soft, rgba(20,184,166,0.45)); }
      .ka-cmp-dot-b { background: var(--indigo, #60A5FA); box-shadow: 0 0 8px var(--indigo-soft, rgba(96,165,250,0.45)); }
      .ka-cmp-dot-m { width: 3px; height: 13px; border-radius: 2px; background: var(--ink-primary, #F4F7FB); display: inline-block; }
      .ka-cmp-dom-dot { width: 8px; height: 8px; border-radius: 999px; display: inline-block; margin-right: 0.35rem; flex-shrink: 0; vertical-align: middle; }
      .ka-cmp-select, .ka-cmp-input {
        width: 100%; min-width: 0; padding: 0.54rem 0.72rem;
        border: 1px solid var(--border-strong, #3E4D60); border-radius: 9px;
        background: var(--bg-surface-alt, #162036); color: var(--ink-primary, #F4F7FB);
        font: inherit; font-size: 0.89rem; transition: border-color 140ms ease, box-shadow 140ms ease;
      }
      .ka-cmp-select:focus, .ka-cmp-input:focus { outline: none; border-color: var(--teal, #14B8A6); box-shadow: 0 0 0 2px var(--teal-soft, rgba(20,184,166,0.22)); }
      .ka-cmp-swap { align-self: end; min-height: 39px; padding: 0 0.82rem; white-space: nowrap; }
      .ka-cmp-presets { display: flex; flex-wrap: wrap; gap: 0.42rem; margin-top: 0.72rem; align-items: center; }
      .ka-cmp-kpi-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.9rem; }
      .ka-cmp-board-kpi {
        position: relative; overflow: hidden;
        padding: 0.95rem; border-radius: 14px;
        background: var(--bg-surface, rgba(15, 23, 42, 0.72));
        border: 1px solid var(--border-hairline, rgba(148,163,184,0.22));
        backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
        box-shadow: var(--shadow-card, 0 8px 24px rgba(0,0,0,0.2));
      }
      .ka-cmp-board-kpi::before {
        content: ''; position: absolute; inset: 0 0 auto 0; height: 3px;
        background: linear-gradient(90deg, var(--teal, #14B8A6), var(--sage, #34D399));
      }
      .ka-cmp-board-kpi.is-b::before {
        background: linear-gradient(90deg, var(--indigo, #60A5FA), var(--violet, #A78BFA));
      }
      .ka-cmp-board-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: 0.4rem; margin-bottom: 0.68rem; }
      .ka-cmp-board-name { font-family: var(--font-serif, 'Newsreader', Georgia, serif); font-size: 1.08rem; font-weight: 700; color: var(--ink-primary, #F4F7FB); display: inline-flex; align-items: center; gap: 0.45rem; }
      .ka-cmp-mini-kpis { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0.48rem; }
      .ka-cmp-mini {
        background: var(--bg-surface-alt, rgba(30,41,59,0.55));
        border: 1px solid var(--border-hairline, rgba(148,163,184,0.18));
        border-radius: 9px; padding: 0.5rem 0.55rem; min-width: 0;
        border-left: 2.5px solid var(--border-strong, #3E4D60);
        transition: transform 120ms ease, border-color 120ms ease;
      }
      .ka-cmp-mini:hover { transform: translateY(-1px); border-color: var(--teal, #14B8A6); }
      .ka-cmp-mini.is-ahead { border-left-color: var(--teal, #14B8A6); }
      .ka-cmp-mini.is-at { border-left-color: var(--sage, #34D399); }
      .ka-cmp-mini.is-behind { border-left-color: var(--terracotta, #FB7185); }
      .ka-cmp-mini.is-issue { border-left-color: var(--ochre, #F59E0B); }
      .ka-cmp-mini-val { font-family: var(--font-mono, 'JetBrains Mono', monospace); font-size: 0.98rem; font-weight: 700; color: var(--ink-primary, #F4F7FB); line-height: 1.22; }
      .ka-cmp-mini-lbl { font-size: 0.68rem; color: var(--ink-secondary, #C3CEE0); margin-top: 0.16rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .ka-cmp-chart-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 0.6rem; margin-bottom: 0.65rem; }
      .ka-cmp-legend { display: flex; flex-wrap: wrap; gap: 0.85rem; font-size: 0.8rem; color: var(--ink-secondary, #C3CEE0); align-items: center; }
      .ka-cmp-legend span { display: inline-flex; align-items: center; gap: 0.35rem; }
      .ka-cmp-svg-wrap { width: 100%; overflow-x: auto; -webkit-overflow-scrolling: touch; border-radius: 10px; }
      .ka-cmp-svg-wrap svg { display: block; width: 100%; height: auto; }
      .ka-cmp-chart-note { font-size: 0.78rem; color: var(--ink-muted, #94A3B8); margin-top: 0.5rem; }
      .ka-cmp-filters { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0.55rem; margin-bottom: 0.75rem; }
      .ka-cmp-table { width: 100%; border-collapse: collapse; font-size: 0.84rem; min-width: 720px; }
      .ka-cmp-table th {
        text-align: left; padding: 0.6rem 0.65rem; border-bottom: 2px solid var(--border-strong, #3E4D60);
        font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.06em; color: var(--ink-secondary, #C3CEE0);
        cursor: pointer; user-select: none; white-space: nowrap; background: var(--bg-surface-alt, #162036);
      }
      .ka-cmp-table th:hover { color: var(--ink-primary, #F4F7FB); }
      .ka-cmp-table td { padding: 0.58rem 0.65rem; border-bottom: 1px solid var(--border-hairline, rgba(148,163,184,0.16)); vertical-align: top; color: var(--ink-primary, #F4F7FB); }
      .ka-cmp-table tbody tr { cursor: pointer; transition: background 120ms ease; }
      .ka-cmp-table tbody tr:hover { background: var(--bg-surface-alt, rgba(30,41,59,0.55)); }
      .ka-cmp-node-title { font-weight: 600; color: var(--ink-primary, #F4F7FB); line-height: 1.25; }
      .ka-cmp-node-sub { font-size: 0.75rem; color: var(--ink-muted, #94A3B8); margin-top: 0.16rem; }
      .ka-cmp-mono { font-family: var(--font-mono, 'JetBrains Mono', monospace); font-size: 0.8rem; }
      .ka-cmp-pips { display: inline-flex; gap: 3px; align-items: center; margin-top: 0.24rem; }
      .ka-cmp-pip { width: 8px; height: 6px; border-radius: 2px; border: 1px solid var(--border-strong, #475569); background: transparent; }
      .ka-cmp-pip.is-on { background: var(--teal, #14B8A6); border-color: var(--teal, #14B8A6); }
      .ka-cmp-pip.is-on-b { background: var(--indigo, #60A5FA); border-color: var(--indigo, #60A5FA); }
      .ka-cmp-tooltip {
        position: fixed; z-index: 1200; pointer-events: none; max-width: 315px;
        background: var(--tooltip-bg, rgba(10, 16, 32, 0.96)); color: var(--tooltip-ink, #F4F7FB);
        border: 1px solid rgba(148,163,184,0.28); border-radius: 12px;
        padding: 0.7rem 0.82rem; font-size: 0.78rem; line-height: 1.4;
        backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
        box-shadow: 0 14px 32px rgba(0,0,0,0.45); display: none;
      }
      .ka-cmp-tooltip strong { color: var(--tooltip-ink, #FFFFFF); }
      .ka-cmp-tt-row { margin-top: 0.28rem; padding-top: 0.26rem; border-top: 1px solid rgba(148,163,184,0.18); }
      .ka-cmp-empty { text-align: center; padding: 1.6rem 1rem; color: var(--ink-secondary, #C3CEE0); font-size: 0.9rem; }
      .ka-cmp-pos { color: var(--teal, #14B8A6); font-weight: 700; }
      .ka-cmp-neg { color: var(--terracotta, #FB7185); font-weight: 700; }
      @media (max-width: 900px) {
        .ka-cmp-kpi-grid { grid-template-columns: 1fr; }
        .ka-cmp-filters { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      }
      @media (max-width: 640px) {
        .ka-cmp-selectors { grid-template-columns: 1fr; }
        .ka-cmp-swap { justify-self: start; }
        .ka-cmp-mini-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        .ka-cmp-filters { grid-template-columns: 1fr; }
      }
    `;
  }

  function cssVar(name, fallback) {
    try {
      const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
      return v || fallback;
    } catch (_) {
      return fallback;
    }
  }

  function domColor(ctx, domainId) {
    if (ctx && typeof ctx.domainColor === 'function') return ctx.domainColor(domainId);
    const d = ctx && ctx.domainMap && ctx.domainMap[domainId];
    return (d && d.color) || cssVar('--teal', '#14B8A6');
  }

  function isNight() {
    return document.documentElement.getAttribute('data-theme') === 'night';
  }

  function getCurricula(ctx) {
    const raw = ctx.data && ctx.data.curricula;
    if (Array.isArray(raw)) return raw;
    if (ctx.curriculaMap) return Object.values(ctx.curriculaMap);
    return [];
  }

  function getScorecard(ctx, boardId) {
    const sc = ctx.data && ctx.data.board_scorecards;
    if (sc && !Array.isArray(sc) && sc[boardId]) return sc[boardId];
    if (Array.isArray(sc)) {
      const found = sc.find((r) => r.id === boardId || r.board_id === boardId);
      if (found) return found;
    }
    const nodes = (ctx.data && ctx.data.nodes) || [];
    let covered = 0, partial = 0, estimated = 0, omitted = 0, ahead = 0, at_median = 0, behind = 0, issue_count = 0;
    const dYears = [], dDepth = [];
    for (const n of nodes) {
      const b = n.boards && n.boards[boardId];
      if (!b || b.status === 'omitted') omitted += 1;
      else if (b.status === 'partial') partial += 1;
      else if (b.status === 'estimated') estimated += 1;
      else covered += 1;
      const d = n.board_deltas && n.board_deltas[boardId];
      if (d) {
        if (d.status_vs_median === 'ahead') ahead += 1;
        else if (d.status_vs_median === 'at_median') at_median += 1;
        else if (d.status_vs_median === 'behind') behind += 1;
        if (typeof d.delta_years === 'number') dYears.push(d.delta_years);
        if (typeof d.depth_delta === 'number') dDepth.push(d.depth_delta);
      }
      for (const iss of n.issues || []) {
        if ((iss.boards || []).includes(boardId)) issue_count += 1;
      }
    }
    return {
      covered, partial, estimated, omitted, ahead, at_median, behind, issue_count,
      avg_delta_years: dYears.length ? +(dYears.reduce((a, b) => a + b, 0) / dYears.length).toFixed(2) : null,
      avg_depth_delta: dDepth.length ? +(dDepth.reduce((a, b) => a + b, 0) / dDepth.length).toFixed(2) : null,
    };
  }

  function fmtDelta(val, suffix) {
    if (typeof val !== 'number' || Number.isNaN(val)) return '—';
    const sign = val > 0 ? '+' : '';
    return `${sign}${val.toFixed(1)}${suffix || ''}`;
  }

  function statusClass(status) {
    if (status === 'ahead') return 'status-ahead';
    if (status === 'at_median') return 'status-at';
    if (status === 'behind') return 'status-behind';
    if (status === 'omitted') return 'status-omitted';
    return '';
  }

  function statusText(status) {
    if (status === 'ahead') return 'Ahead';
    if (status === 'at_median') return 'At Median';
    if (status === 'behind') return 'Behind';
    if (status === 'omitted') return 'Omitted';
    return 'No Bench';
  }

  function renderPips(depth, isB) {
    const d = typeof depth === 'number' ? Math.max(0, Math.min(3, Math.round(depth))) : 0;
    let out = '<span class="ka-cmp-pips" aria-label="Depth ' + d + ' of 3">';
    for (let i = 1; i <= 3; i += 1) {
      out += `<span class="ka-cmp-pip${i <= d ? (isB ? ' is-on-b' : ' is-on') : ''}"></span>`;
    }
    return out + '</span>';
  }

  function buildOptionsHtml(curricula, selectedId) {
    const groups = {
      'India School Boards': curricula.filter((c) => c.region === 'india' && c.level === 'school'),
      'India Higher Ed & Professional': curricula.filter((c) => c.region === 'india' && c.level !== 'school'),
      'Global Benchmarks': curricula.filter((c) => c.region === 'global' || c.is_global_benchmark),
    };
    const used = new Set();
    let html = '';
    for (const [label, list] of Object.entries(groups)) {
      const items = list.filter((c) => !used.has(c.id));
      items.forEach((c) => used.add(c.id));
      if (!items.length) continue;
      html += `<optgroup label="${esc(label)}">`;
      for (const c of items) {
        html += `<option value="${esc(c.id)}"${c.id === selectedId ? ' selected' : ''}>${esc(c.name || c.short_name || c.id)} (${esc(c.id)})</option>`;
      }
      html += '</optgroup>';
    }
    const leftovers = curricula.filter((c) => !used.has(c.id));
    if (leftovers.length) {
      html += '<optgroup label="Other">';
      for (const c of leftovers) {
        html += `<option value="${esc(c.id)}"${c.id === selectedId ? ' selected' : ''}>${esc(c.name || c.id)}</option>`;
      }
      html += '</optgroup>';
    }
    return html;
  }

  function ensureValidBoards(curricula) {
    const ids = new Set(curricula.map((c) => c.id));
    if (!ids.has(STATE.boardA)) STATE.boardA = ids.has('IN_MH') ? 'IN_MH' : (curricula[0] && curricula[0].id) || '';
    if (!ids.has(STATE.boardB)) STATE.boardB = ids.has('GL_SG') ? 'GL_SG' : (curricula[1] && curricula[1].id) || STATE.boardA;
  }

  function getTooltip() {
    let tt = document.getElementById('ka-cmp-tooltip');
    if (!tt) {
      tt = document.createElement('div');
      tt.id = 'ka-cmp-tooltip';
      tt.className = 'ka-cmp-tooltip';
      document.body.appendChild(tt);
    }
    return tt;
  }

  function positionTooltip(tt, ev) {
    const pad = 12;
    const rect = tt.getBoundingClientRect();
    let x = ev.clientX + 14;
    let y = ev.clientY - 12;
    if (x + rect.width > window.innerWidth - pad) x = Math.max(pad, ev.clientX - rect.width - 14);
    if (y + rect.height > window.innerHeight - pad) y = Math.max(pad, window.innerHeight - rect.height - pad);
    if (y < pad) y = pad;
    tt.style.left = `${x}px`;
    tt.style.top = `${y}px`;
  }

  function drawChart(wrapEl, ctx, rows) {
    wrapEl.innerHTML = '';
    if (typeof d3 === 'undefined') {
      wrapEl.innerHTML = '<div class="ka-cmp-empty">D3 visualization library is unavailable.</div>';
      return;
    }

    const night = isNight();
    const isNarrow = window.innerWidth < 680;
    const teal = cssVar('--teal', night ? '#14B8A6' : '#0D9488');
    const indigo = cssVar('--indigo', night ? '#60A5FA' : '#2563EB');
    const ink = cssVar('--ink-primary', night ? '#F4F7FB' : '#141C24');
    const muted = cssVar('--ink-secondary', night ? '#C3CEE0' : '#4C5760');
    const hairline = cssVar('--border-hairline', night ? 'rgba(148,163,184,0.2)' : '#D3CEC2');
    const surface = cssVar('--bg-surface-alt', night ? 'rgba(30,41,59,0.55)' : '#EBE7DE');
    const card = cssVar('--bg-surface', night ? '#0F172A' : '#FFFFFF');

    const tt = getTooltip();
    const boardAName = ctx.boardName ? ctx.boardName(STATE.boardA) : STATE.boardA;
    const boardBName = ctx.boardName ? ctx.boardName(STATE.boardB) : STATE.boardB;

    let chartData = [];
    if (STATE.chartMode === 'domains') {
      const domains = (ctx.data && ctx.data.domains) || [];
      for (const dom of domains) {
        const subset = rows.filter((r) => r.node.domain === dom.id);
        const aAges = subset.map((r) => r.aAge).filter((v) => typeof v === 'number');
        const bAges = subset.map((r) => r.bAge).filter((v) => typeof v === 'number');
        const mAges = subset.map((r) => r.mAge).filter((v) => typeof v === 'number');
        if (!aAges.length && !bAges.length && !mAges.length) continue;
        const avg = (arr) => arr.length ? arr.reduce((x, y) => x + y, 0) / arr.length : null;
        chartData.push({
          id: dom.id,
          isDomain: true,
          label: ctx.domainLabel ? ctx.domainLabel(dom.id) : dom.label,
          sub: `${subset.length} topics`,
          color: domColor(ctx, dom.id),
          aAge: avg(aAges),
          bAge: avg(bAges),
          mAge: avg(mAges),
          aCount: aAges.length,
          bCount: bAges.length,
        });
      }
      chartData.sort((x, y) => (x.mAge ?? 99) - (y.mAge ?? 99));
    } else {
      chartData = rows
        .filter((r) => typeof r.mAge === 'number' || typeof r.aAge === 'number' || typeof r.bAge === 'number')
        .sort((x, y) => {
          const ax = x.mAge ?? x.aAge ?? x.bAge ?? 99;
          const ay = y.mAge ?? y.aAge ?? y.bAge ?? 99;
          if (ax !== ay) return ax - ay;
          return String(x.node.domain).localeCompare(String(y.node.domain));
        });
      if (chartData.length > 60) chartData = chartData.slice(0, 60);
    }

    if (!chartData.length) {
      wrapEl.innerHTML = '<div class="ka-cmp-empty">No numeric age data matches the current filters. Try switching filters or boards.</div>';
      return;
    }

    const rowH = STATE.chartMode === 'domains' ? 44 : 25;
    const margin = { top: 46, right: 32, bottom: 38, left: isNarrow ? 138 : 238 };
    const width = isNarrow ? 540 : 960;
    const plotW = width - margin.left - margin.right;
    const height = margin.top + margin.bottom + chartData.length * rowH;

    const svg = d3.select(wrapEl)
      .append('svg')
      .attr('viewBox', `0 0 ${width} ${height}`)
      .attr('role', 'img')
      .attr('aria-label', `Age dumbbell chart comparing ${boardAName}, ${boardBName}, and Global Median`);

    const defs = svg.append('defs');
    const gradAB = defs.append('linearGradient').attr('id', 'ka-cmp-span-ab').attr('x1', '0%').attr('x2', '100%');
    gradAB.append('stop').attr('offset', '0%').attr('stop-color', teal);
    gradAB.append('stop').attr('offset', '100%').attr('stop-color', indigo);

    const gradBA = defs.append('linearGradient').attr('id', 'ka-cmp-span-ba').attr('x1', '0%').attr('x2', '100%');
    gradBA.append('stop').attr('offset', '0%').attr('stop-color', indigo);
    gradBA.append('stop').attr('offset', '100%').attr('stop-color', teal);

    if (night) {
      const glow = defs.append('filter').attr('id', 'ka-cmp-glow').attr('x', '-40%').attr('y', '-40%').attr('width', '180%').attr('height', '180%');
      glow.append('feGaussianBlur').attr('stdDeviation', '2.1').attr('result', 'blur');
      const merge = glow.append('feMerge');
      merge.append('feMergeNode').attr('in', 'blur');
      merge.append('feMergeNode').attr('in', 'SourceGraphic');
    }

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);
    const x = d3.scaleLinear().domain([3, 27.5]).range([0, plotW]);
    const y = (i) => i * rowH + rowH / 2;

    // Subtle stage bands
    const stages = (ctx.data && ctx.data.stages) || [];
    stages.forEach((st, idx) => {
      const x0 = Math.max(3, Number(st.age_min) || 3);
      const x1 = Math.min(27.5, Number(st.age_max) || 27.5);
      if (x1 <= x0) return;
      g.append('rect')
        .attr('x', x(x0))
        .attr('y', -20)
        .attr('width', Math.max(1, x(x1) - x(x0)))
        .attr('height', chartData.length * rowH + 20)
        .attr('fill', idx % 2 === 0 ? (night ? 'rgba(56,189,248,0.04)' : 'rgba(13,148,136,0.04)') : (night ? 'rgba(167,139,250,0.03)' : 'rgba(37,99,235,0.025)'));
      g.append('text')
        .attr('x', (x(x0) + x(x1)) / 2)
        .attr('y', -26)
        .attr('text-anchor', 'middle')
        .attr('font-size', 9.5)
        .attr('font-weight', 700)
        .attr('font-family', 'JetBrains Mono, monospace')
        .attr('fill', muted)
        .text(st.id);
    });

    // Gridlines and X axis
    const ticks = [3, 6, 9, 12, 14, 16, 18, 20, 22, 24, 27];
    g.append('g')
      .selectAll('line')
      .data(ticks)
      .join('line')
      .attr('x1', (d) => x(d))
      .attr('x2', (d) => x(d))
      .attr('y1', 0)
      .attr('y2', chartData.length * rowH)
      .attr('stroke', hairline)
      .attr('stroke-dasharray', '2,3')
      .attr('opacity', 0.85);

    const xAxisBottom = d3.axisBottom(x).tickValues(ticks).tickFormat((d) => d >= 27 ? '27+' : `${d}`);
    g.append('g')
      .attr('transform', `translate(0,${chartData.length * rowH})`)
      .call(xAxisBottom)
      .call((s) => s.select('.domain').attr('stroke', hairline))
      .call((s) => s.selectAll('text').attr('fill', muted).attr('font-size', 10).attr('font-family', 'JetBrains Mono, monospace'));

    g.append('text')
      .attr('x', plotW / 2)
      .attr('y', chartData.length * rowH + 31)
      .attr('text-anchor', 'middle')
      .attr('font-size', 10.5)
      .attr('fill', muted)
      .text('Typical Learner Age (years) — Earlier is left (Ahead), Later is right (Behind)');

    // Rows
    const rowG = g.selectAll('.ka-cmp-row')
      .data(chartData)
      .join('g')
      .attr('class', 'ka-cmp-row')
      .style('cursor', 'pointer');

    rowG.append('rect')
      .attr('x', -margin.left + 4)
      .attr('y', (_, i) => i * rowH)
      .attr('width', width - 8)
      .attr('height', rowH)
      .attr('rx', 5)
      .attr('fill', 'transparent')
      .on('mouseenter', function (ev, d) {
        d3.select(this).attr('fill', surface).attr('opacity', night ? 0.52 : 0.72);
        if (d.isDomain) {
          tt.innerHTML = `
            <div><span style="color:${esc(d.color)}">●</span> <strong>${esc(d.label)}</strong> (${esc(d.sub)})</div>
            <div class="ka-cmp-tt-row">Global Median avg age: <strong>${d.mAge != null ? d.mAge.toFixed(1) + ' yr' : '—'}</strong></div>
            <div><span style="color:${esc(teal)}">●</span> ${esc(STATE.boardA)}: <strong>${d.aAge != null ? d.aAge.toFixed(1) + ' yr' : '—'}</strong> (${d.aCount} mapped)</div>
            <div><span style="color:${esc(indigo)}">●</span> ${esc(STATE.boardB)}: <strong>${d.bAge != null ? d.bAge.toFixed(1) + ' yr' : '—'}</strong> (${d.bCount} mapped)</div>
            <div style="opacity:.72;margin-top:.2rem;font-size:.7rem;">Click to drill into topics in this domain</div>
          `;
        } else {
          const title = ctx.term ? ctx.term(d.node) : d.node.title;
          const dc = domColor(ctx, d.node.domain);
          const aNote = d.aBoard && d.aBoard.note ? `<div style="opacity:.82;font-size:.72rem;">${esc(d.aBoard.note)}</div>` : '';
          const bNote = d.bBoard && d.bBoard.note ? `<div style="opacity:.82;font-size:.72rem;">${esc(d.bBoard.note)}</div>` : '';
          tt.innerHTML = `
            <div><span style="color:${esc(dc)}">●</span> <strong>${esc(title)}</strong></div>
            <div style="opacity:.82">${esc(ctx.stageLabel ? ctx.stageLabel(d.node.stage) : d.node.stage)} · ${esc(ctx.domainLabel ? ctx.domainLabel(d.node.domain) : d.node.domain)}</div>
            <div class="ka-cmp-tt-row">Global Median: <strong>${d.mAge != null ? d.mAge.toFixed(1) + ' yr' : '—'}</strong> · Depth ${d.mDepth != null ? d.mDepth.toFixed(1) : '—'}</div>
            <div class="ka-cmp-tt-row"><span style="color:${esc(teal)}">●</span> ${esc(STATE.boardA)}: <strong>${d.aAge != null ? d.aAge + ' yr' : (d.aStatus === 'omitted' ? 'Omitted' : '—')}</strong> ${d.aBoard && d.aBoard.grade ? '(' + esc(d.aBoard.grade) + ')' : ''} · Δ ${esc(fmtDelta(d.aDelta, 'y'))}${aNote}</div>
            <div class="ka-cmp-tt-row"><span style="color:${esc(indigo)}">●</span> ${esc(STATE.boardB)}: <strong>${d.bAge != null ? d.bAge + ' yr' : (d.bStatus === 'omitted' ? 'Omitted' : '—')}</strong> ${d.bBoard && d.bBoard.grade ? '(' + esc(d.bBoard.grade) + ')' : ''} · Δ ${esc(fmtDelta(d.bDelta, 'y'))}${bNote}</div>
            <div style="opacity:.72;margin-top:.25rem;font-size:.7rem;">Click to inspect node &amp; 5Q gate</div>
          `;
        }
        tt.style.display = 'block';
        positionTooltip(tt, ev);
      })
      .on('mousemove', (ev) => positionTooltip(tt, ev))
      .on('mouseleave', function () {
        d3.select(this).attr('fill', 'transparent');
        tt.style.display = 'none';
      })
      .on('click', (_, d) => {
        if (!d.isDomain && ctx.openNode) {
          tt.style.display = 'none';
          ctx.openNode(d.node.id);
        } else if (d.isDomain) {
          tt.style.display = 'none';
          STATE.domain = d.id;
          STATE.chartMode = 'nodes';
          renderView(STATE.lastContainer, ctx);
        }
      });

    // Domain jewel indicator dot left of label
    rowG.append('circle')
      .attr('cx', -margin.left + 12)
      .attr('cy', (_, i) => y(i))
      .attr('r', STATE.chartMode === 'domains' ? 5 : 3.2)
      .attr('fill', (d) => d.isDomain ? d.color : domColor(ctx, d.node.domain))
      .style('pointer-events', 'none');

    // Row label
    rowG.append('text')
      .attr('x', -10)
      .attr('y', (_, i) => y(i) + 3.5)
      .attr('text-anchor', 'end')
      .attr('font-size', isNarrow ? 9.5 : 10.6)
      .attr('font-weight', STATE.chartMode === 'domains' ? 600 : 400)
      .attr('fill', ink)
      .style('pointer-events', 'none')
      .text((d) => {
        const raw = d.isDomain ? d.label : d.node.title;
        const maxLen = isNarrow ? 17 : 29;
        return raw.length > maxLen ? raw.slice(0, maxLen - 1) + '…' : raw;
      });

    // Subtle full-span track (median + A + B)
    rowG.append('line')
      .filter((d) => [d.aAge, d.bAge, d.mAge].filter((v) => typeof v === 'number').length >= 2)
      .attr('x1', (d) => x(Math.min(...[d.aAge, d.bAge, d.mAge].filter((v) => typeof v === 'number'))))
      .attr('x2', (d) => x(Math.max(...[d.aAge, d.bAge, d.mAge].filter((v) => typeof v === 'number'))))
      .attr('y1', (_, i) => y(i))
      .attr('y2', (_, i) => y(i))
      .attr('stroke', muted)
      .attr('stroke-width', STATE.chartMode === 'domains' ? 4 : 2.2)
      .attr('stroke-linecap', 'round')
      .attr('opacity', 0.34)
      .style('pointer-events', 'none');

    // Gradient span between Board A and Board B
    rowG.append('line')
      .filter((d) => typeof d.aAge === 'number' && typeof d.bAge === 'number' && Math.abs(d.aAge - d.bAge) > 0.05)
      .attr('x1', (d) => x(Math.min(d.aAge, d.bAge)))
      .attr('x2', (d) => x(Math.max(d.aAge, d.bAge)))
      .attr('y1', (_, i) => y(i))
      .attr('y2', (_, i) => y(i))
      .attr('stroke', (d) => d.aAge <= d.bAge ? 'url(#ka-cmp-span-ab)' : 'url(#ka-cmp-span-ba)')
      .attr('stroke-width', STATE.chartMode === 'domains' ? 5.5 : 3.2)
      .attr('stroke-linecap', 'round')
      .attr('opacity', 0.95)
      .style('pointer-events', 'none');

    // Global Median translucent vertical tick + tiny diamond cap
    const medG = rowG.filter((d) => typeof d.mAge === 'number');
    medG.append('line')
      .attr('x1', (d) => x(d.mAge))
      .attr('x2', (d) => x(d.mAge))
      .attr('y1', (_, i) => y(i) - (STATE.chartMode === 'domains' ? 12 : 8.5))
      .attr('y2', (_, i) => y(i) + (STATE.chartMode === 'domains' ? 12 : 8.5))
      .attr('stroke', ink)
      .attr('stroke-width', 2.2)
      .attr('stroke-linecap', 'round')
      .attr('opacity', 0.85)
      .style('pointer-events', 'none');

    // Board A glowing endpoint (teal)
    rowG.append('circle')
      .filter((d) => typeof d.aAge === 'number')
      .attr('cx', (d) => x(d.aAge))
      .attr('cy', (d, i) => y(i) + (d.bAge != null && Math.abs(d.aAge - d.bAge) < 0.25 ? -3 : 0))
      .attr('r', STATE.chartMode === 'domains' ? 7 : 5)
      .attr('fill', teal)
      .attr('stroke', card)
      .attr('stroke-width', 1.5)
      .attr('filter', night ? 'url(#ka-cmp-glow)' : null)
      .style('pointer-events', 'none');

    // Board B glowing endpoint (indigo/blue)
    rowG.append('circle')
      .filter((d) => typeof d.bAge === 'number')
      .attr('cx', (d) => x(d.bAge))
      .attr('cy', (d, i) => y(i) + (d.aAge != null && Math.abs(d.aAge - d.bAge) < 0.25 ? 3 : 0))
      .attr('r', STATE.chartMode === 'domains' ? 7 : 5)
      .attr('fill', indigo)
      .attr('stroke', card)
      .attr('stroke-width', 1.5)
      .attr('filter', night ? 'url(#ka-cmp-glow)' : null)
      .style('pointer-events', 'none');

    if (STATE.chartMode === 'domains') {
      rowG.append('text')
        .filter((d) => typeof d.aAge === 'number' && typeof d.bAge === 'number')
        .attr('x', (d) => Math.min(plotW - 4, x(Math.max(d.aAge, d.bAge, d.mAge || 0)) + 11))
        .attr('y', (_, i) => y(i) + 3.5)
        .attr('font-size', 10)
        .attr('font-weight', 700)
        .attr('font-family', 'JetBrains Mono, monospace')
        .attr('fill', (d) => d.aAge < d.bAge ? teal : indigo)
        .style('pointer-events', 'none')
        .text((d) => {
          const diff = d.bAge - d.aAge;
          return `${diff > 0 ? '+' : ''}${diff.toFixed(1)}y`;
        });
    }
  }

  function buildRows(ctx) {
    const nodes = (ctx.data && ctx.data.nodes) || [];
    const q = STATE.search.trim().toLowerCase();
    return nodes.map((node) => {
      const aBoard = (node.boards && node.boards[STATE.boardA]) || null;
      const bBoard = (node.boards && node.boards[STATE.boardB]) || null;
      const aD = (node.board_deltas && node.board_deltas[STATE.boardA]) || null;
      const bD = (node.board_deltas && node.board_deltas[STATE.boardB]) || null;
      const aAge = aBoard && aBoard.status !== 'omitted' && typeof aBoard.age === 'number' ? aBoard.age : null;
      const bAge = bBoard && bBoard.status !== 'omitted' && typeof bBoard.age === 'number' ? bBoard.age : null;
      const mAge = typeof node.global_median_age === 'number' ? node.global_median_age : null;
      const mDepth = typeof node.global_median_depth === 'number' ? node.global_median_depth : null;
      const aStatus = (aD && aD.status_vs_median) || (!aBoard || aBoard.status === 'omitted' ? 'omitted' : 'no_benchmark');
      const bStatus = (bD && bD.status_vs_median) || (!bBoard || bBoard.status === 'omitted' ? 'omitted' : 'no_benchmark');
      const aDelta = aD && typeof aD.delta_years === 'number' ? aD.delta_years : (mAge != null && aAge != null ? +(mAge - aAge).toFixed(2) : null);
      const bDelta = bD && typeof bD.delta_years === 'number' ? bD.delta_years : (mAge != null && bAge != null ? +(mAge - bAge).toFixed(2) : null);
      return { node, aBoard, bBoard, aAge, bAge, mAge, mDepth, aStatus, bStatus, aDelta, bDelta };
    }).filter((r) => {
      if (STATE.domain !== 'all' && r.node.domain !== STATE.domain) return false;
      if (STATE.stage !== 'all' && r.node.stage !== STATE.stage) return false;
      if (STATE.status !== 'all' && r.aStatus !== STATE.status && r.bStatus !== STATE.status) return false;
      if (q) {
        const hay = [
          r.node.title, r.node.id, r.node.summary,
          ...Object.values(r.node.terms || {}),
          r.aBoard && r.aBoard.note, r.bBoard && r.bBoard.note,
        ].filter(Boolean).join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function sortRows(rows) {
    const dir = STATE.sortDir === 'asc' ? 1 : -1;
    const valOf = (r) => {
      switch (STATE.sortCol) {
        case 'title': return r.node.title.toLowerCase();
        case 'domain': return r.node.domain;
        case 'stage': return r.node.stage;
        case 'median_age': return r.mAge ?? 999;
        case 'a_age': return r.aAge ?? 999;
        case 'a_delta': return r.aDelta ?? -999;
        case 'b_age': return r.bAge ?? 999;
        case 'b_delta': return r.bDelta ?? -999;
        default: return r.mAge ?? 999;
      }
    };
    return [...rows].sort((x, y) => {
      const vx = valOf(x);
      const vy = valOf(y);
      if (vx < vy) return -1 * dir;
      if (vx > vy) return 1 * dir;
      return x.node.title.localeCompare(y.node.title);
    });
  }

  function renderView(container, ctx) {
    if (!container || !ctx || !ctx.data) return;
    STATE.lastContainer = container;
    STATE.lastCtx = ctx;
    injectStyles();

    const curricula = getCurricula(ctx);
    ensureValidBoards(curricula);

    const scA = getScorecard(ctx, STATE.boardA);
    const scB = getScorecard(ctx, STATE.boardB);
    const boardAObj = ctx.curriculaMap ? ctx.curriculaMap[STATE.boardA] : curricula.find((c) => c.id === STATE.boardA);
    const boardBObj = ctx.curriculaMap ? ctx.curriculaMap[STATE.boardB] : curricula.find((c) => c.id === STATE.boardB);
    const rows = sortRows(buildRows(ctx));
    const domains = (ctx.data && ctx.data.domains) || [];
    const stages = (ctx.data && ctx.data.stages) || [];

    const arrow = (col) => STATE.sortCol === col ? (STATE.sortDir === 'asc' ? ' ▲' : ' ▼') : '';

    const kpiCard = (boardObj, sc, id, isB) => {
      const extras = [];
      if (sc.partial) extras.push(`+${sc.partial} partial`);
      if (sc.estimated) extras.push(`+${sc.estimated} est.`);
      const coveredTitle = `${sc.covered ?? 0} covered${extras.length ? ', ' + extras.join(', ') : ''} (sum compared against Global Median when benchmarked)`;
      const coveredLbl = extras.length ? `Covered (${extras.join(', ')})` : 'Covered';
      return `
      <div class="ka-cmp-board-kpi${isB ? ' is-b' : ''}">
        <div class="ka-cmp-board-head">
          <div class="ka-cmp-board-name">
            <span class="ka-cmp-dot ${isB ? 'ka-cmp-dot-b' : 'ka-cmp-dot-a'}"></span>
            ${esc((boardObj && (boardObj.name || boardObj.short_name)) || id)}
          </div>
          <span class="badge">${esc(id)} · ${esc((boardObj && boardObj.region) || '')}</span>
        </div>
        <div class="ka-cmp-mini-kpis">
          <div class="ka-cmp-mini" title="${esc(coveredTitle)}"><div class="ka-cmp-mini-val">${esc(sc.covered ?? 0)}${extras.length ? ` <span style="font-size:0.7rem;font-weight:500;color:var(--ink-secondary,#C3CEE0);">(${esc(extras.map((x) => x.replace(' partial', 'p').replace(' est.', 'e')).join(' '))})</span>` : ''}</div><div class="ka-cmp-mini-lbl">${esc(coveredLbl)}</div></div>
          <div class="ka-cmp-mini"><div class="ka-cmp-mini-val">${esc(sc.omitted ?? 0)}</div><div class="ka-cmp-mini-lbl">Omitted</div></div>
          <div class="ka-cmp-mini is-ahead"><div class="ka-cmp-mini-val ka-cmp-pos">${esc(sc.ahead ?? 0)}</div><div class="ka-cmp-mini-lbl">Ahead</div></div>
          <div class="ka-cmp-mini is-at"><div class="ka-cmp-mini-val">${esc(sc.at_median ?? 0)}</div><div class="ka-cmp-mini-lbl">At Median</div></div>
          <div class="ka-cmp-mini is-behind"><div class="ka-cmp-mini-val ka-cmp-neg">${esc(sc.behind ?? 0)}</div><div class="ka-cmp-mini-lbl">Behind</div></div>
          <div class="ka-cmp-mini"><div class="ka-cmp-mini-val">${esc(fmtDelta(sc.avg_delta_years, 'y'))}</div><div class="ka-cmp-mini-lbl">Avg Δ Years</div></div>
          <div class="ka-cmp-mini"><div class="ka-cmp-mini-val">${esc(fmtDelta(sc.avg_depth_delta, ''))}</div><div class="ka-cmp-mini-lbl">Avg Δ Depth</div></div>
          <div class="ka-cmp-mini is-issue"><div class="ka-cmp-mini-val">${esc(sc.issue_count ?? 0)}</div><div class="ka-cmp-mini-lbl">Flagged Issues</div></div>
        </div>
      </div>
    `;
    };

    const tableRowsHtml = rows.length ? rows.map((r) => {
      const term = ctx.term ? ctx.term(r.node) : r.node.title;
      const aGrade = r.aBoard && r.aBoard.grade ? r.aBoard.grade : '—';
      const bGrade = r.bBoard && r.bBoard.grade ? r.bBoard.grade : '—';
      const dc = domColor(ctx, r.node.domain);
      return `
        <tr data-node-id="${esc(r.node.id)}">
          <td>
            <div class="ka-cmp-node-title">${esc(term)}</div>
            <div class="ka-cmp-node-sub"><span class="badge">${esc(r.node.stage)}</span> ${r.node.title !== term ? esc(r.node.title) : esc(r.node.id)}</div>
          </td>
          <td><span class="pill"><span class="ka-cmp-dom-dot" style="background:${esc(dc)}"></span>${esc(ctx.domainLabel ? ctx.domainLabel(r.node.domain) : r.node.domain)}</span></td>
          <td class="ka-cmp-mono">
            <div>${r.mAge != null ? r.mAge.toFixed(1) + ' yr' : '—'}</div>
            <div class="ka-cmp-node-sub">Depth ${r.mDepth != null ? r.mDepth.toFixed(1) : '—'}</div>
          </td>
          <td>
            <div><span class="ka-cmp-mono">${r.aAge != null ? r.aAge + ' yr' : '—'}</span> · <span class="badge ${statusClass(r.aStatus)}">${esc(statusText(r.aStatus))}</span></div>
            <div class="ka-cmp-node-sub">${esc(aGrade)} · Δ <span class="${r.aDelta > 0.5 ? 'ka-cmp-pos' : (r.aDelta < -0.5 ? 'ka-cmp-neg' : '')}">${esc(fmtDelta(r.aDelta, 'y'))}</span></div>
            ${renderPips(r.aBoard && r.aBoard.depth, false)}
          </td>
          <td>
            <div><span class="ka-cmp-mono">${r.bAge != null ? r.bAge + ' yr' : '—'}</span> · <span class="badge ${statusClass(r.bStatus)}">${esc(statusText(r.bStatus))}</span></div>
            <div class="ka-cmp-node-sub">${esc(bGrade)} · Δ <span class="${r.bDelta > 0.5 ? 'ka-cmp-pos' : (r.bDelta < -0.5 ? 'ka-cmp-neg' : '')}">${esc(fmtDelta(r.bDelta, 'y'))}</span></div>
            ${renderPips(r.bBoard && r.bBoard.depth, true)}
          </td>
          <td>
            <button type="button" class="btn" data-open-node="${esc(r.node.id)}">5Q / Details</button>
          </td>
        </tr>
      `;
    }).join('') : `<tr><td colspan="6" class="ka-cmp-empty">No topics match these filters. Try resetting your filters.</td></tr>`;

    container.innerHTML = `
      <div class="ka-cmp-root">
        <div class="editorial-header">
          <h2>${esc(ctx.t ? ctx.t('compare_title', 'Board vs Global Median Comparison') : 'Board vs Global Median Comparison')}</h2>
          <p>${esc(ctx.t ? ctx.t('compare_sub', 'Compare when and how deeply two education systems introduce every concept relative to the global benchmark median age (positive Δ means earlier / ahead).') : '')}</p>
        </div>

        <section class="folio-card">
          <div class="ka-cmp-selectors">
            <div class="ka-cmp-field">
              <label class="ka-cmp-label" for="ka-cmp-board-a"><span class="ka-cmp-dot ka-cmp-dot-a"></span> Board A (Primary)</label>
              <select id="ka-cmp-board-a" class="ka-cmp-select">${buildOptionsHtml(curricula, STATE.boardA)}</select>
            </div>
            <button type="button" class="btn ka-cmp-swap" id="ka-cmp-swap-btn" title="Swap Board A and Board B">⇄ Swap</button>
            <div class="ka-cmp-field">
              <label class="ka-cmp-label" for="ka-cmp-board-b"><span class="ka-cmp-dot ka-cmp-dot-b"></span> Board B (Benchmark)</label>
              <select id="ka-cmp-board-b" class="ka-cmp-select">${buildOptionsHtml(curricula, STATE.boardB)}</select>
            </div>
          </div>
          <div class="ka-cmp-presets">
            <span class="ka-cmp-node-sub" style="margin-right:0.25rem;">Quick pairs:</span>
            <button type="button" class="pill" data-pair="IN_MH,GL_SG">MH vs SG</button>
            <button type="button" class="pill" data-pair="IN_NCERT_CBSE,GL_IB">NCERT vs IB</button>
            <button type="button" class="pill" data-pair="IN_TN,GL_KR">TN vs KR</button>
            <button type="button" class="pill" data-pair="IN_AICTE_NPTEL,GL_MIT_OCW">AICTE vs MIT OCW</button>
            <button type="button" class="pill" data-pair="IN_KL,GL_JP">KL vs JP</button>
          </div>
        </section>

        <section class="ka-cmp-kpi-grid">
          ${kpiCard(boardAObj, scA, STATE.boardA, false)}
          ${kpiCard(boardBObj, scB, STATE.boardB, true)}
        </section>

        <section class="folio-card">
          <div class="ka-cmp-chart-head">
            <div>
              <h3 style="margin:0;">Age Horizon Dumbbell Chart</h3>
              <div class="ka-cmp-legend" style="margin-top:0.28rem;">
                <span><i class="ka-cmp-dot ka-cmp-dot-a"></i> ${esc(STATE.boardA)}</span>
                <span><i class="ka-cmp-dot ka-cmp-dot-b"></i> ${esc(STATE.boardB)}</span>
                <span><i class="ka-cmp-dot-m"></i> Global Median</span>
              </div>
            </div>
            <div style="display:flex;gap:0.4rem;flex-wrap:wrap;">
              <button type="button" class="btn${STATE.chartMode === 'nodes' ? ' btn-primary' : ''}" data-chart-mode="nodes">Topics View</button>
              <button type="button" class="btn${STATE.chartMode === 'domains' ? ' btn-primary' : ''}" data-chart-mode="domains">Domain Averages</button>
            </div>
          </div>
          <div class="ka-cmp-svg-wrap" id="ka-cmp-chart-wrap"></div>
          <div class="ka-cmp-chart-note">
            ${STATE.chartMode === 'nodes'
              ? `Showing up to 60 filtered topics with numeric age data (${rows.filter((r) => typeof r.mAge === 'number' || typeof r.aAge === 'number' || typeof r.bAge === 'number').length} matching). Hover for exact grades and notes; click any row to inspect &amp; take its 5Q gate.`
              : 'Showing mean introduction age per domain across the filtered topics. Click any domain row to zoom into its topics.'}
          </div>
        </section>

        <section class="folio-card">
          <div class="ka-cmp-chart-head">
            <h3 style="margin:0;">Stage × Domain Comparison Matrix <span class="badge">${rows.length} topics</span></h3>
            <button type="button" class="btn" id="ka-cmp-reset-filters">Reset Filters</button>
          </div>
          <div class="ka-cmp-filters">
            <select id="ka-cmp-filter-domain" class="ka-cmp-select" aria-label="Filter by domain">
              <option value="all"${STATE.domain === 'all' ? ' selected' : ''}>All Domains</option>
              ${domains.map((d) => `<option value="${esc(d.id)}"${STATE.domain === d.id ? ' selected' : ''}>${esc(ctx.domainLabel ? ctx.domainLabel(d.id) : d.label)}</option>`).join('')}
            </select>
            <select id="ka-cmp-filter-stage" class="ka-cmp-select" aria-label="Filter by stage">
              <option value="all"${STATE.stage === 'all' ? ' selected' : ''}>All Stages (S0–S9)</option>
              ${stages.map((s) => `<option value="${esc(s.id)}"${STATE.stage === s.id ? ' selected' : ''}>${esc(ctx.stageLabel ? ctx.stageLabel(s.id) : `${s.id} · ${s.label}`)}</option>`).join('')}
            </select>
            <select id="ka-cmp-filter-status" class="ka-cmp-select" aria-label="Filter by status vs median">
              <option value="all"${STATE.status === 'all' ? ' selected' : ''}>All Statuses</option>
              <option value="ahead"${STATE.status === 'ahead' ? ' selected' : ''}>Ahead of Median</option>
              <option value="at_median"${STATE.status === 'at_median' ? ' selected' : ''}>At Median (±0.5y)</option>
              <option value="behind"${STATE.status === 'behind' ? ' selected' : ''}>Behind Median</option>
              <option value="omitted"${STATE.status === 'omitted' ? ' selected' : ''}>Omitted</option>
            </select>
            <input id="ka-cmp-search" type="search" class="ka-cmp-input" placeholder="Search topic, term, note…" value="${esc(STATE.search)}" />
          </div>

          <div class="data-table-wrap">
            <table class="ka-cmp-table">
              <thead>
                <tr>
                  <th data-sort="title">Topic${arrow('title')}</th>
                  <th data-sort="domain">Domain${arrow('domain')}</th>
                  <th data-sort="median_age">Global Median${arrow('median_age')}</th>
                  <th data-sort="a_age">${esc(STATE.boardA)}${arrow('a_age')}</th>
                  <th data-sort="b_age">${esc(STATE.boardB)}${arrow('b_age')}</th>
                  <th>Inspect</th>
                </tr>
              </thead>
              <tbody>${tableRowsHtml}</tbody>
            </table>
          </div>
        </section>
      </div>
    `;

    container.querySelector('#ka-cmp-board-a').addEventListener('change', (e) => { STATE.boardA = e.target.value; renderView(container, ctx); });
    container.querySelector('#ka-cmp-board-b').addEventListener('change', (e) => { STATE.boardB = e.target.value; renderView(container, ctx); });
    container.querySelector('#ka-cmp-swap-btn').addEventListener('click', () => { const tmp = STATE.boardA; STATE.boardA = STATE.boardB; STATE.boardB = tmp; renderView(container, ctx); });
    container.querySelectorAll('[data-pair]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [a, b] = btn.getAttribute('data-pair').split(',');
        STATE.boardA = a; STATE.boardB = b;
        renderView(container, ctx);
      });
    });
    container.querySelectorAll('[data-chart-mode]').forEach((btn) => {
      btn.addEventListener('click', () => { STATE.chartMode = btn.getAttribute('data-chart-mode'); renderView(container, ctx); });
    });
    container.querySelector('#ka-cmp-filter-domain').addEventListener('change', (e) => { STATE.domain = e.target.value; renderView(container, ctx); });
    container.querySelector('#ka-cmp-filter-stage').addEventListener('change', (e) => { STATE.stage = e.target.value; renderView(container, ctx); });
    container.querySelector('#ka-cmp-filter-status').addEventListener('change', (e) => { STATE.status = e.target.value; renderView(container, ctx); });
    const searchEl = container.querySelector('#ka-cmp-search');
    searchEl.addEventListener('input', (e) => {
      STATE.search = e.target.value;
      const pos = searchEl.selectionStart;
      renderView(container, ctx);
      const next = container.querySelector('#ka-cmp-search');
      if (next) { next.focus(); try { next.setSelectionRange(pos, pos); } catch (_) {} }
    });
    container.querySelector('#ka-cmp-reset-filters').addEventListener('click', () => {
      STATE.domain = 'all'; STATE.stage = 'all'; STATE.status = 'all'; STATE.search = '';
      renderView(container, ctx);
    });
    container.querySelectorAll('th[data-sort]').forEach((th) => {
      th.addEventListener('click', () => {
        const col = th.getAttribute('data-sort');
        if (STATE.sortCol === col) STATE.sortDir = STATE.sortDir === 'asc' ? 'desc' : 'asc';
        else { STATE.sortCol = col; STATE.sortDir = 'asc'; }
        renderView(container, ctx);
      });
    });
    container.querySelectorAll('tbody tr[data-node-id]').forEach((tr) => {
      tr.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        const id = tr.getAttribute('data-node-id');
        if (ctx.openNode && id) ctx.openNode(id);
      });
    });
    container.querySelectorAll('[data-open-node]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.getAttribute('data-open-node');
        if (ctx.openNode && id) ctx.openNode(id);
      });
    });

    drawChart(container.querySelector('#ka-cmp-chart-wrap'), ctx, rows);
  }

  window.KA_TABS.compare = {
    render(container, ctx, opts) {
      if (opts && opts.boardA) STATE.boardA = opts.boardA;
      if (opts && opts.boardB) STATE.boardB = opts.boardB;
      if (opts && opts.domain) STATE.domain = opts.domain;
      if (opts && opts.stage) STATE.stage = opts.stage;

      if (!STATE.bound && ctx) {
        STATE.bound = true;
        const rerender = () => {
          requestAnimationFrame(() => {
            if (STATE.lastContainer && STATE.lastContainer.isConnected && STATE.lastContainer.offsetParent !== null) {
              renderView(STATE.lastContainer, STATE.lastCtx || ctx);
            }
          });
        };
        if (typeof ctx.onLangChange === 'function') ctx.onLangChange(rerender);
        if (typeof ctx.onThemeChange === 'function') ctx.onThemeChange(rerender);
      }

      renderView(container, ctx);
    },
  };
})();
