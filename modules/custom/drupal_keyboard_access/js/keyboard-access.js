(function (Drupal, once) {
  'use strict';

  const instances = new WeakMap();

  function bindingFor(event) {
    if (event.defaultPrevented || event.repeat || event.isComposing || event.keyCode === 229 || event.getModifierState('AltGraph') || (event.ctrlKey && event.altKey)) return null;
    if (!/^[a-z0-9]$/i.test(event.key) || !(event.ctrlKey || event.altKey || event.metaKey)) return null;
    return [event.ctrlKey && 'Control', event.altKey && 'Alt', event.metaKey && 'Meta', event.shiftKey && 'Shift', event.key.toUpperCase()].filter(Boolean).join('+');
  }

  function editing(event) {
    return event.composedPath().some(node => node instanceof Element && (node.matches('input, textarea, select, [role="textbox"], [role="combobox"], .ck-editor, [contenteditable]:not([contenteditable="false"])') || node.isContentEditable));
  }

  function visible(element) {
    return element instanceof HTMLElement && !element.closest('[hidden], [inert], [aria-hidden="true"]') && element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden' && !element.matches(':disabled');
  }

  Drupal.behaviors.drupalKeyboardAccess = {
    attach(context) {
      once('drupal-keyboard-access', '[data-dka]', context).forEach(root => {
        const dialog = root.querySelector('[data-dka-dialog]');
        if (typeof dialog.showModal !== 'function') return;
        const controller = new AbortController();
        instances.set(root, controller);
        const options = { signal: controller.signal };
        const rows = Array.from(root.querySelectorAll('[data-dka-command]'));
        const search = dialog.querySelector('[data-dka-search]');
        const status = dialog.querySelector('[data-dka-status]');
        let returnFocus = null;
        let destinationFocus = null;

        const filter = () => {
          const term = search.value.trim().toLocaleLowerCase();
          let count = 0;
          rows.forEach(row => {
            row.hidden = !row.textContent.toLocaleLowerCase().includes(term);
            if (!row.hidden) count++;
          });
          status.textContent = Drupal.formatPlural(count, '1 command found.', '@count commands found.');
        };

        const open = mode => {
          if (dialog.open) {
            search.focus();
            return true;
          }
          if (document.querySelector('dialog[open], [aria-modal="true"]:not([hidden])')) return false;
          returnFocus = document.activeElement;
          destinationFocus = null;
          search.value = '';
          filter();
          dialog.querySelector('h2').textContent = mode === 'help' ? Drupal.t('Your keyboard shortcuts') : Drupal.t('Command palette');
          dialog.hidden = false;
          dialog.showModal();
          search.focus();
          return true;
        };

        const closeForAction = () => {
          if (dialog.open) dialog.close();
        };

        const focusTarget = element => {
          if (!visible(element)) return false;
          if (dialog.open) {
            destinationFocus = element;
            dialog.close();
          }
          if (!element.matches('a[href], button, input, textarea, select, [tabindex], [contenteditable="true"]')) element.setAttribute('tabindex', '-1');
          element.focus();
          return document.activeElement === element;
        };

        const execute = row => {
          const action = row.dataset.dkaAction;
          if (action === 'palette' || action === 'help') return open(action);
          if (action === 'main') return focusTarget(Array.from(document.querySelectorAll('main, [role="main"]')).find(visible));
          if (action === 'first_error') return focusTarget(Array.from(document.querySelectorAll('form [aria-invalid="true"]')).find(visible));
          if (action === 'search') {
            closeForAction();
            return focusTarget(Array.from(document.querySelectorAll('input[type="search"]')).find(visible));
          }
          if (action === 'outline_toggle') {
            const outline = document.querySelector('nav.form-outline, [data-form-outline]');
            if (!outline) return false;
            closeForAction();
            const layout = outline.closest('.form-outline-layout, .article-layout');
            const hiding = !outline.hidden;
            outline.hidden = hiding;
            if (layout) layout.classList.toggle('is-outline-hidden', hiding);
            if (!hiding) {
              outline.querySelector('a, button, [tabindex]')?.focus();
            }
            return true;
          }
          if (action === 'collapse_all' || action === 'expand_all') {
            const sections = Array.from(document.querySelectorAll('form details'));
            if (!sections.length) return false;
            closeForAction();
            const active = document.activeElement?.closest?.('details');
            if (action === 'collapse_all' && active?.open) {
              active.querySelector(':scope > summary')?.focus();
            }
            sections.forEach(details => { details.open = action === 'expand_all'; });
            return true;
          }
          if (action === 'first_image_alt') {
            const fields = Array.from(document.querySelectorAll('form input[name$="[alt]"], form input[id$="-alt"], form input[id$="--alt"]'));
            closeForAction();
            const target = fields.find(field => visible(field) && !field.value.trim());
            return focusTarget(target) || focusTarget(fields.find(visible));
          }
          const link = row.querySelector('a[data-dka-execute]');
          if (link) {
            link.click();
            return true;
          }
          return false;
        };

        const conflictMap = new Map();
        const canonicalBinding = binding => binding.replace(/^Ctrl\+/, 'Control+');
        (window.drupalSettings?.drupalKeyboardAccess?.conflicts || []).forEach(entry => {
          (entry.bindings || []).forEach(binding => {
            const key = canonicalBinding(binding);
            if (!conflictMap.has(key)) conflictMap.set(key, []);
            conflictMap.get(key).push(entry);
          });
        });

        root.querySelectorAll('[data-dka-open]').forEach(button => {
          button.hidden = false;
          const row = rows.find(item => item.dataset.dkaCommand === button.dataset.dkaOpen);
          if (row && row.dataset.dkaBinding) button.setAttribute('aria-keyshortcuts', row.dataset.dkaBinding);
          button.addEventListener('click', () => open(button.dataset.dkaOpen), options);
        });
        search.addEventListener('input', filter, options);
        dialog.addEventListener('keydown', event => {
          if (event.key === 'Escape' && !event.isComposing && !event.defaultPrevented) {
            event.preventDefault();
            dialog.close();
          }
        }, options);
        dialog.querySelector('[data-dka-close]').addEventListener('click', () => dialog.close(), options);
        dialog.addEventListener('close', () => {
          dialog.hidden = true;
          const target = destinationFocus || returnFocus;
          if (visible(target)) target.focus();
          destinationFocus = null;
        }, options);
        rows.forEach(row => {
          const button = row.querySelector('button[data-dka-execute]');
          if (button) button.addEventListener('click', () => {
            if (!execute(row)) status.textContent = Drupal.t('This command is not available on the current page.');
          }, options);
          const binding = row.dataset.dkaBinding;
          const warnings = binding ? conflictMap.get(canonicalBinding(binding)) : null;
          if (warnings?.length) {
            const note = document.createElement('span');
            note.className = 'dka-description';
            note.textContent = Drupal.t('Potential external conflict: @environments. The catalogue is partial.', {
              '@environments': warnings.map(entry => entry.environment).join(', '),
            });
            row.append(note);
          }
        });
        document.addEventListener('keydown', event => {
          if (dialog.open || document.querySelector('dialog[open], [aria-modal="true"]:not([hidden])') || editing(event)) return;
          const binding = bindingFor(event);
          if (!binding) return;
          const matches = rows.filter(row => row.dataset.dkaBinding === binding);
          if (matches.length === 1 && execute(matches[0])) event.preventDefault();
        }, options);
      });
    },
    detach(context, settings, trigger) {
      if (trigger !== 'unload') return;
      once.remove('drupal-keyboard-access', '[data-dka]', context).forEach(root => {
        instances.get(root)?.abort();
        instances.delete(root);
      });
    },
  };
})(Drupal, once);
