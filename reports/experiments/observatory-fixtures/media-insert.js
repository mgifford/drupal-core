(function () {
  'use strict';
  const $ = (selector) => document.querySelector(selector);
  const dialog = $('#media-dialog');
  const trigger = $('#open-media');
  const insertButton = $('#insert-media');
  const status = $('#fixture-status');
  const mediaStatus = $('#media-status');
  const selectionStatus = $('#selection-status');
  const form = $('#article-form');
  const inserted = $('#inserted-media');
  const insertedImage = $('#inserted-image');
  const alt = $('#media-alt');
  let selected = null;
  let returnFocus = null;
  let destinationFocus = null;
  let imageInserted = false;

  function announce(message, tone = 'info') {
    status.textContent = message;
    status.dataset.tone = tone;
  }

  function openDialog() {
    if (!dialog.open) {
      returnFocus = trigger;
      selectionStatus.textContent = 'No image selected.';
      document.querySelectorAll('.asset-option').forEach((button) => button.setAttribute('aria-pressed', 'false'));
      selected = null;
      insertButton.disabled = true;
      dialog.showModal();
      const first = dialog.querySelector('.asset-option');
      if (first) first.focus();
    }
  }

  function closeDialog() {
    if (dialog.open) dialog.close();
  }

  function selectAsset(button) {
    selected = {
      id: button.dataset.assetId,
      src: button.dataset.assetSrc,
      width: button.dataset.assetWidth,
      height: button.dataset.assetHeight,
      label: button.querySelector('strong')?.textContent || 'Image',
    };
    document.querySelectorAll('.asset-option').forEach((item) => item.setAttribute('aria-pressed', String(item === button)));
    insertButton.disabled = false;
    selectionStatus.textContent = `${selected.label} selected. Choose Insert selected image, or select a different image.`;
  }

  function insertSelected() {
    if (!selected) return;
    insertedImage.src = selected.src;
    insertedImage.width = Number(selected.width);
    insertedImage.height = Number(selected.height);
    insertedImage.alt = '';
    inserted.hidden = false;
    imageInserted = true;
    trigger.textContent = 'Replace image';
    mediaStatus.textContent = `${selected.label} inserted. Alternative text is required before saving.`;
    destinationFocus = alt;
    closeDialog();
    announce('Image inserted. Alternative text is required.');
  }

  function setError(fieldId, errorId, message) {
    const field = document.getElementById(fieldId);
    const error = document.getElementById(errorId);
    if (!field || !error) return;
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
      if (described.length) field.setAttribute('aria-describedby', described.join(' '));
      else field.removeAttribute('aria-describedby');
      error.textContent = '';
      error.hidden = true;
    }
  }

  function validate() {
    const errors = [];
    const title = $('#article-title');
    const body = $('#article-body');
    if (!title.value.trim()) {
      errors.push({ field: 'article-title', label: 'Title', message: 'Title is required.', target: 'article-title' });
      setError('article-title', 'article-title-error', 'Title is required.');
    }
    else setError('article-title', 'article-title-error', '');
    if (!body.value.trim()) {
      errors.push({ field: 'article-body', label: 'Body', message: 'Body is required.', target: 'article-body' });
      setError('article-body', 'article-body-error', 'Body is required.');
    }
    else setError('article-body', 'article-body-error', '');
    if (!imageInserted) {
      errors.push({ field: 'open-media', label: 'Image', message: 'An existing image is required.', target: 'open-media' });
      const mediaError = $('#media-error');
      mediaError.textContent = 'An existing image is required.';
      mediaError.hidden = false;
      trigger.setAttribute('aria-invalid', 'true');
    }
    else {
      $('#media-error').hidden = true;
      trigger.removeAttribute('aria-invalid');
    }
    if (imageInserted && !alt.value.trim()) {
      errors.push({ field: 'media-alt', label: 'Alternative text', message: 'Alternative text is required for this image.', target: 'media-alt' });
      setError('media-alt', 'media-alt-error', 'Alternative text is required for this image.');
    }
    else if (imageInserted) setError('media-alt', 'media-alt-error', '');
    return errors;
  }

  function showErrors(errors) {
    const summary = $('#error-summary');
    const list = $('#error-list');
    list.textContent = '';
    errors.forEach((error) => {
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.href = `#${error.target}`;
      link.textContent = `${error.label}: ${error.message}`;
      link.addEventListener('click', (event) => {
        event.preventDefault();
        if (error.target === 'open-media') {
          trigger.focus();
          openDialog();
        }
        else {
          const field = document.getElementById(error.target);
          field?.focus();
          field?.scrollIntoView({ block: 'center' });
        }
      });
      item.append(link);
      list.append(item);
    });
    summary.hidden = errors.length === 0;
    if (errors.length) {
      summary.focus();
      summary.scrollIntoView({ block: 'start', behavior: 'auto' });
    }
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const errors = validate();
    if (errors.length) {
      showErrors(errors);
      announce(`Article not saved. ${errors.length} error${errors.length === 1 ? '' : 's'} need attention.`, 'error');
      return;
    }
    announce('Article saved (simulated). No data was sent.');
    mediaStatus.textContent = 'Saved with the selected image and alternative text.';
  });

  trigger.addEventListener('click', openDialog);
  $('#close-media').addEventListener('click', closeDialog);
  $('#cancel-media').addEventListener('click', closeDialog);
  dialog.addEventListener('close', () => {
    const target = destinationFocus || returnFocus;
    destinationFocus = null;
    if (target) target.focus();
  });
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) closeDialog();
  });
  document.querySelectorAll('.asset-option').forEach((button) => {
    button.addEventListener('click', () => selectAsset(button));
  });
  insertButton.addEventListener('click', insertSelected);

  ['article-title', 'article-body'].forEach((id) => {
    document.getElementById(id)?.addEventListener('input', () => {
      if ($('#error-summary').hidden) return;
      const errors = validate();
      showErrors(errors);
      if (!errors.length) announce('Errors corrected. You can save the article.');
    });
  });
  alt.addEventListener('input', () => {
    if (!alt.value.trim()) return;
    setError('media-alt', 'media-alt-error', '');
    if ($('#error-summary').hidden) return;
    const errors = validate();
    showErrors(errors);
    if (!errors.length) announce('Errors corrected. You can save the article.');
  });

  $('#reset-fixture').addEventListener('click', () => {
    form.reset();
    $('#article-title').value = 'Street trees and shade';
    $('#article-body').value = 'Trees make streets cooler and more comfortable. This synthetic article is used to exercise an image insertion task.';
    inserted.hidden = true;
    insertedImage.removeAttribute('src');
    insertedImage.alt = '';
    imageInserted = false;
    trigger.textContent = 'Add media';
    trigger.removeAttribute('aria-invalid');
    mediaStatus.textContent = 'No image inserted.';
    $('#media-error').hidden = true;
    $('#error-summary').hidden = true;
    ['article-title', 'article-body', 'media-alt'].forEach((id) => {
      const field = document.getElementById(id);
      field?.removeAttribute('aria-invalid');
    });
    ['article-title-error', 'article-body-error', 'media-alt-error'].forEach((id) => {
      const error = document.getElementById(id);
      if (error) { error.hidden = true; error.textContent = ''; }
    });
    announce('Fixture reset.');
  });
})();
