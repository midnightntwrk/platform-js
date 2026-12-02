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

import { describe, expect, it } from 'vitest';

import { repoRoot } from './support.ts';

// The licence-header check is set up in three places that must agree: `.licenserc.yaml` (what is checked), the root
// `license:check` / `license:fix` scripts (the Docker image, run locally) and the `License Header Check` workflow (the
// action, run in CI). The files are read as text, so no YAML parser is needed.

const readRepoFile = (file: string): string => fs.readFileSync(path.join(repoRoot, file), 'utf8');

/** The `- '<value>'` items listed under `key:` at the given indent, skipping blank and comment lines. */
const listUnder = (text: string, key: string, indent: string): readonly string[] => {
  const lines = text.split('\n');
  const start = lines.indexOf(`${indent}${key}:`);
  const items = start === -1 ? [] : lines.slice(start + 1);
  const end = items.findIndex((line) => line.trim() !== '' && !/^\s*(#|- )/.test(line));
  return (end === -1 ? items : items.slice(0, end))
    .map((line) => /^\s*- '([^']*)'\s*$/.exec(line)?.[1])
    .filter((item): item is string => item !== undefined);
};

/** The text of a top-level YAML block, from `key:` up to the next top-level key. */
const topLevelBlock = (text: string, key: string): string => {
  const match = new RegExp(`^${key}:\\n((?:(?:[ #].*)?\\n)*)`, 'm').exec(text);
  return match?.[1] ?? '';
};

const licenserc = readRepoFile('.licenserc.yaml');
const scripts = (JSON.parse(readRepoFile('package.json')) as { scripts: Record<string, string> }).scripts;
const workflow = readRepoFile('.github/workflows/license-headers.yml');

const imagePattern = /apache\/skywalking-eyes:(\d+\.\d+\.\d+)@sha256:[0-9a-f]{64}(?=\s)/g;
/** Each `apache/skywalking-eyes:<version>@sha256:<digest>` reference in a script: the whole match, then the version. */
const imagesIn = (script: string | undefined): readonly RegExpExecArray[] => [...(script ?? '').matchAll(imagePattern)];

const actionPattern = /uses: apache\/skywalking-eyes\/header@[0-9a-f]{40} # v(\d+\.\d+\.\d+)\n/;

describe('.licenserc.yaml', () => {
  it('should check every TypeScript, JavaScript and shell file', () => {
    expect(listUnder(licenserc, 'paths', '  ')).toEqual(['**/*.ts', '**/*.js', '**/*.mjs', '**/*.cjs', '**/*.sh']);
  });

  it('should skip the gitignored working folders, which a worktree run cannot tell are ignored', () => {
    expect(listUnder(licenserc, 'paths-ignore', '  ')).toEqual(
      expect.arrayContaining(['.scratch/**', '.repos/**', '.agents/**', '.direnv/**', '.idea/**']),
    );
  });

  it('should never comment on a pull request', () => {
    expect(licenserc).toMatch(/^ {2}comment: never$/m);
  });
});

describe('the license:check and license:fix scripts', () => {
  it('should each run one tagged image pinned by digest', () => {
    expect(imagesIn(scripts['license:check'])).toHaveLength(1);
    expect(imagesIn(scripts['license:fix'])).toHaveLength(1);
  });

  it('should run the same image', () => {
    expect(imagesIn(scripts['license:check'])[0]?.[0]).toBe(imagesIn(scripts['license:fix'])[0]?.[0]);
  });

  it('should check in license:check and fix in license:fix', () => {
    expect(scripts['license:check']).toMatch(/ header check$/);
    expect(scripts['license:fix']).toMatch(/ header fix$/);
  });
});

describe('the License Header Check workflow', () => {
  it('should run on pushes and pull requests to main, and in the merge queue', () => {
    const on = topLevelBlock(workflow, 'on');
    expect(on).toMatch(/^ {2}push:\n {4}branches: \['main'\]$/m);
    expect(on).toMatch(/^ {2}pull_request:\n {4}branches: \['main'\]$/m);
    expect(on).toMatch(/^ {2}merge_group:\s*$/m);
  });

  it('should pin the header action by commit and give it an empty token', () => {
    expect(workflow).toMatch(actionPattern);
    expect(workflow).toMatch(new RegExp(`${actionPattern.source}(?: +#.*\\n)* +with:\\n +token: ''$`, 'm'));
  });

  it('should use the release of the image the scripts run', () => {
    const actionVersion = actionPattern.exec(workflow)?.[1];
    expect(actionVersion).toBeDefined();
    expect(imagesIn(scripts['license:check'])[0]?.[1]).toBe(actionVersion);
  });
});

describe('NOTICE', () => {
  it('should ship in the package exactly as at the repository root', () => {
    expect(readRepoFile('packages/platform-js/NOTICE')).toBe(readRepoFile('NOTICE'));
  });
});
