/* KnowledgeAtlas (VidyaVishwa) — Multilingual & Translation Bridge Helpers */
(function () {
  'use strict';

  var DEFAULT_LANGUAGES = [
    { code: 'en', name: 'English', native: 'English', script: 'Latin', dir: 'ltr' },
    { code: 'hi', name: 'Hindi', native: 'हिन्दी', script: 'Devanagari', dir: 'ltr' },
    { code: 'mr', name: 'Marathi', native: 'मराठी', script: 'Devanagari', dir: 'ltr' },
    { code: 'ta', name: 'Tamil', native: 'தமிழ்', script: 'Tamil', dir: 'ltr' },
    { code: 'bn', name: 'Bengali', native: 'বাংলা', script: 'Bengali', dir: 'ltr' },
    { code: 'te', name: 'Telugu', native: 'తెలుగు', script: 'Telugu', dir: 'ltr' },
    { code: 'kn', name: 'Kannada', native: 'ಕನ್ನಡ', script: 'Kannada', dir: 'ltr' },
    { code: 'gu', name: 'Gujarati', native: 'ગુજરાતી', script: 'Gujarati', dir: 'ltr' },
    { code: 'ml', name: 'Malayalam', native: 'മലയാളം', script: 'Malayalam', dir: 'ltr' },
    { code: 'zh', name: 'Chinese', native: '中文', script: 'Han', dir: 'ltr' },
    { code: 'ja', name: 'Japanese', native: '日本語', script: 'Kanji / Kana', dir: 'ltr' },
    { code: 'ko', name: 'Korean', native: '한국어', script: 'Hangul', dir: 'ltr' }
  ];

  var EN_FALLBACK = {
    app_title: 'KnowledgeAtlas',
    app_subtitle: 'Unbroken Pre-School to Frontier Syllabus Universe · India vs Global Benchmarks',
    tab_universe: 'Universe',
    tab_compare: 'Compare',
    tab_harness: 'Alien Harness',
    tab_audit: 'Fault Lines',
    tab_sources: 'Sources',
    lang_label: 'Language',
    bilingual_bridge: 'EN · Native',
    translate_page_btn: 'Translate Guide',
    translate_note: 'Core interface labels and concept terms are natively authored in 12 languages. For full essays or quiz explanations, use the copy box, Google Translate, or your browser built-in page translator.',
    hero_kicker: 'THE ALIEN-FROM-SCRATCH THOUGHT EXPERIMENT',
    hero_headline: 'How All Formal Human Knowledge Connects — Age 3 to Frontier',
    hero_thesis: 'Imagine arriving from another world with zero prior schooling. Trace every prerequisite link from counting pebbles (S0) to unsolved research horizons (S9), and see where 13 Indian curricula sit against 7 global benchmarks.',
    layout_river: 'River',
    layout_radial: 'Radial',
    layout_force: 'Force',
    persona_label: 'Persona',
    persona_all: 'Default Universe',
    halo_label: 'Global Median Overlay',
    search_placeholder: 'Search topics or native terms…',
    filter_domain: 'Domains',
    filter_stage: 'Stages',
    reset_view: 'Reset',
    zoom_in: 'Zoom in',
    zoom_out: 'Zoom out',
    legend_taught: 'Taught',
    legend_unlock: 'Immediate Unlock',
    legend_unseen: 'Unseen Frontier',
    legend_ahead: 'Ahead of Median',
    legend_at_median: 'At Median (±0.5 yr)',
    legend_behind: 'Behind Median',
    legend_omitted: 'Omitted / Beyond',
    prereqs: 'Prerequisite Chain',
    unlocks: 'What This Unlocks',
    boards_coverage: 'Board Coverage vs Global Median',
    issues: 'Flagged Syllabus Issues',
    sources: 'Cited Sources',
    quiz_title: '5-Question Mastery Gate',
    quiz_pass: 'Mastered',
    quiz_trace_prereq: 'Trace Missing Prerequisite',
    est_hours: 'Est. Hours',
    global_median: 'Global Median',
    why_it_matters: 'Why It Matters',
    close: 'Close',
    no_prereqs: 'Root concept — no prior formal prerequisites (S0 entry point).',
    compare_title: 'Board vs Global Median Comparison',
    compare_sub: 'Contrast any two Indian or global curricula side by side against the global benchmark median age and depth.',
    harness_title: 'The Alien 5-Question Learning Harness',
    harness_sub: 'Test mastery across stages S0–S9, diagnose missing prerequisites automatically, and generate an unbroken Age-3-to-Target syllabus.',
    audit_title: 'Fault Lines, Missing Topics & Transparency Audit',
    audit_sub: 'Evidence-grounded critique of syllabus cliffs, rote burdens, omitted modern foundations, and closed university syllabi.',
    sources_title: 'Sources, Methodology & Multilingual Bridge',
    sources_sub: 'Epistemic transparency tiers, exact global median formulas, deduplicated source citations, and 12-language coverage.',
    ahead: 'Ahead',
    at_median: 'At Median',
    behind: 'Behind',
    omitted: 'Omitted',
    covered: 'Covered',
    partial: 'Partial',
    estimated: 'Estimated',
    open_full: 'Open Full',
    open_partial: 'Open Partial',
    fragmented: 'Fragmented',
    proprietary_estimated: 'Proprietary / Est.',
    loading: 'Loading KnowledgeAtlas syllabus universe…',
    nodes_label: 'Nodes',
    edges_label: 'Edges',
    questions_label: '5Q Gates',
    curricula_label: 'Curricula'
  };

  var ISSUE_FALLBACK = {
    SYLLABUS_CLIFF: 'Syllabus Cliff',
    ROTE_OVER_CONCEPT: 'Rote over Concept',
    OMITTED_ESSENTIAL: 'Omitted Essential',
    OUTDATED_CONTENT: 'Outdated Content',
    OPAQUE_OR_PROPRIETARY: 'Opaque / Proprietary',
    LAB_PRACTICAL_GAP: 'Lab & Practical Gap'
  };

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getLanguages(i18nData) {
    if (i18nData && Array.isArray(i18nData.languages) && i18nData.languages.length) {
      return i18nData.languages;
    }
    return DEFAULT_LANGUAGES;
  }

  function getLangMeta(i18nData, code) {
    var list = getLanguages(i18nData);
    for (var i = 0; i < list.length; i++) {
      if (list[i].code === code) return list[i];
    }
    return DEFAULT_LANGUAGES[0];
  }

  function t(i18nData, lang, key, fallback) {
    var ui = i18nData && i18nData.ui;
    if (ui && ui[lang] && typeof ui[lang][key] === 'string' && ui[lang][key].length) {
      return ui[lang][key];
    }
    if (ui && ui.en && typeof ui.en[key] === 'string' && ui.en[key].length) {
      return ui.en[key];
    }
    if (typeof fallback === 'string' && fallback.length) {
      return fallback;
    }
    if (typeof EN_FALLBACK[key] === 'string') {
      return EN_FALLBACK[key];
    }
    return key;
  }

  function nativeTerm(node, lang) {
    if (!node) return '';
    if (lang === 'en') return node.title || '';
    if (node.terms && typeof node.terms[lang] === 'string' && node.terms[lang].trim()) {
      return node.terms[lang].trim();
    }
    return node.title || '';
  }

  function term(node, lang, bilingualBridge) {
    if (!node) return '';
    var en = node.title || '';
    if (!lang || lang === 'en') return en;
    var nat = nativeTerm(node, lang);
    if (!nat || nat === en) return en;
    return bilingualBridge ? (en + ' · ' + nat) : nat;
  }

  function stageLabel(i18nData, stageMap, lang, stageId) {
    var stagesI18n = i18nData && i18nData.stages;
    if (stagesI18n && stagesI18n[lang] && stagesI18n[lang][stageId]) {
      return stagesI18n[lang][stageId];
    }
    if (stageMap && stageMap[stageId] && stageMap[stageId].label) {
      return stageMap[stageId].label;
    }
    if (stagesI18n && stagesI18n.en && stagesI18n.en[stageId]) {
      return stagesI18n.en[stageId];
    }
    return stageId;
  }

  function domainLabel(i18nData, domainMap, lang, domainId) {
    var domI18n = i18nData && i18nData.domains;
    if (domI18n && domI18n[lang] && domI18n[lang][domainId]) {
      return domI18n[lang][domainId];
    }
    if (domainMap && domainMap[domainId] && domainMap[domainId].label) {
      return domainMap[domainId].label;
    }
    if (domI18n && domI18n.en && domI18n.en[domainId]) {
      return domI18n.en[domainId];
    }
    return domainId;
  }

  function issueLabel(i18nData, lang, type) {
    var iss = i18nData && i18nData.issue_types;
    if (iss && iss[lang] && iss[lang][type]) {
      return iss[lang][type];
    }
    if (iss && iss.en && iss.en[type]) {
      return iss.en[type];
    }
    return ISSUE_FALLBACK[type] || String(type || '').replace(/_/g, ' ');
  }

  function buildTranslateHelperHtml(ctx, sampleText) {
    var lang = ctx.lang || 'en';
    var targetMeta = getLangMeta(ctx.i18n, lang);
    var tl = lang === 'en' ? 'hi' : lang;
    var tlMeta = getLangMeta(ctx.i18n, tl);
    var defaultText = (sampleText && String(sampleText).trim())
      ? String(sampleText).trim()
      : (ctx.t('hero_headline') + '\n\n' + ctx.t('hero_thesis'));
    var gTextUrl = 'https://translate.google.com/?sl=en&tl=' + encodeURIComponent(tl) + '&text=' + encodeURIComponent(defaultText.slice(0, 1400));
    var isLocal = (window.location.protocol === 'file:' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
    var pageUrl = window.location.href;
    var gPageUrl = !isLocal
      ? 'https://translate.google.com/translate?sl=auto&tl=' + encodeURIComponent(tl) + '&u=' + encodeURIComponent(pageUrl)
      : 'https://translate.google.com/?sl=en&tl=' + encodeURIComponent(tl) + '&op=websites';

    return (
      '<p>' + escapeHtml(ctx.t('translate_note')) + '</p>' +
      '<div class="folio-card-alt">' +
        '<div class="control-label" style="margin-bottom:6px">Selected text (' + escapeHtml(targetMeta.name) + ' · ' + escapeHtml(targetMeta.native) + ')</div>' +
        '<textarea id="translate-copy-box" class="modal-textarea" readonly>' + escapeHtml(defaultText) + '</textarea>' +
        '<div class="filter-row" style="margin-top:8px;margin-bottom:0">' +
          '<button type="button" class="btn btn-primary btn-sm" id="translate-copy-btn">Copy Text</button>' +
          '<a class="btn btn-sm" href="' + escapeHtml(gTextUrl) + '" target="_blank" rel="noopener noreferrer">Open in Google Translate (' + escapeHtml(tlMeta.name) + ')</a>' +
          '<a class="btn btn-sm" href="' + escapeHtml(gPageUrl) + '" target="_blank" rel="noopener noreferrer">' + (isLocal ? 'Translate Live URL' : 'Translate This Page') + '</a>' +
        '</div>' +
      '</div>' +
      '<div class="folio-card-alt">' +
        '<div class="control-label" style="margin-bottom:6px">Built-in Browser Page Translation Tips</div>' +
        '<ul class="essay-evidence">' +
          '<li><strong>Chrome / Brave / Edge:</strong> Right-click anywhere on the page → <em>Translate to your language</em>.</li>' +
          '<li><strong>Safari (macOS / iOS):</strong> Tap the <code>aA</code> / Page Menu icon in the address bar → <em>Translate Website</em>.</li>' +
          '<li><strong>Firefox:</strong> Click the Translate icon inside the address bar for on-device private translation.</li>' +
        '</ul>' +
        (isLocal ? '<p class="muted" style="font-size:11.5px;margin-top:6px">Note: full-page URL translation works on the published GitHub Pages site; when running locally, use the copy box or your browser translator.</p>' : '') +
      '</div>'
    );
  }

  window.KA_I18N = {
    DEFAULT_LANGUAGES: DEFAULT_LANGUAGES,
    escapeHtml: escapeHtml,
    getLanguages: getLanguages,
    getLangMeta: getLangMeta,
    t: t,
    nativeTerm: nativeTerm,
    term: term,
    stageLabel: stageLabel,
    domainLabel: domainLabel,
    issueLabel: issueLabel,
    buildTranslateHelperHtml: buildTranslateHelperHtml
  };
})();
