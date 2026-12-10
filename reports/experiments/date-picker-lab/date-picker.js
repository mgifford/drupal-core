(function () {
  'use strict';
  const $ = (selector) => document.querySelector(selector);
  const status = $('#lab-status');
  const summary = $('#lab-error-summary');
  const summaryList = $('#lab-error-list');
  const dialog = $('#calendar-dialog');
  const calendarBody = $('#calendar-body');
  const monthHeading = $('#calendar-month');
  const trigger = $('#open-calendar');
  const courseInput = $('#course-date');
  let view = new Date(2026, 11, 1);
  let selected = null;
  let returnFocus = null;

  function announce(message, tone = 'info') {
    status.textContent = message;
    status.dataset.tone = tone;
  }

  function iso(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }

  function parseIso(value) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
    if (!match) return null;
    const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    if (date.getFullYear() !== Number(match[1]) || date.getMonth() !== Number(match[2]) - 1 || date.getDate() !== Number(match[3])) return null;
    return date;
  }

  function longDate(date) {
    return new Intl.DateTimeFormat('en-GB', { dateStyle: 'long' }).format(date);
  }

  function fieldError(field, error, message) {
    if (!field || !error) return;
    if (message) {
      field.setAttribute('aria-invalid', 'true');
      error.textContent = message;
      error.hidden = false;
    }
    else {
      field.removeAttribute('aria-invalid');
      error.textContent = '';
      error.hidden = true;
    }
  }

  function setSummary(errors) {
    summaryList.textContent = '';
    errors.forEach((error) => {
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.href = `#${error.target}`;
      link.textContent = `${error.label}: ${error.message}`;
      link.addEventListener('click', (event) => {
        event.preventDefault();
        const field = document.getElementById(error.target);
        field?.focus();
        field?.scrollIntoView({ block: 'center' });
      });
      item.append(link);
      summaryList.append(item);
    });
    summary.hidden = errors.length === 0;
    if (errors.length) {
      summary.focus();
      summary.scrollIntoView({ block: 'start' });
    }
  }

  function validateNative() {
    const field = $('#native-date');
    const error = $('#native-error');
    if (!field.value) {
      fieldError(field, error, 'Enter a date of birth.');
      return [{ target: 'native-date', label: 'Date of birth', message: 'Enter a date of birth.' }];
    }
    if (!field.checkValidity()) {
      const message = field.validity.rangeUnderflow || field.validity.rangeOverflow
        ? 'Enter a date between 1900 and 2050.'
        : 'Enter a valid date.';
      fieldError(field, error, message);
      return [{ target: 'native-date', label: 'Date of birth', message }];
    }
    fieldError(field, error, '');
    return [];
  }

  function validateSchedule() {
    const field = $('#schedule-date');
    const error = $('#schedule-error');
    if (!field.value) {
      fieldError(field, error, 'Enter a publication date and time.');
      return [{ target: 'schedule-date', label: 'Publication date and time', message: 'Enter a publication date and time.' }];
    }
    if (!field.checkValidity()) {
      const message = field.validity.rangeUnderflow || field.validity.rangeOverflow
        ? 'Choose a time between 5 December 2026 and 31 December 2027.'
        : 'Enter a valid local date and time.';
      fieldError(field, error, message);
      return [{ target: 'schedule-date', label: 'Publication date and time', message }];
    }
    fieldError(field, error, '');
    return [];
  }

  function validateSegmented() {
    const day = Number($('#seg-day').value);
    const month = Number($('#seg-month').value);
    const year = Number($('#seg-year').value);
    const fields = [$('#seg-day'), $('#seg-month'), $('#seg-year')];
    const date = new Date(year, month - 1, day);
    let message = '';
    if (!day || !month || !year) message = 'Enter a complete day, month and year.';
    else if (year < 1900 || year > 2050) message = 'Enter a year between 1900 and 2050.';
    else if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) message = 'Enter a real calendar date.';
    const error = $('#segmented-error');
    if (message) {
      fields.forEach((field) => field.setAttribute('aria-invalid', 'true'));
      error.textContent = message;
      error.hidden = false;
      return [{ target: 'seg-day', label: 'Date of birth', message }];
    }
    fields.forEach((field) => field.removeAttribute('aria-invalid'));
    error.textContent = '';
    error.hidden = true;
    return [];
  }

  function validateCourse() {
    const field = courseInput;
    const error = $('#course-error');
    const date = parseIso(field.value);
    if (!date) {
      fieldError(field, error, 'Enter a date as YYYY-MM-DD.');
      return [{ target: 'course-date', label: 'Course date', message: 'Enter a date as YYYY-MM-DD.' }];
    }
    if (date.getFullYear() < 2026 || date.getFullYear() > 2027) {
      fieldError(field, error, 'Choose a date in 2026 or 2027.');
      return [{ target: 'course-date', label: 'Course date', message: 'Choose a date in 2026 or 2027.' }];
    }
    fieldError(field, error, '');
    return [];
  }

  function runValidation(kind) {
    const errors = kind === 'native' ? validateNative() : kind === 'schedule' ? validateSchedule() : kind === 'segmented' ? validateSegmented() : validateCourse();
    setSummary(errors);
    announce(errors.length ? `${errors.length} date error${errors.length === 1 ? '' : 's'} need attention.` : 'The date is valid.', errors.length ? 'error' : 'info');
    return errors;
  }

  function renderCalendar() {
    monthHeading.textContent = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' }).format(view);
    calendarBody.textContent = '';
    const first = new Date(view.getFullYear(), view.getMonth(), 1);
    const offset = first.getDay();
    const days = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
    let cellDate = 1;
    for (let row = 0; row < 6; row++) {
      const tr = document.createElement('tr');
      for (let col = 0; col < 7; col++) {
        const td = document.createElement('td');
        if (row === 0 && col < offset) {
          td.setAttribute('aria-hidden', 'true');
        }
        else if (cellDate <= days) {
          const date = new Date(view.getFullYear(), view.getMonth(), cellDate);
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'calendar-day';
          button.dataset.date = iso(date);
          button.textContent = String(cellDate);
          button.setAttribute('aria-label', longDate(date));
          if (selected && iso(selected) === iso(date)) {
            button.setAttribute('aria-pressed', 'true');
            button.setAttribute('aria-current', 'date');
          }
          else {
            button.setAttribute('aria-pressed', 'false');
          }
          button.addEventListener('click', () => chooseDate(date));
          td.append(button);
          cellDate++;
        }
        tr.append(td);
      }
      calendarBody.append(tr);
    }
  }

  function visibleDayButtons() {
    return Array.from(calendarBody.querySelectorAll('.calendar-day'));
  }

  function focusDay(date) {
    if (!date) return;
    view = new Date(date.getFullYear(), date.getMonth(), 1);
    renderCalendar();
    const button = calendarBody.querySelector(`[data-date="${iso(date)}"]`) || visibleDayButtons()[0];
    button?.focus();
  }

  function chooseDate(date) {
    selected = date;
    courseInput.value = iso(date);
    fieldError(courseInput, $('#course-error'), '');
    $('#calendar-status').textContent = `${longDate(date)} selected.`;
    announce(`${longDate(date)} selected.`);
    returnFocus = courseInput;
    dialog.close();
  }

  function openCalendar() {
    returnFocus = trigger;
    const parsed = parseIso(courseInput.value);
    selected = parsed;
    view = parsed ? new Date(parsed.getFullYear(), parsed.getMonth(), 1) : new Date(2026, 11, 1);
    renderCalendar();
    dialog.showModal();
    const target = parsed ? calendarBody.querySelector(`[data-date="${iso(parsed)}"]`) : visibleDayButtons()[0];
    target?.focus();
  }

  function closeCalendar() {
    if (dialog.open) dialog.close();
  }

  dialog.addEventListener('close', () => {
    if (returnFocus) returnFocus.focus();
    returnFocus = null;
  });
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) closeCalendar();
  });
  $('#close-calendar').addEventListener('click', closeCalendar);
  $('#open-calendar').addEventListener('click', openCalendar);
  $('#validate-native').addEventListener('click', () => runValidation('native'));
  $('#validate-schedule').addEventListener('click', () => runValidation('schedule'));
  $('#validate-segmented').addEventListener('click', () => runValidation('segmented'));
  $('#validate-course').addEventListener('click', () => runValidation('course'));

  $('#previous-month').addEventListener('click', () => {
    view = new Date(view.getFullYear(), view.getMonth() - 1, 1);
    renderCalendar();
    visibleDayButtons()[0]?.focus();
  });
  $('#next-month').addEventListener('click', () => {
    view = new Date(view.getFullYear(), view.getMonth() + 1, 1);
    renderCalendar();
    visibleDayButtons()[0]?.focus();
  });

  $('#calendar-grid').addEventListener('keydown', (event) => {
    const active = document.activeElement;
    if (!active?.classList.contains('calendar-day')) return;
    const date = parseIso(active.dataset.date);
    if (!date) return;
    let next = null;
    if (event.key === 'ArrowLeft') next = new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1);
    else if (event.key === 'ArrowRight') next = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
    else if (event.key === 'ArrowUp') next = new Date(date.getFullYear(), date.getMonth(), date.getDate() - 7);
    else if (event.key === 'ArrowDown') next = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 7);
    else if (event.key === 'Home') next = new Date(date.getFullYear(), date.getMonth(), date.getDate() - date.getDay());
    else if (event.key === 'End') next = new Date(date.getFullYear(), date.getMonth(), date.getDate() + (6 - date.getDay()));
    else if (event.key === 'PageUp') next = new Date(date.getFullYear(), date.getMonth() - 1, date.getDate());
    else if (event.key === 'PageDown') next = new Date(date.getFullYear(), date.getMonth() + 1, date.getDate());
    if (next) {
      event.preventDefault();
      focusDay(next);
    }
  });

  ['native-date', 'schedule-date', 'seg-day', 'seg-month', 'seg-year', 'course-date'].forEach((id) => {
    document.getElementById(id)?.addEventListener('input', () => {
      if ($('#lab-error-summary').hidden) return;
      const errors = id === 'native-date' ? validateNative()
        : id === 'schedule-date' ? validateSchedule()
          : id.startsWith('seg-') ? validateSegmented()
            : validateCourse();
      setSummary(errors);
    });
  });
})();
