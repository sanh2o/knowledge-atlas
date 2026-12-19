/* KnowledgeAtlas (VidyaVishwa) — Tab 5: Sources, Methodology & Multilingual Bridge (v2.0) */
window.KA_TABS = window.KA_TABS || {};

(function () {
  'use strict';

  const LANG_META = [
    { code: 'en', name: 'English', native: 'English', script: 'Latin', sColor: '#60A5FA' },
    { code: 'hi', name: 'Hindi', native: 'हिन्दी', script: 'Devanagari', sColor: '#FB923C' },
    { code: 'mr', name: 'Marathi', native: 'मराठी', script: 'Devanagari', sColor: '#FB923C' },
    { code: 'ta', name: 'Tamil', native: 'தமிழ்', script: 'Tamil', sColor: '#34D399' },
    { code: 'bn', name: 'Bengali', native: 'বাংলা', script: 'Bengali', sColor: '#14B8A6' },
    { code: 'te', name: 'Telugu', native: 'తెలుగు', script: 'Telugu', sColor: '#F59E0B' },
    { code: 'kn', name: 'Kannada', native: 'ಕನ್ನಡ', script: 'Kannada', sColor: '#A78BFA' },
    { code: 'gu', name: 'Gujarati', native: 'ગુજરાતી', script: 'Gujarati', sColor: '#E879F9' },
    { code: 'ml', name: 'Malayalam', native: 'മലയാളം', script: 'Malayalam', sColor: '#38BDF8' },
    { code: 'zh', name: 'Chinese', native: '中文', script: 'Hanzi (Simplified)', sColor: '#FB7185' },
    { code: 'ja', name: 'Japanese', native: '日本語', script: 'Kanji / Kana', sColor: '#F43F5E' },
    { code: 'ko', name: 'Korean', native: '한국어', script: 'Hangul', sColor: '#818CF8' },
  ];

  const BLOOM_COLORS = ['#14B8A6', '#60A5FA', '#A78BFA', '#F59E0B', '#FB7185'];
  const STYLE_ID = 'ka-tab-sources-styles';

  const STATE = {
    region: 'all',
    transparency: 'all',
    search: '',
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

  function injectStyles() {
    let style = document.getElementById(STYLE_ID);
    if (!style) {
      style = document.createElement('style');
      style.id = STYLE_ID;
      document.head.appendChild(style);
    }
    style.textContent = `
      .ka-src-root { display: flex; flex-direction: column; gap: 1.05rem; max-width: 100%; box-sizing: border-box; }
      .ka-src-root *, .ka-src-root *::before, .ka-src-root *::after { box-sizing: border-box; }
      .ka-src-epistemic { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0.78rem; }
      .ka-src-epi-card {
        --ep-accent: var(--sage, #34D399);
        position: relative; overflow: hidden;
        border: 1px solid var(--border-hairline, rgba(148,163,184,0.22));
        border-top: 3px solid var(--ep-accent);
        border-radius: 12px; padding: 0.92rem;
        background: var(--bg-surface, rgba(15,23,42,0.72));
        display: flex; flex-direction: column; gap: 0.42rem;
        transition: transform 140ms ease, box-shadow 140ms ease;
      }
      .ka-src-epi-card:hover { transform: translateY(-2px); box-shadow: 0 10px 24px rgba(0,0,0,0.2); }
      .ka-src-method-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.9rem; }
      .ka-src-formula {
        font-family: var(--font-mono, 'JetBrains Mono', monospace); font-size: 0.81rem; padding: 0.75rem 0.88rem;
        background: var(--bg-surface-alt, rgba(30,41,59,0.58));
        border: 1px solid var(--border-hairline, rgba(148,163,184,0.22));
        border-left: 3.5px solid var(--teal, #14B8A6);
        border-radius: 10px; color: var(--ink-primary, #F4F7FB);
        overflow-x: auto; white-space: pre-wrap; margin: 0.45rem 0;
        line-height: 1.55;
      }
      .ka-src-filters { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.55rem; margin-bottom: 0.78rem; }
      .ka-src-select, .ka-src-input {
        width: 100%; min-width: 0; padding: 0.52rem 0.68rem;
        border: 1px solid var(--border-strong, #3E4D60); border-radius: 9px;
        background: var(--bg-surface-alt, #162036); color: var(--ink-primary, #F4F7FB);
        font: inherit; font-size: 0.88rem;
      }
      .ka-src-select:focus, .ka-src-input:focus { outline: none; border-color: var(--teal, #14B8A6); box-shadow: 0 0 0 2px var(--teal-soft, rgba(20,184,166,0.22)); }
      .ka-src-table { width: 100%; border-collapse: collapse; font-size: 0.83rem; min-width: 680px; }
      .ka-src-table th {
        text-align: left; padding: 0.6rem 0.65rem; border-bottom: 2px solid var(--border-strong, #3E4D60);
        font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.06em; color: var(--ink-secondary, #C3CEE0);
        background: var(--bg-surface-alt, #162036); white-space: nowrap;
      }
      .ka-src-table td { padding: 0.58rem 0.65rem; border-bottom: 1px solid var(--border-hairline, rgba(148,163,184,0.16)); vertical-align: top; color: var(--ink-primary, #F4F7FB); }
      .ka-src-table tbody tr:hover { background: var(--bg-surface-alt, rgba(30,41,59,0.52)); }
      .ka-src-link { color: var(--teal, #14B8A6); text-decoration: none; font-weight: 600; word-break: break-all; }
      .ka-src-link:hover { text-decoration: underline; }
      .ka-src-mono { font-family: var(--font-mono, 'JetBrains Mono', monospace); font-size: 0.79rem; }
      .ka-src-sub { font-size: 0.75rem; color: var(--ink-secondary, #C3CEE0); line-height: 1.42; }
      .ka-src-bar-track { width: 92px; height: 7px; border-radius: 999px; background: var(--bg-surface-alt, rgba(30,41,59,0.55)); border: 1px solid var(--border-hairline, rgba(148,163,184,0.2)); overflow: hidden; display: inline-block; vertical-align: middle; margin-right: 0.4rem; }
      .ka-src-bar-fill { height: 100%; background: linear-gradient(90deg, var(--teal, #14B8A6), var(--indigo, #60A5FA)); border-radius: 999px; }
      .ka-src-script-pill {
        display: inline-flex; align-items: center; gap: 0.36rem;
        padding: 0.22rem 0.58rem; border-radius: 999px; font-size: 0.75rem; font-weight: 600;
        border: 1px solid var(--border-hairline, rgba(148,163,184,0.28));
        background: var(--bg-surface-alt, rgba(30,41,59,0.55)); color: var(--ink-primary, #F4F7FB);
      }
      .ka-src-script-dot { width: 8px; height: 8px; border-radius: 999px; flex-shrink: 0; }
      .ka-src-bloom { display: flex; flex-wrap: wrap; gap: 0.48rem; margin-top: 0.5rem; }
      .ka-src-bloom-step {
        --bl-c: var(--teal, #14B8A6);
        background: var(--bg-surface-alt, rgba(30,41,59,0.55));
        border: 1px solid var(--border-hairline, rgba(148,163,184,0.2));
        border-top: 3px solid var(--bl-c);
        border-radius: 9px; padding: 0.48rem 0.65rem; font-size: 0.78rem; flex: 1 1 100px;
      }
      .ka-src-bloom-step strong { color: var(--bl-c); }
      .ka-src-empty { text-align: center; padding: 1.4rem 1rem; color: var(--ink-secondary, #C3CEE0); }
      @media (max-width: 1024px) {
        .ka-src-epistemic { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        .ka-src-method-grid { grid-template-columns: 1fr; }
      }
      @media (max-width: 640px) {
        .ka-src-epistemic { grid-template-columns: 1fr; }
        .ka-src-filters { grid-template-columns: 1fr; }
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

  function inferRegion(url, hint) {
    if (hint) return hint;
    const u = String(url || '').toLowerCase();
    return /\.in\b|ncert|ebalbharati|mahahssc|cisce|nptel|aicte|ignou|ugc|nios|scert|tn\./.test(u) ? 'india' : 'global';
  }

  function collectSources(ctx) {
    const map = new Map();
    const upsert = (url, label, transparency, region, ref) => {
      const clean = safeUrl(url);
      if (!clean) return;
      const key = clean.replace(/\/+$/, '').toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          url: clean, labels: new Set(),
          transparency: transparency || 'OPEN_PARTIAL',
          region: inferRegion(clean, region),
          refs: new Set(), count: 0,
        });
      }
      const entry = map.get(key);
      if (label) entry.labels.add(label);
      if (ref) entry.refs.add(ref);
      entry.count += 1;
      if (!entry.transparency && transparency) entry.transparency = transparency;
    };

    const curricula = Array.isArray(ctx.data && ctx.data.curricula) ? ctx.data.curricula : [];
    for (const c of curricula) {
      if (c.url) upsert(c.url, c.name || c.short_name || c.id, c.transparency, c.region, c.id);
    }
    const nodes = (ctx.data && ctx.data.nodes) || [];
    for (const n of nodes) {
      for (const s of n.sources || []) {
        if (s && s.url) upsert(s.url, s.label || '', s.transparency || 'OPEN_PARTIAL', '', n.domain);
      }
    }

    return Array.from(map.values()).map((e) => ({
      url: e.url, label: Array.from(e.labels)[0] || e.url,
      allLabels: Array.from(e.labels), transparency: e.transparency,
      region: e.region, refs: Array.from(e.refs), count: e.count,
    })).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  }

  function switchLanguage(code) {
    if (window.KA && typeof window.KA.setLang === 'function') { window.KA.setLang(code); return; }
    const sel = document.querySelector('#lang-select, [data-lang-select], select[aria-label*="lang" i]');
    if (sel) { sel.value = code; sel.dispatchEvent(new Event('change', { bubbles: true })); return; }
    if (window.KA) window.KA.lang = code;
  }

  function renderView(container, ctx) {
    if (!container || !ctx || !ctx.data) return;
    STATE.lastContainer = container;
    STATE.lastCtx = ctx;
    injectStyles();

    const curricula = Array.isArray(ctx.data && ctx.data.curricula) ? ctx.data.curricula : [];
    const nodes = (ctx.data && ctx.data.nodes) || [];
    const benchmarks = curricula.filter((c) => c.is_global_benchmark || String(c.id).startsWith('GL_'));
    const allSources = collectSources(ctx);

    const epiTiers = [
      { id: 'OPEN_FULL', title: 'Open & Full', color: 'var(--sage, #34D399)', desc: 'Complete, versioned syllabus PDFs, learning outcomes, or open courseware published publicly with stable URLs (e.g., NCERT, Khan Academy, MIT OCW, NPTEL).' },
      { id: 'OPEN_PARTIAL', title: 'Open & Partial', color: 'var(--teal, #14B8A6)', desc: 'Official curriculum frameworks, outlines, or exam blueprints exist publicly, though detailed chapter depth, rubrics, or textbooks may be partial or paywalled (e.g., IB overview, CISCE).' },
      { id: 'FRAGMENTED', title: 'Fragmented', color: 'var(--ochre, #F59E0B)', desc: 'Scattered across multiple state portals, regional-language PDFs, circulars, or autonomous university pages with inconsistent versioning and broken archives.' },
      { id: 'PROPRIETARY_ESTIMATED', title: 'Proprietary / Estimated', color: 'var(--terracotta, #FB7185)', desc: 'Detailed syllabi, coursepacks, or question banks are closed behind institutional portals or exams. Timings and depths here are best-available estimates with explicit caveats.' },
    ];

    const q = STATE.search.trim().toLowerCase();
    const filteredSources = allSources.filter((s) => {
      if (STATE.region !== 'all' && s.region !== STATE.region) return false;
      if (STATE.transparency !== 'all' && s.transparency !== STATE.transparency) return false;
      if (q) {
        const hay = [s.label, s.allLabels.join(' '), s.url, s.refs.join(' '), s.transparency].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const uiMap = (ctx.i18n && ctx.i18n.ui) || {};
    const enKeys = Object.keys(uiMap.en || {});
    const maxUiKeys = enKeys.length || 1;
    const totalNodes = nodes.length || 1;

    const langRows = LANG_META.map((meta) => {
      const uiObj = uiMap[meta.code] || {};
      const uiCount = Object.keys(uiObj).filter((k) => Boolean(uiObj[k])).length;
      const uiPct = enKeys.length ? Math.round((uiCount / maxUiKeys) * 100) : (uiCount ? 100 : 0);
      const termCount = meta.code === 'en'
        ? nodes.filter((n) => Boolean(n.title)).length
        : nodes.filter((n) => n.terms && Boolean(n.terms[meta.code])).length;
      const termPct = nodes.length ? Math.round((termCount / totalNodes) * 100) : 0;
      const active = ctx.lang === meta.code;
      return { ...meta, uiCount, uiPct, termCount, termPct, active };
    });

    const sampleNode = nodes.find((n) => n.id === 'math_s4_calculus_1d') || nodes[0];
    const sampleText = sampleNode ? `${sampleNode.title}: ${sampleNode.summary || ''}` : 'KnowledgeAtlas (VidyaVishwa) compares formal education from Age 3 to Frontier.';

    container.innerHTML = `
      <div class="ka-src-root">
        <div class="editorial-header">
          <h2>${esc(ctx.t ? ctx.t('sources_title', 'Sources, Methodology & Multilingual Bridge') : 'Sources, Methodology & Multilingual Bridge')}</h2>
          <p>${esc(ctx.t ? ctx.t('sources_sub', 'How Global Median deltas are computed, why epistemic humility labels matter for opaque systems, every cited source URL, and 12-language script coverage.') : '')}</p>
        </div>

        <section>
          <h3 style="margin:0 0 0.7rem;">Epistemic Humility Protocol</h3>
          <div class="ka-src-epistemic">
            ${epiTiers.map((tier) => {
              const curCount = curricula.filter((c) => c.transparency === tier.id).length;
              const srcCount = allSources.filter((s) => s.transparency === tier.id).length;
              return `
                <div class="ka-src-epi-card" style="--ep-accent:${tier.color};">
                  <div><span class="badge ${transClass(tier.id)}">${esc(tier.id)}</span></div>
                  <strong style="font-size:0.98rem;color:var(--ink-primary,#F4F7FB);">${esc(tier.title)}</strong>
                  <div class="ka-src-mono ka-src-sub">${curCount} curricula · ${srcCount} source URLs</div>
                  <p style="margin:0;font-size:0.82rem;line-height:1.45;color:var(--ink-secondary,#C3CEE0);">${esc(tier.desc)}</p>
                </div>
              `;
            }).join('')}
          </div>
          <p class="ka-src-sub" style="margin:0.6rem 0 0;">
            Why we flag caveats openly: several Indian state boards publish regional-language syllabi across fragmented portals, and many university/professional bodies update course outlines outside machine-readable archives. Marking these transparently prevents false precision while keeping the global comparison actionable.
          </p>
        </section>

        <section class="folio-card">
          <h3 style="margin:0 0 0.7rem;">Methodology &amp; Global Median Formula</h3>
          <div class="ka-src-method-grid">
            <div>
              <strong>Global Median &amp; Lead/Lag Deltas</strong>
              <div class="ka-src-formula">global_median_age   = median({ b.age | b ∈ GL_*, status ≠ omitted })
delta_years         = round(global_median_age − board_age, 2)
global_median_depth = median({ b.depth | b ∈ GL_*, status ≠ omitted })
depth_delta         = round(board_depth − global_median_depth, 2)</div>
              <p class="ka-src-sub" style="margin:0.4rem 0 0;">
                <strong>Positive Δ years</strong> means a board introduces a concept <em>earlier</em> than the Global Median (<strong>ahead</strong>).
                <strong>Negative Δ years</strong> means <em>later</em> (<strong>behind</strong>). Values within <strong>±0.5 yr</strong> are classified as <strong>at_median</strong>.
                Depth uses a 0–3 rubric: 0 = omitted, 1 = intuitive/exposure, 2 = standard procedural + conceptual, 3 = rigorous proof/application.
              </p>
            </div>
            <div>
              <strong>Global Benchmark Cohort (${benchmarks.length} GL_* Systems)</strong>
              <div style="display:flex;flex-wrap:wrap;gap:0.38rem;margin:0.48rem 0 0.72rem;">
                ${benchmarks.map((b) => `<span class="pill" title="${esc(b.notes || '')}"><strong>${esc(b.id)}</strong> · ${esc(b.short_name || b.name)}</span>`).join('')}
              </div>
              <strong>Alien 5-Question Gate Cognitive Ladder</strong>
              <div class="ka-src-bloom">
                ${['Recall', 'Comprehension', 'Application', 'Analysis', 'Synthesis'].map((name, i) => `
                  <div class="ka-src-bloom-step" style="--bl-c:${BLOOM_COLORS[i]};"><strong>L${i + 1}</strong><div class="ka-src-sub">${name}</div></div>
                `).join('')}
              </div>
            </div>
          </div>
        </section>

        <section class="folio-card">
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:0.5rem;margin-bottom:0.65rem;">
            <h3 style="margin:0;">Cited Source Registry <span class="badge">${filteredSources.length} / ${allSources.length} URLs</span></h3>
            <button type="button" class="btn" id="ka-src-reset-filters">Reset Filters</button>
          </div>
          <div class="ka-src-filters">
            <select id="ka-src-f-region" class="ka-src-select" aria-label="Filter by region">
              <option value="all"${STATE.region === 'all' ? ' selected' : ''}>All Regions</option>
              <option value="india"${STATE.region === 'india' ? ' selected' : ''}>India</option>
              <option value="global"${STATE.region === 'global' ? ' selected' : ''}>Global</option>
            </select>
            <select id="ka-src-f-trans" class="ka-src-select" aria-label="Filter by transparency level">
              <option value="all"${STATE.transparency === 'all' ? ' selected' : ''}>All Transparency Levels</option>
              <option value="OPEN_FULL"${STATE.transparency === 'OPEN_FULL' ? ' selected' : ''}>OPEN_FULL</option>
              <option value="OPEN_PARTIAL"${STATE.transparency === 'OPEN_PARTIAL' ? ' selected' : ''}>OPEN_PARTIAL</option>
              <option value="FRAGMENTED"${STATE.transparency === 'FRAGMENTED' ? ' selected' : ''}>FRAGMENTED</option>
              <option value="PROPRIETARY_ESTIMATED"${STATE.transparency === 'PROPRIETARY_ESTIMATED' ? ' selected' : ''}>PROPRIETARY_ESTIMATED</option>
            </select>
            <input id="ka-src-search" type="search" class="ka-src-input" placeholder="Search label, URL, or board…" value="${esc(STATE.search)}" />
          </div>
          <div class="data-table-wrap">
            <table class="ka-src-table">
              <thead>
                <tr>
                  <th>Source Label</th>
                  <th>URL</th>
                  <th>Transparency</th>
                  <th>Region</th>
                  <th>Citations &amp; Scope</th>
                </tr>
              </thead>
              <tbody>
                ${filteredSources.length ? filteredSources.map((s) => `
                  <tr>
                    <td><strong>${esc(s.label)}</strong>${s.allLabels.length > 1 ? `<div class="ka-src-sub">+${s.allLabels.length - 1} related label(s)</div>` : ''}</td>
                    <td><a class="ka-src-link" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.url)}</a></td>
                    <td><span class="badge ${transClass(s.transparency)}">${esc(s.transparency)}</span></td>
                    <td style="text-transform:capitalize;">${esc(s.region)}</td>
                    <td class="ka-src-mono">
                      <div>${esc(s.count)} ref(s)</div>
                      <div class="ka-src-sub">${esc(s.refs.slice(0, 5).join(', '))}${s.refs.length > 5 ? '…' : ''}</div>
                    </td>
                  </tr>
                `).join('') : `<tr><td colspan="5" class="ka-src-empty">No sources match these filters.</td></tr>`}
              </tbody>
            </table>
          </div>
        </section>

        <section class="folio-card">
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:0.6rem;margin-bottom:0.65rem;">
            <div>
              <h3 style="margin:0;">12-Language Script &amp; Translation Coverage Matrix</h3>
              <div class="ka-src-sub">UI chrome keys and native-script node concept terminology across Indian and East Asian scripts.</div>
            </div>
            <button type="button" class="btn btn-primary" id="ka-src-open-translate">Open External / Browser Translation Guide</button>
          </div>
          <div class="data-table-wrap">
            <table class="ka-src-table">
              <thead>
                <tr>
                  <th>Language</th>
                  <th>Native Name &amp; Code</th>
                  <th>Script Family</th>
                  <th>UI Keys</th>
                  <th>Concept Term Coverage</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                ${langRows.map((l) => `
                  <tr>
                    <td><strong>${esc(l.name)}</strong>${l.active ? ' <span class="badge status-at">Active</span>' : ''}</td>
                    <td>${esc(l.native)} <span class="badge ka-src-mono">${esc(l.code)}</span></td>
                    <td><span class="ka-src-script-pill"><span class="ka-src-script-dot" style="background:${l.sColor};"></span>${esc(l.script)}</span></td>
                    <td class="ka-src-mono">
                      <span class="ka-src-bar-track"><span class="ka-src-bar-fill" style="width:${l.uiPct}%;background:${l.sColor};"></span></span>
                      ${esc(l.uiCount)}/${enKeys.length || l.uiCount} (${l.uiPct}%)
                    </td>
                    <td class="ka-src-mono">
                      <span class="ka-src-bar-track"><span class="ka-src-bar-fill" style="width:${l.termPct}%;background:${l.sColor};"></span></span>
                      ${esc(l.termCount)}/${nodes.length} (${l.termPct}%)
                    </td>
                    <td>
                      <button type="button" class="btn${l.active ? ' btn-primary' : ''}" data-switch-lang="${esc(l.code)}">${l.active ? 'Current' : 'Switch Language'}</button>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    `;

    container.querySelector('#ka-src-f-region').addEventListener('change', (e) => { STATE.region = e.target.value; renderView(container, ctx); });
    container.querySelector('#ka-src-f-trans').addEventListener('change', (e) => { STATE.transparency = e.target.value; renderView(container, ctx); });
    const searchEl = container.querySelector('#ka-src-search');
    searchEl.addEventListener('input', (e) => {
      STATE.search = e.target.value;
      const pos = searchEl.selectionStart;
      renderView(container, ctx);
      const nxt = container.querySelector('#ka-src-search');
      if (nxt) { nxt.focus(); try { nxt.setSelectionRange(pos, pos); } catch (_) {} }
    });
    container.querySelector('#ka-src-reset-filters').addEventListener('click', () => {
      STATE.region = 'all'; STATE.transparency = 'all'; STATE.search = '';
      renderView(container, ctx);
    });
    container.querySelectorAll('[data-switch-lang]').forEach((btn) => {
      btn.addEventListener('click', () => {
        switchLanguage(btn.getAttribute('data-switch-lang'));
        renderView(container, ctx);
      });
    });
    container.querySelector('#ka-src-open-translate').addEventListener('click', () => {
      if (typeof ctx.openTranslateHelper === 'function') ctx.openTranslateHelper(sampleText);
    });
  }

  window.KA_TABS.sources = {
    render(container, ctx, opts) {
      if (opts && opts.region) STATE.region = opts.region;
      if (opts && opts.transparency) STATE.transparency = opts.transparency;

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
