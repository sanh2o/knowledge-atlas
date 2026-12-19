/* KnowledgeAtlas (VidyaVishwa) — Tab 3: The Alien 5-Question Learning Harness (v2.0) */
window.KA_TABS = window.KA_TABS || {};

(function () {
  'use strict';

  const STAGE_KEY = 'ka_stage_mastery_v1';
  const STYLE_ID = 'ka-tab-harness-styles';

  const STAGE_ACCENTS = [
    '#14B8A6', // S0 teal
    '#38BDF8', // S1 sky
    '#60A5FA', // S2 blue
    '#818CF8', // S3 indigo
    '#A78BFA', // S4 violet
    '#E879F9', // S5 magenta
    '#FB923C', // S6 orange
    '#34D399', // S7 emerald
    '#FB7185', // S8 rose
    '#F59E0B', // S9 frontier gold
  ];

  const STATE = {
    quiz: null,
    nodeSearch: '',
    selectedPathId: '',
    customTargetId: '',
    copyMsg: '',
    confirmReset: false,
    importMsg: '',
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

  function domColor(ctx, domainId) {
    if (ctx && typeof ctx.domainColor === 'function') return ctx.domainColor(domainId);
    const d = ctx && ctx.domainMap && ctx.domainMap[domainId];
    return (d && d.color) || '#14B8A6';
  }

  function injectStyles() {
    let style = document.getElementById(STYLE_ID);
    if (!style) {
      style = document.createElement('style');
      style.id = STYLE_ID;
      document.head.appendChild(style);
    }
    style.textContent = `
      .ka-har-root { display: flex; flex-direction: column; gap: 1.05rem; max-width: 100%; box-sizing: border-box; }
      .ka-har-root *, .ka-har-root *::before, .ka-har-root *::after { box-sizing: border-box; }
      .ka-har-progress-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 0.75rem; }
      .ka-har-bar-track { width: 100%; height: 13px; border-radius: 999px; background: var(--bg-surface-alt, rgba(30,41,59,0.55)); border: 1px solid var(--border-hairline, rgba(148,163,184,0.2)); overflow: hidden; margin: 0.7rem 0; }
      .ka-har-bar-fill {
        height: 100%; border-radius: 999px;
        background: linear-gradient(90deg, var(--teal, #14B8A6), var(--indigo, #60A5FA), var(--violet, #A78BFA));
        box-shadow: 0 0 12px var(--teal-soft, rgba(20,184,166,0.35));
        transition: width 300ms ease;
      }
      .ka-har-actions { display: flex; flex-wrap: wrap; gap: 0.45rem; align-items: center; }
      .ka-har-ladder { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 0.7rem; }
      .ka-har-stage {
        --st-accent: var(--teal, #14B8A6);
        border: 1px solid var(--border-hairline, rgba(148,163,184,0.2));
        border-radius: 12px; padding: 0.78rem;
        background: var(--bg-surface, rgba(15,23,42,0.7));
        display: flex; flex-direction: column; gap: 0.36rem;
        position: relative; overflow: hidden;
        border-top: 3px solid var(--st-accent);
        transition: transform 140ms ease, box-shadow 140ms ease, border-color 140ms ease;
      }
      .ka-har-stage:hover { transform: translateY(-2px); box-shadow: 0 8px 22px rgba(0,0,0,0.2); border-color: var(--st-accent); }
      .ka-har-stage.is-done { background: var(--bg-surface-alt, rgba(30,41,59,0.6)); box-shadow: 0 0 0 1px var(--sage, #34D399) inset; }
      .ka-har-stage.is-frontier { box-shadow: 0 0 18px rgba(245,158,11,0.12); }
      .ka-har-stage-top { display: flex; justify-content: space-between; align-items: center; gap: 0.3rem; }
      .ka-har-stage-id { font-family: var(--font-mono, 'JetBrains Mono', monospace); font-weight: 700; font-size: 0.86rem; color: var(--st-accent); }
      .ka-har-stage-title { font-family: var(--font-serif, 'Newsreader', Georgia, serif); font-weight: 700; font-size: 0.96rem; color: var(--ink-primary, #F4F7FB); line-height: 1.22; }
      .ka-har-stage-meta { font-size: 0.73rem; color: var(--ink-secondary, #C3CEE0); line-height: 1.32; }
      .ka-har-mini-bar { width: 100%; height: 6px; border-radius: 999px; background: var(--bg-surface-alt, rgba(30,41,59,0.55)); overflow: hidden; margin-top: 0.16rem; }
      .ka-har-mini-fill { height: 100%; background: var(--st-accent); border-radius: 999px; transition: width 260ms ease; }
      .ka-har-picker-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0.55rem; align-items: center; margin-bottom: 0.85rem; }
      .ka-har-select, .ka-har-input {
        width: 100%; min-width: 0; padding: 0.54rem 0.72rem;
        border: 1px solid var(--border-strong, #3E4D60); border-radius: 9px;
        background: var(--bg-surface-alt, #162036); color: var(--ink-primary, #F4F7FB);
        font: inherit; font-size: 0.89rem;
      }
      .ka-har-select:focus, .ka-har-input:focus { outline: none; border-color: var(--teal, #14B8A6); box-shadow: 0 0 0 2px var(--teal-soft, rgba(20,184,166,0.22)); }
      .ka-har-quiz-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-start; gap: 0.6rem; padding-bottom: 0.7rem; border-bottom: 1px solid var(--border-hairline, rgba(148,163,184,0.2)); margin-bottom: 0.9rem; }
      .ka-har-q-card {
        border: 1px solid var(--border-hairline, rgba(148,163,184,0.22)); border-radius: 12px; padding: 0.92rem;
        background: var(--bg-surface-alt, rgba(30,41,59,0.52)); margin-bottom: 0.8rem;
        transition: border-color 160ms ease, box-shadow 160ms ease;
      }
      .ka-har-q-card.is-correct { border-color: var(--sage, #34D399); box-shadow: 0 0 18px var(--sage-soft, rgba(52,211,153,0.16)); }
      .ka-har-q-card.is-wrong { border-color: var(--terracotta, #FB7185); box-shadow: 0 0 18px var(--terracotta-soft, rgba(251,113,133,0.16)); }
      .ka-har-q-meta { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 0.4rem; margin-bottom: 0.48rem; }
      .ka-har-q-text { font-weight: 600; font-size: 0.96rem; color: var(--ink-primary, #F4F7FB); margin-bottom: 0.65rem; line-height: 1.42; }
      .ka-har-opts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.5rem; }
      .ka-har-opt {
        text-align: left; padding: 0.6rem 0.75rem; border-radius: 9px; cursor: pointer;
        border: 1px solid var(--border-strong, #3E4D60); background: var(--bg-surface, rgba(15,23,42,0.72));
        color: var(--ink-primary, #F4F7FB); font: inherit; font-size: 0.86rem; line-height: 1.32;
        transition: border-color 120ms ease, background 120ms ease, box-shadow 120ms ease;
      }
      .ka-har-opt:hover { border-color: var(--teal, #14B8A6); }
      .ka-har-opt.is-selected { border-color: var(--teal, #14B8A6); background: var(--teal-soft, rgba(20,184,166,0.18)); color: var(--ink-primary, #F4F7FB); font-weight: 600; box-shadow: 0 0 0 1px var(--teal, #14B8A6); }
      .ka-har-opt.is-right { border-color: var(--sage, #34D399); background: var(--sage-soft, rgba(52,211,153,0.18)); color: var(--ink-primary, #F4F7FB); font-weight: 700; box-shadow: 0 0 0 1px var(--sage, #34D399); }
      .ka-har-opt.is-bad { border-color: var(--terracotta, #FB7185); background: var(--terracotta-soft, rgba(251,113,133,0.18)); color: var(--ink-primary, #F4F7FB); box-shadow: 0 0 0 1px var(--terracotta, #FB7185); }
      .ka-har-explain { margin-top: 0.65rem; padding: 0.62rem 0.78rem; border-radius: 8px; background: var(--bg-surface, rgba(15,23,42,0.72)); border-left: 3px solid var(--teal, #14B8A6); font-size: 0.84rem; color: var(--ink-primary, #F4F7FB); line-height: 1.44; }
      .ka-har-conf-row { display: flex; flex-wrap: wrap; gap: 0.32rem; align-items: center; margin-top: 0.55rem; font-size: 0.74rem; color: var(--ink-secondary, #C3CEE0); }
      .ka-har-conf-btn { padding: 0.16rem 0.48rem; font-size: 0.71rem; border-radius: 999px; border: 1px solid var(--border-strong, #3E4D60); background: transparent; color: var(--ink-secondary, #C3CEE0); cursor: pointer; }
      .ka-har-conf-btn.is-on { background: var(--indigo, #60A5FA); border-color: var(--indigo, #60A5FA); color: #0A1020; font-weight: 700; }
      [data-theme="mineral"] .ka-har-conf-btn.is-on { color: #FFFFFF; }
      .ka-har-verdict {
        border: 1px solid var(--border-strong, #3E4D60); border-left: 4px solid var(--teal, #14B8A6);
        border-radius: 12px; padding: 0.95rem; background: var(--bg-surface, rgba(15,23,42,0.78)); margin-top: 0.65rem;
      }
      .ka-har-verdict.is-pass { border-left-color: var(--sage, #34D399); box-shadow: 0 0 22px var(--sage-soft, rgba(52,211,153,0.16)); }
      .ka-har-verdict.is-gap { border-left-color: var(--terracotta, #FB7185); box-shadow: 0 0 22px var(--terracotta-soft, rgba(251,113,133,0.16)); }
      .ka-har-chips { display: flex; flex-wrap: wrap; gap: 0.45rem; margin-top: 0.6rem; }
      .ka-har-paths { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.65rem; margin-bottom: 0.85rem; }
      .ka-har-path-card {
        border: 1px solid var(--border-hairline, rgba(148,163,184,0.22)); border-radius: 11px; padding: 0.78rem;
        background: var(--bg-surface-alt, rgba(30,41,59,0.5)); cursor: pointer; text-align: left; color: var(--ink-primary, #F4F7FB);
        display: flex; flex-direction: column; gap: 0.28rem; transition: border-color 140ms ease, transform 140ms ease;
      }
      .ka-har-path-card:hover { transform: translateY(-1px); border-color: var(--teal, #14B8A6); }
      .ka-har-path-card.is-active {
        border-color: var(--teal, #14B8A6);
        background: linear-gradient(135deg, var(--teal-soft, rgba(20,184,166,0.2)), var(--indigo-soft, rgba(96,165,250,0.16)));
        color: var(--ink-primary, #F4F7FB);
        box-shadow: 0 0 0 1px var(--teal, #14B8A6) inset;
      }
      .ka-har-path-card.is-active .ka-har-stage-meta { color: var(--ink-secondary, #C3CEE0); }
      .ka-har-syllabus-stage { border-left: 3px solid var(--indigo, #60A5FA); padding-left: 0.85rem; margin: 0.85rem 0; }
      .ka-har-syl-item {
        display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 0.45rem;
        padding: 0.46rem 0.58rem; border-bottom: 1px solid var(--border-hairline, rgba(148,163,184,0.16));
      }
      .ka-har-syl-left { display: flex; align-items: center; gap: 0.5rem; min-width: 0; flex: 1 1 240px; }
      .ka-har-syl-dot { width: 7px; height: 7px; border-radius: 999px; flex-shrink: 0; }
      .ka-har-syl-title { font-weight: 600; font-size: 0.87rem; color: var(--ink-primary, #F4F7FB); background: none; border: none; padding: 0; text-align: left; cursor: pointer; }
      .ka-har-syl-title:hover { color: var(--teal, #14B8A6); text-decoration: underline; }
      .ka-har-mono { font-family: var(--font-mono, 'JetBrains Mono', monospace); font-size: 0.78rem; }
      .ka-har-muted { font-size: 0.82rem; color: var(--ink-secondary, #C3CEE0); }
      .ka-har-empty { text-align: center; padding: 1.4rem 1rem; color: var(--ink-secondary, #C3CEE0); }
      @media (max-width: 1024px) {
        .ka-har-ladder { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        .ka-har-paths { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      }
      @media (max-width: 640px) {
        .ka-har-ladder { grid-template-columns: 1fr; }
        .ka-har-opts { grid-template-columns: 1fr; }
        .ka-har-paths { grid-template-columns: 1fr; }
        .ka-har-picker-row { grid-template-columns: 1fr; }
      }
    `;
  }

  function readMastery(ctx) {
    try {
      const m = typeof ctx.getMastery === 'function' ? ctx.getMastery() : null;
      return m && typeof m === 'object' ? m : {};
    } catch (_) {
      return {};
    }
  }

  function nodeScore(entry) {
    if (entry == null) return null;
    if (typeof entry === 'number') return { score: entry, total: 5 };
    if (typeof entry === 'object' && typeof entry.score === 'number') return { score: entry.score, total: entry.total || 5 };
    return null;
  }

  function isMastered(entry) {
    const ns = nodeScore(entry);
    if (!ns) return false;
    return ns.score >= Math.ceil(ns.total * 0.8);
  }

  function readStageMastery() {
    try {
      const raw = localStorage.getItem(STAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (_) {
      return {};
    }
  }

  function writeStageMastery(stageId, score, total) {
    try {
      const obj = readStageMastery();
      obj[stageId] = { score, total, ts: Date.now() };
      localStorage.setItem(STAGE_KEY, JSON.stringify(obj));
    } catch (_) {}
  }

  function getPrereqs(node) {
    if (!node) return [];
    return Array.isArray(node.all_prereqs) && node.all_prereqs.length
      ? node.all_prereqs
      : (Array.isArray(node.prereqs) ? node.prereqs : []);
  }

  function stageOrderMap(ctx) {
    const map = {};
    ((ctx.data && ctx.data.stages) || []).forEach((s, i) => {
      map[s.id] = typeof s.order === 'number' ? s.order : i;
    });
    return map;
  }

  function computeTopoClosure(ctx, targetIds) {
    const nodeMap = ctx.nodeMap || {};
    const sOrder = stageOrderMap(ctx);
    const seen = new Set();
    const queue = [];

    for (const tid of targetIds) {
      if (nodeMap[tid] && !seen.has(tid)) { seen.add(tid); queue.push(tid); }
    }
    while (queue.length) {
      const cur = queue.shift();
      const node = nodeMap[cur];
      if (!node) continue;
      for (const p of getPrereqs(node)) {
        if (nodeMap[p] && !seen.has(p)) { seen.add(p); queue.push(p); }
      }
    }

    const indeg = {};
    const adj = {};
    for (const id of seen) { indeg[id] = 0; adj[id] = []; }
    for (const id of seen) {
      for (const p of getPrereqs(nodeMap[id])) {
        if (seen.has(p) && p !== id) { adj[p].push(id); indeg[id] += 1; }
      }
    }

    const sortKey = (a, b) => {
      const na = nodeMap[a], nb = nodeMap[b];
      const sa = sOrder[na.stage] ?? 99, sb = sOrder[nb.stage] ?? 99;
      if (sa !== sb) return sa - sb;
      if ((na.topo_depth ?? 0) !== (nb.topo_depth ?? 0)) return (na.topo_depth ?? 0) - (nb.topo_depth ?? 0);
      return na.title.localeCompare(nb.title);
    };
    const ready = Array.from(seen).filter((id) => indeg[id] === 0).sort(sortKey);
    const ordered = [];
    while (ready.length) {
      const id = ready.shift();
      ordered.push(id);
      for (const nxt of adj[id]) {
        indeg[nxt] -= 1;
        if (indeg[nxt] === 0) { ready.push(nxt); ready.sort(sortKey); }
      }
    }
    if (ordered.length < seen.size) {
      Array.from(seen).filter((id) => !ordered.includes(id)).sort(sortKey).forEach((id) => ordered.push(id));
    }
    return ordered;
  }

  function startStageQuiz(ctx, stageId) {
    const stage = (ctx.stageMap && ctx.stageMap[stageId]) || ((ctx.data && ctx.data.stages) || []).find((s) => s.id === stageId);
    if (!stage || !Array.isArray(stage.alien_gate_5q) || !stage.alien_gate_5q.length) return;
    STATE.quiz = {
      kind: 'stage', id: stage.id,
      title: `${stage.id} Cross-Disciplinary 5Q Gate — ${stage.label}`,
      subtitle: `Ages ${stage.age_min}–${stage.age_max} · ${stage.isced || ''} · ${stage.india_equiv || ''}`,
      questions: stage.alien_gate_5q, answers: {}, confidences: {}, submitted: false,
    };
  }

  function startNodeQuiz(ctx, nodeId) {
    const node = ctx.nodeMap && ctx.nodeMap[nodeId];
    if (!node || !Array.isArray(node.mastery_5q) || !node.mastery_5q.length) return;
    STATE.quiz = {
      kind: 'node', id: node.id,
      title: `${ctx.term ? ctx.term(node) : node.title} — 5Q Mastery Gate`,
      subtitle: `${ctx.stageLabel ? ctx.stageLabel(node.stage) : node.stage} · ${ctx.domainLabel ? ctx.domainLabel(node.domain) : node.domain} · ~${node.est_hours || 0}h`,
      questions: node.mastery_5q, answers: {}, confidences: {}, submitted: false,
    };
  }

  function scoreQuiz(quiz) {
    let correct = 0, answered = 0;
    const missed = [];
    quiz.questions.forEach((q, idx) => {
      if (typeof quiz.answers[idx] === 'number') {
        answered += 1;
        if (quiz.answers[idx] === q.answer_idx) correct += 1;
        else missed.push({ idx, q });
      }
    });
    return { correct, answered, total: quiz.questions.length, missed };
  }

  function getRecoveryIds(ctx, quiz, missed) {
    const seeds = new Set();
    for (const m of missed) {
      if (m.q.remediation_node_id && ctx.nodeMap && ctx.nodeMap[m.q.remediation_node_id]) {
        seeds.add(m.q.remediation_node_id);
      } else if (quiz.kind === 'node') {
        getPrereqs(ctx.nodeMap && ctx.nodeMap[quiz.id]).forEach((p) => { if (ctx.nodeMap[p]) seeds.add(p); });
      } else if (quiz.kind === 'stage' && m.q.domain) {
        const match = ((ctx.data && ctx.data.nodes) || []).find((n) => n.stage === quiz.id && n.domain === m.q.domain);
        if (match) seeds.add(match.id);
      }
    }
    return computeTopoClosure(ctx, Array.from(seeds));
  }

  function getActivePathData(ctx) {
    const alienPaths = (ctx.data && ctx.data.alien_paths) || [];
    const nodes = (ctx.data && ctx.data.nodes) || [];
    if (!STATE.selectedPathId && !STATE.customTargetId) {
      if (alienPaths.length) STATE.selectedPathId = alienPaths[0].id;
      else if (nodes.length) STATE.customTargetId = nodes[nodes.length - 1].id;
    }
    if (STATE.customTargetId && ctx.nodeMap && ctx.nodeMap[STATE.customTargetId]) {
      const target = ctx.nodeMap[STATE.customTargetId];
      return {
        title: `Custom Path: Age 3 → ${target.title}`,
        description: `Exact transitive prerequisite closure from S0 foundations up to ${target.title} (${target.stage}), topologically ordered using Kahn's algorithm.`,
        orderedIds: computeTopoClosure(ctx, [target.id]),
        targetId: target.id,
        isCurated: false,
      };
    }
    const curated = alienPaths.find((p) => p.id === STATE.selectedPathId) || alienPaths[0];
    if (!curated) return { title: 'No path selected', description: '', orderedIds: [], targetId: '', isCurated: false };
    const seeds = Array.isArray(curated.ordered_node_ids) && curated.ordered_node_ids.length
      ? curated.ordered_node_ids
      : (curated.target_node_id ? [curated.target_node_id] : []);
    const fullIds = computeTopoClosure(ctx, seeds);
    return {
      title: curated.title,
      description: curated.description || '',
      orderedIds: fullIds,
      targetId: curated.target_node_id || fullIds[fullIds.length - 1] || '',
      isCurated: true,
    };
  }

  function buildSyllabusMarkdown(ctx, pathData, mastery) {
    const stages = (ctx.data && ctx.data.stages) || [];
    const orderedNodes = pathData.orderedIds.map((id) => ctx.nodeMap[id]).filter(Boolean);
    const totalHours = orderedNodes.reduce((s, n) => s + (Number(n.est_hours) || 0), 0);
    const lines = [
      `# ${pathData.title}`, '', pathData.description, '',
      `- Total Topics: ${orderedNodes.length}`,
      `- Estimated Study Time: ${totalHours} hours`,
      `- Generated by KnowledgeAtlas (VidyaVishwa) Alien 5Q Harness`, '',
    ];
    for (const st of stages) {
      const grp = orderedNodes.filter((n) => n.stage === st.id);
      if (!grp.length) continue;
      lines.push(`## ${st.id}: ${st.label} (Ages ${st.age_min}–${st.age_max})`);
      for (const n of grp) {
        const done = isMastered(mastery[n.id]) ? 'x' : ' ';
        const med = typeof n.global_median_age === 'number' ? `Global Median age ${n.global_median_age}` : 'Beyond Formal Syllabus';
        lines.push(`- [${done}] **${n.title}** (${n.domain}, ~${n.est_hours || 0}h, ${med}) — ${n.summary || ''}`);
      }
      lines.push('');
    }
    return lines.join('\n');
  }

  function copyText(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      return navigator.clipboard.writeText(text).then(() => true).catch(() => fallbackCopy(text));
    }
    return Promise.resolve(fallbackCopy(text));
  }

  function fallbackCopy(text) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (_) {
      return false;
    }
  }

  function renderView(container, ctx) {
    if (!container || !ctx || !ctx.data) return;
    STATE.lastContainer = container;
    STATE.lastCtx = ctx;
    injectStyles();

    const stages = (ctx.data && ctx.data.stages) || [];
    const nodes = (ctx.data && ctx.data.nodes) || [];
    const alienPaths = (ctx.data && ctx.data.alien_paths) || [];
    const mastery = readMastery(ctx);
    const stageMastery = readStageMastery();

    const totalNodes = nodes.length;
    const masteredNodes = nodes.filter((n) => isMastered(mastery[n.id])).length;
    const attemptedNodes = nodes.filter((n) => mastery[n.id] != null).length;
    const pct = totalNodes ? Math.round((masteredNodes / totalNodes) * 100) : 0;
    const stageGatesPassed = stages.filter((s) => stageMastery[s.id] && isMastered(stageMastery[s.id])).length;

    const searchQ = STATE.nodeSearch.trim().toLowerCase();
    const matchingNodes = nodes.filter((n) => {
      if (!searchQ) return true;
      return [n.title, n.id, n.domain, n.stage, ...Object.values(n.terms || {})].join(' ').toLowerCase().includes(searchQ);
    });

    const ladderHtml = stages.map((st, idx) => {
      const accent = STAGE_ACCENTS[idx % STAGE_ACCENTS.length];
      const stNodes = nodes.filter((n) => n.stage === st.id);
      const stMast = stNodes.filter((n) => isMastered(mastery[n.id])).length;
      const stPct = stNodes.length ? Math.round((stMast / stNodes.length) * 100) : 0;
      const gate = stageMastery[st.id];
      const gatePassed = gate && isMastered(gate);
      return `
        <div class="ka-har-stage${gatePassed ? ' is-done' : ''}${st.id === 'S9' ? ' is-frontier' : ''}" style="--st-accent:${accent};">
          <div class="ka-har-stage-top">
            <span class="ka-har-stage-id">${st.id === 'S9' ? '✦ ' : ''}${esc(st.id)}</span>
            ${gate ? `<span class="badge ${gatePassed ? 'status-at' : 'status-behind'}">Gate ${esc(gate.score)}/${esc(gate.total)}</span>` : `<span class="badge">${esc(st.age_min)}–${esc(st.age_max >= 27 ? '27+' : st.age_max)}y</span>`}
          </div>
          <div class="ka-har-stage-title">${esc(st.label)}</div>
          <div class="ka-har-stage-meta">${esc(st.isced || '')}${st.india_equiv ? ' · ' + esc(st.india_equiv) : ''}</div>
          <div class="ka-har-stage-meta ka-har-mono">${stMast}/${stNodes.length} mastered (${stPct}%)</div>
          <div class="ka-har-mini-bar"><div class="ka-har-mini-fill" style="width:${stPct}%"></div></div>
          <button type="button" class="btn${STATE.quiz && STATE.quiz.kind === 'stage' && STATE.quiz.id === st.id ? ' btn-primary' : ''}" style="margin-top:0.28rem;width:100%;" data-start-stage="${esc(st.id)}">Take Stage 5Q Gate</button>
        </div>
      `;
    }).join('');

    let quizHtml = '';
    if (STATE.quiz) {
      const qz = STATE.quiz;
      const result = scoreQuiz(qz);
      const isDone = qz.submitted || result.answered === result.total;
      const recoveryIds = isDone && result.missed.length ? getRecoveryIds(ctx, qz, result.missed) : [];
      const recoveryNodes = recoveryIds.map((id) => ctx.nodeMap[id]).filter(Boolean);
      const recoveryHours = recoveryNodes.reduce((s, n) => s + (Number(n.est_hours) || 0), 0);
      const pass = result.correct >= Math.ceil(result.total * 0.8);

      quizHtml = `
        <div class="ka-har-quiz-head">
          <div>
            <h4 style="margin:0;">${esc(qz.title)}</h4>
            <div class="ka-har-muted" style="margin-top:0.18rem;">${esc(qz.subtitle)}</div>
          </div>
          <div style="display:flex;gap:0.4rem;flex-wrap:wrap;">
            ${qz.kind === 'node' ? `<button type="button" class="btn" data-open-node="${esc(qz.id)}">Inspect Node</button>` : ''}
            <button type="button" class="btn" id="ka-har-retake-btn">Retake Gate</button>
            <button type="button" class="btn" id="ka-har-close-quiz">Close</button>
          </div>
        </div>
        ${qz.questions.map((q, idx) => {
          const picked = qz.answers[idx];
          const answered = typeof picked === 'number';
          const right = answered && picked === q.answer_idx;
          const showEval = answered || qz.submitted;
          const conf = qz.confidences[idx] || null;
          const qdc = q.domain ? domColor(ctx, q.domain) : '';
          return `
            <div class="ka-har-q-card${showEval ? (right ? ' is-correct' : (answered ? ' is-wrong' : '')) : ''}">
              <div class="ka-har-q-meta">
                <div style="display:flex;gap:0.35rem;flex-wrap:wrap;align-items:center;">
                  <span class="badge">Q${idx + 1} of ${qz.questions.length}</span>
                  ${q.level ? `<span class="badge">Level L${esc(q.level)}</span>` : ''}
                  ${q.domain ? `<span class="pill"><span class="ka-har-syl-dot" style="background:${esc(qdc)};display:inline-block;margin-right:0.3rem;"></span>${esc(ctx.domainLabel ? ctx.domainLabel(q.domain) : q.domain)}</span>` : ''}
                </div>
                ${showEval && answered ? `<span class="badge ${right ? 'status-at' : 'sev-high'}">${right ? 'Correct' : 'Needs Review'}</span>` : ''}
              </div>
              <div class="ka-har-q-text">${esc(q.q)}</div>
              <div class="ka-har-opts">
                ${(q.options || []).map((opt, oi) => {
                  let cls = 'ka-har-opt';
                  if (showEval && answered) {
                    if (oi === q.answer_idx) cls += ' is-right';
                    else if (oi === picked && oi !== q.answer_idx) cls += ' is-bad';
                  } else if (oi === picked) cls += ' is-selected';
                  return `<button type="button" class="${cls}" data-q-idx="${idx}" data-opt-idx="${oi}"><strong>${String.fromCharCode(65 + oi)}.</strong> ${esc(opt)}</button>`;
                }).join('')}
              </div>
              <div class="ka-har-conf-row">
                <span>Self-confidence:</span>
                ${[1, 2, 3, 4, 5].map((lv) => `<button type="button" class="ka-har-conf-btn${conf === lv ? ' is-on' : ''}" data-conf-q="${idx}" data-conf-lv="${lv}">L${lv}</button>`).join('')}
              </div>
              ${showEval && answered ? `
                <div class="ka-har-explain">
                  <strong>Explanation:</strong> ${esc(q.explanation || 'Review the foundational prerequisite concept.')}
                  ${!right && q.remediation_node_id && ctx.nodeMap && ctx.nodeMap[q.remediation_node_id] ? `
                    <div style="margin-top:0.45rem;">
                      <button type="button" class="btn" data-open-node="${esc(q.remediation_node_id)}">Study First → ${esc(ctx.nodeMap[q.remediation_node_id].title)}</button>
                    </div>
                  ` : ''}
                </div>
              ` : ''}
            </div>
          `;
        }).join('')}
        <div style="display:flex;gap:0.5rem;flex-wrap:wrap;align-items:center;">
          ${!isDone ? `<button type="button" class="btn btn-primary" id="ka-har-submit-quiz">Finish &amp; Diagnose (${result.answered}/${result.total} answered)</button>` : ''}
        </div>
        ${isDone ? `
          <div class="ka-har-verdict ${pass ? 'is-pass' : 'is-gap'}">
            <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:0.5rem;">
              <h4 style="margin:0;">Gate Result: ${result.correct} / ${result.total} ${pass ? '— Mastered' : '— Prerequisite Gaps Detected'}</h4>
              <span class="badge ${pass ? 'status-at' : 'sev-high'}">${pass ? 'Saved to Progress' : 'Recovery Path Ready'}</span>
            </div>
            ${recoveryNodes.length ? `
              <p class="ka-har-muted" style="margin:0.45rem 0 0;">
                <strong>Automatic Minimal Prerequisite Recovery Path:</strong> ${recoveryNodes.length} foundational-to-target topics (~${recoveryHours}h total). Start from the left:
              </p>
              <div class="ka-har-chips">
                ${recoveryNodes.map((n, i) => `
                  <button type="button" class="pill" data-open-node="${esc(n.id)}" title="${esc(n.summary || '')}">
                    <span class="ka-har-syl-dot" style="background:${esc(domColor(ctx, n.domain))};display:inline-block;margin-right:0.25rem;"></span>
                    ${i + 1}. <strong>${esc(n.stage)}</strong> ${esc(n.title)} (~${esc(n.est_hours || 0)}h)
                  </button>
                `).join('')}
              </div>
              <div style="margin-top:0.6rem;">
                <button type="button" class="btn" id="ka-har-retake-btn-2">Retake Gate</button>
              </div>
            ` : `<p class="ka-har-muted" style="margin:0.4rem 0 0;">Clean sweep — no missing upstream prerequisites detected for this gate.</p>`}
          </div>
        ` : ''}
      `;
    } else {
      quizHtml = `<div class="ka-har-empty">Choose any <strong>Stage 5Q Gate</strong> from the ladder above, or pick an individual topic to start an interactive diagnostic.</div>`;
    }

    const pathData = getActivePathData(ctx);
    const orderedNodes = pathData.orderedIds.map((id) => ctx.nodeMap[id]).filter(Boolean);
    const pathHours = orderedNodes.reduce((s, n) => s + (Number(n.est_hours) || 0), 0);
    const pathMast = orderedNodes.filter((n) => isMastered(mastery[n.id])).length;
    const inOmit = orderedNodes.filter((n) => { const b = n.boards && n.boards.IN_NCERT_CBSE; return !b || b.status === 'omitted'; }).length;
    const glOmit = orderedNodes.filter((n) => { const b = n.boards && n.boards.GL_SG; return !b || b.status === 'omitted'; }).length;
    const mhBehind = orderedNodes.filter((n) => { const d = n.board_deltas && n.board_deltas.IN_MH; return d && d.status_vs_median === 'behind'; }).length;

    const groupedHtml = stages.map((st, idx) => {
      const grp = orderedNodes.filter((n) => n.stage === st.id);
      if (!grp.length) return '';
      const grpH = grp.reduce((s, n) => s + (Number(n.est_hours) || 0), 0);
      const accent = STAGE_ACCENTS[idx % STAGE_ACCENTS.length];
      return `
        <div class="ka-har-syllabus-stage" style="border-left-color:${accent};">
          <div style="display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:0.4rem;margin-bottom:0.25rem;">
            <strong><span style="color:${accent};">${esc(st.id)}</span> · ${esc(st.label)}</strong>
            <span class="ka-har-mono ka-har-muted">${grp.length} topics · ~${grpH}h</span>
          </div>
          ${grp.map((n) => {
            const done = isMastered(mastery[n.id]);
            const med = typeof n.global_median_age === 'number' ? `Med ${n.global_median_age}y` : 'Frontier';
            const dc = domColor(ctx, n.domain);
            return `
              <div class="ka-har-syl-item">
                <div class="ka-har-syl-left">
                  <input type="checkbox" ${done ? 'checked' : ''} data-toggle-mastery="${esc(n.id)}" aria-label="Mark ${esc(n.title)} mastered" />
                  <span class="ka-har-syl-dot" style="background:${esc(dc)};"></span>
                  <button type="button" class="ka-har-syl-title" data-open-node="${esc(n.id)}">${esc(ctx.term ? ctx.term(n) : n.title)}</button>
                </div>
                <div style="display:flex;gap:0.35rem;flex-wrap:wrap;align-items:center;">
                  <span class="pill">${esc(ctx.domainLabel ? ctx.domainLabel(n.domain) : n.domain)}</span>
                  <span class="badge">${esc(med)}</span>
                  <span class="ka-har-mono ka-har-muted">~${esc(n.est_hours || 0)}h</span>
                  <button type="button" class="btn" data-launch-node-quiz="${esc(n.id)}">5Q</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;
    }).join('');

    container.innerHTML = `
      <div class="ka-har-root">
        <div class="editorial-header">
          <h2>${esc(ctx.t ? ctx.t('harness_title', 'The Alien 5-Question Learning Harness') : 'The Alien 5-Question Learning Harness')}</h2>
          <p>${esc(ctx.t ? ctx.t('harness_sub', 'An Alien arrives on Earth tasked with learning all formal human education from Age 3 to Frontier — this is its executable syllabus & self-test harness.') : '')}</p>
        </div>

        <section class="folio-card">
          <div class="ka-har-progress-head">
            <div>
              <strong>Mastery Progress: ${masteredNodes} / ${totalNodes} topics (${pct}%)</strong>
              <span class="ka-har-muted" style="margin-left:0.6rem;">${attemptedNodes} attempted · ${stageGatesPassed}/${stages.length} stage gates passed</span>
            </div>
            <div class="ka-har-actions">
              <button type="button" class="btn" id="ka-har-export-btn">Export Progress JSON</button>
              <label class="btn" style="cursor:pointer;margin:0;">
                Import Progress JSON
                <input type="file" id="ka-har-import-file" accept="application/json,.json" style="display:none;" />
              </label>
              ${STATE.confirmReset
                ? `<button type="button" class="btn btn-primary" id="ka-har-confirm-reset">Confirm Reset</button><button type="button" class="btn" id="ka-har-cancel-reset">Cancel</button>`
                : `<button type="button" class="btn" id="ka-har-reset-btn">Reset Progress</button>`}
            </div>
          </div>
          <div class="ka-har-bar-track"><div class="ka-har-bar-fill" style="width:${pct}%"></div></div>
          ${STATE.importMsg ? `<div class="ka-har-muted">${esc(STATE.importMsg)}</div>` : ''}
        </section>

        <section class="folio-card">
          <h3 style="margin:0 0 0.7rem;">A. 10-Stage Alien Ladder (S0–S9)</h3>
          <div class="ka-har-ladder">${ladderHtml}</div>
        </section>

        <section class="folio-card" id="ka-har-runner-card">
          <h3 style="margin:0 0 0.6rem;">B. Interactive 5-Question Diagnostic Runner</h3>
          <div class="ka-har-picker-row">
            <input type="search" id="ka-har-node-search" class="ka-har-input" placeholder="Search any topic to load its 5Q gate…" value="${esc(STATE.nodeSearch)}" />
            <select id="ka-har-node-select" class="ka-har-select" aria-label="Pick a node 5Q gate">
              <option value="">Select individual topic 5Q gate (${matchingNodes.length})…</option>
              ${matchingNodes.slice(0, 200).map((n) => `<option value="${esc(n.id)}"${STATE.quiz && STATE.quiz.kind === 'node' && STATE.quiz.id === n.id ? ' selected' : ''}>${esc(n.stage)} · ${esc(n.title)} (${esc(n.domain)})</option>`).join('')}
            </select>
          </div>
          ${quizHtml}
        </section>

        <section class="folio-card">
          <div class="ka-har-progress-head" style="margin-bottom:0.65rem;">
            <div>
              <h3 style="margin:0;">C. Age-3-to-Target Full Linear Syllabus Generator</h3>
              <div class="ka-har-muted">Computes exact transitive prerequisite closure (BFS + Kahn's topological sort) grouped S0 → target.</div>
            </div>
            <div class="ka-har-actions">
              <button type="button" class="btn btn-primary" id="ka-har-copy-md">Copy Syllabus Markdown</button>
              ${STATE.copyMsg ? `<span class="badge status-at">${esc(STATE.copyMsg)}</span>` : ''}
            </div>
          </div>

          <div class="ka-har-paths">
            ${alienPaths.map((p) => `
              <button type="button" class="ka-har-path-card${!STATE.customTargetId && STATE.selectedPathId === p.id ? ' is-active' : ''}" data-select-path="${esc(p.id)}">
                <strong style="font-size:0.9rem;">${esc(p.title)}</strong>
                <span class="ka-har-stage-meta">${esc((p.description || '').slice(0, 110))}${(p.description || '').length > 110 ? '…' : ''}</span>
              </button>
            `).join('')}
          </div>

          <div style="margin-bottom:0.85rem;">
            <label for="ka-har-custom-target" class="ka-har-muted" style="display:block;margin-bottom:0.28rem;">Or pick ANY target node (S0–S9) to generate its custom minimal syllabus:</label>
            <select id="ka-har-custom-target" class="ka-har-select">
              <option value="">— Use curated Alien Path above —</option>
              ${stages.map((st) => {
                const grp = nodes.filter((n) => n.stage === st.id);
                if (!grp.length) return '';
                return `<optgroup label="${esc(st.id)} · ${esc(st.label)}">${grp.map((n) => `<option value="${esc(n.id)}"${STATE.customTargetId === n.id ? ' selected' : ''}>${esc(n.title)} (${esc(n.domain)})</option>`).join('')}</optgroup>`;
              }).join('')}
            </select>
          </div>

          <div class="kpi-strip" style="margin-bottom:0.85rem;">
            <div class="kpi-card"><div class="kpi-value">${orderedNodes.length}</div><div class="kpi-label">Topics in Closure</div></div>
            <div class="kpi-card"><div class="kpi-value">${pathHours}h</div><div class="kpi-label">Estimated Study Hours</div></div>
            <div class="kpi-card"><div class="kpi-value">${pathMast}/${orderedNodes.length}</div><div class="kpi-label">Mastered on Path</div></div>
            <div class="kpi-card"><div class="kpi-value">${inOmit} / ${glOmit}</div><div class="kpi-label">Omitted: NCERT / SG</div></div>
            <div class="kpi-card"><div class="kpi-value">${mhBehind}</div><div class="kpi-label">MH Behind Median</div></div>
          </div>

          <div class="ka-har-muted" style="margin-bottom:0.4rem;">
            <strong>${esc(pathData.title)}:</strong> ${esc(pathData.description)}
          </div>
          ${groupedHtml || '<div class="ka-har-empty">Select a curated path or target node above.</div>'}
        </section>
      </div>
    `;

    container.querySelectorAll('[data-start-stage]').forEach((btn) => {
      btn.addEventListener('click', () => {
        startStageQuiz(ctx, btn.getAttribute('data-start-stage'));
        renderView(container, ctx);
        const runner = container.querySelector('#ka-har-runner-card');
        if (runner && runner.scrollIntoView) runner.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
    });

    const nodeSearchEl = container.querySelector('#ka-har-node-search');
    nodeSearchEl.addEventListener('input', (e) => {
      STATE.nodeSearch = e.target.value;
      const pos = nodeSearchEl.selectionStart;
      renderView(container, ctx);
      const nxt = container.querySelector('#ka-har-node-search');
      if (nxt) { nxt.focus(); try { nxt.setSelectionRange(pos, pos); } catch (_) {} }
    });

    container.querySelector('#ka-har-node-select').addEventListener('change', (e) => {
      if (e.target.value) { startNodeQuiz(ctx, e.target.value); renderView(container, ctx); }
    });

    container.querySelectorAll('[data-opt-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!STATE.quiz) return;
        const qi = Number(btn.getAttribute('data-q-idx'));
        const oi = Number(btn.getAttribute('data-opt-idx'));
        STATE.quiz.answers[qi] = oi;
        const res = scoreQuiz(STATE.quiz);
        if (res.answered === res.total) {
          STATE.quiz.submitted = true;
          if (STATE.quiz.kind === 'node' && typeof ctx.setMastery === 'function') ctx.setMastery(STATE.quiz.id, res.correct, res.total);
          else if (STATE.quiz.kind === 'stage') writeStageMastery(STATE.quiz.id, res.correct, res.total);
        }
        renderView(container, ctx);
      });
    });

    container.querySelectorAll('[data-conf-q]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!STATE.quiz) return;
        STATE.quiz.confidences[Number(btn.getAttribute('data-conf-q'))] = Number(btn.getAttribute('data-conf-lv'));
        renderView(container, ctx);
      });
    });

    const submitBtn = container.querySelector('#ka-har-submit-quiz');
    if (submitBtn) submitBtn.addEventListener('click', () => {
      if (!STATE.quiz) return;
      STATE.quiz.submitted = true;
      const res = scoreQuiz(STATE.quiz);
      if (STATE.quiz.kind === 'node' && typeof ctx.setMastery === 'function') ctx.setMastery(STATE.quiz.id, res.correct, res.total);
      else if (STATE.quiz.kind === 'stage') writeStageMastery(STATE.quiz.id, res.correct, res.total);
      renderView(container, ctx);
    });

    ['#ka-har-retake-btn', '#ka-har-retake-btn-2'].forEach((sel) => {
      const b = container.querySelector(sel);
      if (b) b.addEventListener('click', () => {
        if (!STATE.quiz) return;
        STATE.quiz.answers = {}; STATE.quiz.confidences = {}; STATE.quiz.submitted = false;
        renderView(container, ctx);
      });
    });

    const closeBtn = container.querySelector('#ka-har-close-quiz');
    if (closeBtn) closeBtn.addEventListener('click', () => { STATE.quiz = null; renderView(container, ctx); });

    container.querySelectorAll('[data-open-node]').forEach((btn) => {
      btn.addEventListener('click', () => { const id = btn.getAttribute('data-open-node'); if (ctx.openNode && id) ctx.openNode(id); });
    });

    container.querySelectorAll('[data-launch-node-quiz]').forEach((btn) => {
      btn.addEventListener('click', () => {
        startNodeQuiz(ctx, btn.getAttribute('data-launch-node-quiz'));
        renderView(container, ctx);
        const runner = container.querySelector('#ka-har-runner-card');
        if (runner && runner.scrollIntoView) runner.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });

    container.querySelectorAll('[data-toggle-mastery]').forEach((chk) => {
      chk.addEventListener('change', (e) => {
        if (typeof ctx.setMastery === 'function') ctx.setMastery(chk.getAttribute('data-toggle-mastery'), e.target.checked ? 5 : 0, 5);
        renderView(container, ctx);
      });
    });

    container.querySelectorAll('[data-select-path]').forEach((btn) => {
      btn.addEventListener('click', () => {
        STATE.selectedPathId = btn.getAttribute('data-select-path'); STATE.customTargetId = ''; STATE.copyMsg = '';
        renderView(container, ctx);
      });
    });

    container.querySelector('#ka-har-custom-target').addEventListener('change', (e) => {
      STATE.customTargetId = e.target.value; STATE.copyMsg = '';
      renderView(container, ctx);
    });

    container.querySelector('#ka-har-copy-md').addEventListener('click', () => {
      copyText(buildSyllabusMarkdown(ctx, pathData, mastery)).then((ok) => {
        STATE.copyMsg = ok ? 'Copied Markdown!' : 'Copy blocked by browser';
        renderView(container, ctx);
        setTimeout(() => { STATE.copyMsg = ''; if (container.isConnected) renderView(container, ctx); }, 2600);
      });
    });

    container.querySelector('#ka-har-export-btn').addEventListener('click', () => {
      const payload = { app: 'KnowledgeAtlas (VidyaVishwa)', exported_at: new Date().toISOString(), nodes: readMastery(ctx), stages: readStageMastery() };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = 'knowledgeatlas-progress.json';
      document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url);
      STATE.importMsg = 'Exported knowledgeatlas-progress.json';
      renderView(container, ctx);
    });

    container.querySelector('#ka-har-import-file').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result || '{}'));
          const nodeEntries = parsed.nodes && typeof parsed.nodes === 'object' ? parsed.nodes : parsed;
          let count = 0;
          Object.entries(nodeEntries).forEach(([nid, val]) => {
            if (!ctx.nodeMap || !ctx.nodeMap[nid]) return;
            const ns = nodeScore(val);
            if (ns && typeof ctx.setMastery === 'function') { ctx.setMastery(nid, ns.score, ns.total); count += 1; }
          });
          if (parsed.stages && typeof parsed.stages === 'object') {
            Object.entries(parsed.stages).forEach(([sid, val]) => {
              const ns = nodeScore(val);
              if (ns) writeStageMastery(sid, ns.score, ns.total);
            });
          }
          STATE.importMsg = `Imported progress for ${count} topics.`;
        } catch (_) {
          STATE.importMsg = 'Could not parse JSON file. Expected KnowledgeAtlas progress export.';
        }
        renderView(container, ctx);
      };
      reader.readAsText(file);
    });

    const resetBtn = container.querySelector('#ka-har-reset-btn');
    if (resetBtn) resetBtn.addEventListener('click', () => { STATE.confirmReset = true; renderView(container, ctx); });
    const cancelReset = container.querySelector('#ka-har-cancel-reset');
    if (cancelReset) cancelReset.addEventListener('click', () => { STATE.confirmReset = false; renderView(container, ctx); });
    const confirmReset = container.querySelector('#ka-har-confirm-reset');
    if (confirmReset) confirmReset.addEventListener('click', () => {
      if (typeof ctx.clearMastery === 'function') ctx.clearMastery();
      try { localStorage.removeItem(STAGE_KEY); } catch (_) {}
      STATE.confirmReset = false; STATE.importMsg = 'Progress reset.';
      renderView(container, ctx);
    });
  }

  window.KA_TABS.harness = {
    render(container, ctx, opts) {
      if (opts && opts.nodeId) startNodeQuiz(ctx, opts.nodeId);
      else if (opts && opts.stageId) startStageQuiz(ctx, opts.stageId);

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
