#!/usr/bin/env bash
#
# Applies the Form Outline demonstration recipe to a disposable DDEV site,
# seeds synthetic content, and checks that the node form responds.
#
# Run from the repository root on a machine where DDEV and Docker work:
#
#   scripts/form-outline/verify-demo.sh
#
# This script is NOT run by the Observatory's automated evidence runner and
# has not been executed in the sandbox that produced the static prototype.
# It refuses to run without an explicitly named DDEV project.

set -euo pipefail

PROJECT="${DDEV_PROJECT_NAME:-}"
if [[ -z "${PROJECT}" ]]; then
  echo "Set DDEV_PROJECT_NAME to the disposable DDEV project name." >&2
  echo "Example: DDEV_PROJECT_NAME=form-outline-demo scripts/form-outline/verify-demo.sh" >&2
  exit 2
fi

if ! command -v ddev >/dev/null 2>&1; then
  echo "ddev is not available." >&2
  exit 3
fi

# Never rely on DDEV's auto-detected project. Running from the Observatory
# checkout would otherwise target the development project (drupal-core) even
# when DDEV_PROJECT_NAME names a disposable demonstration project.
if ! ddev describe "${PROJECT}" >/dev/null 2>&1; then
  echo "DDEV project '${PROJECT}' does not exist or is not running." >&2
  echo "Create/start an isolated disposable project first; do not apply this recipe to drupal-core." >&2
  exit 5
fi

echo "==> Applying fixtures/recipes/form_outline_demo to ${PROJECT}"
ddev exec -p "${PROJECT}" dr recipe:apply -n fixtures/recipes/form_outline_demo

echo "==> Seeding synthetic demonstration content in ${PROJECT}"
ddev exec -p "${PROJECT}" dr php:script scripts/form-outline/seed-demo.php

echo "==> Rebuilding caches in ${PROJECT}"
ddev exec -p "${PROJECT}" dr cache:rebuild

echo "==> Checking the demonstration route"
STATUS=$(curl -sS -k -o /dev/null -w '%{http_code}' --max-time 20 \
  "https://${PROJECT}.ddev.site/form-outline-demo-article")
if [[ "${STATUS}" != "200" ]]; then
  echo "Expected 200 from /form-outline-demo-article, got ${STATUS}." >&2
  exit 4
fi

echo "PASS: recipe applied, content seeded and /form-outline-demo-article returned 200."
echo "Next: sign in as an administrator and open /node/add/form_outline_demo_article."
