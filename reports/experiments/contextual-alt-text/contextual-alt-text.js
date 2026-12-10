/*
 * Contextual alternative text prototype.
 *
 * No framework and no network requests. All decisions are synthetic and kept
 * in memory; localStorage stores only display preferences.
 */
(function () {
  'use strict';

  const STORAGE_KEY = 'contextual-alt-text-prototype';
  const form = document.querySelector('#alt-demo-form');
  const workspace = document.querySelector('#workspace');
  const nav = document.querySelector('#occurrence-outline');
  const outlineList = document.querySelector('#outline-list');
  const statusRegion = document.querySelector('#demo-status');
  const outlineToggle = document.querySelector('#outline-enabled');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const metricsStart = performance.now();

  if (!form || !nav || !outlineList) {
    return;
  }

  const assets = {
    'street-001': {
      id: 'street-001',
      title: 'Street scene with cycling lane',
      src: 'assets/street-scene.svg',
      defaultAlt: 'Street scene with a cycling lane, trees, a pedestrian crossing, buildings and a bus.',
      dimensions: '1200 × 800',
      size: 'about 7 KB',
      attribution: 'Synthetic illustration for this prototype.',
    },
    'courtyard-001': {
      id: 'courtyard-001',
      title: 'Courtyard with trees and benches',
      src: 'assets/courtyard.svg',
      defaultAlt: 'A courtyard with two trees, benches, planters and a paved path.',
      dimensions: '800 × 600',
      size: 'about 1 KB',
      attribution: 'Synthetic illustration for this prototype.',
    },
    'transit-001': {
      id: 'transit-001',
      title: 'Simplified transit map',
      src: 'assets/transit-map.svg',
      defaultAlt: 'A simplified transit map with a blue bus route, a green rail line and a central interchange.',
      dimensions: '800 × 600',
      size: 'about 1 KB',
      attribution: 'Synthetic illustration for this prototype.',
    },
  };

  const contexts = {
    cycling: {
      id: 'cycling',
      label: 'Cycling infrastructure',
      title: 'Cycling infrastructure',
      text: 'The city is adding a protected cycling lane on Market Street. The lane is separated from motor traffic by a row of bollards.',
      purpose: 'informative',
      suggested: 'A protected cycling lane separated from motor traffic by a row of bollards.',
    },
    trees: {
      id: 'trees',
      label: 'Urban forestry',
      title: 'Urban forestry',
      text: 'Mature street trees shade the pavement and the new cycle lane, reducing heat at street level.',
      purpose: 'informative',
      suggested: 'Mature street trees shading the pavement and the protected cycle lane.',
    },
    pedestrian: {
      id: 'pedestrian',
      label: 'Pedestrian accessibility',
      title: 'Pedestrian accessibility',
      text: 'The crossing uses broad white stripes and a short crossing distance so people walking can see and be seen.',
      purpose: 'informative',
      suggested: 'A broad, clearly marked pedestrian crossing beside the protected cycle lane.',
    },
    decorative: {
      id: 'decorative',
      label: 'Decorative use',
      title: 'Decorative use',
      text: 'The paragraph already explains the street design. The image repeats the atmosphere and adds no information that is not in the text.',
      purpose: 'decorative',
      suggested: null,
    },
    functional: {
      id: 'functional',
      label: 'Functional linked image',
      title: 'Functional linked image',
      text: 'The image is the only content of a link to the full street design guide.',
      purpose: 'functional',
      suggested: 'Read the full street design guide.',
    },
  };

  const initialOccurrences = {
    cycling: { assetId: 'street-001', mode: 'review', text: '', reviewed: false, language: 'en', notes: 'Waiting for the cycling article author.' },
    trees: { assetId: 'street-001', mode: 'contextual', text: 'Mature street trees shading the pavement and the protected cycle lane.', reviewed: true, language: 'en', notes: '' },
    pedestrian: { assetId: 'street-001', mode: 'contextual', text: 'A broad, clearly marked pedestrian crossing beside the protected cycle lane.', reviewed: true, language: 'en', notes: '' },
    decorative: { assetId: 'street-001', mode: 'decorative', text: '', reviewed: true, language: 'en', notes: 'The surrounding paragraph carries the information.' },
    functional: { assetId: 'street-001', mode: 'contextual', text: 'Read the full street design guide.', reviewed: true, language: 'en', notes: 'The image is the only content of the link.' },
  };

  const legacyExamples = [
    { id: 'legacy-meaningful', label: 'Existing image with meaningful text', text: 'A cyclist using a protected lane beside a row of street trees.', state: 'preserved' },
    { id: 'legacy-empty', label: 'Existing image with empty alternative text', text: '', state: 'unknown' },
    { id: 'legacy-missing', label: 'Existing image with missing alternative text', text: null, state: 'review' },
    { id: 'legacy-inherited', label: 'Existing image inheriting shared metadata', text: null, state: 'inherited' },
    { id: 'legacy-filename', label: 'Imported image with a filename as text', text: 'DSC_0421.jpg', state: 'heuristic' },
  ];

  const state = {
    currentContext: 'cycling',
    selectedAsset: 'street-001',
    previewSource: 'contextual',
    outlineEnabled: true,
    appearance: 'system',
    direction: 'ltr',
    altError: '',
    suggestion: null,
    history: [],
    occurrences: structuredClone(initialOccurrences),
    saved: structuredClone(initialOccurrences),
    currentSection: null,
  };

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function announce(message) {
    statusRegion.textContent = '';
    window.setTimeout(() => {
      statusRegion.textContent = message;
    }, 20);
  }

  function safeGet(key) {
    try {
      return window.localStorage.getItem(key);
    }
    catch (error) {
      return null;
    }
  }

  function safeSet(key, value) {
    try {
      window.localStorage.setItem(key, value);
    }
    catch (error) {
      // Preferences are optional.
    }
  }

  function loadPreferences() {
    const raw = safeGet(STORAGE_KEY);
    if (!raw) {
      return;
    }
    try {
      const prefs = JSON.parse(raw);
      if (['system', 'light', 'dark'].includes(prefs.appearance)) {
        state.appearance = prefs.appearance;
      }
      if (['ltr', 'rtl'].includes(prefs.direction)) {
        state.direction = prefs.direction;
      }
      if (typeof prefs.outlineEnabled === 'boolean') {
        state.outlineEnabled = prefs.outlineEnabled;
      }
      if (['contextual', 'shared'].includes(prefs.previewSource)) {
        state.previewSource = prefs.previewSource;
      }
    }
    catch (error) {
      // Ignore malformed preferences.
    }
  }

  function savePreferences() {
    safeSet(STORAGE_KEY, JSON.stringify({
      appearance: state.appearance,
      direction: state.direction,
      outlineEnabled: state.outlineEnabled,
      previewSource: state.previewSource,
    }));
  }

  function context() {
    return contexts[state.currentContext];
  }

  function occurrence() {
    return state.occurrences[state.currentContext];
  }

  function assetFor(occ) {
    return assets[occ.assetId];
  }

  function stateFor(occ, ctx) {
    if (!occ) {
      return 'review';
    }
    if (occ.mode === 'contextual' && occ.text.trim() !== '' && occ.reviewed) {
      return 'contextual';
    }
    if (occ.mode === 'decorative' && occ.reviewed && ctx.purpose !== 'functional') {
      return 'decorative';
    }
    return 'review';
  }

  function stateLabel(value) {
    if (value === 'contextual') {
      return 'Contextual alternative provided';
    }
    if (value === 'decorative') {
      return 'Explicitly decorative';
    }
    return 'Needs review';
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function scrollTo(element) {
    if (!element) {
      return;
    }
    element.scrollIntoView({
      block: 'start',
      behavior: reduceMotion.matches ? 'auto' : 'smooth',
    });
  }

  // ---------------------------------------------------------------------
  // Outline.

  function outlineSections() {
    return Array.from(form.querySelectorAll('[data-outline-section]'));
  }

  function buildOutline() {
    outlineList.textContent = '';
    outlineSections().forEach((section, index) => {
      if (!section.id) {
        section.id = `contextual-section-${index + 1}`;
      }
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.className = 'outline-link';
      link.href = `#${section.id}`;
      link.dataset.sectionId = section.id;

      const current = document.createElement('span');
      current.className = 'outline-current-marker';
      current.setAttribute('aria-hidden', 'true');
      current.textContent = '▸';

      const marker = document.createElement('span');
      marker.className = 'outline-error-marker';
      marker.setAttribute('aria-hidden', 'true');
      marker.textContent = '!';

      const label = document.createElement('span');
      label.className = 'outline-label';
      label.textContent = section.getAttribute('data-outline-label') || 'Section';

      const error = document.createElement('span');
      error.className = 'outline-error';
      error.hidden = true;

      link.append(current, marker, label, error);
      item.append(link);
      outlineList.append(item);
    });
    observeSections();
    updateOutline();
  }

  function setCurrent(id) {
    state.currentSection = id || null;
    outlineList.querySelectorAll('a[data-section-id]').forEach((link) => {
      if (state.currentSection && link.dataset.sectionId === state.currentSection) {
        link.setAttribute('aria-current', 'location');
      }
      else {
        link.removeAttribute('aria-current');
      }
    });
  }

  function updateOutline() {
    const review = stateFor(occurrence(), context()) === 'review';
    const link = outlineList.querySelector('a[data-section-id="section-occurrence"]');
    if (link) {
      const error = link.querySelector('.outline-error');
      if (error) {
        error.textContent = review ? '1 needs review' : '';
        error.hidden = !review;
      }
      link.classList.toggle('has-error', review);
    }
    const badge = document.querySelector('[data-review-error]');
    if (badge) {
      badge.textContent = review ? '1 needs review' : '';
      badge.hidden = !review;
    }
  }

  function observeSections() {
    if (!('IntersectionObserver' in window)) {
      return;
    }
    if (window.__altOutlineObserver) {
      window.__altOutlineObserver.disconnect();
    }
    const visible = new Set();
    window.__altOutlineObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          visible.add(entry.target.id);
        }
        else {
          visible.delete(entry.target.id);
        }
      });
      const candidates = outlineSections().filter((section) => visible.has(section.id));
      if (candidates.length) {
        setCurrent(candidates[candidates.length - 1].id);
      }
    }, {
      root: null,
      rootMargin: '-8% 0px -62% 0px',
      threshold: 0,
    });
    outlineSections().forEach((section) => window.__altOutlineObserver.observe(section));
  }

  function openSectionAndAncestors(section) {
    if (!section) {
      return;
    }
    if (section.tagName === 'DETAILS') {
      section.open = true;
    }
    let parent = section.parentElement;
    while (parent && parent !== form) {
      if (parent.tagName === 'DETAILS') {
        parent.open = true;
      }
      parent = parent.parentElement;
    }
  }

  function navigateTo(sectionId, moveFocus = true) {
    const section = document.getElementById(sectionId);
    if (!section || !form.contains(section)) {
      return;
    }
    openSectionAndAncestors(section);
    const focusSelector = section.getAttribute('data-outline-focus');
    const focusTarget = focusSelector
      ? section.querySelector(focusSelector.startsWith('#') ? focusSelector : `#${focusSelector}`)
      : null;
    let target = focusTarget || section.querySelector(':scope > summary') || section;
    if (target.disabled) {
      target = section.querySelector('input[name="alt-mode"]:not(:disabled)')
        || section.querySelector(':scope > summary')
        || section;
    }
    if (moveFocus) {
      if (!target.hasAttribute('tabindex') && target.tagName !== 'SUMMARY' && !target.matches('input, textarea, select, button, a')) {
        target.setAttribute('tabindex', '-1');
      }
      target.focus({ preventScroll: true });
    }
    scrollTo(section);
    setCurrent(sectionId);
    try {
      window.history.pushState(null, '', `#${sectionId}`);
    }
    catch (error) {
      // History is optional.
    }
  }

  function setOutlineEnabled(enabled, moveFocus, announceChange = true) {
    state.outlineEnabled = enabled;
    nav.hidden = !enabled;
    workspace.classList.toggle('is-outline-hidden', !enabled);
    outlineToggle.checked = enabled;
    savePreferences();
    if (moveFocus) {
      if (enabled) {
        document.querySelector('#outline-heading').focus();
      }
      else {
        outlineToggle.focus();
      }
    }
    if (announceChange) {
      announce(enabled ? 'Form outline shown.' : 'Form outline hidden.');
    }
  }

  // ---------------------------------------------------------------------
  // Media library and occurrence.

  function renderMediaGrid() {
    const grid = document.querySelector('#media-grid');
    grid.textContent = '';
    Object.values(assets).forEach((asset) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'asset-card';
      card.dataset.assetId = asset.id;
      card.setAttribute('aria-pressed', String(asset.id === state.selectedAsset));

      const image = document.createElement('img');
      image.src = asset.src;
      image.alt = '';
      image.width = 1200;
      image.height = 800;

      const title = document.createElement('span');
      title.className = 'asset-card__title';
      title.textContent = asset.title;

      const meta = document.createElement('span');
      meta.className = 'asset-card__meta';
      meta.textContent = `${asset.dimensions} · ${asset.size}`;

      const selected = document.createElement('span');
      selected.className = 'asset-card__state';
      selected.textContent = asset.id === state.selectedAsset ? 'Selected' : 'Select this asset';

      card.append(image, title, meta, selected);
      card.addEventListener('click', () => {
        state.selectedAsset = asset.id;
        renderMediaGrid();
        renderSharedMetadata();
        announce(`Showing shared metadata for ${asset.title}. The selected occurrence still uses ${assetFor(occurrence()).title}.`);
      });
      grid.append(card);
    });
  }

  function renderSharedMetadata() {
    const asset = assets[state.selectedAsset];
    document.querySelector('#shared-id').textContent = asset.id;
    document.querySelector('#shared-title').textContent = asset.title;
    document.querySelector('#shared-dimensions').textContent = asset.dimensions;
    document.querySelector('#shared-size').textContent = asset.size;
    document.querySelector('#shared-attribution').textContent = asset.attribution;
    const field = document.querySelector('#shared-default-alt');
    if (document.activeElement !== field) {
      field.value = asset.defaultAlt;
    }
    document.querySelector('#shared-alt-readout').textContent = assets[occurrence().assetId].defaultAlt;
  }

  function setMode(mode) {
    const occ = occurrence();
    occ.mode = mode;
    if (mode === 'review') {
      occ.reviewed = false;
    }
    state.altError = '';
    renderOccurrence();
    renderPreview();
    renderMarkup();
    renderChecker();
  }

  function renderOccurrence() {
    const occ = occurrence();
    const ctx = context();

    document.querySelector('#context-title').textContent = ctx.title;
    document.querySelector('#context-text').textContent = ctx.text;

    document.querySelectorAll('input[name="alt-mode"]').forEach((input) => {
      input.checked = input.value === occ.mode;
      if (input.value === 'decorative') {
        input.disabled = ctx.purpose === 'functional';
      }
    });
    document.querySelector('#decorative-note').hidden = ctx.purpose !== 'functional';

    const alt = document.querySelector('#occurrence-alt');
    alt.disabled = occ.mode !== 'contextual';
    alt.setAttribute('aria-required', occ.mode === 'contextual' ? 'true' : 'false');
    if (alt.value !== occ.text) {
      alt.value = occ.text;
    }

    const reviewed = document.querySelector('#reviewed');
    reviewed.checked = occ.reviewed;
    reviewed.disabled = occ.mode === 'review';

    document.querySelector('#occurrence-language').value = occ.language;
    document.querySelector('#occurrence-notes').value = occ.notes;

    const altError = document.querySelector('#occurrence-alt-error');
    altError.textContent = state.altError;
    altError.hidden = !state.altError;
    if (state.altError) {
      alt.setAttribute('aria-invalid', 'true');
      alt.setAttribute('aria-describedby', 'occurrence-alt-help occurrence-alt-error');
    }
    else {
      alt.removeAttribute('aria-invalid');
      alt.setAttribute('aria-describedby', 'occurrence-alt-help');
    }

    const value = stateFor(occ, ctx);
    const badge = document.querySelector('#occurrence-state');
    badge.dataset.state = value;
    badge.querySelector('.state-badge__icon').textContent = value === 'review' ? '?' : value === 'contextual' ? '✓' : '–';
    badge.querySelector('.state-badge__text').textContent = stateLabel(value);

    let description = 'No publishable decision has been made for this occurrence.';
    if (value === 'contextual') {
      description = 'Contextual alternative text is provided and the author has recorded a review for this occurrence.';
    }
    else if (value === 'decorative') {
      description = 'The author explicitly marked this occurrence as decorative. No alternative text will be published.';
    }
    else if (ctx.purpose === 'functional' && occ.mode === 'decorative') {
      description = 'A linked image cannot be decorative when it is the only content of the link. Add a visible link name or provide alternative text.';
    }
    else if (occ.mode === 'contextual' && occ.text.trim() === '') {
      description = 'Contextual alternative text is required before this occurrence can be reviewed.';
    }
    else if (occ.mode === 'contextual' && !occ.reviewed) {
      description = 'Text is present, but it has not been reviewed in this context.';
    }
    document.querySelector('#state-description').textContent = description;

    const decorative = document.querySelector('input[name="alt-mode"][value="decorative"]');
    if (ctx.purpose === 'functional' && occ.mode === 'decorative') {
      decorative.checked = false;
      document.querySelector('input[name="alt-mode"][value="review"]').checked = true;
      occ.mode = 'review';
      occ.reviewed = false;
      renderOccurrence();
      return;
    }

    if (state.suggestion) {
      renderSuggestion();
    }
    updateOutline();
  }

  function renderPreview() {
    const occ = occurrence();
    const ctx = context();
    const asset = assetFor(occ);
    const container = document.querySelector('#preview-media');
    container.textContent = '';

    let alt;
    let caption;
    if (state.previewSource === 'shared') {
      alt = asset.defaultAlt;
      caption = 'Preview uses the shared Media Library default. This simulates a conventional reference; it is not a contextual review.';
    }
    else {
      const value = stateFor(occ, ctx);
      if (value === 'review') {
        alt = 'Preview only: alternative text requires review';
        caption = 'Decision unresolved. This preview is not publishable.';
      }
      else if (value === 'decorative') {
        alt = '';
        caption = 'Explicitly decorative in this context. The published image would have an empty alt attribute.';
      }
      else {
        alt = occ.text;
        caption = 'Contextual alternative text for this occurrence.';
      }
    }

    const image = document.createElement('img');
    image.src = asset.src;
    image.alt = alt;
    image.width = 1200;
    image.height = 800;
    image.decoding = 'async';

    const functional = ctx.purpose === 'functional';
    const decorativeFunctional = functional && state.previewSource === 'contextual' && stateFor(occ, ctx) === 'decorative';
    if (functional && !decorativeFunctional) {
      const link = document.createElement('a');
      link.href = '#research';
      link.append(image);
      container.append(link);
    }
    else {
      container.append(image);
    }

    if (decorativeFunctional) {
      const warning = document.createElement('p');
      warning.className = 'field-error';
      warning.textContent = 'The link has no accessible name because the image is decorative.';
      container.append(warning);
      caption = 'Unpublishable: a linked image needs a name.';
    }

    document.querySelector('#preview-caption').textContent = caption;
    const figure = document.querySelector('.occurrence-preview');
    figure.dataset.previewSource = state.previewSource;
  }

  function markupFor() {
    const occ = occurrence();
    const ctx = context();
    const asset = assetFor(occ);
    const value = state.previewSource === 'shared' ? 'shared' : stateFor(occ, ctx);
    const prefix = state.previewSource === 'shared'
      ? '<!-- Shared default preview: this is the conventional behaviour, not a contextual review. -->\n'
      : '';

    if (state.previewSource === 'contextual' && value === 'review') {
      return '<!-- Unresolved: no publishable <img> markup until the alternative text is reviewed. -->\n';
    }
    if (ctx.purpose === 'functional' && value === 'decorative') {
      return '<!-- Unpublishable: a linked image with no visible link name and no alternative text. -->\n';
    }

    const alt = value === 'shared' ? asset.defaultAlt : (value === 'decorative' ? '' : occ.text);
    const image = `<img\n  src="${escapeHtml(asset.src)}"\n  alt="${escapeHtml(alt)}"\n>`;
    if (ctx.purpose === 'functional' && value !== 'decorative') {
      return `${prefix}<a href="#research">\n  ${image.replace(/\n/g, '\n  ')}\n</a>`;
    }
    return prefix + image;
  }

  function dataFor() {
    const occ = occurrence();
    const ctx = context();
    const asset = assetFor(occ);
    const value = stateFor(occ, ctx);
    return {
      media_id: asset.id,
      usage_id: `article-001-image-${ctx.id}`,
      context: {
        id: ctx.id,
        purpose: ctx.purpose,
        title: ctx.title,
      },
      alternative: {
        mode: state.previewSource === 'shared' ? 'shared' : occ.mode,
        text: state.previewSource === 'shared' ? asset.defaultAlt : (value === 'decorative' ? null : (occ.text || null)),
        review_status: state.previewSource === 'shared' ? 'not-reviewed' : (occ.reviewed ? 'reviewed' : 'unreviewed'),
        language: occ.language,
      },
      shared_asset: {
        default_alt: asset.defaultAlt,
      },
      notes: occ.notes || null,
    };
  }

  function renderMarkup() {
    document.querySelector('#markup-output').textContent = markupFor();
    document.querySelector('#json-output').textContent = JSON.stringify(dataFor(), null, 2);
  }

  function checkerFindings() {
    const findings = [];
    Object.keys(contexts).forEach((key) => {
      const occ = state.occurrences[key];
      const ctx = contexts[key];
      const value = stateFor(occ, ctx);

      if (value === 'review') {
        findings.push({
          severity: 'human',
          label: `${ctx.label}: alternative text requires review`,
          detail: 'A person must decide the purpose in this context.',
        });
      }
      if (occ.mode === 'contextual' && occ.text.trim() === '') {
        findings.push({
          severity: 'fail',
          label: `${ctx.label}: missing alternative text`,
          detail: 'The contextual mode has no text.',
        });
      }
      if (occ.mode === 'contextual' && /\.(jpe?g|png|gif|svg|webp)\b/i.test(occ.text)) {
        findings.push({
          severity: 'warn',
          label: `${ctx.label}: possible filename as alternative text`,
          detail: 'The text looks like a filename, not a description of purpose.',
        });
      }
      if (ctx.purpose === 'functional' && stateFor(occ, ctx) === 'decorative') {
        findings.push({
          severity: 'fail',
          label: `${ctx.label}: linked image has no accessible name`,
          detail: 'The image is the only content of the link and is marked decorative.',
        });
      }
      if (value === 'decorative') {
        findings.push({
          severity: 'pass',
          label: `${ctx.label}: explicitly decorative`,
          detail: 'The author recorded a decision. This is not a claim that the image is unimportant.',
        });
      }
      if (value === 'contextual') {
        findings.push({
          severity: 'human',
          label: `${ctx.label}: contextual text is present and reviewed`,
          detail: 'The checker cannot decide whether the text is meaningful in context.',
        });
      }
    });

    legacyExamples.forEach((example) => {
      if (example.state === 'review' || example.state === 'unknown') {
        findings.push({
          severity: 'human',
          label: `${example.label}: historical intent unknown`,
          detail: 'Do not assume decorative. Preserve the content and flag it for review.',
        });
      }
      if (example.state === 'heuristic') {
        findings.push({
          severity: 'warn',
          label: `${example.label}: possible filename as alternative text`,
          detail: 'A person should review the text; the checker does not rewrite content automatically.',
        });
      }
    });

    return findings;
  }

  function renderChecker() {
    const list = document.querySelector('#checker-results');
    list.textContent = '';
    checkerFindings().forEach((finding) => {
      const item = document.createElement('li');
      item.className = `checker-item checker-item--${finding.severity}`;
      const label = document.createElement('span');
      label.className = 'checker-item__label';
      const prefix = finding.severity === 'fail' ? 'Failure: ' : finding.severity === 'warn' ? 'Warning: ' : finding.severity === 'human' ? 'Review: ' : 'Pass: ';
      label.textContent = prefix + finding.label;
      const detail = document.createElement('span');
      detail.className = 'checker-item__meta';
      detail.textContent = finding.detail;
      item.append(label, detail);
      list.append(item);
    });
  }

  function renderHistory() {
    const list = document.querySelector('#history-list');
    list.textContent = '';
    if (!state.history.length) {
      const item = document.createElement('li');
      item.textContent = 'No saved changes yet.';
      list.append(item);
      return;
    }
    state.history.slice(-5).reverse().forEach((entry) => {
      const item = document.createElement('li');
      item.textContent = `${entry.label} — ${entry.at}`;
      list.append(item);
    });
  }

  function renderSuggestion() {
    const panel = document.querySelector('#ai-suggestion');
    if (!state.suggestion) {
      panel.hidden = true;
      return;
    }
    panel.hidden = false;
    document.querySelector('#ai-suggestion-text').textContent = state.suggestion.text;
    document.querySelector('#apply-suggestion').hidden = !state.suggestion.apply;
  }

  function renderAll() {
    renderMediaGrid();
    renderSharedMetadata();
    renderOccurrence();
    renderPreview();
    renderMarkup();
    renderChecker();
    renderHistory();
    updateOutline();
  }

  // ---------------------------------------------------------------------
  // Events.

  document.querySelectorAll('input[name="context"]').forEach((input) => {
    input.addEventListener('change', () => {
      if (!input.checked) {
        return;
      }
      state.currentContext = input.value;
      const occ = occurrence();
      if (context().purpose === 'functional' && occ.mode === 'decorative') {
        occ.mode = 'review';
        occ.reviewed = false;
      }
      state.altError = '';
      state.suggestion = null;
      renderSuggestion();
      renderOccurrence();
      renderPreview();
      renderMarkup();
      renderChecker();
      updateOutline();
      announce(`Editing the ${context().label} occurrence.`);
    });
  });

  document.querySelectorAll('input[name="alt-mode"]').forEach((input) => {
    input.addEventListener('change', () => {
      if (input.checked) {
        setMode(input.value);
        announce(`Decision set to ${input.value === 'review' ? 'needs review' : input.value === 'contextual' ? 'contextual alternative text' : 'decorative'}.`);
      }
    });
  });

  const altField = document.querySelector('#occurrence-alt');
  altField.addEventListener('input', () => {
    occurrence().text = altField.value;
    state.altError = '';
    renderOccurrence();
    renderPreview();
    renderMarkup();
    renderChecker();
  });

  document.querySelector('#reviewed').addEventListener('change', (event) => {
    occurrence().reviewed = event.target.checked;
    renderOccurrence();
    renderPreview();
    renderMarkup();
    renderChecker();
  });

  document.querySelector('#occurrence-language').addEventListener('change', (event) => {
    occurrence().language = event.target.value;
    renderMarkup();
    announce(`Content language set to ${event.target.value}.`);
  });

  document.querySelector('#occurrence-notes').addEventListener('input', (event) => {
    occurrence().notes = event.target.value;
    renderMarkup();
  });

  document.querySelector('#save-shared').addEventListener('click', () => {
    const field = document.querySelector('#shared-default-alt');
    assets[state.selectedAsset].defaultAlt = field.value.trim();
    document.querySelector('#shared-alt-readout').textContent = assets[occurrence().assetId].defaultAlt;
    renderPreview();
    renderMarkup();
    announce('Shared default saved (simulated). Reviewed contextual occurrences were not changed.');
  });

  document.querySelector('#save-occurrence').addEventListener('click', () => {
    const occ = occurrence();
    const ctx = context();
    if (ctx.purpose === 'functional' && occ.mode === 'decorative') {
      state.altError = 'A linked image needs a name. Provide contextual text or add a visible link name.';
      renderOccurrence();
      announce('The linked image has no accessible name.');
      return;
    }
    if (occ.mode === 'contextual' && occ.text.trim() === '') {
      state.altError = 'Enter contextual alternative text or choose another decision.';
      renderOccurrence();
      altField.focus();
      announce('Alternative text is required for this decision.');
      return;
    }
    if (occ.mode !== 'review' && !occ.reviewed) {
      document.querySelector('#reviewed').focus();
      announce('Confirm that you reviewed this image in this context.');
      return;
    }
    state.history.push({
      context: state.currentContext,
      before: clone(state.saved[state.currentContext]),
      label: `${ctx.label}: saved`,
      at: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    });
    state.saved[state.currentContext] = clone(occ);
    renderHistory();
    announce(occ.mode === 'review'
      ? 'Saved with review required (simulated). This occurrence is not publishable.'
      : 'Occurrence saved (simulated). The shared asset is unchanged.');
  });

  document.querySelector('#reset-occurrence').addEventListener('click', () => {
    const current = occurrence();
    state.history.push({
      context: state.currentContext,
      before: clone(state.saved[state.currentContext]),
      label: `${context().label}: override reset`,
      at: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    });
    state.occurrences[state.currentContext] = { ...initialOccurrences[state.currentContext], mode: 'review', text: '', reviewed: false };
    state.saved[state.currentContext] = clone(state.occurrences[state.currentContext]);
    state.altError = '';
    state.suggestion = null;
    renderSuggestion();
    renderAll();
    announce('Override reset. This occurrence now needs review.');
  });

  document.querySelector('#undo-change').addEventListener('click', () => {
    const entry = state.history.pop();
    if (!entry) {
      announce('There is no saved change to undo.');
      return;
    }
    state.occurrences[entry.context] = entry.before;
    state.saved[entry.context] = clone(entry.before);
    state.currentContext = entry.context;
    document.querySelectorAll('input[name="context"]').forEach((input) => {
      input.checked = input.value === entry.context;
    });
    renderAll();
    announce('Last change undone.');
  });

  document.querySelector('#suggest-alt').addEventListener('click', () => {
    const ctx = context();
    if (ctx.purpose === 'decorative') {
      state.suggestion = {
        apply: false,
        text: 'Simulated AI: this context appears decorative, but the assistant cannot confirm that from the image alone. Ask the author whether the image adds information. No text was applied.',
      };
    }
    else if (ctx.purpose === 'functional') {
      state.suggestion = {
        apply: true,
        text: `Simulated AI suggestion: "${ctx.suggested}" — based on the link destination, not a visual description. Review it before use.`,
      };
    }
    else {
      state.suggestion = {
        apply: true,
        text: `Simulated AI suggestion: "${ctx.suggested}" — based on the image, the surrounding article and the heading. It is a suggestion, not a review.`,
      };
    }
    renderSuggestion();
    announce('Simulated AI suggestion shown. No image or text left this page.');
  });

  document.querySelector('#apply-suggestion').addEventListener('click', () => {
    if (!state.suggestion || !state.suggestion.apply) {
      return;
    }
    const suggested = contexts[state.currentContext].suggested;
    const occ = occurrence();
    occ.mode = 'contextual';
    occ.text = suggested;
    occ.reviewed = false;
    state.altError = '';
    state.suggestion = null;
    renderSuggestion();
    renderOccurrence();
    renderPreview();
    renderMarkup();
    renderChecker();
    announce('Suggestion applied. The occurrence still needs review.');
  });

  document.querySelector('#dismiss-suggestion').addEventListener('click', () => {
    state.suggestion = null;
    renderSuggestion();
  });

  document.querySelectorAll('input[name="preview-source"]').forEach((input) => {
    input.addEventListener('change', () => {
      if (!input.checked) {
        return;
      }
      state.previewSource = input.value;
      savePreferences();
      renderPreview();
      renderMarkup();
      announce(state.previewSource === 'shared'
        ? 'Previewing the shared default. This is the conventional behaviour, not a contextual review.'
        : 'Previewing the contextual occurrence.');
    });
  });

  document.querySelector('#compare-toggle').addEventListener('click', () => {
    state.previewSource = state.previewSource === 'shared' ? 'contextual' : 'shared';
    document.querySelectorAll('input[name="preview-source"]').forEach((input) => {
      input.checked = input.value === state.previewSource;
    });
    savePreferences();
    renderPreview();
    renderMarkup();
    document.querySelector('#compare-toggle').textContent = state.previewSource === 'shared'
      ? 'Show the same occurrence with contextual text'
      : 'Show the same occurrence with the shared default';
    announce(state.previewSource === 'shared'
      ? 'Shared default preview. The same image now uses the Media Library description.'
      : 'Contextual preview restored.');
  });

  document.querySelector('#run-checker').addEventListener('click', () => {
    renderChecker();
    announce('Checker updated. Failures, warnings and human-review decisions are listed separately.');
  });

  document.querySelector('#legacy-policy').addEventListener('change', (event) => {
    const messages = {
      advisory: 'Existing content is unchanged. New and changed images show warnings; publication is not blocked.',
      new: 'Newly inserted images need a decision before save. Existing content is unchanged.',
      modified: 'An occurrence whose alternative text changes needs review. Unrelated edits do not trigger remediation of historical images.',
      block: 'Publication is blocked when an occurrence has no accessible decision. This is an explicit organisational opt-in.',
    };
    document.querySelector('#legacy-effect').textContent = messages[event.target.value];
    announce('Legacy policy updated.');
  });

  document.querySelector('#copy-markup').addEventListener('click', async () => {
    await copyText(document.querySelector('#markup-output').textContent, 'HTML');
  });

  document.querySelector('#copy-json').addEventListener('click', async () => {
    await copyText(document.querySelector('#json-output').textContent, 'JSON');
  });

  async function copyText(text, label) {
    try {
      await navigator.clipboard.writeText(text);
      announce(`${label} copied to the clipboard.`);
    }
    catch (error) {
      announce(`Could not copy the ${label}. Select the text in the panel instead.`);
    }
  }

  document.querySelector('#save-demo').addEventListener('click', () => {
    const unresolved = Object.keys(contexts).filter((key) => stateFor(state.occurrences[key], contexts[key]) === 'review').length;
    const blocking = document.querySelector('#legacy-policy').value === 'block' && unresolved > 0;
    announce(blocking
      ? `Publication blocked (simulated): ${unresolved} image occurrence still needs review.`
      : `Article saved (simulated). ${unresolved} occurrence(s) still need review; nothing was published or sent.`);
  });

  document.querySelector('#outline-hide').addEventListener('click', () => setOutlineEnabled(false, true));
  outlineToggle.addEventListener('change', () => setOutlineEnabled(outlineToggle.checked));

  outlineList.addEventListener('click', (event) => {
    const link = event.target.closest('a[data-section-id]');
    if (!link) {
      return;
    }
    event.preventDefault();
    navigateTo(link.dataset.sectionId);
  });

  document.querySelectorAll('input[name="appearance"]').forEach((input) => {
    input.addEventListener('change', () => {
      if (!input.checked) {
        return;
      }
      state.appearance = input.value;
      document.documentElement.dataset.theme = state.appearance;
      savePreferences();
      announce(`Appearance set to ${state.appearance}.`);
    });
  });

  document.querySelectorAll('input[name="direction"]').forEach((input) => {
    input.addEventListener('change', () => {
      if (!input.checked) {
        return;
      }
      state.direction = input.value;
      document.documentElement.dir = state.direction;
      savePreferences();
      announce(state.direction === 'rtl' ? 'Reading direction set to right to left.' : 'Reading direction set to left to right.');
    });
  });

  document.querySelector('#reset-demo').addEventListener('click', () => {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    }
    catch (error) {
      // Reload still resets in-memory state.
    }
    window.location.reload();
  });

  window.addEventListener('popstate', () => {
    if (!window.location.hash) {
      return;
    }
    const section = document.getElementById(window.location.hash.slice(1));
    if (section && form.contains(section)) {
      openSectionAndAncestors(section);
      setCurrent(section.id);
      scrollTo(section);
    }
  });

  // ---------------------------------------------------------------------
  // Initial state and preferences.

  loadPreferences();
  document.documentElement.dataset.theme = state.appearance;
  document.documentElement.dir = state.direction;
  document.querySelectorAll('input[name="appearance"]').forEach((input) => {
    input.checked = input.value === state.appearance;
  });
  document.querySelectorAll('input[name="direction"]').forEach((input) => {
    input.checked = input.value === state.direction;
  });
  document.querySelectorAll('input[name="preview-source"]').forEach((input) => {
    input.checked = input.value === state.previewSource;
  });
  document.querySelector('#compare-toggle').textContent = state.previewSource === 'shared'
    ? 'Show the same occurrence with contextual text'
    : 'Show the same occurrence with the shared default';

  buildOutline();
  setOutlineEnabled(state.outlineEnabled, false, false);
  setCurrent(outlineSections()[0]?.id);
  renderAll();
  window.contextualAltTextMetrics = {
    init_ms: performance.now() - metricsStart,
    outline_links: outlineList.querySelectorAll('a[data-section-id]').length,
    dom_nodes: document.querySelectorAll('*').length,
  };
  announce('Prototype ready. The cycling occurrence needs review.');
})();
