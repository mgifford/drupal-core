/*
 * Standalone Form Outline prototype.
 *
 * No framework, no network requests. The outline is generated from explicit
 * [data-outline-section] metadata in the form, never from arbitrary headings.
 */
(function () {
  'use strict';

  const STORAGE_KEY = 'drupal-form-outline-prototype';
  const form = document.querySelector('#demo-article-form');
  const workspace = document.querySelector('#workspace');
  const nav = document.querySelector('#form-outline');
  const outlineList = document.querySelector('#outline-list');
  const statusRegion = document.querySelector('#demo-status');
  const outlineToggle = document.querySelector('#outline-enabled');
  const outlineHide = document.querySelector('#outline-hide');
  const errorSummary = document.querySelector('#error-summary');
  const errorSummaryHeading = document.querySelector('#error-summary-heading');
  const errorList = document.querySelector('#error-list');
  const componentsList = document.querySelector('#components-list');
  const addComponentButton = document.querySelector('#add-component');
  const componentTemplate = document.querySelector('#component-template');
  const saveButton = document.querySelector('#save-demo');
  const previewButton = document.querySelector('#preview-demo');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  if (!form || !nav || !outlineList) {
    return;
  }

  const state = {
    enabled: true,
    theme: 'system',
    direction: 'ltr',
    sectionMode: 'default',
    currentId: null,
    errors: new Map(),
    componentCounter: 3,
    observer: null,
    visible: new Set(),
  };

  const metrics = {
    init_ms: null,
    last_build_ms: null,
    build_count: 0,
    outline_links: 0,
    section_count: 0,
  };
  window.formOutlineMetrics = metrics;

  const ERROR_FOR = {
    'alt-text': 'alt-text-error',
    'body': 'body-error',
    'tags-fieldset': 'tags-error',
    'menu-title': 'menu-title-error',
    'url-alias': 'url-alias-error',
  };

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
      // Preferences are optional. The prototype still works without storage.
    }
  }

  function safeRemove(key) {
    try {
      window.localStorage.removeItem(key);
    }
    catch (error) {
      // Nothing to clear.
    }
  }

  function loadPreferences() {
    const stored = safeGet(STORAGE_KEY);
    if (!stored) {
      return;
    }
    try {
      const prefs = JSON.parse(stored);
      if (typeof prefs.enabled === 'boolean') {
        state.enabled = prefs.enabled;
      }
      if (['system', 'light', 'dark'].includes(prefs.theme)) {
        state.theme = prefs.theme;
      }
      if (['ltr', 'rtl'].includes(prefs.direction)) {
        state.direction = prefs.direction;
      }
      if (['default', 'expanded', 'collapsed'].includes(prefs.sectionMode)) {
        state.sectionMode = prefs.sectionMode;
      }
    }
    catch (error) {
      // Ignore malformed preferences.
    }
  }

  function savePreferences() {
    safeSet(STORAGE_KEY, JSON.stringify({
      enabled: state.enabled,
      theme: state.theme,
      direction: state.direction,
      sectionMode: state.sectionMode,
    }));
  }

  function announce(message) {
    if (statusRegion) {
      statusRegion.textContent = '';
      // A short defer makes repeated messages announce reliably.
      window.setTimeout(() => {
        statusRegion.textContent = message;
      }, 20);
    }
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

  function sectionElements() {
    return Array.from(form.querySelectorAll('[data-outline-section]')).filter((section) => {
      if (!(section instanceof HTMLElement)) {
        return false;
      }
      if (section.hidden || section.getAttribute('aria-hidden') === 'true') {
        return false;
      }
      return !section.closest('[hidden]');
    });
  }

  function labelFor(section) {
    const explicit = section.getAttribute('data-outline-label');
    if (explicit) {
      return explicit.trim();
    }
    const title = section.querySelector('.section-title, .component-title');
    if (title && title.textContent.trim()) {
      return title.textContent.trim();
    }
    const legend = section.querySelector('legend');
    if (legend && legend.textContent.trim()) {
      return legend.textContent.trim();
    }
    const heading = section.querySelector('h2, h3');
    if (heading && heading.textContent.trim()) {
      return heading.textContent.trim();
    }
    return 'Untitled section';
  }

  function ensureStableIds(sections) {
    sections.forEach((section, index) => {
      if (!section.id) {
        section.id = `form-outline-section-${index + 1}`;
      }
    });
  }

  function buildOutline() {
    const started = performance.now();
    const sections = sectionElements();
    ensureStableIds(sections);

    const byParent = new Map();
    sections.forEach((section) => {
      const parent = section.parentElement ? section.parentElement.closest('[data-outline-section]') : null;
      const key = parent && form.contains(parent) ? parent.id : '';
      if (!byParent.has(key)) {
        byParent.set(key, []);
      }
      byParent.get(key).push({
        id: section.id,
        label: labelFor(section),
        element: section,
      });
    });

    outlineList.textContent = '';
    const render = (parentId, list) => {
      const children = byParent.get(parentId) || [];
      children.forEach((child) => {
        const item = document.createElement('li');
        const link = document.createElement('a');
        link.className = 'outline-link';
        link.href = `#${child.id}`;
        link.dataset.sectionId = child.id;

        const currentMarker = document.createElement('span');
        currentMarker.className = 'outline-current-marker';
        currentMarker.setAttribute('aria-hidden', 'true');
        currentMarker.textContent = '▸';

        const errorMarker = document.createElement('span');
        errorMarker.className = 'outline-error-marker';
        errorMarker.setAttribute('aria-hidden', 'true');
        errorMarker.textContent = '!';

        const label = document.createElement('span');
        label.className = 'outline-label';
        label.textContent = child.label;

        const error = document.createElement('span');
        error.className = 'outline-error';
        error.hidden = true;

        link.append(currentMarker, errorMarker, label, error);
        item.append(link);

        if ((byParent.get(child.id) || []).length) {
          const sublist = document.createElement('ol');
          render(child.id, sublist);
          item.append(sublist);
        }
        list.append(item);
      });
    };
    render('', outlineList);

    observeSections(sections);
    updateErrorIndicators();
    setCurrent(state.currentId);
    metrics.last_build_ms = performance.now() - started;
    metrics.build_count += 1;
    metrics.outline_links = outlineList.querySelectorAll('a[data-section-id]').length;
    metrics.section_count = sections.length;
  }

  function observeSections(sections) {
    if (!('IntersectionObserver' in window)) {
      return;
    }
    if (state.observer) {
      state.observer.disconnect();
    }
    state.visible.clear();
    state.observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          state.visible.add(entry.target.id);
        }
        else {
          state.visible.delete(entry.target.id);
        }
      });
      const all = sectionElements();
      const visible = all.filter((section) => state.visible.has(section.id));
      const current = visible.length ? visible[visible.length - 1] : null;
      if (current) {
        setCurrent(current.id);
      }
    }, {
      root: null,
      rootMargin: '-8% 0px -62% 0px',
      threshold: 0,
    });
    sections.forEach((section) => state.observer.observe(section));
  }

  function setCurrent(id) {
    state.currentId = id || null;
    outlineList.querySelectorAll('a[data-section-id]').forEach((link) => {
      if (state.currentId && link.dataset.sectionId === state.currentId) {
        link.setAttribute('aria-current', 'location');
      }
      else {
        link.removeAttribute('aria-current');
      }
    });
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

  function focusTarget(section) {
    if (!section) {
      return null;
    }
    if (section.tagName === 'DETAILS') {
      return section.querySelector(':scope > summary');
    }
    const title = section.querySelector('.section-title, .component-title');
    if (title) {
      title.setAttribute('tabindex', '-1');
      return title;
    }
    const legend = section.querySelector('legend');
    if (legend) {
      legend.setAttribute('tabindex', '-1');
      return legend;
    }
    const heading = section.querySelector('h2, h3');
    if (heading) {
      heading.setAttribute('tabindex', '-1');
      return heading;
    }
    section.setAttribute('tabindex', '-1');
    return section;
  }

  function navigateToSection(id, options = {}) {
    const section = document.getElementById(id);
    if (!section || !form.contains(section) || !section.hasAttribute('data-outline-section')) {
      return;
    }
    openSectionAndAncestors(section);
    const target = focusTarget(section);
    if (options.focus !== false && target) {
      target.focus({ preventScroll: true });
    }
    scrollTo(section);
    setCurrent(id);
    try {
      window.history.pushState(null, '', `#${id}`);
    }
    catch (error) {
      // History is optional in some embedded contexts.
    }
  }

  function focusField(fieldId) {
    const field = document.getElementById(fieldId);
    if (!field) {
      return;
    }
    const section = field.closest('[data-outline-section]');
    if (section) {
      openSectionAndAncestors(section);
      setCurrent(section.id);
    }
    let focusable = field;
    if (!field.matches('input, select, textarea, button, a[href]')) {
      focusable = field.querySelector('input, select, textarea, button, a[href]') || field;
      if (focusable === field && !field.hasAttribute('tabindex')) {
        field.setAttribute('tabindex', '-1');
      }
    }
    focusable.focus({ preventScroll: true });
    scrollTo(section || field);
  }

  function errorElement(fieldId) {
    const id = ERROR_FOR[fieldId];
    return id ? document.getElementById(id) : null;
  }

  function addDescribedBy(field, id) {
    const current = (field.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
    if (!current.includes(id)) {
      current.push(id);
      field.setAttribute('aria-describedby', current.join(' '));
    }
  }

  function removeDescribedBy(field, id) {
    const current = (field.getAttribute('aria-describedby') || '').split(/\s+/).filter((value) => value && value !== id);
    if (current.length) {
      field.setAttribute('aria-describedby', current.join(' '));
    }
    else {
      field.removeAttribute('aria-describedby');
    }
  }

  function setError(fieldId, message) {
    const field = document.getElementById(fieldId);
    const error = errorElement(fieldId);
    if (!field || !error) {
      return;
    }
    if (field.tagName === 'FIELDSET') {
      field.setAttribute('data-invalid', 'true');
    }
    else {
      field.setAttribute('aria-invalid', 'true');
    }
    addDescribedBy(field, error.id);
    error.textContent = message;
    error.hidden = false;
    state.errors.set(fieldId, message);
  }

  function clearError(fieldId) {
    const field = document.getElementById(fieldId);
    const error = errorElement(fieldId);
    if (field) {
      field.removeAttribute('aria-invalid');
      field.removeAttribute('data-invalid');
      if (error) {
        removeDescribedBy(field, error.id);
      }
    }
    if (error) {
      error.textContent = '';
      error.hidden = true;
    }
    state.errors.delete(fieldId);
  }

  function labelForField(fieldId) {
    const field = document.getElementById(fieldId);
    if (!field) {
      return fieldId;
    }
    if (field.tagName === 'FIELDSET') {
      const legend = field.querySelector('legend');
      return legend ? legend.textContent.replace(/\*/g, '').trim() : fieldId;
    }
    const label = Array.from(form.querySelectorAll('label')).find((candidate) => candidate.htmlFor === fieldId);
    return label ? label.textContent.replace(/\*/g, '').trim() : fieldId;
  }

  function updateErrorIndicators() {
    const invalid = Array.from(form.querySelectorAll('[aria-invalid="true"], [data-invalid="true"]'));
    sectionElements().forEach((section) => {
      const count = section.querySelectorAll('[aria-invalid="true"], [data-invalid="true"]').length;
      const link = outlineList.querySelector(`a[data-section-id="${section.id}"]`);
      if (link) {
        const error = link.querySelector('.outline-error');
        if (error) {
          error.textContent = count ? `${count} ${count === 1 ? 'error' : 'errors'}` : '';
          error.hidden = count === 0;
        }
        link.classList.toggle('has-error', count > 0);
      }
      const badge = section.querySelector('[data-section-error]');
      if (badge) {
        badge.textContent = count ? `${count} ${count === 1 ? 'error' : 'errors'}` : '';
        badge.hidden = count === 0;
      }
    });

    if (state.errors.size) {
      errorList.textContent = '';
      state.errors.forEach((message, fieldId) => {
        const item = document.createElement('li');
        const link = document.createElement('a');
        link.href = `#${fieldId}`;
        link.dataset.errorTarget = fieldId;
        link.textContent = `${labelForField(fieldId)}: ${message}`;
        item.append(link);
        errorList.append(item);
      });
      errorSummaryHeading.textContent = `${state.errors.size} ${state.errors.size === 1 ? 'error needs' : 'errors need'} attention`;
      errorSummary.hidden = false;
    }
    else {
      errorSummary.hidden = true;
      errorSummaryHeading.textContent = 'Errors need attention';
      errorList.textContent = '';
    }

    return invalid;
  }

  function showErrorSummary(focus) {
    updateErrorIndicators();
    if (!errorSummary.hidden) {
      if (focus) {
        errorSummary.focus({ preventScroll: true });
        scrollTo(errorSummary);
      }
    }
  }

  function simulateErrors() {
    ['alt-text', 'tags-fieldset', 'menu-title', 'url-alias'].forEach(clearError);

    setError('alt-text', 'Alternative text is required.');
    setError('tags-fieldset', 'Select at least one tag for this demonstration.');
    const menuCheckbox = document.getElementById('provide-menu-link');
    if (menuCheckbox) {
      menuCheckbox.checked = true;
    }
    setError('menu-title', 'Menu link title is required when a menu link is provided.');
    const alias = document.getElementById('url-alias');
    if (alias) {
      alias.value = 'invalid alias with spaces';
    }
    setError('url-alias', 'The alias must use lowercase letters, numbers and hyphens, with no spaces.');

    showErrorSummary(false);
    announce('4 validation errors simulated. Use the form outline or the error summary to find them.');
  }

  function focusFirstError() {
    const first = state.errors.keys().next();
    if (!first.done) {
      focusField(first.value);
    }
  }

  function setAllSections(open) {
    const active = document.activeElement;
    const activeSection = active && active.closest ? active.closest('details[data-outline-section]') : null;
    if (!open && activeSection && activeSection.open) {
      const summary = activeSection.querySelector(':scope > summary');
      if (summary) {
        summary.focus({ preventScroll: true });
      }
    }
    form.querySelectorAll('details[data-outline-section]').forEach((details) => {
      details.open = open;
    });
    state.sectionMode = open ? 'expanded' : 'collapsed';
    savePreferences();
    announce(open ? 'All sections expanded.' : 'All sections collapsed.');
  }

  function setOutlineEnabled(enabled, message) {
    state.enabled = enabled;
    nav.hidden = !enabled;
    workspace.classList.toggle('is-outline-hidden', !enabled);
    outlineToggle.checked = enabled;
    if (enabled) {
      buildOutline();
    }
    else {
      setCurrent(null);
    }
    savePreferences();
    if (message !== false) {
      announce(enabled ? 'Form outline shown. Form content is unchanged.' : 'Form outline hidden. Form content is unchanged.');
    }
  }

  function moveComponent(component, direction) {
    const parent = component.parentElement;
    if (!parent) {
      return;
    }
    const siblings = Array.from(parent.children).filter((child) => child.matches && child.matches('details.component'));
    const index = siblings.indexOf(component);
    const target = siblings[index + direction];
    if (!target) {
      announce(direction < 0 ? 'This component is already first.' : 'This component is already last.');
      return;
    }
    if (direction < 0) {
      parent.insertBefore(component, target);
    }
    else {
      parent.insertBefore(target, component);
    }
    buildOutline();
    const summary = component.querySelector(':scope > summary');
    if (summary) {
      summary.focus({ preventScroll: true });
    }
    scrollTo(component);
    announce('Component moved. The outline order is updated.');
  }

  function removeComponent(component) {
    if (!component) {
      return;
    }
    const parent = component.parentElement;
    const next = component.nextElementSibling || component.previousElementSibling;
    const label = labelFor(component);
    component.remove();
    buildOutline();
    const focusTarget = next && next.matches && next.matches('details.component')
      ? next.querySelector(':scope > summary')
      : addComponentButton;
    if (focusTarget) {
      focusTarget.focus({ preventScroll: true });
      scrollTo(focusTarget);
    }
    announce(`${label} removed. The outline is updated.`);
  }

  function addComponent() {
    if (!componentTemplate || !componentsList) {
      return;
    }
    state.componentCounter += 1;
    const fragment = componentTemplate.content.cloneNode(true);
    const component = fragment.querySelector('details.component');
    if (!component) {
      return;
    }
    const number = state.componentCounter;
    component.id = `component-new-${number}`;
    component.dataset.outlineLabel = `New component ${number}`;
    component.dataset.addedComponent = 'true';
    component.open = true;
    component.querySelector('.component-title').textContent = `New component ${number}`;

    Array.from(component.querySelectorAll('.form-item')).forEach((item, index) => {
      const input = item.querySelector('input, textarea, select');
      const label = item.querySelector('label');
      if (!input) {
        return;
      }
      const id = `component-new-${number}-field-${index + 1}`;
      input.id = id;
      input.name = `components[new-${number}][field-${index + 1}]`;
      if (label) {
        label.htmlFor = id;
      }
    });

    componentsList.append(component);
    buildOutline();
    const summary = component.querySelector('summary');
    if (summary) {
      summary.focus({ preventScroll: true });
    }
    scrollTo(component);
    announce(`New component ${number} added. The outline is updated.`);
  }

  function restorePreferencesToControls() {
    const theme = document.querySelector(`input[name="appearance"][value="${state.theme}"]`);
    if (theme) {
      theme.checked = true;
    }
    const direction = document.querySelector(`input[name="direction"][value="${state.direction}"]`);
    if (direction) {
      direction.checked = true;
    }
    outlineToggle.checked = state.enabled;
    document.documentElement.dir = state.direction;
    document.documentElement.dataset.theme = state.theme;
  }

  function applySectionMode() {
    if (state.sectionMode === 'default') {
      return;
    }
    const open = state.sectionMode === 'expanded';
    form.querySelectorAll('details[data-outline-section]').forEach((details) => {
      details.open = open;
    });
  }

  function resetDemo() {
    safeRemove(STORAGE_KEY);
    window.location.reload();
  }

  function init() {
    loadPreferences();
    restorePreferencesToControls();
    applySectionMode();
    setOutlineEnabled(state.enabled, false);
    buildOutline();
    updateErrorIndicators();
    if (!state.currentId) {
      const first = sectionElements()[0];
      if (first) {
        setCurrent(first.id);
      }
    }

    if (window.location.hash) {
      const id = window.location.hash.slice(1);
      const section = document.getElementById(id);
      if (section && form.contains(section) && section.hasAttribute('data-outline-section')) {
        openSectionAndAncestors(section);
        setCurrent(id);
        window.setTimeout(() => scrollTo(section), 0);
      }
    }
  }

  // Outline link activation.
  outlineList.addEventListener('click', (event) => {
    const link = event.target.closest('a[data-section-id]');
    if (!link) {
      return;
    }
    event.preventDefault();
    navigateToSection(link.dataset.sectionId);
  });

  outlineToggle.addEventListener('change', () => {
    setOutlineEnabled(outlineToggle.checked);
  });

  outlineHide.addEventListener('click', () => {
    setOutlineEnabled(false);
    outlineToggle.focus();
  });

  document.querySelector('#collapse-all').addEventListener('click', () => setAllSections(false));
  document.querySelector('#expand-all').addEventListener('click', () => setAllSections(true));
  document.querySelector('#simulate-errors').addEventListener('click', simulateErrors);
  document.querySelector('#reset-demo').addEventListener('click', resetDemo);

  document.querySelectorAll('input[name="appearance"]').forEach((input) => {
    input.addEventListener('change', () => {
      if (!input.checked) {
        return;
      }
      state.theme = input.value;
      document.documentElement.dataset.theme = state.theme;
      savePreferences();
      announce(`Appearance set to ${state.theme}.`);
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

  errorList.addEventListener('click', (event) => {
    const link = event.target.closest('a[data-error-target]');
    if (!link) {
      return;
    }
    event.preventDefault();
    focusField(link.dataset.errorTarget);
  });

  form.addEventListener('input', (event) => {
    const field = event.target;
    if (field && field.id && state.errors.has(field.id)) {
      clearError(field.id);
      updateErrorIndicators();
    }
    if (field && field.name === 'tags[]') {
      const anyChecked = Array.from(form.querySelectorAll('input[name="tags[]"]')).some((checkbox) => checkbox.checked);
      if (anyChecked) {
        clearError('tags-fieldset');
        updateErrorIndicators();
      }
    }
  });

  form.addEventListener('change', (event) => {
    const field = event.target;
    if (field && field.name === 'tags[]') {
      const anyChecked = Array.from(form.querySelectorAll('input[name="tags[]"]')).some((checkbox) => checkbox.checked);
      if (anyChecked) {
        clearError('tags-fieldset');
        updateErrorIndicators();
      }
    }
    if (field && field.id === 'provide-menu-link' && !field.checked) {
      clearError('menu-title');
      updateErrorIndicators();
    }
  });

  form.addEventListener('click', (event) => {
    const action = event.target.closest('[data-component-action]');
    if (!action) {
      return;
    }
    const component = action.closest('details.component');
    if (!component) {
      return;
    }
    const direction = action.dataset.componentAction;
    if (direction === 'remove') {
      removeComponent(component);
    }
    else {
      moveComponent(component, direction === 'up' ? -1 : 1);
    }
  });

  addComponentButton.addEventListener('click', addComponent);

  saveButton.addEventListener('click', () => {
    if (state.errors.size) {
      showErrorSummary(true);
      announce('The form has errors. Focus moved to the error summary.');
      return;
    }
    announce('Saved (simulated). No data was sent.');
  });

  previewButton.addEventListener('click', () => {
    announce('Preview simulated. No data was sent.');
  });

  window.addEventListener('popstate', () => {
    if (!window.location.hash) {
      return;
    }
    const id = window.location.hash.slice(1);
    const section = document.getElementById(id);
    if (section && form.contains(section) && section.hasAttribute('data-outline-section')) {
      openSectionAndAncestors(section);
      setCurrent(id);
      scrollTo(section);
    }
  });

  reduceMotion.addEventListener('change', () => {
    // Scroll behaviour is read at call time; no action needed.
  });

  const initStarted = performance.now();
  init();
  metrics.init_ms = performance.now() - initStarted;
})();
