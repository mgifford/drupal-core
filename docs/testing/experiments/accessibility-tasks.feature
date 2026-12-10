# language: en
# Human-readable task behaviour. These scenarios are documentation, not a
# Cucumber/Behat runtime. Bindings live in config/accessibility/task-bindings.yml.
@accessibility @tasks @observatory
Feature: Accessible administrative and editorial tasks
  The Observatory tests complete tasks and meaningful interaction states,
  not only default-page axe scans.

  Background:
    Given the task inventory and bindings have been validated
    And an automated check is not a conformance claim

  @task:media.insert_existing_image
  Scenario: Insert an existing image and recover from missing alternative text
    Given an editor is editing an article
    And an existing image asset is available
    When the editor opens the Media Library with the keyboard
    Then the dialog has an accessible name
    And focus is inside the dialog
    When the editor selects an existing image and inserts it
    Then the image is inserted
    And focus moves to the contextual alternative-text field
    When the editor saves without alternative text
    Then the error summary is visible and focused
    And the alternative-text error is associated with the field
    When the editor corrects the error and saves
    Then the article is saved
    And the title and body are preserved
    And focus is not lost

  @task:form.recover_from_validation_error
  Scenario: Recover from a validation error without losing work
    Given an editor has an incomplete article
    When the editor submits the form
    Then the error summary is visible and focused
    And each error is linked to its field
    When the editor follows an error link
    Then the relevant section opens
    And the field receives focus
    And the error is programmatically associated
    When the editor corrects all errors and saves
    Then the errors clear
    And the article is saved
    And previously entered content remains

  @task:form.navigate_complex_form
  Scenario: Complete a complex form using the outline
    Given an editor is on a long form with collapsed nested sections
    When the editor uses the form outline with the keyboard
    Then the destination section and its ancestors open
    And focus moves to a logical destination
    And there is no keyboard trap
    When the editor completes and saves the form
    Then the form is saved
    And the outline reflects the current state

  @task:date.enter_and_correct
  Scenario: Enter and correct a date with keyboard and dialog calendar
    Given an editor is entering a constrained date
    When the editor types a valid native date
    Then the native control accepts the value
    When the editor enters an impossible segmented date
    Then the error is visible and programmatically associated
    When the editor corrects the date
    Then the error clears
    When the editor opens the calendar and uses arrow keys
    Then focus stays within the calendar
    When the editor selects a date
    Then the value is stored
    And focus returns to a logical control
    When the editor presses Escape from the calendar
    Then the previous value is preserved
    And focus returns to the trigger

  @manual @not-run
  Scenario: Record assistive-technology evidence
    Given a documented browser, OS, AT and display configuration
    When an experienced participant completes the task
    Then task success, announcements, focus, errors and recovery are recorded
    And uncertainty and untested combinations are recorded
    And no result is inferred from an automated scan
