/* KnowledgeAtlas (VidyaVishwa) — Tab 4: Fault Lines, Missing Topics & Transparency Audit (v2.0) */
window.KA_TABS = window.KA_TABS || {};

(function () {
  'use strict';

  const ISSUE_TYPES = [
    'SYLLABUS_CLIFF',
    'ROTE_OVER_CONCEPT',
    'OMITTED_ESSENTIAL',
    'OUTDATED_CONTENT',
    'OPAQUE_OR_PROPRIETARY',
    'LAB_PRACTICAL_GAP',
  ];

  const ESSAY_ACCENTS = [
    'var(--terracotta, #FB7185)',
    'var(--violet, #A78BFA)',
    'var(--indigo, #60A5FA)',
    'var(--ochre, #F59E0B)',
    'var(--teal, #14B8A6)',
  ];

  const STYLE_ID = 'ka-tab-audit-styles';

  const STATE = {
    issueType: 'all',
    severity: 'all',
    domain: 'all',
    board: 'all',
    search: '',
    sortCol: 'issue_count',
    sortDir: 'desc',
    bound: false,
    lastContainer: null,
    lastCtx: null,
  };

  function esc(val) {
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeUrl(url) {
    if (!url) return '';
    const s = String(url).trim();
    return /^https?:\/\//i.test(s) ? s : '';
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

  function injectStyles() {
    let style = document.getElementById(STYLE_ID);
    if (!style) {
      style = document.createElement('style');
      style.id = STYLE_ID;
      document.head.appendChild(style);
    }
    style.textContent = `
      .ka-aud-root { display: flex; flex-direction: column; gap: 1.05rem; max-width: 100%; box-sizing: border-box; }
      .ka-aud-root *, .ka-aud-root *::before, .ka-aud-root *::after { box-sizing: border-box; }
      .ka-aud-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 0.6rem; margin-bottom: 0.65rem; }
      .ka-aud-svg-wrap { width: 100%; overflow-x: auto; -webkit-overflow-scrolling: touch; }
      .ka-aud-svg-wrap svg { display: block; width: 100%; height: auto; }
      .ka-aud-legend { display: flex; flex-wrap: wrap; gap: 0.9rem; font-size: 0.8rem; color: var(--ink-secondary, #C3CEE0); align-items: center; margin-top: 0.35rem; }
      .ka-aud-swatch { width: 11px; height: 11px; border-radius: 3px; display: inline-block; margin-right: 0.32rem; vertical-align: middle; }
      .ka-aud-dom-dot { width: 7px; height: 7px; border-radius: 999px; display: inline-block; margin-right: 0.3rem; vertical-align: middle; flex-shrink: 0; }
      .ka-aud-essays { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.9rem; }
      .ka-aud-essay {
        --es-accent: var(--terracotta, #FB7185);
        border-left: 4px solid var(--es-accent) !important;
        transition: transform 150ms ease, box-shadow 150ms ease;
      }
      .ka-aud-essay:hover { transform: translateY(-2px); box-shadow: 0 12px 28px rgba(0,0,0,0.22); }
      .ka-aud-essay-kicker { font-family: var(--font-mono, 'JetBrains Mono', monospace); font-size: 0.71rem; letter-spacing: 0.08em; text-transform: uppercase; color: var(--es-accent); font-weight: 700; margin-bottom: 0.28rem; }
      .ka-aud-essay-title { font-family: var(--font-serif, 'Newsreader', Georgia, serif); font-size: 1.18rem; font-weight: 700; color: var(--ink-primary, #F4F7FB); margin: 0 0 0.45rem; line-height: 1.25; }
      .ka-aud-essay-list { margin: 0.55rem 0; padding-left: 1.18rem; font-size: 0.84rem; color: var(--ink-secondary, #C3CEE0); line-height: 1.48; }
      .ka-aud-essay-list li { margin-bottom: 0.26rem; }
      .ka-aud-pills { display: flex; flex-wrap: wrap; gap: 0.38rem; margin-top: 0.55rem; }
      .ka-aud-filters { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 0.55rem; margin-bottom: 0.78rem; }
      .ka-aud-select, .ka-aud-input {
        width: 100%; min-width: 0; padding: 0.52rem 0.68rem;
        border: 1px solid var(--border-strong, #3E4D60); border-radius: 9px;
        background: var(--bg-surface-alt, #162036); color: var(--ink-primary, #F4F7FB);
        font: inherit; font-size: 0.88rem;
      }
      .ka-aud-select:focus, .ka-aud-input:focus { outline: none; border-color: var(--teal, #14B8A6); box-shadow: 0 0 0 2px var(--teal-soft, rgba(20,184,166,0.22)); }
      .ka-aud-table { width: 100%; border-collapse: collapse; font-size: 0.83rem; min-width: 780px; }
      .ka-aud-table th {
        text-align: left; padding: 0.6rem 0.65rem; border-bottom: 2px solid var(--border-strong, #3E4D60);
        font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.06em; color: var(--ink-secondary, #C3CEE0);
        background: var(--bg-surface-alt, #162036); white-space: nowrap; user-select: none;
      }
      .ka-aud-table th[data-sort] { cursor: pointer; }
      .ka-aud-table th[data-sort]:hover { color: var(--ink-primary, #F4F7FB); }
      .ka-aud-table td { padding: 0.58rem 0.65rem; border-bottom: 1px solid var(--border-hairline, rgba(148,163,184,0.16)); vertical-align: top; color: var(--ink-primary, #F4F7FB); }
      .ka-aud-table tbody tr:hover { background: var(--bg-surface-alt, rgba(30,41,59,0.52)); }
      .ka-aud-mono { font-family: var(--font-mono, 'JetBrains Mono', monospace); font-size: 0.79rem; }
      .ka-aud-sub { font-size: 0.74rem; color: var(--ink-muted, #94A3B8); margin-top: 0.16rem; }
      .ka-aud-link { color: var(--teal, #14B8A6); text-decoration: none; font-weight: 600; word-break: break-all; }
      .ka-aud-link:hover { text-decoration: underline; }
      .ka-aud-tooltip {
        position: fixed; z-index: 1200; pointer-events: none; max-width: 285px;
        background: var(--tooltip-bg, rgba(10, 16, 32, 0.96)); color: var(--tooltip-ink, #F4F7FB);
        border: 1px solid rgba(148,163,184,0.28); border-radius: 11px;
        padding: 0.65rem 0.78rem; font-size: 0.78rem; line-height: 1.4;
        backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
        box-shadow: 0 14px 32px rgba(0,0,0,0.45); display: none;
      }
      .ka-aud-empty { text-align: center; padding: 1.4rem 1rem; color: var(--ink-secondary, #C3CEE0); }
      .ka-aud-pos { color: var(--teal, #14B8A6); font-weight: 700; }
      .ka-aud-neg { color: var(--terracotta, #FB7185); font-weight: 700; }
      @media (max-width: 960px) {
        .ka-aud-essays { grid-template-columns: 1fr; }
        .ka-aud-filters { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      }
      @media (max-width: 600px) {
        .ka-aud-filters { grid-template-columns: 1fr; }
      }
    `;
  }

  function transClass(level) {
    if (level === 'OPEN_FULL') return 'trans-open';
    if (level === 'OPEN_PARTIAL') return 'trans-partial';
    if (level === 'FRAGMENTED') return 'trans-fragmented';
    if (level === 'PROPRIETARY_ESTIMATED') return 'trans-proprietary';
    return '';
  }

  function sevClass(sev) {
    if (sev === 'high') return 'sev-high';
    if (sev === 'medium') return 'sev-medium';
    return 'sev-low';
  }

  function flattenIssues(ctx) {
    const nodes = (ctx.data && ctx.data.nodes) || [];
    const list = [];
    for (const node of nodes) {
      for (const iss of node.issues || []) {
        list.push({
          node,
          type: iss.type || 'OMITTED_ESSENTIAL',
          severity: (iss.severity || 'medium').toLowerCase(),
          boards: Array.isArray(iss.boards) ? iss.boards : [],
          detail: iss.detail || '',
        });
      }
    }
    return list;
  }

  function getTooltip() {
    let tt = document.getElementById('ka-aud-tooltip');
    if (!tt) {
      tt = document.createElement('div');
      tt.id = 'ka-aud-tooltip';
      tt.className = 'ka-aud-tooltip';
      document.body.appendChild(tt);
    }
    return tt;
  }

  function posTooltip(tt, ev) {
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

  function drawChart(wrapEl, ctx, allIssues) {
    wrapEl.innerHTML = '';
    if (typeof d3 === 'undefined') {
      wrapEl.innerHTML = '<div class="ka-aud-empty">D3 visualization library is unavailable.</div>';
      return;
    }

    const night = isNight();
    const ink = cssVar('--ink-primary', night ? '#F4F7FB' : '#141C24');
    const muted = cssVar('--ink-secondary', night ? '#C3CEE0' : '#4C5760');
    const hairline = cssVar('--border-hairline', night ? 'rgba(148,163,184,0.2)' : '#D3CEC2');
    const colHigh = cssVar('--terracotta', night ? '#FB7185' : '#E11D48');
    const colMed = cssVar('--ochre', night ? '#F59E0B' : '#D97706');
    const colLow = cssVar('--sage', night ? '#34D399' : '#059669');

    const types = Array.from(new Set([...ISSUE_TYPES, ...allIssues.map((i) => i.type)]));
    const data = types.map((t) => {
      const sub = allIssues.filter((i) => i.type === t);
      return {
        type: t,
        label: ctx.issueLabel ? ctx.issueLabel(t) : t.replace(/_/g, ' '),
        high: sub.filter((i) => i.severity === 'high').length,
        medium: sub.filter((i) => i.severity === 'medium').length,
        low: sub.filter((i) => i.severity === 'low').length,
        total: sub.length,
      };
    }).sort((a, b) => b.total - a.total);

    const isNarrow = window.innerWidth < 680;
    const margin = { top: 20, right: 48, bottom: 34, left: isNarrow ? 156 : 216 };
    const width = isNarrow ? 500 : 900;
    const rowH = 40;
    const height = margin.top + margin.bottom + data.length * rowH;
    const plotW = width - margin.left - margin.right;
    const maxTotal = Math.max(1, d3.max(data, (d) => d.total) || 1);

    const svg = d3.select(wrapEl)
      .append('svg')
      .attr('viewBox', `0 0 ${width} ${height}`)
      .attr('role', 'img')
      .attr('aria-label', 'Stacked bar chart of curriculum issues by type and severity');

    const defs = svg.append('defs');
    [
      { id: 'high', c1: colHigh, c2: night ? '#F43F5E' : '#BE123C' },
      { id: 'medium', c1: colMed, c2: night ? '#FB923C' : '#EA580C' },
      { id: 'low', c1: colLow, c2: night ? '#14B8A6' : '#0D9488' },
    ].forEach((gr) => {
      const lg = defs.append('linearGradient').attr('id', `ka-aud-g-${gr.id}`).attr('x1', '0%').attr('x2', '100%');
      lg.append('stop').attr('offset', '0%').attr('stop-color', gr.c1);
      lg.append('stop').attr('offset', '100%').attr('stop-color', gr.c2);
    });

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);
    const x = d3.scaleLinear().domain([0, maxTotal * 1.08]).nice().range([0, plotW]);
    const y = d3.scaleBand().domain(data.map((d) => d.type)).range([0, data.length * rowH]).padding(0.28);

    g.append('g')
      .attr('transform', `translate(0,${data.length * rowH})`)
      .call(d3.axisBottom(x).ticks(6).tickFormat(d3.format('d')))
      .call((s) => s.select('.domain').attr('stroke', hairline))
      .call((s) => s.selectAll('line').attr('stroke', hairline))
      .call((s) => s.selectAll('text').attr('fill', muted).attr('font-size', 10).attr('font-family', 'JetBrains Mono, monospace'));

    g.append('g')
      .selectAll('line')
      .data(x.ticks(6))
      .join('line')
      .attr('x1', (d) => x(d))
      .attr('x2', (d) => x(d))
      .attr('y1', 0)
      .attr('y2', data.length * rowH)
      .attr('stroke', hairline)
      .attr('stroke-dasharray', '2,3')
      .attr('opacity', 0.72);

    g.selectAll('.ka-aud-ylabel')
      .data(data)
      .join('text')
      .attr('x', -12)
      .attr('y', (d) => y(d.type) + y.bandwidth() / 2 + 4)
      .attr('text-anchor', 'end')
      .attr('font-size', isNarrow ? 10 : 11.2)
      .attr('font-weight', (d) => STATE.issueType === d.type ? 700 : 500)
      .attr('fill', (d) => STATE.issueType === 'all' || STATE.issueType === d.type ? ink : muted)
      .style('cursor', 'pointer')
      .text((d) => d.label)
      .on('click', (_, d) => {
        STATE.issueType = STATE.issueType === d.type ? 'all' : d.type;
        renderView(STATE.lastContainer, ctx);
      });

    const stack = d3.stack().keys(['high', 'medium', 'low'])(data);
    const tt = getTooltip();

    stack.forEach((layer) => {
      const sev = layer.key;
      g.selectAll(`.ka-bar-${sev}`)
        .data(layer)
        .join('rect')
        .attr('x', (d) => x(d[0]))
        .attr('y', (d) => y(d.data.type))
        .attr('width', (d) => Math.max(0, x(d[1]) - x(d[0]) - (d[1] - d[0] > 0 ? 1.5 : 0)))
        .attr('height', y.bandwidth())
        .attr('rx', 5)
        .attr('fill', `url(#ka-aud-g-${sev})`)
        .attr('opacity', (d) => {
          if (STATE.issueType !== 'all' && STATE.issueType !== d.data.type) return 0.24;
          if (STATE.severity !== 'all' && STATE.severity !== sev) return 0.24;
          return 0.94;
        })
        .style('cursor', 'pointer')
        .on('mouseenter', function (ev, d) {
          d3.select(this).attr('opacity', 1).attr('stroke', ink).attr('stroke-width', 1.2);
          const val = d[1] - d[0];
          const pct = d.data.total ? Math.round((val / d.data.total) * 100) : 0;
          tt.innerHTML = `
            <div><strong>${esc(d.data.label)}</strong></div>
            <div style="margin-top:0.2rem;">Severity: <strong style="text-transform:capitalize;">${esc(sev)}</strong> — <strong>${val}</strong> (${pct}% of type)</div>
            <div style="opacity:.82;margin-top:0.2rem;">Total: ${d.data.total} (High ${d.data.high} · Med ${d.data.medium} · Low ${d.data.low})</div>
            <div style="opacity:.72;margin-top:0.2rem;font-size:0.7rem;">Click to filter ledger below</div>
          `;
          tt.style.display = 'block';
          posTooltip(tt, ev);
        })
        .on('mousemove', (ev) => posTooltip(tt, ev))
        .on('mouseleave', function (_, d) {
          const op = (STATE.issueType !== 'all' && STATE.issueType !== d.data.type) || (STATE.severity !== 'all' && STATE.severity !== sev) ? 0.24 : 0.94;
          d3.select(this).attr('opacity', op).attr('stroke', 'none');
          tt.style.display = 'none';
        })
        .on('click', (_, d) => {
          tt.style.display = 'none';
          if (STATE.issueType === d.data.type && STATE.severity === sev) { STATE.issueType = 'all'; STATE.severity = 'all'; }
          else { STATE.issueType = d.data.type; STATE.severity = sev; }
          renderView(STATE.lastContainer, ctx);
        });
    });

    g.selectAll('.ka-aud-total')
      .data(data)
      .join('text')
      .attr('x', (d) => x(d.total) + 8)
      .attr('y', (d) => y(d.type) + y.bandwidth() / 2 + 4)
      .attr('font-size', 11)
      .attr('font-family', 'JetBrains Mono, monospace')
      .attr('font-weight', 700)
      .attr('fill', ink)
      .text((d) => d.total);
  }

  function getScorecardsList(ctx) {
    const curricula = Array.isArray(ctx.data && ctx.data.curricula)
      ? ctx.data.curricula
      : (ctx.curriculaMap ? Object.values(ctx.curriculaMap) : []);
    const scMap = ctx.data && ctx.data.board_scorecards;
    return curricula.map((c) => {
      let sc = null;
      if (scMap && !Array.isArray(scMap)) sc = scMap[c.id];
      else if (Array.isArray(scMap)) sc = scMap.find((r) => r.id === c.id || r.board_id === c.id);
      sc = sc || {};
      return {
        c, id: c.id, name: c.name || c.short_name || c.id,
        region: c.region || '', level: c.level || '',
        transparency: c.transparency || 'FRAGMENTED',
        covered: sc.covered ?? 0, omitted: sc.omitted ?? 0,
        ahead: sc.ahead ?? 0, behind: sc.behind ?? 0,
        avg_delta_years: typeof sc.avg_delta_years === 'number' ? sc.avg_delta_years : null,
        issue_count: sc.issue_count ?? 0,
      };
    });
  }

  function sortScorecards(list) {
    const dir = STATE.sortDir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      const k = STATE.sortCol;
      let va = a[k], vb = b[k];
      if (va == null) va = dir > 0 ? 9999 : -9999;
      if (vb == null) vb = dir > 0 ? 9999 : -9999;
      if (typeof va === 'string') va = va.toLowerCase();
      if (typeof vb === 'string') vb = vb.toLowerCase();
      if (va < vb) return -1 * dir;
      if (va > vb) return 1 * dir;
      return a.name.localeCompare(b.name);
    });
  }

  function renderView(container, ctx) {
    if (!container || !ctx || !ctx.data) return;
    STATE.lastContainer = container;
    STATE.lastCtx = ctx;
    injectStyles();

    const allIssues = flattenIssues(ctx);
    const essays = (ctx.data && ctx.data.audit_essays) || [];
    const domains = (ctx.data && ctx.data.domains) || [];
    const curricula = Array.isArray(ctx.data && ctx.data.curricula) ? ctx.data.curricula : [];

    const highCount = allIssues.filter((i) => i.severity === 'high').length;
    const omittedCount = allIssues.filter((i) => i.type === 'OMITTED_ESSENTIAL').length;
    const opaqueSystems = curricula.filter((c) => c.transparency === 'PROPRIETARY_ESTIMATED' || c.transparency === 'FRAGMENTED').length;
    const typeCounts = {};
    allIssues.forEach((i) => { typeCounts[i.type] = (typeCounts[i.type] || 0) + 1; });
    const topType = Object.entries(typeCounts).sort((a, b) => b[1] - a[1])[0];

    const q = STATE.search.trim().toLowerCase();
    const filteredIssues = allIssues.filter((i) => {
      if (STATE.issueType !== 'all' && i.type !== STATE.issueType) return false;
      if (STATE.severity !== 'all' && i.severity !== STATE.severity) return false;
      if (STATE.domain !== 'all' && i.node.domain !== STATE.domain) return false;
      if (STATE.board !== 'all' && !i.boards.includes(STATE.board)) return false;
      if (q) {
        const hay = [i.node.title, i.detail, i.type, i.boards.join(' '), ...Object.values(i.node.terms || {})].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const scList = sortScorecards(getScorecardsList(ctx));
    const arrow = (col) => STATE.sortCol === col ? (STATE.sortDir === 'asc' ? ' ▲' : ' ▼') : '';

    container.innerHTML = `
      <div class="ka-aud-root">
        <div class="editorial-header">
          <h2>${esc(ctx.t ? ctx.t('audit_title', 'Fault Lines, Missing Topics & Transparency Audit') : 'Fault Lines, Missing Topics & Transparency Audit')}</h2>
          <p>${esc(ctx.t ? ctx.t('audit_sub', 'Systemic cliffs, rote-over-concept patterns, omitted modern foundations, and public-source transparency across 20 Indian and global curricula.') : '')}</p>
        </div>

        <div class="kpi-strip">
          <div class="kpi-card"><div class="kpi-value">${allIssues.length}</div><div class="kpi-label">Flagged Issues</div></div>
          <div class="kpi-card"><div class="kpi-value" style="color:var(--terracotta,#FB7185);">${highCount}</div><div class="kpi-label">High Severity</div></div>
          <div class="kpi-card"><div class="kpi-value" style="color:var(--ochre,#F59E0B);">${omittedCount}</div><div class="kpi-label">Omitted Essentials</div></div>
          <div class="kpi-card"><div class="kpi-value" style="color:var(--violet,#A78BFA);">${opaqueSystems}/${curricula.length}</div><div class="kpi-label">Fragmented / Opaque Systems</div></div>
          <div class="kpi-card"><div class="kpi-value" style="font-size:0.95rem;color:var(--teal,#14B8A6);">${esc(topType ? (ctx.issueLabel ? ctx.issueLabel(topType[0]) : topType[0]) : '—')}</div><div class="kpi-label">Top Issue Category</div></div>
        </div>

        <section class="folio-card">
          <div class="ka-aud-head">
            <div>
              <h3 style="margin:0;">Issue Landscape (Type × Severity)</h3>
              <div class="ka-aud-legend">
                <span><i class="ka-aud-swatch" style="background:var(--terracotta,#FB7185);"></i>High</span>
                <span><i class="ka-aud-swatch" style="background:var(--ochre,#F59E0B);"></i>Medium</span>
                <span><i class="ka-aud-swatch" style="background:var(--sage,#34D399);"></i>Low</span>
                <span>Click any bar segment to filter the ledger below.</span>
              </div>
            </div>
            ${STATE.issueType !== 'all' || STATE.severity !== 'all'
              ? `<button type="button" class="btn" id="ka-aud-clear-chart">Clear Chart Filter</button>`
              : ''}
          </div>
          <div class="ka-aud-svg-wrap" id="ka-aud-chart-wrap"></div>
        </section>

        ${essays.length ? `
          <section>
            <h3 style="margin:0 0 0.7rem;">Deep-Dive Editorial Essays (${essays.length})</h3>
            <div class="ka-aud-essays">
              ${essays.map((es, ei) => `
                <article class="essay-card folio-card ka-aud-essay" style="--es-accent:${ESSAY_ACCENTS[ei % ESSAY_ACCENTS.length]};">
                  <div class="ka-aud-essay-kicker">${esc(es.kicker || 'Audit Essay')}</div>
                  <h4 class="ka-aud-essay-title">${esc(es.title)}</h4>
                  <p style="margin:0 0 0.45rem;font-size:0.88rem;line-height:1.5;color:var(--ink-primary,#F4F7FB);">${esc(es.summary || '')}</p>
                  ${Array.isArray(es.evidence_points) && es.evidence_points.length ? `
                    <ul class="ka-aud-essay-list">${es.evidence_points.map((pt) => `<li>${esc(pt)}</li>`).join('')}</ul>
                  ` : ''}
                  ${Array.isArray(es.related_node_ids) && es.related_node_ids.length ? `
                    <div class="ka-aud-pills">
                      ${es.related_node_ids.map((nid) => {
                        const n = ctx.nodeMap && ctx.nodeMap[nid];
                        const dc = n ? domColor(ctx, n.domain) : 'var(--teal, #14B8A6)';
                        return `<button type="button" class="pill" data-open-node="${esc(nid)}"><span class="ka-aud-dom-dot" style="background:${esc(dc)};"></span>${esc(n ? n.title : nid)}</button>`;
                      }).join('')}
                    </div>
                  ` : ''}
                </article>
              `).join('')}
            </div>
          </section>
        ` : ''}

        <section class="folio-card">
          <div class="ka-aud-head">
            <h3 style="margin:0;">Filterable Issue Ledger <span class="badge">${filteredIssues.length} / ${allIssues.length}</span></h3>
            <button type="button" class="btn" id="ka-aud-reset-filters">Reset Filters</button>
          </div>
          <div class="ka-aud-filters">
            <select id="ka-aud-f-type" class="ka-aud-select" aria-label="Filter by issue type">
              <option value="all"${STATE.issueType === 'all' ? ' selected' : ''}>All Issue Types</option>
              ${ISSUE_TYPES.map((t) => `<option value="${esc(t)}"${STATE.issueType === t ? ' selected' : ''}>${esc(ctx.issueLabel ? ctx.issueLabel(t) : t)}</option>`).join('')}
            </select>
            <select id="ka-aud-f-sev" class="ka-aud-select" aria-label="Filter by severity">
              <option value="all"${STATE.severity === 'all' ? ' selected' : ''}>All Severities</option>
              <option value="high"${STATE.severity === 'high' ? ' selected' : ''}>High</option>
              <option value="medium"${STATE.severity === 'medium' ? ' selected' : ''}>Medium</option>
              <option value="low"${STATE.severity === 'low' ? ' selected' : ''}>Low</option>
            </select>
            <select id="ka-aud-f-dom" class="ka-aud-select" aria-label="Filter by domain">
              <option value="all"${STATE.domain === 'all' ? ' selected' : ''}>All Domains</option>
              ${domains.map((d) => `<option value="${esc(d.id)}"${STATE.domain === d.id ? ' selected' : ''}>${esc(ctx.domainLabel ? ctx.domainLabel(d.id) : d.label)}</option>`).join('')}
            </select>
            <select id="ka-aud-f-board" class="ka-aud-select" aria-label="Filter by board">
              <option value="all"${STATE.board === 'all' ? ' selected' : ''}>All Boards</option>
              ${curricula.map((c) => `<option value="${esc(c.id)}"${STATE.board === c.id ? ' selected' : ''}>${esc(c.id)} · ${esc(c.short_name || c.name)}</option>`).join('')}
            </select>
            <input id="ka-aud-search" type="search" class="ka-aud-input" placeholder="Search critique or topic…" value="${esc(STATE.search)}" />
          </div>
          <div class="data-table-wrap">
            <table class="ka-aud-table">
              <thead>
                <tr>
                  <th>Topic</th>
                  <th>Issue &amp; Severity</th>
                  <th>Affected Boards</th>
                  <th>Concrete Critique</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                ${filteredIssues.length ? filteredIssues.slice(0, 200).map((it) => `
                  <tr>
                    <td>
                      <strong>${esc(ctx.term ? ctx.term(it.node) : it.node.title)}</strong>
                      <div class="ka-aud-sub"><span class="badge">${esc(it.node.stage)}</span> <span class="ka-aud-dom-dot" style="background:${esc(domColor(ctx, it.node.domain))};margin-left:0.2rem;"></span>${esc(ctx.domainLabel ? ctx.domainLabel(it.node.domain) : it.node.domain)}</div>
                    </td>
                    <td>
                      <div><span class="badge">${esc(ctx.issueLabel ? ctx.issueLabel(it.type) : it.type)}</span></div>
                      <div style="margin-top:0.25rem;"><span class="badge ${sevClass(it.severity)}">${esc(it.severity.toUpperCase())}</span></div>
                    </td>
                    <td>
                      <div class="ka-aud-pills" style="margin-top:0;">
                        ${it.boards.slice(0, 6).map((b) => `<button type="button" class="pill" data-filter-board="${esc(b)}">${esc(b)}</button>`).join('')}
                        ${it.boards.length > 6 ? `<span class="ka-aud-sub">+${it.boards.length - 6}</span>` : ''}
                      </div>
                    </td>
                    <td style="max-width:340px;line-height:1.44;">${esc(it.detail)}</td>
                    <td><button type="button" class="btn" data-open-node="${esc(it.node.id)}">Inspect Node</button></td>
                  </tr>
                `).join('') : `<tr><td colspan="5" class="ka-aud-empty">No issues match the current filters.</td></tr>`}
              </tbody>
            </table>
          </div>
        </section>

        <section class="folio-card">
          <h3 style="margin:0 0 0.65rem;">20-System Curricular Transparency Scorecard</h3>
          <div class="data-table-wrap">
            <table class="ka-aud-table">
              <thead>
                <tr>
                  <th data-sort="name">System${arrow('name')}</th>
                  <th data-sort="region">Region / Level${arrow('region')}</th>
                  <th data-sort="transparency">Transparency${arrow('transparency')}</th>
                  <th data-sort="covered">Covered${arrow('covered')}</th>
                  <th data-sort="omitted">Omitted${arrow('omitted')}</th>
                  <th data-sort="ahead">Ahead / Behind${arrow('ahead')}</th>
                  <th data-sort="avg_delta_years">Avg Δ Yr${arrow('avg_delta_years')}</th>
                  <th data-sort="issue_count">Issues${arrow('issue_count')}</th>
                  <th>Official Source &amp; Caveat</th>
                </tr>
              </thead>
              <tbody>
                ${scList.map((row) => {
                  const url = safeUrl(row.c.url);
                  const d = row.avg_delta_years;
                  return `
                    <tr>
                      <td><strong>${esc(row.name)}</strong><div class="ka-aud-sub ka-aud-mono">${esc(row.id)}${row.c.country ? ' · ' + esc(row.c.country) : ''}</div></td>
                      <td>${esc(row.region)}<div class="ka-aud-sub">${esc(row.level)}</div></td>
                      <td><span class="badge ${transClass(row.transparency)}">${esc(row.transparency)}</span></td>
                      <td class="ka-aud-mono">${esc(row.covered)}</td>
                      <td class="ka-aud-mono">${esc(row.omitted)}</td>
                      <td class="ka-aud-mono"><span class="ka-aud-pos">${esc(row.ahead)}</span> / <span class="ka-aud-neg">${esc(row.behind)}</span></td>
                      <td class="ka-aud-mono ${d != null && d > 0.5 ? 'ka-aud-pos' : (d != null && d < -0.5 ? 'ka-aud-neg' : '')}">${d != null ? `${d > 0 ? '+' : ''}${d.toFixed(1)}y` : '—'}</td>
                      <td class="ka-aud-mono">${esc(row.issue_count)}</td>
                      <td style="max-width:260px;">
                        ${url ? `<a class="ka-aud-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(url.replace(/^https?:\/\/(www\.)?/, '').slice(0, 38))}</a>` : '—'}
                        ${row.c.caveat ? `<div class="ka-aud-sub">${esc(row.c.caveat)}</div>` : ''}
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    `;

    const clearChart = container.querySelector('#ka-aud-clear-chart');
    if (clearChart) clearChart.addEventListener('click', () => { STATE.issueType = 'all'; STATE.severity = 'all'; renderView(container, ctx); });
    container.querySelector('#ka-aud-reset-filters').addEventListener('click', () => {
      STATE.issueType = 'all'; STATE.severity = 'all'; STATE.domain = 'all'; STATE.board = 'all'; STATE.search = '';
      renderView(container, ctx);
    });
    container.querySelector('#ka-aud-f-type').addEventListener('change', (e) => { STATE.issueType = e.target.value; renderView(container, ctx); });
    container.querySelector('#ka-aud-f-sev').addEventListener('change', (e) => { STATE.severity = e.target.value; renderView(container, ctx); });
    container.querySelector('#ka-aud-f-dom').addEventListener('change', (e) => { STATE.domain = e.target.value; renderView(container, ctx); });
    container.querySelector('#ka-aud-f-board').addEventListener('change', (e) => { STATE.board = e.target.value; renderView(container, ctx); });
    const searchEl = container.querySelector('#ka-aud-search');
    searchEl.addEventListener('input', (e) => {
      STATE.search = e.target.value;
      const pos = searchEl.selectionStart;
      renderView(container, ctx);
      const nxt = container.querySelector('#ka-aud-search');
      if (nxt) { nxt.focus(); try { nxt.setSelectionRange(pos, pos); } catch (_) {} }
    });
    container.querySelectorAll('[data-open-node]').forEach((btn) => {
      btn.addEventListener('click', () => { const id = btn.getAttribute('data-open-node'); if (ctx.openNode && id) ctx.openNode(id); });
    });
    container.querySelectorAll('[data-filter-board]').forEach((btn) => {
      btn.addEventListener('click', () => { STATE.board = btn.getAttribute('data-filter-board'); renderView(container, ctx); });
    });
    container.querySelectorAll('th[data-sort]').forEach((th) => {
      th.addEventListener('click', () => {
        const col = th.getAttribute('data-sort');
        if (STATE.sortCol === col) STATE.sortDir = STATE.sortDir === 'asc' ? 'desc' : 'asc';
        else { STATE.sortCol = col; STATE.sortDir = col === 'name' || col === 'region' || col === 'transparency' ? 'asc' : 'desc'; }
        renderView(container, ctx);
      });
    });

    drawChart(container.querySelector('#ka-aud-chart-wrap'), ctx, allIssues);
  }

  window.KA_TABS.audit = {
    render(container, ctx, opts) {
      if (opts && opts.issueType) STATE.issueType = opts.issueType;
      if (opts && opts.severity) STATE.severity = opts.severity;
      if (opts && opts.board) STATE.board = opts.board;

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
