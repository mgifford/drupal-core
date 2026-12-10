/**
 * @file
 * Accessible outline for long Drupal content editing forms.
 *
 * Sections are marked by Drupal\form_outline\FormOutlineBuilder. This file
 * never collects arbitrary headings from the page.
 */
(function (Drupal, once) {
  'use strict';

  const STORAGE_PREFIX = 'form-outline:';
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function t(text, args) {
    return Drupal.t(text, args);
  }

  function announce(message) {
    if (Drupal.announce) {
      Drupal.announce(message, 'polite');
    }
  }

  function button(label, className) {
    const element = document.createElement('button');
    element.type = 'button';
    element.className = className;
    element.textContent = label;
    return element;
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

  function readPreferences(key) {
    try {
      const raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : {};
    }
    catch (error) {
      return {};
    }
  }

  function writePreferences(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    }
    catch (error) {
      // Preferences are optional. The outline still works.
    }
  }

  Drupal.behaviors.formOutline = {
    attach(context, settings) {
      const config = settings.formOutline;
      if (!config) {
        return;
      }
      once('form-outline', 'form[data-form-outline]', context).forEach((form) => {
        setup(form, config);
      });
    },
    detach(context) {
      if (!context.querySelectorAll) {
        return;
      }
      context.querySelectorAll('form[data-form-outline]').forEach((form) => {
        if (form.formOutlineCleanup) {
          form.formOutlineCleanup();
        }
      });
    },
  };

  function collectSections(form) {
    return Array.from(form.querySelectorAll('[data-form-outline-section]'))
      .filter((section, index) => {
        if (section.hidden || section.getAttribute('aria-hidden') === 'true') {
          return false;
        }
        if (section.closest('[hidden]')) {
          return false;
        }
        if (!section.id) {
          section.id = `form-outline-auto-${index + 1}`;
        }
        return true;
      })
      .map((section) => {
        const label = (section.getAttribute('data-form-outline-label') || '').trim()
          || (section.querySelector('summary, legend')?.textContent || '').trim()
          || t('Untitled section');
        const parent = section.getAttribute('data-form-outline-parent')
          || section.parentElement?.closest('[data-form-outline-section]')?.id
          || null;
        return { id: section.id, label, parent, element: section };
      });
  }

  function setup(form, config) {
    if (form.dataset.formOutlineReady) {
      return;
    }
    const sections = collectSections(form);
    if (sections.length < Number(config.minimumSections || 1)) {
      return;
    }
    form.dataset.formOutlineReady = 'true';

    const formId = config.formId || form.id || 'form';
    const storageKey = STORAGE_PREFIX + formId;
    const preferences = readPreferences(storageKey);
    const state = {
      enabled: preferences.enabled !== false,
      sectionMode: preferences.sectionMode || config.defaultState || 'default',
      current: null,
      sections,
      observer: null,
      mutation: null,
      timer: null,
    };

    const wrapper = document.createElement('div');
    wrapper.className = 'form-outline-layout';
    form.parentNode.insertBefore(wrapper, form);
    wrapper.appendChild(form);

    const suffix = String(formId).replace(/[^A-Za-z0-9_-]/g, '-');
    const headingId = `form-outline-heading-${suffix}`;
    const navId = `form-outline-nav-${suffix}`;

    const toggle = button(t('Show form outline'), 'form-outline-toggle');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-controls', navId);
    toggle.hidden = true;

    const nav = document.createElement('nav');
    nav.id = navId;
    nav.className = 'form-outline-nav';
    nav.setAttribute('aria-labelledby', headingId);
    nav.hidden = true;

    const header = document.createElement('div');
    header.className = 'form-outline-header';

    const heading = document.createElement('h2');
    heading.id = headingId;
    heading.className = 'form-outline-heading';
    heading.tabIndex = -1;
    heading.textContent = t('Form outline');

    const hide = button(t('Hide form outline'), 'form-outline-button form-outline-button--small');
    hide.setAttribute('aria-controls', navId);
    header.append(heading, hide);

    const help = document.createElement('p');
    help.className = 'form-outline-help';
    help.id = `form-outline-help-${suffix}`;
    help.textContent = t('Jump to a section. Error counts identify sections that need attention. The current section is marked.');
    nav.setAttribute('aria-describedby', help.id);

    const bulk = document.createElement('div');
    bulk.className = 'form-outline-bulk';
    bulk.hidden = !config.showBulkControls;
    const collapse = button(t('Collapse all sections'), 'form-outline-button form-outline-button--small');
    const expand = button(t('Expand all sections'), 'form-outline-button form-outline-button--small');
    bulk.append(collapse, expand);

    const list = document.createElement('ol');
    list.className = 'form-outline-list';
    list.tabIndex = 0;
    list.setAttribute('aria-label', t('Form outline links'));

    nav.append(header, help, bulk, list);
    wrapper.insertBefore(toggle, form);
    wrapper.insertBefore(nav, form);

    function persist() {
      writePreferences(storageKey, {
        enabled: state.enabled,
        sectionMode: state.sectionMode,
      });
    }

    function setCurrent(id) {
      state.current = id || null;
      list.querySelectorAll('a[data-section-id]').forEach((link) => {
        if (state.current && link.dataset.sectionId === state.current) {
          link.setAttribute('aria-current', 'location');
        }
        else {
          link.removeAttribute('aria-current');
        }
      });
    }

    function errorCount(section) {
      const items = new Set();
      section.querySelectorAll('[aria-invalid="true"], .form-item--error').forEach((element) => {
        items.add(element.closest('.form-item') || element);
      });
      return items.size;
    }

    function refreshErrors() {
      if (!config.showErrors) {
        return;
      }
      state.sections.forEach((section) => {
        const link = Array.from(list.querySelectorAll('a[data-section-id]'))
          .find((candidate) => candidate.dataset.sectionId === section.id);
        if (!link) {
          return;
        }
        const count = errorCount(section.element);
        const error = link.querySelector('.form-outline-error');
        if (error) {
          error.textContent = count
            ? Drupal.formatPlural(count, '1 error', '@count errors')
            : '';
          error.hidden = count === 0;
        }
        link.classList.toggle('has-error', count > 0);
      });
    }

    function buildList() {
      const current = state.current;
      list.textContent = '';
      const byParent = new Map();
      state.sections.forEach((section) => {
        const parentElement = section.parent ? document.getElementById(section.parent) : null;
        const key = parentElement && form.contains(parentElement) ? section.parent : '';
        if (!byParent.has(key)) {
          byParent.set(key, []);
        }
        byParent.get(key).push(section);
      });

      const render = (parentId, target) => {
        (byParent.get(parentId) || []).forEach((section) => {
          const item = document.createElement('li');
          const link = document.createElement('a');
          link.className = 'form-outline-link';
          link.href = `#${section.id}`;
          link.dataset.sectionId = section.id;

          const currentMarker = document.createElement('span');
          currentMarker.className = 'form-outline-current-marker';
          currentMarker.setAttribute('aria-hidden', 'true');
          currentMarker.textContent = '▸';

          const errorMarker = document.createElement('span');
          errorMarker.className = 'form-outline-error-marker';
          errorMarker.setAttribute('aria-hidden', 'true');
          errorMarker.textContent = '!';

          const label = document.createElement('span');
          label.className = 'form-outline-label';
          label.textContent = section.label;

          const error = document.createElement('span');
          error.className = 'form-outline-error';
          error.hidden = true;

          link.append(currentMarker, errorMarker, label, error);
          item.append(link);

          if ((byParent.get(section.id) || []).length) {
            const sublist = document.createElement('ol');
            render(section.id, sublist);
            item.append(sublist);
          }
          target.append(item);
        });
      };
      render('', list);

      if (!current || !state.sections.some((section) => section.id === current)) {
        setCurrent(state.sections[0]?.id);
      }
      else {
        setCurrent(current);
      }
      refreshErrors();
      observeSections();
    }

    function activateVerticalTab(section) {
      if (!section || !section.id) {
        return;
      }
      // Drupal's vertical tabs are details panes plus a menu of tab links.
      // Clicking the matching link is the supported way to make a pane the
      // active tab without overriding the vertical tabs behaviour.
      const verticalTabs = section.closest('.vertical-tabs');
      const scope = verticalTabs || form;
      const links = scope.querySelectorAll('.vertical-tabs__menu-link, [data-vertical-tabs-menu] a');
      const match = Array.from(links).find((link) => link.getAttribute('href') === `#${section.id}`);
      if (match) {
        match.click();
      }
    }

    function openSectionAndAncestors(section) {
      if (!section) {
        return;
      }
      activateVerticalTab(section);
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
      const legend = section.querySelector('legend');
      if (legend) {
        legend.tabIndex = -1;
        return legend;
      }
      const headingElement = section.querySelector('h2, h3');
      if (headingElement) {
        headingElement.tabIndex = -1;
        return headingElement;
      }
      section.tabIndex = -1;
      return section;
    }

    function navigateTo(id) {
      const section = document.getElementById(id);
      if (!section || !form.contains(section) || !section.hasAttribute('data-form-outline-section')) {
        return;
      }
      openSectionAndAncestors(section);
      const target = focusTarget(section);
      if (target) {
        target.focus({ preventScroll: true });
      }
      scrollTo(section);
      setCurrent(id);
      try {
        window.history.pushState(null, '', `#${id}`);
      }
      catch (error) {
        // History is not essential.
      }
    }

    function setAllSections(open) {
      const active = document.activeElement;
      const activeSection = active && active.closest ? active.closest('details[data-form-outline-section]') : null;
      if (!open && activeSection && activeSection.open) {
        const summary = activeSection.querySelector(':scope > summary');
        if (summary) {
          summary.focus({ preventScroll: true });
        }
      }
      form.querySelectorAll('details[data-form-outline-section]').forEach((details) => {
        details.open = open;
      });
      state.sectionMode = open ? 'expanded' : 'collapsed';
      persist();
      announce(open ? t('All sections expanded.') : t('All sections collapsed.'));
    }

    function setEnabled(enabled, moveFocus, announceChange = true) {
      state.enabled = enabled;
      nav.hidden = !enabled;
      toggle.hidden = enabled;
      toggle.setAttribute('aria-expanded', String(enabled));
      persist();
      if (moveFocus) {
        if (enabled) {
          heading.focus();
        }
        else {
          toggle.focus();
        }
      }
      if (announceChange) {
        announce(enabled ? t('Form outline shown.') : t('Form outline hidden.'));
      }
    }

    function observeSections() {
      if (!('IntersectionObserver' in window)) {
        return;
      }
      if (state.observer) {
        state.observer.disconnect();
      }
      const visible = new Set();
      state.observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            visible.add(entry.target.id);
          }
          else {
            visible.delete(entry.target.id);
          }
        });
        const candidates = state.sections.filter((section) => visible.has(section.id));
        if (candidates.length) {
          setCurrent(candidates[candidates.length - 1].id);
        }
      }, {
        root: null,
        rootMargin: '-8% 0px -62% 0px',
        threshold: 0,
      });
      state.sections.forEach((section) => state.observer.observe(section.element));
    }

    function signature() {
      return state.sections.map((section) => `${section.id}|${section.label}|${section.parent || ''}`).join('::');
    }

    function scheduleRefresh() {
      window.clearTimeout(state.timer);
      state.timer = window.setTimeout(() => {
        const previous = signature();
        const next = collectSections(form);
        state.sections = next;
        if (signature() !== previous) {
          buildList();
        }
        else {
          refreshErrors();
        }
      }, 120);
    }

    list.addEventListener('click', (event) => {
      const link = event.target.closest('a[data-section-id]');
      if (!link) {
        return;
      }
      event.preventDefault();
      navigateTo(link.dataset.sectionId);
    });

    hide.addEventListener('click', () => setEnabled(false, true));
    toggle.addEventListener('click', () => setEnabled(true, true));
    collapse.addEventListener('click', () => setAllSections(false));
    expand.addEventListener('click', () => setAllSections(true));

    state.mutation = new MutationObserver(scheduleRefresh);
    state.mutation.observe(form, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['aria-invalid', 'open', 'id', 'data-form-outline-section', 'data-form-outline-label', 'data-form-outline-parent'],
    });

    if (state.sectionMode !== 'default') {
      form.querySelectorAll('details[data-form-outline-section]').forEach((details) => {
        details.open = state.sectionMode === 'expanded';
      });
    }

    buildList();
    setEnabled(state.enabled, false, false);

    form.formOutlineCleanup = () => {
      if (state.observer) {
        state.observer.disconnect();
      }
      if (state.mutation) {
        state.mutation.disconnect();
      }
      window.clearTimeout(state.timer);
      delete form.formOutlineCleanup;
      delete form.dataset.formOutlineReady;
      if (wrapper.parentNode) {
        wrapper.parentNode.insertBefore(form, wrapper);
        wrapper.remove();
      }
    };
  }
})(Drupal, once);
