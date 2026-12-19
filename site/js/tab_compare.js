/* KnowledgeAtlas (VidyaVishwa) — Tab 2: Board vs Global Median Comparison */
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
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .ka-cmp-root { display: flex; flex-direction: column; gap: 1rem; max-width: 100%; box-sizing: border-box; }
      .ka-cmp-root *, .ka-cmp-root *::before, .ka-cmp-root *::after { box-sizing: border-box; }
      .ka-cmp-selectors { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); gap: 0.75rem; align-items: end; }
      .ka-cmp-field { display: flex; flex-direction: column; gap: 0.35rem; min-width: 0; }
      .ka-cmp-label { font-size: 0.75rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: var(--ink-secondary, #4C5760); display: inline-flex; align-items: center; gap: 0.4rem; }
      .ka-cmp-dot { width: 10px; height: 10px; border-radius: 999px; display: inline-block; flex-shrink: 0; }
      .ka-cmp-dot-a { background: var(--teal, #1A6B6D); }
      .ka-cmp-dot-b { background: var(--indigo, #445B7E); }
      .ka-cmp-dot-m { width: 3px; height: 12px; border-radius: 1px; background: var(--ink-primary, #1F272D); display: inline-block; }
      .ka-cmp-select, .ka-cmp-input {
        width: 100%; min-width: 0; padding: 0.52rem 0.7rem;
        border: 1px solid var(--border-strong, #B8B2A4); border-radius: 8px;
        background: var(--bg-surface-alt, #EBE7DE); color: var(--ink-primary, #1F272D);
        font: inherit; font-size: 0.9rem;
      }
      .ka-cmp-swap { align-self: end; min-height: 38px; padding: 0 0.75rem; white-space: nowrap; }
      .ka-cmp-presets { display: flex; flex-wrap: wrap; gap: 0.4rem; margin-top: 0.65rem; align-items: center; }
      .ka-cmp-kpi-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.85rem; }
      .ka-cmp-board-kpi { border-top: 3px solid var(--teal, #1A6B6D); padding: 0.85rem; border-radius: 10px; background: var(--bg-surface, #F2EFE8); border-right: 1px solid var(--border-hairline, #D3CEC2); border-bottom: 1px solid var(--border-hairline, #D3CEC2); border-left: 1px solid var(--border-hairline, #D3CEC2); }
      .ka-cmp-board-kpi.is-b { border-top-color: var(--indigo, #445B7E); }
      .ka-cmp-board-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: 0.4rem; margin-bottom: 0.6rem; }
      .ka-cmp-board-name { font-family: var(--font-serif, 'Newsreader', Georgia, serif); font-size: 1.05rem; font-weight: 700; color: var(--ink-primary, #1F272D); }
      .ka-cmp-mini-kpis { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0.45rem; }
      .ka-cmp-mini { background: var(--bg-surface-alt, #EBE7DE); border: 1px solid var(--border-hairline, #D3CEC2); border-radius: 7px; padding: 0.45rem 0.5rem; min-width: 0; }
      .ka-cmp-mini-val { font-family: var(--font-mono, 'JetBrains Mono', monospace); font-size: 0.98rem; font-weight: 700; color: var(--ink-primary, #1F272D); line-height: 1.2; }
      .ka-cmp-mini-lbl { font-size: 0.68rem; color: var(--ink-secondary, #4C5760); margin-top: 0.15rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .ka-cmp-chart-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 0.6rem; margin-bottom: 0.6rem; }
      .ka-cmp-legend { display: flex; flex-wrap: wrap; gap: 0.8rem; font-size: 0.8rem; color: var(--ink-secondary, #4C5760); align-items: center; }
      .ka-cmp-legend span { display: inline-flex; align-items: center; gap: 0.35rem; }
      .ka-cmp-svg-wrap { width: 100%; overflow-x: auto; -webkit-overflow-scrolling: touch; }
      .ka-cmp-svg-wrap svg { display: block; width: 100%; height: auto; }
      .ka-cmp-chart-note { font-size: 0.78rem; color: var(--ink-muted, #6C767E); margin-top: 0.45rem; }
      .ka-cmp-filters { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0.55rem; margin-bottom: 0.75rem; }
      .ka-cmp-table { width: 100%; border-collapse: collapse; font-size: 0.84rem; min-width: 720px; }
      .ka-cmp-table th {
        text-align: left; padding: 0.55rem 0.6rem; border-bottom: 2px solid var(--border-strong, #B8B2A4);
        font-size: 0.73rem; text-transform: uppercase; letter-spacing: 0.05em; color: var(--ink-secondary, #4C5760);
        cursor: pointer; user-select: none; white-space: nowrap; background: var(--bg-surface-alt, #EBE7DE);
      }
      .ka-cmp-table th:hover { color: var(--ink-primary, #1F272D); }
      .ka-cmp-table td { padding: 0.55rem 0.6rem; border-bottom: 1px solid var(--border-hairline, #D3CEC2); vertical-align: top; color: var(--ink-primary, #1F272D); }
      .ka-cmp-table tbody tr { cursor: pointer; transition: background 120ms ease; }
      .ka-cmp-table tbody tr:hover { background: var(--bg-surface-alt, #EBE7DE); }
      .ka-cmp-node-title { font-weight: 600; color: var(--ink-primary, #1F272D); line-height: 1.25; }
      .ka-cmp-node-sub { font-size: 0.75rem; color: var(--ink-muted, #6C767E); margin-top: 0.15rem; }
      .ka-cmp-mono { font-family: var(--font-mono, 'JetBrains Mono', monospace); font-size: 0.8rem; }
      .ka-cmp-pips { display: inline-flex; gap: 3px; align-items: center; margin-top: 0.2rem; }
      .ka-cmp-pip { width: 7px; height: 7px; border-radius: 2px; border: 1px solid var(--border-strong, #B8B2A4); background: transparent; }
      .ka-cmp-pip.is-on { background: var(--teal, #1A6B6D); border-color: var(--teal, #1A6B6D); }
      .ka-cmp-pip.is-on-b { background: var(--indigo, #445B7E); border-color: var(--indigo, #445B7E); }
      .ka-cmp-tooltip {
        position: fixed; z-index: 1200; pointer-events: none; max-width: 310px;
        background: var(--tooltip-bg, rgba(34, 42, 48, 0.96)); color: var(--tooltip-ink, #F2EFE8);
        border: 1px solid rgba(255,255,255,0.12); border-radius: 10px;
        padding: 0.65rem 0.75rem; font-size: 0.78rem; line-height: 1.38;
        box-shadow: 0 12px 28px rgba(0,0,0,0.32); display: none;
      }
      .ka-cmp-tooltip strong { color: #FFFFFF; }
      .ka-cmp-tt-row { margin-top: 0.28rem; padding-top: 0.25rem; border-top: 1px solid rgba(255,255,255,0.1); }
      .ka-cmp-empty { text-align: center; padding: 1.6rem 1rem; color: var(--ink-secondary, #4C5760); font-size: 0.9rem; }
      .ka-cmp-pos { color: var(--teal, #1A6B6D); font-weight: 700; }
      .ka-cmp-neg { color: var(--terracotta, #C0553A); font-weight: 700; }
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
    document.head.appendChild(style);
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
    // Fallback compute from nodes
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

  function cssVar(name, fallback) {
    try {
      const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
      return v || fallback;
    } catch (_) {
      return fallback;
    }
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

    const isNarrow = window.innerWidth < 680;
    const teal = cssVar('--teal', '#1A6B6D');
    const indigo = cssVar('--indigo', '#445B7E');
    const ink = cssVar('--ink-primary', '#1F272D');
    const muted = cssVar('--ink-secondary', '#4C5760');
    const hairline = cssVar('--border-hairline', '#D3CEC2');
    const surface = cssVar('--bg-surface-alt', '#EBE7DE');
    const card = cssVar('--bg-surface', '#F2EFE8');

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
          color: dom.color || teal,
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
      if (chartData.length > 60) {
        chartData = chartData.slice(0, 60);
      }
    }

    if (!chartData.length) {
      wrapEl.innerHTML = '<div class="ka-cmp-empty">No numeric age data matches the current filters. Try switching filters or boards.</div>';
      return;
    }

    const rowH = STATE.chartMode === 'domains' ? 42 : 24;
    const margin = { top: 44, right: 26, bottom: 34, left: isNarrow ? 132 : 228 };
    const width = isNarrow ? 540 : 940;
    const plotW = width - margin.left - margin.right;
    const height = margin.top + margin.bottom + chartData.length * rowH;

    const svg = d3.select(wrapEl)
      .append('svg')
      .attr('viewBox', `0 0 ${width} ${height}`)
      .attr('role', 'img')
      .attr('aria-label', `Age dumbbell chart comparing ${boardAName}, ${boardBName}, and Global Median`);

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);
    const x = d3.scaleLinear().domain([3, 27.5]).range([0, plotW]);
    const y = (i) => i * rowH + rowH / 2;

    // Subtle stage bands behind the chart
    const stages = (ctx.data && ctx.data.stages) || [];
    stages.forEach((st, idx) => {
      const x0 = Math.max(3, Number(st.age_min) || 3);
      const x1 = Math.min(27.5, Number(st.age_max) || 27.5);
      if (x1 <= x0) return;
      g.append('rect')
        .attr('x', x(x0))
        .attr('y', -18)
        .attr('width', Math.max(1, x(x1) - x(x0)))
        .attr('height', chartData.length * rowH + 18)
        .attr('fill', idx % 2 === 0 ? surface : card)
        .attr('opacity', 0.55);
      g.append('text')
        .attr('x', (x(x0) + x(x1)) / 2)
        .attr('y', -24)
        .attr('text-anchor', 'middle')
        .attr('font-size', 9.5)
        .attr('font-family', 'JetBrains Mono, monospace')
        .attr('fill', muted)
        .text(st.id);
    });

    // Gridlines and X axes (top + bottom)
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
      .attr('opacity', 0.8);

    const xAxisBottom = d3.axisBottom(x).tickValues(ticks).tickFormat((d) => d >= 27 ? '27+' : `${d}`);
    g.append('g')
      .attr('transform', `translate(0,${chartData.length * rowH})`)
      .call(xAxisBottom)
      .call((s) => s.select('.domain').attr('stroke', hairline))
      .call((s) => s.selectAll('text').attr('fill', muted).attr('font-size', 10).attr('font-family', 'JetBrains Mono, monospace'));

    g.append('text')
      .attr('x', plotW / 2)
      .attr('y', chartData.length * rowH + 28)
      .attr('text-anchor', 'middle')
      .attr('font-size', 10.5)
      .attr('fill', muted)
      .text('Typical Learner Age (years) — Earlier is left (Ahead), Later is right (Behind)');

    // Row guides and dumbbells
    const rowG = g.selectAll('.ka-cmp-row')
      .data(chartData)
      .join('g')
      .attr('class', 'ka-cmp-row')
      .style('cursor', (d) => d.isDomain ? 'default' : 'pointer');

    rowG.append('rect')
      .attr('x', -margin.left + 4)
      .attr('y', (_, i) => i * rowH)
      .attr('width', width - 8)
      .attr('height', rowH)
      .attr('fill', 'transparent')
      .on('mouseenter', function (ev, d) {
        d3.select(this).attr('fill', surface).attr('opacity', 0.72);
        if (d.isDomain) {
          tt.innerHTML = `
            <div><strong>${esc(d.label)}</strong> (${esc(d.sub)})</div>
            <div class="ka-cmp-tt-row">Global Median avg age: <strong>${d.mAge != null ? d.mAge.toFixed(1) + ' yr' : '—'}</strong></div>
            <div>Board A (${esc(STATE.boardA)}): <strong>${d.aAge != null ? d.aAge.toFixed(1) + ' yr' : '—'}</strong> (${d.aCount} mapped)</div>
            <div>Board B (${esc(STATE.boardB)}): <strong>${d.bAge != null ? d.bAge.toFixed(1) + ' yr' : '—'}</strong> (${d.bCount} mapped)</div>
          `;
        } else {
          const title = ctx.term ? ctx.term(d.node) : d.node.title;
          const aNote = d.aBoard && d.aBoard.note ? `<div style="opacity:.82;font-size:.72rem;">${esc(d.aBoard.note)}</div>` : '';
          const bNote = d.bBoard && d.bBoard.note ? `<div style="opacity:.82;font-size:.72rem;">${esc(d.bBoard.note)}</div>` : '';
          tt.innerHTML = `
            <div><strong>${esc(title)}</strong></div>
            <div style="opacity:.8">${esc(ctx.stageLabel ? ctx.stageLabel(d.node.stage) : d.node.stage)} · ${esc(ctx.domainLabel ? ctx.domainLabel(d.node.domain) : d.node.domain)}</div>
            <div class="ka-cmp-tt-row">Global Median: <strong>${d.mAge != null ? d.mAge.toFixed(1) + ' yr' : '—'}</strong> · Depth ${d.mDepth != null ? d.mDepth.toFixed(1) : '—'}</div>
            <div class="ka-cmp-tt-row"><span style="color:#6ED0D2">●</span> ${esc(STATE.boardA)}: <strong>${d.aAge != null ? d.aAge + ' yr' : (d.aStatus === 'omitted' ? 'Omitted' : '—')}</strong> ${d.aBoard && d.aBoard.grade ? '(' + esc(d.aBoard.grade) + ')' : ''} · Δ ${esc(fmtDelta(d.aDelta, 'y'))}${aNote}</div>
            <div class="ka-cmp-tt-row"><span style="color:#9EB8E0">●</span> ${esc(STATE.boardB)}: <strong>${d.bAge != null ? d.bAge + ' yr' : (d.bStatus === 'omitted' ? 'Omitted' : '—')}</strong> ${d.bBoard && d.bBoard.grade ? '(' + esc(d.bBoard.grade) + ')' : ''} · Δ ${esc(fmtDelta(d.bDelta, 'y'))}${bNote}</div>
            <div style="opacity:.72;margin-top:.25rem;font-size:.7rem;">Click to inspect node & 5Q gate</div>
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
          STATE.domain = d.id;
          STATE.chartMode = 'nodes';
          renderView(STATE.lastContainer, ctx);
        }
      });

    // Row label
    rowG.append('text')
      .attr('x', -10)
      .attr('y', (_, i) => y(i) + 3.5)
      .attr('text-anchor', 'end')
      .attr('font-size', isNarrow ? 9.5 : 10.5)
      .attr('fill', ink)
      .style('pointer-events', 'none')
      .text((d) => {
        const raw = d.isDomain ? d.label : d.node.title;
        const maxLen = isNarrow ? 19 : 31;
        return raw.length > maxLen ? raw.slice(0, maxLen - 1) + '…' : raw;
      });

    // Connecting span line
    rowG.append('line')
      .filter((d) => {
        const vals = [d.aAge, d.bAge, d.mAge].filter((v) => typeof v === 'number');
        return vals.length >= 2;
      })
      .attr('x1', (d) => x(Math.min(...[d.aAge, d.bAge, d.mAge].filter((v) => typeof v === 'number'))))
      .attr('x2', (d) => x(Math.max(...[d.aAge, d.bAge, d.mAge].filter((v) => typeof v === 'number'))))
      .attr('y1', (_, i) => y(i))
      .attr('y2', (_, i) => y(i))
      .attr('stroke', muted)
      .attr('stroke-width', STATE.chartMode === 'domains' ? 3.5 : 2)
      .attr('opacity', 0.5)
      .style('pointer-events', 'none');

    // Span between A and B highlighted
    rowG.append('line')
      .filter((d) => typeof d.aAge === 'number' && typeof d.bAge === 'number')
      .attr('x1', (d) => x(d.aAge))
      .attr('x2', (d) => x(d.bAge))
      .attr('y1', (_, i) => y(i))
      .attr('y2', (_, i) => y(i))
      .attr('stroke', (d) => d.aAge < d.bAge ? teal : indigo)
      .attr('stroke-width', STATE.chartMode === 'domains' ? 4.5 : 2.6)
      .attr('opacity', 0.85)
      .style('pointer-events', 'none');

    // Global Median vertical tick
    rowG.append('line')
      .filter((d) => typeof d.mAge === 'number')
      .attr('x1', (d) => x(d.mAge))
      .attr('x2', (d) => x(d.mAge))
      .attr('y1', (_, i) => y(i) - (STATE.chartMode === 'domains' ? 11 : 8))
      .attr('y2', (_, i) => y(i) + (STATE.chartMode === 'domains' ? 11 : 8))
      .attr('stroke', ink)
      .attr('stroke-width', 2.4)
      .style('pointer-events', 'none');

    // Board A dot (teal)
    rowG.append('circle')
      .filter((d) => typeof d.aAge === 'number')
      .attr('cx', (d) => x(d.aAge))
      .attr('cy', (d, i) => y(i) + (d.bAge != null && Math.abs(d.aAge - d.bAge) < 0.25 ? -3 : 0))
      .attr('r', STATE.chartMode === 'domains' ? 6.5 : 4.8)
      .attr('fill', teal)
      .attr('stroke', card)
      .attr('stroke-width', 1.4)
      .style('pointer-events', 'none');

    // Board B dot (indigo)
    rowG.append('circle')
      .filter((d) => typeof d.bAge === 'number')
      .attr('cx', (d) => x(d.bAge))
      .attr('cy', (d, i) => y(i) + (d.aAge != null && Math.abs(d.aAge - d.bAge) < 0.25 ? 3 : 0))
      .attr('r', STATE.chartMode === 'domains' ? 6.5 : 4.8)
      .attr('fill', indigo)
      .attr('stroke', card)
      .attr('stroke-width', 1.4)
      .style('pointer-events', 'none');

    // Compact delta tag for domain mode
    if (STATE.chartMode === 'domains') {
      rowG.append('text')
        .filter((d) => typeof d.aAge === 'number' && typeof d.bAge === 'number')
        .attr('x', (d) => Math.min(plotW - 4, x(Math.max(d.aAge, d.bAge, d.mAge || 0)) + 10))
        .attr('y', (_, i) => y(i) + 3.5)
        .attr('font-size', 9.5)
        .attr('font-family', 'JetBrains Mono, monospace')
        .attr('fill', muted)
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
          r.node.title,
          r.node.id,
          r.node.summary,
          ...Object.values(r.node.terms || {}),
          r.aBoard && r.aBoard.note,
          r.bBoard && r.bBoard.note,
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
          <div class="ka-cmp-mini" title="${esc(coveredTitle)}"><div class="ka-cmp-mini-val">${esc(sc.covered ?? 0)}${extras.length ? ` <span style="font-size:0.7rem;font-weight:500;color:var(--ink-secondary,#4C5760);">(${esc(extras.map((x) => x.replace(' partial', 'p').replace(' est.', 'e')).join(' '))})</span>` : ''}</div><div class="ka-cmp-mini-lbl">${esc(coveredLbl)}</div></div>
          <div class="ka-cmp-mini"><div class="ka-cmp-mini-val">${esc(sc.omitted ?? 0)}</div><div class="ka-cmp-mini-lbl">Omitted</div></div>
          <div class="ka-cmp-mini"><div class="ka-cmp-mini-val ka-cmp-pos">${esc(sc.ahead ?? 0)}</div><div class="ka-cmp-mini-lbl">Ahead</div></div>
          <div class="ka-cmp-mini"><div class="ka-cmp-mini-val">${esc(sc.at_median ?? 0)}</div><div class="ka-cmp-mini-lbl">At Median</div></div>
          <div class="ka-cmp-mini"><div class="ka-cmp-mini-val ka-cmp-neg">${esc(sc.behind ?? 0)}</div><div class="ka-cmp-mini-lbl">Behind</div></div>
          <div class="ka-cmp-mini"><div class="ka-cmp-mini-val">${esc(fmtDelta(sc.avg_delta_years, 'y'))}</div><div class="ka-cmp-mini-lbl">Avg Δ Years</div></div>
          <div class="ka-cmp-mini"><div class="ka-cmp-mini-val">${esc(fmtDelta(sc.avg_depth_delta, ''))}</div><div class="ka-cmp-mini-lbl">Avg Δ Depth</div></div>
          <div class="ka-cmp-mini"><div class="ka-cmp-mini-val">${esc(sc.issue_count ?? 0)}</div><div class="ka-cmp-mini-lbl">Flagged Issues</div></div>
        </div>
      </div>
    `;
    };

    const tableRowsHtml = rows.length ? rows.map((r) => {
      const term = ctx.term ? ctx.term(r.node) : r.node.title;
      const aGrade = r.aBoard && r.aBoard.grade ? r.aBoard.grade : '—';
      const bGrade = r.bBoard && r.bBoard.grade ? r.bBoard.grade : '—';
      return `
        <tr data-node-id="${esc(r.node.id)}">
          <td>
            <div class="ka-cmp-node-title">${esc(term)}</div>
            <div class="ka-cmp-node-sub"><span class="badge">${esc(r.node.stage)}</span> ${r.node.title !== term ? esc(r.node.title) : esc(r.node.id)}</div>
          </td>
          <td><span class="pill">${esc(ctx.domainLabel ? ctx.domainLabel(r.node.domain) : r.node.domain)}</span></td>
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
              <div class="ka-cmp-legend" style="margin-top:0.25rem;">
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
              ? `Showing up to 60 filtered topics with numeric age data (${rows.filter((r) => typeof r.mAge === 'number' || typeof r.aAge === 'number' || typeof r.bAge === 'number').length} matching). Hover for exact grades and notes; click any row to inspect & take its 5Q gate.`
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

    // Bind interactive controls
    container.querySelector('#ka-cmp-board-a').addEventListener('change', (e) => {
      STATE.boardA = e.target.value;
      renderView(container, ctx);
    });
    container.querySelector('#ka-cmp-board-b').addEventListener('change', (e) => {
      STATE.boardB = e.target.value;
      renderView(container, ctx);
    });
    container.querySelector('#ka-cmp-swap-btn').addEventListener('click', () => {
      const tmp = STATE.boardA;
      STATE.boardA = STATE.boardB;
      STATE.boardB = tmp;
      renderView(container, ctx);
    });
    container.querySelectorAll('[data-pair]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [a, b] = btn.getAttribute('data-pair').split(',');
        STATE.boardA = a;
        STATE.boardB = b;
        renderView(container, ctx);
      });
    });
    container.querySelectorAll('[data-chart-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        STATE.chartMode = btn.getAttribute('data-chart-mode');
        renderView(container, ctx);
      });
    });
    container.querySelector('#ka-cmp-filter-domain').addEventListener('change', (e) => {
      STATE.domain = e.target.value;
      renderView(container, ctx);
    });
    container.querySelector('#ka-cmp-filter-stage').addEventListener('change', (e) => {
      STATE.stage = e.target.value;
      renderView(container, ctx);
    });
    container.querySelector('#ka-cmp-filter-status').addEventListener('change', (e) => {
      STATE.status = e.target.value;
      renderView(container, ctx);
    });
    const searchEl = container.querySelector('#ka-cmp-search');
    searchEl.addEventListener('input', (e) => {
      STATE.search = e.target.value;
      const pos = searchEl.selectionStart;
      renderView(container, ctx);
      const next = container.querySelector('#ka-cmp-search');
      if (next) {
        next.focus();
        try { next.setSelectionRange(pos, pos); } catch (_) {}
      }
    });
    container.querySelector('#ka-cmp-reset-filters').addEventListener('click', () => {
      STATE.domain = 'all';
      STATE.stage = 'all';
      STATE.status = 'all';
      STATE.search = '';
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
          if (STATE.lastContainer && STATE.lastContainer.isConnected && STATE.lastContainer.offsetParent !== null) {
            renderView(STATE.lastContainer, STATE.lastCtx || ctx);
          }
        };
        if (typeof ctx.onLangChange === 'function') ctx.onLangChange(rerender);
        if (typeof ctx.onThemeChange === 'function') ctx.onThemeChange(rerender);
      }

      renderView(container, ctx);
    },
  };
})();
