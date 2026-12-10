# language: en
@keyboard @accessibility @experiment
Feature: Personalized keyboard access for Drupal administration
  As an administrator or content author
  I want useful, documented shortcuts that I can change or disable
  So that I can work efficiently without losing access or control

  Background:
    Given the keyboard access experiment is available
    And every command has a conventional control

  @static @drupal @palette
  Scenario: Open the command palette from a shortcut and a visible control
    Given I am on the administrative demo
    When I press "Alt+Shift+K"
    Then the command palette dialog opens
    And the search field has focus
    When I search for "modules"
    Then an "Extend" destination is listed
    When I activate it
    Then the Extend destination is shown
    And I can close it with Escape

  @static @drupal @defaults
  Scenario: Use a proposed default without intercepting ordinary typing
    Given I focus the article title field
    When I type "Keyboard shortcuts"
    Then the title contains "Keyboard shortcuts"
    And no command palette opens
    And no form is saved

  @static @drupal @forms
  Scenario: Reach form sections and validation errors by keyboard
    Given I am on an article form
    When I press "Alt+Shift+E"
    Then focus moves to the first visible invalid field
    When I press "Alt+Shift+O"
    Then the form outline is hidden
    When I press "Alt+Shift+O" again
    Then the form outline is shown
    When I press "Alt+Shift+C"
    Then every form section is collapsed
    When I press "Alt+Shift+X"
    Then every form section is expanded

  @static @drupal @preferences
  Scenario: Replace one default with a personal binding
    Given I am on keyboard preferences
    When I customize "Open command palette" to "Alt+Shift+J"
    And I save
    Then the effective binding is "Alt+Shift+J"
    When I return to the demo and press "Alt+Shift+J"
    Then the palette opens
    When I press "Alt+Shift+K"
    Then the palette does not open

  @static @drupal @preferences
  Scenario: Disable one command without removing its conventional control
    Given I disable the keyboard binding for "Focus administrative search"
    When I press "Alt+Shift+F"
    Then the search field is not focused
    When I open the command palette and search for "search"
    Then "No shortcut" is shown for the command
    When I activate the command
    Then the search field is focused

  @static @drupal @preferences @conflict
  Scenario: Detect duplicate bindings and refuse to choose silently
    Given "Open command palette" uses "Alt+Shift+J"
    And "Focus administrative search" uses "Alt+Shift+J"
    Then an internal conflict is reported
    When I press "Alt+Shift+J" in the demo
    Then neither command executes
    And the status explains the conflict
    When I disable one of the conflicting bindings
    Then the remaining command executes with "Alt+Shift+J"

  @static @preferences @conflict
  Scenario: Warn about a known external conflict without claiming certainty
    Given a command uses a binding in the attributed catalogue
    Then a warning names the environment and source
    And the warning states that the catalogue is partial
    And the user can still remap or disable the binding

  @static @drupal @preferences
  Scenario: Disable all optional shortcuts without losing preferences
    Given I customize a binding
    When I turn optional shortcuts off
    Then no optional shortcut executes
    And the palette and conventional controls remain available
    When I turn optional shortcuts back on
    Then my custom binding is retained

  @static @preferences @import
  Scenario: Reject invalid imported keymaps
    Given I paste a keymap with a character-only binding
    When I import it
    Then the import is rejected
    And the existing keymap is unchanged

  @static @preferences @import
  Scenario: Preserve unknown command identifiers as inactive
    Given I import a valid keymap containing an unknown command ID
    Then the unknown ID is retained but inactive
    And known overrides are applied
    And the result is reported

  @static @tester
  Scenario: Record a shortcut with an accessible manual fallback
    Given I select "Open command palette"
    When I start recording and press "Alt+Shift+J"
    Then the normalized binding is shown
    And I can confirm it
    When I cannot use the recorder
    Then I can enter the binding manually
    And an invalid manual value is rejected

  @static @documentation
  Scenario: Generate personalized help and a printable reference
    Given I have a personal override
    When I open the generated documentation
    Then the table shows the default, site and effective binding
    And it marks the personal override
    And I can print it or copy Markdown
    And the table is generated from the command registry

  @static @no-js
  Scenario: Keep conventional navigation without JavaScript
    Given JavaScript is unavailable
    When I open the administrative demo
    Then navigation links and form controls remain available
    And the command palette button is visible but inert
    And the form outline remains available

  @module @drupal @permissions
  Scenario: Enforce permissions for the Drupal module
    Given I am not logged in
    When I request the keyboard preferences route
    Then I receive access denied
    Given I am logged in without the permission
    Then the panel is not rendered
    And administrative destinations remain access-checked
    Given I am logged in with "use experimental keyboard access"
    Then the panel is rendered on an admin route
    But site-level defaults require "administer keyboard access"

  @module @drupal @isolation @cache
  Scenario: Isolate personal keymaps
    Given two users have different personal bindings
    When each loads an administrative page
    Then each sees only their own effective binding
    And a cache must not serve one user's panel to the other
    When the module is uninstalled
    Then only this module's user data is removed

  @module @drupal @site-defaults
  Scenario: Apply site defaults before personal overrides
    Given the site changes or disables an optional default
    When a user has no personal override
    Then the site default is effective
    When a user has a personal override
    Then the personal override wins
    And the reference shows default, site and personal values

  @module @drupal @forms @safety
  Scenario: Use only safe contextual form actions
    Given I am on a Drupal form
    When I invoke the first-error or first-empty-alt command
    Then focus moves to a visible relevant field
    And no form is submitted
    When I invoke outline or expand/collapse
    Then only disclosure state changes
    And validation, confirmation and unsaved-change protections are untouched
    And no generic preview, draft-save or destructive shortcut exists

  @module @drupal @compile
  Scenario: Install and uninstall the sample module and recipe
    Given a disposable pinned Drupal 11 and Drupal 12 site
    When I install the module and apply the draft recipe
    Then the module enables and the test role is configured
    And the recipe does not install PHP or grant broad permissions
    When I uninstall the module
    Then the site remains otherwise unchanged
    And no production claim is made

  @manual @at @not-run
  Scenario: Manual assistive-technology verification
    Given a documented browser, OS, AT version and display configuration
    When a participant uses NVDA, JAWS, VoiceOver, Dragon or Voice Control
    Then task success, announcements, focus, conflicts and recovery are recorded
    And any interception is reported as observed, not inferred
