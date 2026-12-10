# Shared behaviour for the contextual alternative text prototype.
#
# Executable through tests/playwright/experiments/contextual-alt-text.spec.ts.
# These scenarios are evidence for existing Observatory user stories, not a
# replacement for the generated coverage matrix.

@contextual-alt-text
Feature: Contextual media accessibility
  A reusable image can be informative in one article, decorative in another
  and the only name of a link in a third. Each occurrence needs its own
  reviewable decision, separate from the shared media asset.

  Background:
    Given an image exists in the Media Library
    And the image has shared metadata and a shared default text alternative
    And the same image is reused in several editorial contexts

  Scenario: Reuse an image in two different contexts
    When I provide cycling-specific alternative text
    And I provide forestry-specific alternative text
    Then both occurrences should reference the same media asset
    And each occurrence should retain its own alternative text
    And the shared asset description should remain unchanged

  Scenario: Mark an individual occurrence as decorative
    Given an informative image is reused in two articles
    When I mark the first occurrence as decorative
    Then its rendered alt attribute should be empty
    And the second occurrence should remain informative
    And the shared asset should remain unchanged

  Scenario: Correct an unresolved alternative
    Given a media occurrence requires review
    When I locate it using the form outline
    And I supply meaningful contextual alternative text
    Then its review indicator should clear
    And the rendered image should use the supplied alternative
    And I should be able to save the occurrence

  Scenario: Keyboard-only authoring
    When I activate the occurrence link with the keyboard
    Then focus should move to the alternative text decision
    And I should be able to choose contextual text and record a review without a mouse

  Scenario: Three states are programmatically distinguishable
    Then needs-review, contextual and decorative states should have distinct text and state values
    And the state should not rely on colour alone

  Scenario: Changing shared asset metadata does not change reviewed occurrences
    Given an occurrence has reviewed contextual text
    When I change and save the shared default alternative text
    Then the reviewed occurrence should keep its text
    And its rendered markup should be unchanged
    And a shared-default preview should show the new shared value

  Scenario: Inspect the resulting HTML and JSON
    Given the occurrence needs review
    Then no publishable img element should be offered
    When I provide contextual alternative text
    Then the HTML panel should contain that text
    And the JSON should identify the media, usage, mode, review status and language

  Scenario: A functional linked image cannot be decorative
    Given the image is the only content of a link
    Then the decorative option should be unavailable
    And the rendered link should take its name from the contextual alternative text

  Scenario: Checker separates failures, warnings and human review
    When I run the checker
    Then deterministic failures, heuristic warnings and human-review decisions should be listed separately
    And populated alternative text should not be reported as proven meaningful

  Scenario: Legacy policy can block publication only when explicitly selected
    Given the legacy policy is advisory
    When I save the article
    Then publication should be simulated without blocking
    When I explicitly select the publication restriction policy
    Then an unresolved occurrence should block the simulated publication

  Scenario: AI suggestion remains a suggestion until reviewed
    When I request a simulated AI suggestion
    Then the occurrence should remain in the needs-review state
    When I apply the suggestion
    Then the text should be editable
    And the occurrence should remain unreviewed until I record a review

  Scenario: Undo a saved occurrence change
    Given I saved a contextual change to an occurrence
    When I undo the last change
    Then the previous occurrence state should be restored

  Scenario: Reset an occurrence override without changing the shared asset
    Given I saved a contextual change to an occurrence
    When I reset the override
    Then the occurrence should return to needs review
    And the shared default should be unchanged

  Scenario: Change the content language without machine translation
    When I set the occurrence language to French
    Then the JSON should record French as the content language
    And the alternative text should not be translated automatically

  Scenario: Restore appearance, direction, outline and preview preferences
    Given I chose dark appearance, right-to-left direction, hid the outline and chose the shared preview
    When I reload the page
    Then those preferences should be restored without a network request

  Scenario: Narrow viewport reflows without horizontal scrolling
    Given the viewport is 320 CSS pixels wide
    Then the page should not scroll horizontally
    And the form outline should remain usable

  Scenario: Axe finds no critical or serious violations
    When axe-core scans the initial, contextual, decorative, dark and right-to-left states
    Then there should be no critical or serious violations
    # Automated checks do not establish WCAG conformance.
