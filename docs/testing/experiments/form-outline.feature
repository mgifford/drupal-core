# Shared behaviour for the Form Outline static prototype and the Drupal module.
#
# These scenarios are executable through tests/playwright/experiments/form-outline.spec.ts
# for the static prototype. The Drupal implementation reuses the same scenario
# names and expected outcomes where its environment allows.
#
# Story mapping:
# - 2.1 Create Node - Keyboard Navigation
# - 2.2 Create Node - Form Validation Errors
# - 2.4 Add Featured Image - File Upload with Alt Text
# - 2.10 Edit Published Content - Change History Awareness
# - 3.9 Form Field Focus - Focus Indicator Visible
# - 4.4 Skip Navigation Link - Functional
# - 4.8 Active Page Indicator - Current Location Clear
# - 5.1 Upload Image - Alt Text Required

@form-outline
Feature: Navigate complex content editing forms
  Long content editing forms need a compact, form-aware outline that reduces
  scrolling, preserves context and makes validation errors discoverable.
  The outline must not replace native form semantics or Drupal's validation.

  Background:
    Given I am editing a long content item
    And the form contains nested sections
    And the form outline is available

  Scenario: Outline lists explicit sections and marks the current section
    When I read the form outline
    Then it should contain one link per marked section
    And the links should follow the form order
    And exactly one link should identify the current section

  Scenario: Find an error in a collapsed section
    Given all optional sections are collapsed
    And an image requires alternative text
    When I simulate validation errors
    Then the error summary should list the errors
    And the image section should show an error count
    When I select the image error from the error summary
    Then the image section and its ancestors should open
    And keyboard focus should reach the alternative text field
    And the error should be identifiable
    When I correct the error
    Then the corresponding error indicator should clear

  Scenario: Correct all errors and save
    Given the form has validation errors
    When I correct each error
    Then the error summary should disappear
    And I should be able to save the content
    And the save confirmation should be identified as simulated

  Scenario: Expand and collapse all sections
    When I choose Collapse all sections
    Then every collapsible section should be collapsed
    When I choose Expand all sections
    Then every collapsible section should be expanded

  Scenario: Preserve unsaved content
    Given I have entered unsaved content
    When I hide and show the form outline
    And I collapse and expand all sections
    Then my unsaved content should be unchanged

  Scenario: Add, reorder and remove a component
    Given the form contains repeated components
    When I add a component
    Then the outline should include the new component
    When I move the component
    Then the outline order should match the new form order
    When I remove the component
    Then the outline should no longer include it

  Scenario: Keyboard-only navigation opens ancestors and focuses the destination
    Given I am using only the keyboard
    When I activate a nested component link in the outline
    Then its collapsed ancestors should open
    And keyboard focus should move to the component heading

  Scenario: Navigate directly to a nested component
    When I select a nested component in the outline
    Then the component should open
    And keyboard focus should reach its heading

  Scenario: Restore outline preferences
    Given I chose dark appearance, right-to-left direction and hid the outline
    When I reload the page
    Then those preferences should be restored without a network request

  Scenario: Narrow viewport reflows without horizontal scrolling
    Given the viewport is 320 CSS pixels wide
    Then the page should not scroll horizontally
    And the form outline should remain usable

  Scenario: Increased text spacing does not create horizontal scrolling
    Given I apply increased text spacing
    Then the page should not scroll horizontally
    And the form outline should remain readable

  Scenario: Forced colours and reduced motion
    Given forced-colors mode is active
    And reduced motion is requested
    Then motion should be suppressed
    And the outline should remain operable

  Scenario: Axe finds no critical or serious violations
    When axe-core scans the initial, error, collapsed, dark and right-to-left states
    Then there should be no critical or serious violations
    # Automated checks do not establish WCAG conformance.

  Scenario: Operation without JavaScript
    Given JavaScript is unavailable
    Then the form should remain usable
    And the outline should not be shown
    And native details sections should still expand and collapse
