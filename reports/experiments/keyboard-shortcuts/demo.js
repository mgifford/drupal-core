(function () {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const state = {
    shortcuts: null,
    navVisible: true,
    outlineVisible: true,
    errors: new Map(),
  };

  function announce(message, tone = 'info') {
    const region = $('#shortcut-status');
    if (region) {
      region.textContent = message;
      region.dataset.tone = tone;
    }
  }

  function editorStatus(message) {
    const region = $('#editor-status');
    if (region) {
      region.textContent = message;
    }
  }

  function hydrateBindings() {
    $$('[data-binding-for]').forEach((element) => {
      const entry = state.shortcuts.effective(element.dataset.bindingFor);
      if (!entry) {
        element.textContent = 'Unknown';
        return;
      }
      element.textContent = entry.active ? entry.binding : (entry.globallyDisabled ? 'Shortcuts off' : 'No shortcut');
    });
    $$('[data-command]').forEach((element) => {
      const entry = state.shortcuts.effective(element.dataset.command);
      if (entry && entry.active) {
        element.setAttribute('aria-keyshortcuts', entry.binding);
      }
      else {
        element.removeAttribute('aria-keyshortcuts');
      }
    });
  }

  function renderHelp() {
    const rows = $('#help-rows');
    if (!rows) {
      return;
    }
    rows.textContent = '';
    state.shortcuts.allEffective().forEach((entry) => {
      const tr = document.createElement('tr');
      const command = document.createElement('th');
      command.scope = 'row';
      command.textContent = entry.command.label;
      const binding = document.createElement('td');
      binding.textContent = entry.active ? entry.binding : 'No active shortcut';
      const status = document.createElement('td');
      status.textContent = entry.globallyDisabled ? 'All optional shortcuts off' : entry.active ? (entry.source === 'user' ? 'Personal' : entry.source === 'site' ? 'Site default' : 'Drupal default') : 'Disabled';
      const chip = document.createElement('span');
      chip.className = 'state-chip';
      if (entry.source === 'user') chip.classList.add('state-chip--custom');
      if (!entry.active) chip.classList.add('state-chip--disabled');
      chip.textContent = status.textContent;
      status.textContent = '';
      status.append(chip);
      tr.append(command, binding, status);
      rows.append(tr);
    });
  }

  function closePalette() {
    const dialog = $('#command-palette');
    if (dialog?.open) {
      dialog.close();
    }
  }

  function renderPalette() {
    const query = ($('#palette-search')?.value || '').trim().toLowerCase();
    const terms = query.split(/\s+/).filter(Boolean);
    const results = state.shortcuts.commands
      .filter((command) => {
        const haystack = `${command.label} ${command.description} ${command.category} ${(command.keywords || []).join(' ')}`.toLowerCase();
        return terms.every((term) => haystack.includes(term));
      })
      .sort((a, b) => `${a.category} ${a.label}`.localeCompare(`${b.category} ${b.label}`));
    const list = $('#palette-results');
    list.textContent = '';
    results.forEach((command) => {
      const entry = state.shortcuts.effective(command.id);
      const availability = state.shortcuts.isAvailable(command);
      const item = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'palette-result';
      button.dataset.commandId = command.id;
      if (!availability.available) {
        button.setAttribute('aria-disabled', 'true');
      }
      const text = document.createElement('span');
      const label = document.createElement('span');
      label.className = 'palette-result__label';
      label.textContent = command.label;
      const meta = document.createElement('span');
      meta.className = 'palette-result__meta';
      meta.textContent = availability.available
        ? `${command.category} · ${command.description}`
        : `${command.category} · Not available: ${availability.reason}`;
      text.append(label, meta);
      const keys = document.createElement('span');
      keys.className = 'palette-result__keys';
      if (entry?.active) {
        entry.binding.split('+').forEach((part) => {
          const kbd = document.createElement('kbd');
          kbd.textContent = part;
          keys.append(kbd);
        });
      }
      else {
        const none = document.createElement('span');
        none.className = 'palette-result__meta';
        none.textContent = 'No shortcut';
        keys.append(none);
      }
      button.append(text, keys);
      button.addEventListener('click', () => {
        if (!availability.available) {
          announce(`${command.label} is not available. ${availability.reason}`, 'warning');
          return;
        }
        closePalette();
        state.shortcuts.execute(command.id, 'palette');
      });
      item.append(button);
      list.append(item);
    });
    $('#palette-empty').hidden = results.length > 0;
    $('#palette-count').textContent = `${results.length} command${results.length === 1 ? '' : 's'} found.`;
  }

  function openPalette() {
    const dialog = $('#command-palette');
    if (!dialog) {
      return;
    }
    if (!dialog.open) {
      dialog.showModal();
    }
    const search = $('#palette-search');
    search.value = '';
    renderPalette();
    search.focus();
  }

  function openHelp() {
    renderHelp();
    const dialog = $('#keyboard-help-dialog');
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  }

  function openPreview() {
    const title = $('#article-title').value.trim() || '(Untitled)';
    $('#preview-title').textContent = title;
    $('#preview-summary').textContent = $('#article-summary').value.trim();
    $('#preview-body').textContent = $('#article-body').value.trim();
    const dialog = $('#preview-dialog');
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  }

  function openDestination(id) {
    const titles = { modules: 'Extend', permissions: 'Permissions' };
    const text = {
      modules: 'Extend is where an administrator would install, enable or disable modules. This simulated destination demonstrates a palette entry that does not need a keyboard shortcut.',
      permissions: 'Permissions is where an administrator would manage roles and access control. Searching for "access control" in the palette finds this destination.',
    };
    $('#destination-heading').textContent = titles[id] || 'Destination';
    $('#destination-text').textContent = text[id] || 'Simulated destination.';
    const dialog = $('#destination-dialog');
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  }

  function toggleNavigation() {
    state.navVisible = !state.navVisible;
    const shell = $('.admin-shell');
    const nav = $('#admin-nav');
    const button = $('#nav-toggle-button');
    shell.classList.toggle('is-nav-hidden', !state.navVisible);
    if (nav) {
      nav.hidden = !state.navVisible;
    }
    if (button) {
      button.setAttribute('aria-expanded', String(state.navVisible));
    }
    announce(state.navVisible ? 'Navigation shown. The conventional navigation links are available.' : 'Navigation hidden. The Toggle navigation button remains available.');
  }

  function toggleOutline() {
    state.outlineVisible = !state.outlineVisible;
    const layout = $('#article-layout');
    const outline = $('#article-outline');
    const buttons = [$('#outline-toggle-button'), $('#outline-hide')];
    layout.classList.toggle('is-outline-hidden', !state.outlineVisible);
    if (outline) {
      outline.hidden = !state.outlineVisible;
    }
    if ($('#outline-toggle-button')) {
      $('#outline-toggle-button').setAttribute('aria-pressed', String(state.outlineVisible));
      $('#outline-toggle-button').textContent = state.outlineVisible ? 'Hide form outline' : 'Show form outline';
    }
    if (!state.outlineVisible && buttons.includes(document.activeElement)) {
      $('#outline-toggle-button').focus();
    }
    announce(state.outlineVisible ? 'Form outline shown.' : 'Form outline hidden. The form remains fully usable.');
  }

  function setSections(open) {
    const active = document.activeElement;
    const activeSection = active?.closest('details[data-shortcut-section]');
    if (!open && activeSection?.open) {
      activeSection.querySelector(':scope > summary')?.focus();
    }
    $$('#article-form details[data-shortcut-section]').forEach((details) => {
      details.open = open;
    });
    announce(open ? 'All form sections expanded.' : 'All form sections collapsed.');
  }

  function openSection(section) {
    if (!section) {
      return;
    }
    section.open = true;
    section.querySelector(':scope > summary')?.focus({ preventScroll: true });
    section.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }

  function setFieldError(fieldId, errorId, message) {
    const field = document.getElementById(fieldId);
    const error = document.getElementById(errorId);
    if (!field || !error) {
      return;
    }
    if (message) {
      field.setAttribute('aria-invalid', 'true');
      const described = new Set((field.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean));
      described.add(errorId);
      field.setAttribute('aria-describedby', [...described].join(' '));
      error.textContent = message;
      error.hidden = false;
    }
    else {
      field.removeAttribute('aria-invalid');
      const described = (field.getAttribute('aria-describedby') || '').split(/\s+/).filter((id) => id && id !== errorId);
      if (described.length) {
        field.setAttribute('aria-describedby', described.join(' '));
      }
      else {
        field.removeAttribute('aria-describedby');
      }
      error.textContent = '';
      error.hidden = true;
    }
  }

  function showErrors(errors, focusSummary = false) {
    const summary = $('#form-error-summary');
    const list = $('#form-error-list');
    list.textContent = '';
    errors.forEach((error) => {
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.href = `#${error.field}`;
      link.dataset.errorField = error.field;
      link.textContent = `${error.label}: ${error.message}`;
      item.append(link);
      list.append(item);
    });
    $('#form-error-heading').textContent = `${errors.length} ${errors.length === 1 ? 'error needs' : 'errors need'} attention`;
    summary.hidden = errors.length === 0;
    if (errors.length && focusSummary) {
      summary.focus({ preventScroll: true });
      summary.scrollIntoView({ block: 'start', behavior: 'auto' });
    }
  }

  function validate(show = true) {
    const errors = [];
    const title = $('#article-title');
    const body = $('#article-body');
    const alt = $('#article-alt');
    if (!title.value.trim()) {
      errors.push({ field: 'article-title', label: 'Title', message: 'Title is required.' });
      setFieldError('article-title', 'article-title-error', 'Title is required.');
    }
    else {
      setFieldError('article-title', 'article-title-error', '');
    }
    if (!body.value.trim()) {
      errors.push({ field: 'article-body', label: 'Body', message: 'Body is required.' });
      setFieldError('article-body', 'article-body-error', 'Body is required.');
    }
    else {
      setFieldError('article-body', 'article-body-error', '');
    }
    if (!alt.value.trim()) {
      errors.push({ field: 'article-alt', label: 'Alternative text', message: 'Alternative text is required for this image.' });
      setFieldError('article-alt', 'article-alt-error', 'Alternative text is required for this image.');
    }
    else {
      setFieldError('article-alt', 'article-alt-error', '');
    }
    state.errors = new Map(errors.map((error) => [error.field, error]));
    if (show) {
      showErrors(errors, false);
    }
    return errors;
  }

  function firstError() {
    if (!state.errors.size) {
      validate(false);
    }
    const first = state.errors.values().next().value;
    if (!first) {
      announce('There are no validation errors.');
      return;
    }
    const field = document.getElementById(first.field);
    const section = field?.closest('details[data-shortcut-section]');
    if (section) {
      section.open = true;
    }
    field?.focus({ preventScroll: true });
    field?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    announce(`Moved to the first error: ${first.label}.`);
  }

  function saveDraft() {
    const errors = validate(true);
    if (errors.length) {
      showErrors(errors, true);
      announce('Draft not saved because validation errors need attention.', 'error');
      return;
    }
    editorStatus('Draft saved (simulated). Nothing was sent to a server.');
    announce('Draft saved (simulated).');
  }

  function publish() {
    const errors = validate(true);
    if (errors.length) {
      showErrors(errors, true);
      announce('Publication blocked by validation errors (simulated).', 'error');
      return;
    }
    editorStatus('Published (simulated). Nothing was sent to a server.');
    announce('Published (simulated).');
  }

  function focusRegion(selector, message) {
    const region = document.querySelector(selector);
    if (!region) {
      announce('That destination is not available on this page.', 'warning');
      return;
    }
    if (!region.hasAttribute('tabindex') && !region.matches('input, button, a, textarea, select')) {
      region.setAttribute('tabindex', '-1');
    }
    region.focus({ preventScroll: true });
    region.scrollIntoView({ block: 'start', behavior: 'smooth' });
    announce(message);
  }

  const handlers = {
    'navigation.command_palette': () => openPalette(),
    'navigation.search': () => {
      const input = $('#admin-search');
      input.focus();
      input.select();
      announce('Administrative search focused.');
    },
    'navigation.toggle': () => toggleNavigation(),
    'help.shortcuts': () => openHelp(),
    'navigation.main_content': () => focusRegion('#main', 'Main content focused. Use Tab to enter the page.'),
    'navigation.content': () => focusRegion('#content-overview', 'Content overview focused.'),
    'navigation.media': () => focusRegion('#media-library-section', 'Media Library focused.'),
    'navigation.modules': () => openDestination('modules'),
    'navigation.permissions': () => openDestination('permissions'),
    'form.first_error': () => firstError(),
    'form.outline_toggle': () => toggleOutline(),
    'form.collapse_all': () => setSections(false),
    'form.expand_all': () => setSections(true),
    'content.preview': () => openPreview(),
    'content.save_draft': () => saveDraft(),
    'preferences.open': () => { window.location.href = 'preferences.html'; },
    'documentation.open': () => { window.location.href = 'documentation.html'; },
  };

  function bindDirectControls() {
    $('#command-palette-button')?.addEventListener('click', openPalette);
    $('#keyboard-help-button')?.addEventListener('click', openHelp);
    $('#palette-close')?.addEventListener('click', closePalette);
    $('#help-close')?.addEventListener('click', () => $('#keyboard-help-dialog').close());
    $('#preview-close')?.addEventListener('click', () => $('#preview-dialog').close());
    $('#destination-close')?.addEventListener('click', () => $('#destination-dialog').close());
    $('#nav-toggle-button')?.addEventListener('click', toggleNavigation);
    $('#outline-toggle-button')?.addEventListener('click', toggleOutline);
    $('#outline-hide')?.addEventListener('click', toggleOutline);
    $('#save-draft')?.addEventListener('click', saveDraft);
    $('#preview-content')?.addEventListener('click', openPreview);
    $('#publish-content')?.addEventListener('click', publish);

    $$('[data-destination]').forEach((button) => {
      button.addEventListener('click', () => openDestination(button.dataset.destination));
    });
    $$('[data-command-link]').forEach((link) => {
      link.addEventListener('click', (event) => {
        event.preventDefault();
        state.shortcuts.execute(link.dataset.commandLink, 'link');
      });
    });
    $$('[data-edit-article]').forEach((button) => {
      button.addEventListener('click', () => focusRegion('#article-form', 'Article form focused.'));
    });
    $$('#article-outline a').forEach((link) => {
      link.addEventListener('click', (event) => {
        event.preventDefault();
        const section = document.querySelector(link.getAttribute('href'));
        if (section) {
          openSection(section);
        }
      });
    });
    $('#palette-search')?.addEventListener('input', renderPalette);
    $('#command-palette')?.addEventListener('keydown', (event) => {
      if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
        return;
      }
      const buttons = $$('#palette-results .palette-result');
      if (!buttons.length) {
        return;
      }
      const current = buttons.indexOf(document.activeElement);
      let next = current;
      if (event.key === 'ArrowDown') next = current < 0 ? 0 : (current + 1) % buttons.length;
      if (event.key === 'ArrowUp') next = current <= 0 ? buttons.length - 1 : current - 1;
      if (event.key === 'Home') next = 0;
      if (event.key === 'End') next = buttons.length - 1;
      event.preventDefault();
      buttons[next].focus();
    });

    $('#form-error-list')?.addEventListener('click', (event) => {
      const link = event.target.closest('a[data-error-field]');
      if (!link) {
        return;
      }
      event.preventDefault();
      const field = document.getElementById(link.dataset.errorField);
      const section = field?.closest('details[data-shortcut-section]');
      if (section) {
        section.open = true;
      }
      field?.focus({ preventScroll: true });
      field?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    });

    ['article-title', 'article-body', 'article-alt'].forEach((id) => {
      document.getElementById(id)?.addEventListener('input', () => {
        validate(state.errors.size > 0);
      });
    });

    $('#admin-search')?.addEventListener('input', () => {
      const query = $('#admin-search').value.trim().toLowerCase();
      let visible = 0;
      $$('#content-rows tr').forEach((row) => {
        const text = `${row.dataset.title} ${row.dataset.status}`.toLowerCase();
        const show = !query || text.includes(query);
        row.hidden = !show;
        if (show) visible++;
      });
      $('#content-empty').hidden = visible > 0;
    });
  }

  async function init() {
    try {
      state.shortcuts = await window.KeyboardShortcuts.init({ handlers });
      hydrateBindings();
      renderHelp();
      bindDirectControls();
      state.shortcuts.subscribe(() => {
        hydrateBindings();
        renderHelp();
      });
      if (window.KeyboardShortcuts.storageError) {
        announce(window.KeyboardShortcuts.storageError, 'warning');
      }
    }
    catch (error) {
      announce(`The keyboard experiment could not load: ${error.message}`, 'error');
    }
  }

  init();
})();
