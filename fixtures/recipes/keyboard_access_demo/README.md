# Keyboard access demo recipe (draft)

This is a **draft, static fixture**, not a verified recipe application. It configures:

- a `keyboard_access_demo` role with the permission to use the experimental module;
- an example site-level keymap that changes Keyboard help to `Alt+Shift+V` and disables the optional form-outline default.

It does **not** install PHP or JavaScript. The module must be present in `modules/custom/drupal_keyboard_access` and enabled (the recipe's `install` list asks Drupal to enable it).

## Intended disposable-site command

```bash
ddev exec dr recipe:apply keyboard_access_demo
```

Verify the installed Drush command list first; this repository deliberately uses `dr` and the available recipe command may differ by Drush version. There is no claim that this command has been run here.

## Removal

Removing the role and site config is a site-owner decision. The module's uninstall hook deletes its per-user `user.data` keymap records. Do not run this against a site containing data you need.
