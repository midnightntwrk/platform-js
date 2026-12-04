/*
 * This file is part of platform-js.
 * Copyright (C) Midnight Foundation
 * SPDX-License-Identifier: Apache-2.0
 * Licensed under the Apache License, Version 2.0 (the "License");
 * You may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 * http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { testLaneOf, testOutputs } from '../../vitest.outputs.ts';
import { makeTempDir, removeDir, repoRoot, run, writeFile } from './support.ts';

// The Unit Tests job in `ci.yml` runs the root `test` script, which runs each package's `test` script, then reports
// what that run wrote: each package's coverage summary into the job summary (`scripts/ci-coverage-summary.sh`), and
// the test and coverage reports as an artifact. The folders it reads are the ones `testOutputs` gives that script's
// lane, and both reporting steps must still run when the tests fail.

const readRepoFile = (file: string): string => fs.readFileSync(path.join(repoRoot, file), 'utf8');

const workflow = readRepoFile('.github/workflows/ci.yml');
const rootScripts = (JSON.parse(readRepoFile('package.json')) as { scripts: Record<string, string> }).scripts;

/** The text of one job, from the line after ` <id>:` up to the next job. */
const job = (id: string): string => new RegExp(`^  ${id}:\\n((?:(?: {4}.*)?\\n)*)`, 'm').exec(workflow)?.[1] ?? '';

const unitTests = job('test-unit');

/** The text of the Unit Tests step with this name, from its `- ` line up to the next step. */
const step = (name: string): string =>
  unitTests
    .split(/^ {6}- /m)
    .slice(1)
    .find((text) => new RegExp(`^ *name: ${name}$`, 'm').test(text)) ?? '';

/** The value of a one-line `key: value` in a step or job's text, at the given indent. */
const field = (text: string, key: string, indent = ' *'): string | undefined =>
  new RegExp(`^${indent}${key}: (.+)$`, 'm').exec(text)?.[1];

const runTests = step('Run unit tests');
const summarise = step('Add the coverage to the job summary');
const upload = step('Upload the test reports');

const lane = testOutputs(testLaneOf('test'));
const coverageFolder = path.posix.normalize(lane.coverageDirectory);
const reportsFolder = path.posix.dirname(lane.junitFile);

describe('ci.yml Unit Tests reporting', () => {
  it("should run the root test script, which runs each package's test script, whose lane folders are reported", () => {
    expect(field(runTests, 'run')).toBe('yarn test');
    expect(rootScripts['test']).toBe('turbo run test');
  });

  it("should run the coverage summary script with the test step's outcome as TEST_OUTCOME", () => {
    const id = field(runTests, 'id');

    expect(id).toBeDefined();
    expect(field(summarise, 'run')).toBe('bash scripts/ci-coverage-summary.sh');
    expect(field(summarise, 'TEST_OUTCOME')).toBe(`\${{ steps.${id}.outcome }}`);
  });

  it("should upload the lane's reports and coverage folders of every package", () => {
    expect(upload).toContain(`packages/*/${reportsFolder}/\n`);
    expect(upload).toContain(`packages/*/${coverageFolder}/\n`);
  });

  it('should upload the reports under the name, retention and re-run setting DEV_GUIDE describes', () => {
    // The keys under the upload step's `with:`, indented below the step's own `name:`.
    expect(field(upload, 'name', ' {10}')).toBe('test-reports');
    expect(field(upload, 'retention-days', ' {10}')).toBe('14');
    expect(field(upload, 'overwrite', ' {10}')).toBe('true');
  });

  it('should report after the tests: run them, then the coverage summary, then the upload', () => {
    const names = [...unitTests.matchAll(/^ {6}(?:- | {2})name: (.+)$/gm)].map((match) => match[1]);

    expect(names.slice(-3)).toEqual([
      'Run unit tests',
      'Add the coverage to the job summary',
      'Upload the test reports',
    ]);
  });

  it.each([
    ['the coverage summary', summarise],
    ['the upload', upload],
  ])('should run %s when the tests fail', (_, text) => {
    expect(field(text, 'if')).toBe('${{ !cancelled() }}');
  });

  it('should time out the test step well before the job, so a hung run still reaches the reporting steps', () => {
    const stepTimeout = Number(field(runTests, 'timeout-minutes'));
    const jobTimeout = Number(field(unitTests, 'timeout-minutes', ' {4}'));

    // The minutes left after the step's timeout cover the checkout, install and reporting steps.
    expect(stepTimeout).toBeGreaterThan(0);
    expect(jobTimeout - stepTimeout).toBeGreaterThanOrEqual(3);
  });
});

