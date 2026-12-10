# Observatory accessibility task fixtures

Synthetic pages used to develop and verify task/state assertions without a Drupal site. They mirror task shapes, not Drupal rendering.

- `media-insert.html` — `media.insert_existing_image`: Media Library dialog, existing asset, required contextual alt, error recovery, save.
- Form outline experiment — `form.recover_from_validation_error` and `form.navigate_complex_form`.
- `../date-picker-lab/` — `date.enter_and_correct`.

Fixture passes are recorded as `VERIFIED_FIXTURE`, never as Drupal evidence. Drupal bindings remain separate and require a real site.
