/*
 * Personalized keyboard access experiment.
 *
 * A small, dependency-free command registry, keymap precedence model,
 * conflict detector and keyboard dispatcher. Command metadata is loaded from
 * JSON; executable handlers are registered by the page, never supplied by the
 * imported JSON.
 */
(function () {
  'use strict';

  const STORAGE_KEY = 'drupal-keyboard-shortcuts-experiment-v1';
  const MODIFIERS = ['Ctrl', 'Alt', 'Shift', 'Meta'];
  const COMMAND_ID = /^[a-z0-9][a-z0-9_.-]{1,120}$/;
  const NAMED_KEYS = {
    ' ': 'Space',
    spacebar: 'Space',
    esc: 'Escape',
    escape: 'Escape',
    enter: 'Enter',
    return: 'Enter',
    tab: 'Tab',
    arrowup: 'ArrowUp',
    arrowdown: 'ArrowDown',
    arrowleft: 'ArrowLeft',
    arrowright: 'ArrowRight',
    up: 'ArrowUp',
    down: 'ArrowDown',
    left: 'ArrowLeft',
    right: 'ArrowRight',
    home: 'Home',
    end: 'End',
    pageup: 'PageUp',
    pagedown: 'PageDown',
    delete: 'Delete',
    del: 'Delete',
    backspace: 'Backspace',
    insert: 'Insert',
  };

  const state = {
    commands: [],
    byId: new Map(),
    defaults: {},
    site: {},
    conflicts: [],
    prefs: { schema_version: 1, enabled: true, overrides: {} },
    handlers: {},
    subscribers: [],
    recording: false,
    ready: null,
    loadError: null,
    storageError: null,
    lastEvent: null,
  };

  function normalizeKey(key) {
    if (typeof key !== 'string' || key === '') {
      return null;
    }
    if (key.length === 1) {
      if (/^[a-z]$/i.test(key)) {
        return key.toUpperCase();
      }
      if (/^[0-9]$/.test(key)) {
        return key;
      }
      if (['?', '/', '.', ',', ';', "'", '[', ']', '-', '=', '\\'].includes(key)) {
        return key;
      }
      return null;
    }
    if (/^F(?:[1-9]|1[0-2])$/i.test(key)) {
      return key.toUpperCase();
    }
    return NAMED_KEYS[key.toLowerCase()] || null;
  }

  function parseBinding(value) {
    if (typeof value !== 'string' || value.trim() === '') {
      return null;
    }
    const parts = value.split('+').map((part) => part.trim()).filter(Boolean);
    if (parts.length < 1) {
      return null;
    }
    const key = normalizeKey(parts.pop());
    if (!key || !/^[A-Za-z0-9]$/.test(key)) {
      return null;
    }
    const modifiers = new Set();
    for (const part of parts) {
      const lower = part.toLowerCase();
      const modifier = lower === 'control' ? 'Ctrl' : lower === 'option' ? 'Alt' : MODIFIERS.find((item) => item.toLowerCase() === lower);
      if (!modifier || modifiers.has(modifier)) {
        return null;
      }
      modifiers.add(modifier);
    }
    const ordered = MODIFIERS.filter((modifier) => modifiers.has(modifier));
    if (!ordered.some((modifier) => ['Ctrl', 'Alt', 'Meta'].includes(modifier))) {
      return null;
    }
    if (ordered.includes('Ctrl') && ordered.includes('Alt')) {
      return null;
    }
    return {
      binding: [...ordered, key].join('+'),
      key,
      modifiers: ordered,
    };
  }

  function canonicalBinding(value) {
    const parsed = parseBinding(value);
    return parsed ? parsed.binding : null;
  }

  function normalizeEvent(event) {
    if (!event || event.isComposing || event.repeat) {
      return null;
    }
    if (event.key === 'Process' || event.key === 'Dead' || event.key === 'Unidentified') {
      return null;
    }
    if (event.getModifierState && event.getModifierState('AltGraph')) {
      return null;
    }
    const key = normalizeKey(event.key);
    if (!key || !/^[A-Za-z0-9]$/.test(key)) {
      return null;
    }
    const modifiers = [];
    if (event.ctrlKey) modifiers.push('Ctrl');
    if (event.altKey) modifiers.push('Alt');
    if (event.shiftKey) modifiers.push('Shift');
    if (event.metaKey) modifiers.push('Meta');
    if (!modifiers.some((modifier) => ['Ctrl', 'Alt', 'Meta'].includes(modifier))) {
      return null;
    }
    if (modifiers.includes('Ctrl') && modifiers.includes('Alt')) {
      return null;
    }
    return {
      binding: [...modifiers, key].join('+'),
      key,
      modifiers,
      altGraph: !!(event.getModifierState && event.getModifierState('AltGraph')),
    };
  }

  function isEditable(target) {
    if (!(target instanceof Element)) {
      return false;
    }
    if (target.closest('input, textarea, select, [contenteditable="true"], [role="textbox"], .ck-editor__editable')) {
      return true;
    }
    return false;
  }

  function scopesOverlap(a, b) {
    if (!a || !b) {
      return true;
    }
    if (a === b || a === 'global' || b === 'global') {
      return true;
    }
    const nested = {
      administration: ['form', 'editing'],
      form: ['editing'],
      editing: ['form'],
    };
    return (nested[a] || []).includes(b) || (nested[b] || []).includes(a);
  }

  function validateKeymap(value) {
    const errors = [];
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      return { valid: false, errors: ['The keymap must be a JSON object.'], overrides: {} };
    }
    if (value.schema_version !== 1) {
      errors.push('schema_version must be 1.');
    }
    if (typeof value.enabled !== 'boolean') {
      errors.push('enabled must be true or false.');
    }
    if (!value.overrides || typeof value.overrides !== 'object' || Array.isArray(value.overrides)) {
      errors.push('overrides must be an object.');
    }
    const overrides = {};
    if (value.overrides && typeof value.overrides === 'object' && !Array.isArray(value.overrides)) {
      for (const [id, binding] of Object.entries(value.overrides)) {
        if (!COMMAND_ID.test(id)) {
          errors.push(`"${id}" is not a valid command identifier.`);
          continue;
        }
        if (binding === null) {
          overrides[id] = null;
          continue;
        }
        if (typeof binding !== 'string' || !canonicalBinding(binding)) {
          errors.push(`"${id}" has an invalid binding. Use modifiers and one key, for example Alt+Shift+K.`);
          continue;
        }
        overrides[id] = canonicalBinding(binding);
      }
    }
    return {
      valid: errors.length === 0,
      errors,
      enabled: typeof value.enabled === 'boolean' ? value.enabled : true,
      overrides,
    };
  }

  function validateBindings(value) {
    const bindings = {};
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      return bindings;
    }
    for (const [id, binding] of Object.entries(value)) {
      if (!COMMAND_ID.test(id)) {
        continue;
      }
      if (binding === null) {
        bindings[id] = null;
        continue;
      }
      const canonical = canonicalBinding(binding);
      if (canonical) {
        bindings[id] = canonical;
      }
    }
    return bindings;
  }

  function loadPreferences() {
    state.storageError = null;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return;
      }
      const parsed = JSON.parse(raw);
      const result = validateKeymap(parsed);
      if (!result.valid) {
        state.storageError = result.errors.join(' ');
        return;
      }
      state.prefs = { schema_version: 1, enabled: result.enabled, overrides: result.overrides };
    }
    catch (error) {
      state.storageError = 'Stored preferences could not be read. Defaults are in use; the damaged value was not deleted.';
    }
  }

  function savePreferences() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state.prefs));
    }
    catch (error) {
      state.storageError = 'Preferences could not be saved in this browser.';
    }
  }

  function effective(commandId) {
    const command = state.byId.get(commandId);
    if (!command) {
      return null;
    }
    const defaultBinding = Object.prototype.hasOwnProperty.call(state.defaults, commandId)
      ? state.defaults[commandId]
      : null;
    let storedBinding = defaultBinding;
    let source = 'default';
    let siteBinding = undefined;
    if (Object.prototype.hasOwnProperty.call(state.site, commandId)) {
      storedBinding = state.site[commandId];
      siteBinding = storedBinding;
      source = 'site';
    }
    let userOverride = undefined;
    if (Object.prototype.hasOwnProperty.call(state.prefs.overrides, commandId)) {
      storedBinding = state.prefs.overrides[commandId];
      userOverride = storedBinding;
      source = 'user';
    }
    const active = state.prefs.enabled && storedBinding !== null;
    return {
      command,
      defaultBinding,
      siteBinding,
      userOverride,
      storedBinding,
      binding: active ? storedBinding : null,
      source,
      active,
      globallyDisabled: !state.prefs.enabled,
    };
  }

  function allEffective() {
    return state.commands.map((command) => effective(command.id)).filter(Boolean);
  }

  function isAvailable(command) {
    if (!command) {
      return { available: false, reason: 'Unknown command.' };
    }
    if (Array.isArray(command.requires) && command.requires.length) {
      for (const selector of command.requires) {
        if (!document.querySelector(selector)) {
          return { available: false, reason: 'Not available on this page.' };
        }
      }
    }
    return { available: true, reason: null };
  }

  function conflicts() {
    const internal = [];
    const byBinding = new Map();
    allEffective().forEach((entry) => {
      if (!entry.active || !entry.binding) {
        return;
      }
      if (!byBinding.has(entry.binding)) {
        byBinding.set(entry.binding, []);
      }
      byBinding.get(entry.binding).push(entry);
    });
    for (const [binding, entries] of byBinding) {
      if (entries.length < 2) {
        continue;
      }
      for (let i = 0; i < entries.length; i++) {
        for (let j = i + 1; j < entries.length; j++) {
          if (scopesOverlap(entries[i].command.scope, entries[j].command.scope)) {
            internal.push({
              type: 'internal',
              binding,
              commands: [entries[i].command, entries[j].command],
            });
          }
        }
      }
    }
    const external = [];
    allEffective().forEach((entry) => {
      if (!entry.active || !entry.binding) {
        return;
      }
      for (const known of state.conflicts) {
        if (Array.isArray(known.bindings) && known.bindings.includes(entry.binding)) {
          external.push({
            type: 'external',
            binding: entry.binding,
            command: entry.command,
            entry: known,
          });
        }
      }
    });
    return { internal, external };
  }

  function notify() {
    state.subscribers.forEach((listener) => {
      try {
        listener();
      }
      catch (error) {
        // A broken subscriber must not block the shortcut engine.
      }
    });
  }

  function announce(message, tone = 'info') {
    const region = document.querySelector('#shortcut-status') || document.querySelector('[data-shortcut-status]');
    if (!region) {
      return;
    }
    region.textContent = message;
    region.dataset.tone = tone;
  }

  function execute(commandId, source = 'api') {
    const entry = effective(commandId);
    if (!entry) {
      announce('Unknown command.', 'error');
      return false;
    }
    const availability = isAvailable(entry.command);
    if (!availability.available) {
      announce(`${entry.command.label} is not available. ${availability.reason}`, 'warning');
      return false;
    }
    const handler = state.handlers[commandId];
    if (typeof handler === 'function') {
      handler(entry.command, source);
      return true;
    }
    if (entry.command.availability_url) {
      window.location.href = entry.command.availability_url;
      return true;
    }
    announce(`${entry.command.label} has no handler on this page.`, 'warning');
    return false;
  }

  function keydown(event) {
    if (state.recording || event.defaultPrevented || event.repeat || event.isComposing) {
      return;
    }
    if (document.querySelector('dialog[open]')) {
      return;
    }
    const normalized = normalizeEvent(event);
    if (!normalized) {
      return;
    }
    state.lastEvent = normalized;
    const candidates = allEffective().filter((entry) => {
      if (!entry.active || entry.binding !== normalized.binding) {
        return false;
      }
      if (!isAvailable(entry.command).available) {
        return false;
      }
      if (isEditable(event.target) && !entry.command.allow_in_editable) {
        return false;
      }
      return true;
    });
    if (!candidates.length) {
      return;
    }
    event.preventDefault();
    if (candidates.length > 1) {
      const labels = candidates.map((entry) => entry.command.label).join(', ');
      announce(`Shortcut conflict: ${normalized.binding} is assigned to ${labels}. Open keyboard preferences to resolve it.`, 'error');
      return;
    }
    execute(candidates[0].command.id, 'shortcut');
  }

  function setOverride(commandId, binding) {
    if (!state.byId.has(commandId)) {
      throw new Error('Unknown command.');
    }
    if (binding !== null && !canonicalBinding(binding)) {
      throw new Error('Use at least one modifier and one key, for example Alt+Shift+K.');
    }
    state.prefs.overrides[commandId] = binding === null ? null : canonicalBinding(binding);
    savePreferences();
    notify();
  }

  function clearOverride(commandId) {
    delete state.prefs.overrides[commandId];
    savePreferences();
    notify();
  }

  function setEnabled(enabled) {
    state.prefs.enabled = !!enabled;
    savePreferences();
    notify();
  }

  function resetAll() {
    state.prefs = { schema_version: 1, enabled: true, overrides: {} };
    savePreferences();
    notify();
  }

  function exportKeymap() {
    return {
      schema_version: 1,
      enabled: state.prefs.enabled,
      overrides: { ...state.prefs.overrides },
    };
  }

  function importKeymap(text) {
    let parsed;
    try {
      parsed = JSON.parse(text);
    }
    catch (error) {
      return { ok: false, errors: ['The imported file is not valid JSON.'] };
    }
    const result = validateKeymap(parsed);
    if (!result.valid) {
      return { ok: false, errors: result.errors };
    }
    state.prefs = { schema_version: 1, enabled: result.enabled, overrides: result.overrides };
    savePreferences();
    notify();
    const unknown = Object.keys(result.overrides).filter((id) => !state.byId.has(id));
    return {
      ok: true,
      errors: [],
      unknown,
      note: unknown.length ? `${unknown.length} unknown command identifier(s) were retained but are inactive.` : 'Keymap imported.',
    };
  }

  function recordStart() {
    state.recording = true;
    notify();
  }

  function recordStop() {
    state.recording = false;
    notify();
  }

  async function loadJson(file) {
    const response = await fetch(file, { cache: 'no-store' });
    if (!response.ok) {
      throw new Error(`Could not load ${file} (HTTP ${response.status}).`);
    }
    return response.json();
  }

  async function init(options = {}) {
    state.handlers = options.handlers || {};
    const enableShortcuts = options.enableShortcuts !== false;
    try {
      const [commands, defaults, site, conflicts] = await Promise.all([
        loadJson('commands.json'),
        loadJson('default-keymap.json'),
        loadJson('site-keymap.json'),
        loadJson('known-conflicts.json'),
      ]);
      state.commands = Array.isArray(commands.commands) ? commands.commands : [];
      state.byId = new Map(state.commands.map((command) => [command.id, command]));
      state.defaults = validateBindings(defaults.bindings);
      state.site = validateBindings(site.bindings);
      state.conflicts = Array.isArray(conflicts.entries) ? conflicts.entries : [];
      loadPreferences();
      if (enableShortcuts) {
        document.addEventListener('keydown', keydown);
      }
      notify();
      return api;
    }
    catch (error) {
      state.loadError = error.message;
      throw error;
    }
  }

  const api = {
    init,
    get commands() { return state.commands; },
    get prefs() { return state.prefs; },
    get loadError() { return state.loadError; },
    get storageError() { return state.storageError; },
    get recording() { return state.recording; },
    get lastEvent() { return state.lastEvent; },
    effective,
    allEffective,
    isAvailable,
    conflicts,
    knownConflictsFor(binding) {
      return state.conflicts.filter((entry) => Array.isArray(entry.bindings) && entry.bindings.includes(binding));
    },
    execute,
    setOverride,
    clearOverride,
    setEnabled,
    resetAll,
    exportKeymap,
    importKeymap,
    validateKeymap,
    parseBinding,
    canonicalBinding,
    normalizeEvent,
    announce,
    recordStart,
    recordStop,
    subscribe(listener) {
      state.subscribers.push(listener);
      return () => {
        state.subscribers = state.subscribers.filter((item) => item !== listener);
      };
    },
  };

  window.KeyboardShortcuts = api;
})();