describe('ci-coverage-summary.sh', () => {
  // A repo root with three packages, the one without coverage between two with it, so the summary shows each block
  // after another kind of block.
  const fixture = { root: '', summary: '' };
  const coverage = (statements: number) => ({
    total: {
      lines: { total: 159, covered: 149, skipped: 0, pct: 93.71 },
      statements: { total: 174, covered: statements, skipped: 0, pct: 94.25 },
      functions: { total: 57, covered: 56, skipped: 0, pct: 98.24 },
      branches: { total: 88, covered: 76, skipped: 0, pct: 86.36 },
      branchesTrue: { total: 0, covered: 0, skipped: 0, pct: 100 },
    },
  });
  beforeEach(() => {
    fixture.root = makeTempDir('ci-coverage-summary');
    fixture.summary = path.join(fixture.root, 'step-summary.md');
    writeFile(
      path.join(fixture.root, 'packages/a-covered', coverageFolder, 'coverage-summary.json'),
      JSON.stringify(coverage(164)),
    );
    fs.mkdirSync(path.join(fixture.root, 'packages/b-uncovered'), { recursive: true });
    writeFile(
      path.join(fixture.root, 'packages/c-covered', coverageFolder, 'coverage-summary.json'),
      JSON.stringify(coverage(160)),
    );
  });
  afterEach(() => removeDir(fixture.root));

  /** Runs the script on the fixture as the given test step outcome; returns its exit status and the summary. */
  const summariseAs = (outcome: string): { readonly status: number | null; readonly summary: string } => {
    const result = run('bash', [path.join(repoRoot, 'scripts/ci-coverage-summary.sh'), fixture.root], {
      cwd: fixture.root,
      env: { TEST_OUTCOME: outcome, GITHUB_STEP_SUMMARY: fixture.summary },
    });
    return {
      status: result.status,
      summary: fs.existsSync(fixture.summary) ? fs.readFileSync(fixture.summary, 'utf8') : '',
    };
  };

  /** A package's coverage block as the fixture's summary holds it. */
  const table = (pkg: string, statements: number): readonly string[] => [
    '',
    `### Coverage: ${pkg}`,
    '',
    '| Metric | Covered | Total | % |',
    '| --- | ---: | ---: | ---: |',
    '| lines | 149 | 159 | 93.71 |',
    `| statements | ${statements} | 174 | 94.25 |`,
    '| functions | 56 | 57 | 98.24 |',
    '| branches | 76 | 88 | 86.36 |',
  ];

  // Every block starts with a blank line, so a note never joins the table before it.
  const packages = [
    ...table('a-covered', 164),
    '',
    'No coverage for b-uncovered: Vitest writes none when a test fails or the tests did not run.',
    ...table('c-covered', 160),
  ];
  const failedNote = [
    '',
    '**The test step failed.** If the totals above show no failed test, a test file that failed to load, a coverage ' +
      "threshold, an unhandled error or the step's timeout failed it: the cause is in the job log.",
  ];

  it.each<[string, readonly string[]]>([
    ['failure', [...packages, ...failedNote]],
    ['success', packages],
    ['skipped', packages],
  ])(
    'should write each package as a table or a no-coverage note, and a failed-step note only for failure: %s',
    (outcome, lines) => {
      const { status, summary } = summariseAs(outcome);

      expect(status).toBe(0);
      expect(summary).toBe(`${lines.join('\n')}\n`);
    },
  );
});
