#!/usr/bin/env bash
# This file is part of platform-js.
# Copyright (C) Midnight Foundation
# SPDX-License-Identifier: Apache-2.0
# Licensed under the Apache License, Version 2.0 (the "License");
# You may not use this file except in compliance with the License.
# You may obtain a copy of the License at
# http://www.apache.org/licenses/LICENSE-2.0
# Unless required by applicable law or agreed to in writing, software
# distributed under the License is distributed on an "AS IS" BASIS,
# WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
# See the License for the specific language governing permissions and
# limitations under the License.

# Appends the Unit Tests job's coverage to this step's summary ($GITHUB_STEP_SUMMARY). The job summary shows it after
# the test step's own summary, where the Vitest `github-actions` reporter wrote the test totals:
#   - a coverage table for each package, read from the `coverage-summary.json` the package's `test` script writes (its
#     `all` lane folder, `vitest.outputs.ts`);
#   - a note for a package with no coverage, since Vitest writes none when a test fails or the tests did not run;
#   - when the test step failed ($TEST_OUTCOME is `failure`), a note saying so. A test file that fails to load, a
#     coverage threshold, an unhandled error or the step's timeout fails the run with no failed test in the totals,
#     which would then look green.
# Each block starts with a blank line: in GitHub's markdown a line straight after a table's rows joins the table.
# A missing coverage file is noted, not an error: the test step is what fails the job. Reads the packages under the
# given repo root, by default the repo this script is in.
set -euo pipefail

root="${1:-$(dirname "${BASH_SOURCE[0]}")/..}"

for dir in "$root"/packages/*/; do
  package=$(basename "$dir")
  summary="${dir}coverage/all/coverage-summary.json"
  if [[ ! -f "$summary" ]]; then
    {
      echo
      echo "No coverage for $package: Vitest writes none when a test fails or the tests did not run."
    } >>"$GITHUB_STEP_SUMMARY"
    continue
  fi
  {
    echo
    echo "### Coverage: $package"
    echo
    echo "| Metric | Covered | Total | % |"
    echo "| --- | ---: | ---: | ---: |"
    jq -r '.total | to_entries[] | select(.key != "branchesTrue")
      | "| \(.key) | \(.value.covered) | \(.value.total) | \(.value.pct) |"' "$summary"
  } >>"$GITHUB_STEP_SUMMARY"
done

if [[ "$TEST_OUTCOME" == "failure" ]]; then
  {
    echo
    echo "**The test step failed.** If the totals above show no failed test, a test file that failed to load, a" \
      "coverage threshold, an unhandled error or the step's timeout failed it: the cause is in the job log."
  } >>"$GITHUB_STEP_SUMMARY"
fi
