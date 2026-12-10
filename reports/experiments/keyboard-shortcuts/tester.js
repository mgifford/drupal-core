(function () {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  let shortcuts;
  let selectedId = '';
  let captured = null;
  let recording = false;
  let lastEvent = null;

  function announce(message, tone = 'info') {
    const region = $('#shortcut-status');
    if (region) {
      region.textContent = message;
      region.dataset.tone = tone;
    }
  }

  function setDisplay(text) {
    $('#recorder-display').textContent = text;
  }

  function setRecorderStatus(text) {
    $('#recorder-status').textContent = text;
  }

  function selectedCommand() {
    return shortcuts.commands.find((command) => command.id === selectedId);
  }

  function updateTarget() {
    const command = selectedCommand();
    if (!command) return;
    const entry = shortcuts.effective(command.id);
    const bits = [
      `Default: ${entry.defaultBinding || 'none'}`,
      `Site: ${entry.siteBinding === undefined ? 'none' : (entry.siteBinding || 'disabled')}`,
      `Effective: ${entry.active ? entry.binding : (entry.globallyDisabled ? 'all shortcuts off' : 'no active binding')}`,
      `Source: ${entry.source}`,
    ];
    $('#tester-current').textContent = bits.join(' · ');
    if (document.activeElement !== $('#manual-binding')) {
      $('#manual-binding').value = entry.active ? entry.binding : '';
    }
    $('#back-to-prefs').href = `preferences.html?command=${encodeURIComponent(command.id)}`;
    renderAvailability();
    renderMatches();
  }

  function overlaps(a, b) {
    if (a === b || a === 'global' || b === 'global') return true;
    const nested = { administration: ['form', 'editing'], form: ['editing'], editing: ['form'] };
    return (nested[a] || []).includes(b) || (nested[b] || []).includes(a);
  }

  function renderAvailability() {
    const command = selectedCommand();
    if (!command) return;
    const availability = shortcuts.isAvailable(command);
    $('#result-available').textContent = availability.available
      ? 'Available on this page.'
      : `${availability.reason} Availability is evaluated where the command actually runs; this tester page is not an administrative form.`;
  }

  function renderMatches() {
    if (!captured) {
      $('#result-matches').textContent = 'None';
      $('#result-conflicts').textContent = 'None';
      $('#result-external').textContent = 'None';
      return;
    }
    const matches = shortcuts.allEffective().filter((entry) => entry.active && entry.binding === captured);
    $('#result-matches').textContent = matches.length
      ? matches.map((entry) => `${entry.command.label} (${entry.command.id})`).join(', ')
      : 'No registered command has this binding yet.';
    const selected = selectedCommand();
    const others = matches.filter((entry) => entry.command.id !== selectedId && selected && overlaps(entry.command.scope, selected.scope));
    $('#result-conflicts').textContent = others.length
      ? others.map((entry) => `${entry.command.label} uses ${entry.binding} in ${entry.command.scope} scope`).join('; ')
      : 'None in overlapping scopes.';
    const external = shortcuts.knownConflictsFor(captured);
    $('#result-external').textContent = external.length
      ? external.map((entry) => `${entry.environment}: ${entry.note} (${entry.evidence}, ${entry.confidence})`).join(' | ')
      : 'No catalogue entry matches this binding. The catalogue is not exhaustive.';
  }

  function clearResults() {
    captured = null;
    lastEvent = null;
    ['result-binding', 'result-modifiers', 'result-key', 'result-code'].forEach((id) => {
      document.getElementById(id).textContent = 'None';
    });
    $('#result-received').textContent = 'No';
    $('#result-matches').textContent = 'None';
    $('#result-conflicts').textContent = 'None';
    $('#result-external').textContent = 'None';
    $('#result-suppressed').textContent = 'No';
    $('#confirm-binding').disabled = true;
    setDisplay('No keys recorded.');
    setRecorderStatus('Recording is off.');
    renderAvailability();
  }

  function startRecording() {
    recording = true;
    $('#recorder').dataset.recording = 'true';
    $('#record-start').disabled = true;
    $('#record-cancel').disabled = false;
    setRecorderStatus('Recording. Press one combination. Escape cancels.');
    setDisplay('Listening for one combination…');
    $('#confirm-binding').disabled = true;
    announce('Recording started. Only this recorder is listening; ordinary typing is not captured outside recording mode.');
  }

  function stopRecording() {
    recording = false;
    $('#recorder').dataset.recording = 'false';
    $('#record-start').disabled = false;
    $('#record-cancel').disabled = true;
  }

  function cancelRecording() {
    stopRecording();
    setDisplay(captured ? $('#result-binding').textContent : 'No keys recorded.');
    setRecorderStatus('Recording cancelled. Any previous recording is still shown.');
    announce('Recording cancelled.');
  }

  function handleRecordedEvent(event) {
    if (event.repeat) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    if (event.key === 'Escape') {
      cancelRecording();
      return;
    }
    if (['Control', 'Shift', 'Alt', 'Meta', 'AltGraph'].includes(event.key)) {
      setDisplay(`Modifier held: ${event.key}. Add a key to finish.`);
      return;
    }
    if (event.isComposing) {
      setDisplay('Input method composition is active. Recording continues; press a shortcut combination after composition.');
      return;
    }

    lastEvent = event;
    const normalized = shortcuts.normalizeEvent(event);
    captured = normalized ? normalized.binding : null;
    const modifiers = [];
    if (event.ctrlKey) modifiers.push('Ctrl');
    if (event.altKey) modifiers.push('Alt');
    if (event.shiftKey) modifiers.push('Shift');
    if (event.metaKey) modifiers.push('Meta');
    $('#result-modifiers').textContent = modifiers.length ? modifiers.join(' + ') : 'None';
    $('#result-key').textContent = event.key || 'Unknown';
    $('#result-code').textContent = event.code || 'Unknown';
    $('#result-received').textContent = 'Yes';
    $('#result-suppressed').textContent = 'Yes — the recorder called preventDefault()';
    $('#result-binding').textContent = captured || 'Not a valid shortcut';
    if (!captured) {
      setDisplay(`${modifiers.join('+') || 'No modifier'}${modifiers.length ? '+' : ''}${event.key || 'key'} — not a valid shortcut`);
      setRecorderStatus('Add at least one modifier or use F1 to F12. AltGraph input is not treated as a shortcut.');
      $('#confirm-binding').disabled = true;
      renderMatches();
    }
    else {
      setDisplay(captured);
      setRecorderStatus('Recorded. Review the result, then confirm or record again.');
      $('#confirm-binding').disabled = false;
      renderMatches();
    }
    stopRecording();
  }

  function confirmBinding() {
    if (!captured || !selectedId) return;
    try {
      shortcuts.setOverride(selectedId, captured);
      announce(`Personal binding ${captured} saved for ${selectedCommand().label}.`);
      updateTarget();
    }
    catch (error) {
      announce(error.message, 'error');
    }
  }

  function manualSave() {
    if (!selectedId) return;
    const value = $('#manual-binding').value.trim();
    try {
      shortcuts.setOverride(selectedId, value);
      announce(`Manual binding ${shortcuts.canonicalBinding(value)} saved for ${selectedCommand().label}.`);
      updateTarget();
    }
    catch (error) {
      announce(error.message, 'error');
      $('#manual-binding').focus();
    }
  }

  function populateCommands() {
    const select = $('#tester-command');
    shortcuts.commands.forEach((command) => {
      const option = document.createElement('option');
      option.value = command.id;
      option.textContent = `${command.label} — ${command.category}`;
      select.append(option);
    });
    const requested = new URLSearchParams(window.location.search).get('command');
    selectedId = requested && shortcuts.effective(requested) ? requested : shortcuts.commands[0]?.id || '';
    select.value = selectedId;
  }

  async function init() {
    try {
      shortcuts = await window.KeyboardShortcuts.init({ enableShortcuts: false });
      populateCommands();
      updateTarget();
      clearResults();
      $('#record-start').addEventListener('click', startRecording);
      $('#record-cancel').addEventListener('click', cancelRecording);
      $('#record-clear').addEventListener('click', clearResults);
      $('#confirm-binding').addEventListener('click', confirmBinding);
      $('#manual-save').addEventListener('click', manualSave);
      $('#manual-binding').addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
          event.preventDefault();
          manualSave();
        }
      });
      $('#tester-command').addEventListener('change', (event) => {
        selectedId = event.target.value;
        clearResults();
        updateTarget();
        announce(`Testing ${selectedCommand()?.label || 'command'}.`);
      });
      document.addEventListener('keydown', (event) => {
        if (!recording) return;
        handleRecordedEvent(event);
      }, true);
      shortcuts.subscribe(updateTarget);
      if (shortcuts.storageError) announce(shortcuts.storageError, 'warning');
    }
    catch (error) {
      announce(`Tester could not load: ${error.message}`, 'error');
    }
  }

  init();
})();
