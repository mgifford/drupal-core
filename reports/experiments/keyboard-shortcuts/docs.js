(function () {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  let shortcuts;

  function announce(message, tone = 'info') {
    const region = $('#shortcut-status');
    if (region) {
      region.textContent = message;
      region.dataset.tone = tone;
    }
  }

  function stateText(entry) {
    if (entry.globallyDisabled) return 'All optional shortcuts off';
    if (!entry.active) return 'Disabled';
    if (entry.source === 'user') return 'Personal override';
    if (entry.source === 'site') return 'Site default';
    return 'Drupal default';
  }

  function valueText(value, kind = 'site') {
    if (value === undefined) return 'None';
    if (value === null) return kind === 'default' ? 'None' : 'Disabled';
    return value || 'None';
  }

  function rows() {
    const scope = $('#docs-scope').value;
    const assignedOnly = $('#docs-assigned').checked;
    return shortcuts.allEffective().filter((entry) => {
      if (scope && entry.command.scope !== scope) return false;
      if (assignedOnly && !entry.active) return false;
      return true;
    });
  }

  function render() {
    const tbody = $('#docs-rows');
    tbody.textContent = '';
    const visible = rows();
    visible.forEach((entry) => {
      const tr = document.createElement('tr');
      const command = document.createElement('th');
      command.scope = 'row';
      command.textContent = entry.command.label;
      const description = document.createElement('span');
      description.className = 'pref-row__meta';
      description.textContent = `${entry.command.category} · ${entry.command.description}`;
      command.append(document.createElement('br'), description);
      const def = document.createElement('td');
      def.textContent = valueText(entry.defaultBinding, 'default');
      const site = document.createElement('td');
      site.textContent = valueText(entry.siteBinding);
      const effective = document.createElement('td');
      effective.textContent = entry.active ? entry.binding : 'No active shortcut';
      const state = document.createElement('td');
      const chip = document.createElement('span');
      chip.className = 'state-chip';
      if (entry.source === 'user' && entry.active) chip.classList.add('state-chip--custom');
      if (!entry.active) chip.classList.add('state-chip--disabled');
      chip.textContent = stateText(entry);
      state.append(chip);
      tr.append(command, def, site, effective, state);
      tbody.append(tr);
    });
    $('#docs-empty').hidden = visible.length > 0;
    $('#docs-count').textContent = `${visible.length} of ${shortcuts.commands.length} commands shown.`;
    const customized = shortcuts.allEffective().filter((entry) => entry.source === 'user' && entry.active).length;
    const disabled = shortcuts.allEffective().filter((entry) => !entry.active).length;
    const summary = `${shortcuts.commands.length} commands; ${customized} personal override(s); ${disabled} without an active binding; optional shortcuts ${shortcuts.prefs.enabled ? 'on' : 'off'}. Generated ${new Date().toLocaleString()}.`;
    $('#docs-summary').textContent = summary;
    $('#print-summary').textContent = summary;
  }

  function markdown() {
    const lines = [
      '# Drupal keyboard shortcuts (prototype)',
      '',
      `Generated: ${new Date().toISOString()}`,
      '',
      '> Independent experiment, not official Drupal documentation. Defaults are experimental until tested with assistive technology.',
      '',
      '| Command | Default | Site | Effective | State |',
      '| --- | --- | --- | --- | --- |',
    ];
    rows().forEach((entry) => {
      lines.push(`| ${entry.command.label} | ${valueText(entry.defaultBinding, 'default')} | ${valueText(entry.siteBinding)} | ${entry.active ? entry.binding : 'No active shortcut'} | ${stateText(entry)} |`);
    });
    lines.push('', 'A missing or disabled shortcut does not remove the conventional control or the command palette entry.', '');
    return lines.join('\n');
  }

  async function copyMarkdown() {
    try {
      await navigator.clipboard.writeText(markdown());
      announce('Markdown copied to the clipboard.');
    }
    catch (error) {
      announce('Could not copy Markdown. Use Download Markdown instead.', 'error');
    }
  }

  function downloadMarkdown() {
    const blob = new Blob([markdown()], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'drupal-keyboard-shortcuts.md';
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    announce('Markdown downloaded.');
  }

  async function init() {
    try {
      shortcuts = await window.KeyboardShortcuts.init({ enableShortcuts: false });
      $('#docs-scope').addEventListener('change', render);
      $('#docs-assigned').addEventListener('change', render);
      $('#print-docs').addEventListener('click', () => window.print());
      $('#copy-markdown').addEventListener('click', copyMarkdown);
      $('#download-markdown').addEventListener('click', downloadMarkdown);
      shortcuts.subscribe(render);
      render();
      if (shortcuts.storageError) announce(shortcuts.storageError, 'warning');
    }
    catch (error) {
      announce(`Documentation could not load: ${error.message}`, 'error');
    }
  }

  init();
})();
