(function () {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  let shortcuts;
  const pendingCustom = new Set();
  let conflictIds = new Set();

  function announce(message, tone = 'info') {
    const region = $('#shortcut-status');
    if (region) {
      region.textContent = message;
      region.dataset.tone = tone;
    }
  }

  function sourceLabel(entry) {
    if (entry.globallyDisabled) return 'All shortcuts off';
    if (!entry.active) return entry.source === 'user' ? 'Disabled by you' : 'No active binding';
    if (entry.source === 'user') return 'Personal override';
    if (entry.source === 'site') return 'Site default';
    return 'Drupal default';
  }

  function buildRows() {
    const list = $('#preference-list');
    list.textContent = '';
    shortcuts.commands.forEach((command, index) => {
      const row = document.createElement('article');
      row.className = 'pref-row';
      row.dataset.command = command.id;
      row.dataset.search = `${command.label} ${command.description} ${(command.keywords || []).join(' ')}`.toLowerCase();
      row.dataset.category = command.category;

      const info = document.createElement('div');
      const title = document.createElement('h3');
      title.className = 'pref-row__title';
      title.textContent = command.label;
      const meta = document.createElement('p');
      meta.className = 'pref-row__meta';
      meta.textContent = `${command.category} · ${command.scope} scope · ${command.id}`;
      const desc = document.createElement('p');
      desc.className = 'pref-row__desc';
      desc.textContent = command.description;
      info.append(title, meta, desc);

      const bindings = document.createElement('div');
      bindings.className = 'pref-row__bindings';
      const def = document.createElement('span');
      const defLabel = document.createElement('strong');
      defLabel.textContent = 'Default:';
      const defValue = document.createElement('code');
      defValue.dataset.defaultBinding = '';
      def.append(defLabel, defValue);
      const site = document.createElement('span');
      const siteLabel = document.createElement('strong');
      siteLabel.textContent = 'Site:';
      const siteValue = document.createElement('code');
      siteValue.dataset.siteBinding = '';
      site.append(siteLabel, siteValue);
      const effective = document.createElement('span');
      const effectiveLabel = document.createElement('strong');
      effectiveLabel.textContent = 'Effective:';
      const effectiveValue = document.createElement('code');
      effectiveValue.dataset.effectiveBinding = '';
      const chip = document.createElement('span');
      chip.className = 'state-chip';
      chip.dataset.stateChip = '';
      effective.append(effectiveLabel, effectiveValue, chip);
      bindings.append(def, site, effective);

      const controls = document.createElement('div');
      controls.className = 'pref-row__controls';
      const modeId = `mode-${index}`;
      const modeLabel = document.createElement('label');
      modeLabel.htmlFor = modeId;
      modeLabel.textContent = 'Preference';
      const mode = document.createElement('select');
      mode.id = modeId;
      mode.dataset.mode = '';
      mode.innerHTML = '<option value="default">Use default</option><option value="custom">Customize</option><option value="disabled">Disable</option>';
      const bindingId = `binding-${index}`;
      const bindingLabel = document.createElement('label');
      bindingLabel.htmlFor = bindingId;
      bindingLabel.textContent = 'Custom binding';
      const input = document.createElement('input');
      input.id = bindingId;
      input.type = 'text';
      input.dataset.binding = '';
      input.autocomplete = 'off';
      input.placeholder = 'Alt+Shift+K';
      input.setAttribute('aria-describedby', 'binding-help');
      const actions = document.createElement('div');
      actions.className = 'shortcut-actions';
      const save = document.createElement('button');
      save.type = 'button';
      save.className = 'button button--small';
      save.dataset.save = '';
      save.textContent = 'Set binding';
      const record = document.createElement('a');
      record.className = 'button button--small';
      record.href = `shortcut-tester.html?command=${encodeURIComponent(command.id)}`;
      record.textContent = 'Record';
      actions.append(save, record);
      controls.append(modeLabel, mode, bindingLabel, input, actions);

      row.append(info, bindings, controls);
      row._refs = { mode, input, save, defValue, siteValue, effectiveValue, chip };
      list.append(row);
    });
    const help = document.createElement('p');
    help.id = 'binding-help';
    help.className = 'visually-hidden';
    help.textContent = 'Use modifiers and one letter or digit, for example Alt+Shift+K. Control+Alt and character-only shortcuts are not supported.';
    list.append(help);
  }

  function commandIdsInConflicts() {
    const ids = new Set();
    const { internal, external } = shortcuts.conflicts();
    internal.forEach((conflict) => conflict.commands.forEach((command) => ids.add(command.id)));
    external.forEach((warning) => ids.add(warning.command.id));
    return ids;
  }

  function refresh() {
    conflictIds = commandIdsInConflicts();
    const query = ($('#prefs-search')?.value || '').trim().toLowerCase();
    const category = $('#prefs-category')?.value || '';
    const filter = $('#prefs-filter')?.value || 'all';
    let visible = 0;
    let customized = 0;
    let disabled = 0;

    $$('.pref-row').forEach((row) => {
      const id = row.dataset.command;
      const entry = shortcuts.effective(id);
      if (!entry) return;
      const isCustom = entry.userOverride !== undefined && entry.userOverride !== null;
      const isDisabled = entry.userOverride === null;
      if (isCustom) customized++;
      if (isDisabled) disabled++;

      const refs = row._refs;
      refs.defValue.textContent = entry.defaultBinding === null ? 'None' : (entry.defaultBinding || 'None');
      refs.siteValue.textContent = entry.siteBinding === undefined ? 'None' : (entry.siteBinding === null ? 'Disabled' : entry.siteBinding);
      refs.effectiveValue.textContent = entry.active ? entry.binding : (entry.globallyDisabled ? 'All optional shortcuts off' : 'No active shortcut');
      refs.chip.textContent = sourceLabel(entry);
      refs.chip.className = 'state-chip';
      if (entry.source === 'user' && entry.active) refs.chip.classList.add('state-chip--custom');
      if (!entry.active) refs.chip.classList.add('state-chip--disabled');
      if (conflictIds.has(id)) {
        refs.chip.classList.add('state-chip--conflict');
        refs.chip.textContent += ' · conflict';
      }

      let mode = 'default';
      if (isDisabled) mode = 'disabled';
      else if (isCustom) mode = 'custom';
      else if (pendingCustom.has(id)) mode = 'custom';
      refs.mode.value = mode;
      const customValue = typeof entry.userOverride === 'string' ? entry.userOverride : (entry.storedBinding || '');
      if (document.activeElement !== refs.input) {
        refs.input.value = customValue;
      }
      refs.input.disabled = mode !== 'custom';
      refs.save.disabled = mode !== 'custom';

      const matchesQuery = !query || row.dataset.search.includes(query);
      const matchesCategory = !category || row.dataset.category === category;
      const matchesFilter = filter === 'all'
        || (filter === 'custom' && isCustom)
        || (filter === 'disabled' && isDisabled)
        || (filter === 'conflicts' && conflictIds.has(id));
      const show = matchesQuery && matchesCategory && matchesFilter;
      row.hidden = !show;
      if (show) visible++;
    });

    $('#prefs-count').textContent = String(visible);
    $('#prefs-empty').hidden = visible > 0;
    $('#global-enabled').checked = shortcuts.prefs.enabled;
    $('#prefs-summary').textContent = `${shortcuts.commands.length} commands · ${customized} customized · ${disabled} disabled · ${shortcuts.conflicts().internal.length} internal conflict(s) · ${shortcuts.conflicts().external.length} external warning(s). Optional shortcuts are ${shortcuts.prefs.enabled ? 'on' : 'off'}.`;
    renderConflicts();
  }

  function makeConflictItem(title, detail, actions = []) {
    const item = document.createElement('li');
    item.className = 'conflict-item';
    const strong = document.createElement('strong');
    strong.textContent = title;
    const p = document.createElement('p');
    p.textContent = detail;
    item.append(strong, p);
    if (actions.length) {
      const row = document.createElement('div');
      row.className = 'button-row';
      actions.forEach((action) => row.append(action));
      item.append(row);
    }
    return item;
  }

  function renderConflicts() {
    const internalList = $('#internal-conflicts');
    const externalList = $('#external-conflicts');
    internalList.textContent = '';
    externalList.textContent = '';
    const { internal, external } = shortcuts.conflicts();

    internal.forEach((conflict) => {
      const actions = conflict.commands.map((command) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'button button--small';
        button.textContent = `Disable ${command.label}`;
        button.addEventListener('click', () => {
          shortcuts.setOverride(command.id, null);
          announce(`Disabled ${command.label}. The other command keeps ${conflict.binding}.`);
          refresh();
        });
        return button;
      });
      internalList.append(makeConflictItem(
        `Internal conflict: ${conflict.binding}`,
        `${conflict.commands.map((command) => command.label).join(' and ')} use the same binding in overlapping scopes. The engine does not choose a winner.`,
        actions,
      ));
    });
    $('#internal-empty').hidden = internal.length > 0;

    const grouped = new Map();
    external.forEach((warning) => {
      if (!grouped.has(warning.entry.id)) {
        grouped.set(warning.entry.id, { entry: warning.entry, commands: new Set() });
      }
      grouped.get(warning.entry.id).commands.add(warning.command.label);
    });
    for (const { entry, commands } of grouped.values()) {
      const source = document.createElement('a');
      source.href = entry.source;
      source.textContent = 'Source';
      source.target = '_blank';
      source.rel = 'noopener';
      const item = makeConflictItem(
        `Potential external conflict: ${entry.environment}`,
        `${[...commands].join(', ')} use ${entry.bindings.join(' or ')}. ${entry.note} Evidence: ${entry.evidence}; confidence: ${entry.confidence}.`,
        [source],
      );
      item.classList.add('conflict-item--external');
      externalList.append(item);
    }
    $('#external-empty').hidden = external.length > 0;
  }

  function bindRowEvents() {
    $$('.pref-row').forEach((row) => {
      const id = row.dataset.command;
      const refs = row._refs;
      refs.mode.addEventListener('change', () => {
        if (refs.mode.value === 'default') {
          pendingCustom.delete(id);
          shortcuts.clearOverride(id);
          announce(`${id} now uses the inherited default.`);
        }
        else if (refs.mode.value === 'disabled') {
          pendingCustom.delete(id);
          shortcuts.setOverride(id, null);
          announce(`${id} keyboard binding disabled. The command remains available through its control and the palette.`);
        }
        else {
          const entry = shortcuts.effective(id);
          if (typeof entry?.userOverride === 'string') {
            pendingCustom.delete(id);
          }
          else if (entry?.storedBinding) {
            shortcuts.setOverride(id, entry.storedBinding);
            pendingCustom.delete(id);
            announce(`${id} is now customized. Change the binding and choose Set binding to change it.`);
          }
          else {
            pendingCustom.add(id);
            refs.input.focus();
            announce(`Enter a custom binding for ${id}, then choose Set binding.`);
          }
        }
        refresh();
      });

      refs.save.addEventListener('click', () => {
        try {
          shortcuts.setOverride(id, refs.input.value.trim());
          pendingCustom.delete(id);
          announce(`Custom binding saved for ${id}.`);
          refresh();
        }
        catch (error) {
          announce(error.message, 'error');
          refs.input.focus();
        }
      });

      refs.input.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
          event.preventDefault();
          refs.save.click();
        }
      });
    });
  }

  function populateCategories() {
    const select = $('#prefs-category');
    const categories = [...new Set(shortcuts.commands.map((command) => command.category))].sort();
    categories.forEach((category) => {
      const option = document.createElement('option');
      option.value = category;
      option.textContent = category;
      select.append(option);
    });
  }

  function bindToolbar() {
    ['prefs-search', 'prefs-category', 'prefs-filter'].forEach((id) => {
      document.getElementById(id)?.addEventListener('input', refresh);
      document.getElementById(id)?.addEventListener('change', refresh);
    });
    $('#global-enabled').addEventListener('change', (event) => {
      shortcuts.setEnabled(event.target.checked);
      announce(event.target.checked ? 'Optional shortcuts enabled.' : 'Optional shortcuts disabled. Your overrides are retained.');
      refresh();
    });
    $('#restore-all').addEventListener('click', () => {
      shortcuts.resetAll();
      pendingCustom.clear();
      announce('All personal overrides cleared and optional shortcuts re-enabled. Defaults and site defaults are active again.');
      refresh();
    });
  }

  function bindTransfer() {
    $('#export-keymap').addEventListener('click', () => {
      $('#keymap-data').value = JSON.stringify(shortcuts.exportKeymap(), null, 2);
      announce('Current personal keymap exported to the text field.');
    });
    $('#download-keymap').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(shortcuts.exportKeymap(), null, 2) + '\n'], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'drupal-keymap.json';
      document.body.append(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      announce('Keymap JSON downloaded.');
    });
    $('#import-keymap').addEventListener('click', () => {
      const result = shortcuts.importKeymap($('#keymap-data').value);
      const status = $('#import-status');
      status.textContent = '';
      if (!result.ok) {
        result.errors.forEach((error) => {
          const item = document.createElement('li');
          item.className = 'conflict-item';
          item.textContent = error;
          status.append(item);
        });
        announce('Import failed. The existing keymap was not changed.', 'error');
        return;
      }
      const item = document.createElement('li');
      item.className = 'conflict-item conflict-item--external';
      item.textContent = result.note;
      status.append(item);
      pendingCustom.clear();
      announce('Keymap imported.');
      refresh();
    });
    $('#keymap-file').addEventListener('change', async (event) => {
      const file = event.target.files?.[0];
      if (!file) return;
      $('#keymap-data').value = await file.text();
      announce('File loaded into the keymap field. Choose Import from field to apply it.');
    });
  }

  async function init() {
    try {
      shortcuts = await window.KeyboardShortcuts.init({ enableShortcuts: false });
      populateCategories();
      buildRows();
      bindRowEvents();
      bindToolbar();
      bindTransfer();
      shortcuts.subscribe(refresh);
      refresh();
      if (shortcuts.storageError) announce(shortcuts.storageError, 'warning');
    }
    catch (error) {
      announce(`Preferences could not load: ${error.message}`, 'error');
    }
  }

  init();
})();
