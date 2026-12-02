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

// The pre-commit check is set up in two files that must agree: `.pre-commit-config.yaml` (which hooks run, and how)
// and the `pre-commit` workflow (when CI runs them). Both are read as text, so no YAML parser is needed.

const readRepoFile = (file: string): string => fs.readFileSync(path.join(repoRoot, file), 'utf8');

const workflow = readRepoFile('.github/workflows/pre-commit.yml');
const config = readRepoFile('.pre-commit-config.yaml');

/** The text of a top-level YAML block, from `key:` up to the next top-level key. */
const topLevelBlock = (text: string, key: string): string => {
  const match = new RegExp(`^${key}:\\n((?:(?:[ #].*)?\\n)*)`, 'm').exec(text);
  return match?.[1] ?? '';
};

/** The command of every `run:` step in the workflow. */
const runCommands: readonly string[] = [...workflow.matchAll(/^ +run: (.+)$/gm)].map((match) => match[1] ?? '');

/**
 * The cache `key:`, a `>-` folded scalar: its lines, each more indented than `key:`, are joined with single spaces, as
 * YAML folds them.
 */
const cacheKey = (): string => {
  const lines = workflow.split('\n');
  const start = lines.findIndex((line) => /^ +key: >-$/.test(line));
  const indent = (lines[start] ?? '').search(/\S/);
  const rest = start === -1 ? [] : lines.slice(start + 1);
  const end = rest.findIndex((line) => line.search(/\S/) <= indent);
  return (end === -1 ? rest : rest.slice(0, end)).map((line) => line.trim()).join(' ');
};

/** The quoted file names passed to `hashFiles(...)` in a cache key. */
const hashedFiles = (key: string): readonly string[] =>
  [...(/hashFiles\(([^)]*)\)/.exec(key)?.[1] ?? '').matchAll(/'([^']*)'/g)].map((match) => match[1] ?? '');

/** One hook entry in `.pre-commit-config.yaml`: its own lines, comment lines left out. */
interface Hook {
  readonly id: string;
  readonly lines: readonly string[];
}

/**
 * Every hook entry, in file order. An entry starts at a `- id:` line indented six spaces and holds the more indented
 * lines after it, so a key read from one hook can never come from its neighbour.
 */
const hooks: readonly Hook[] = config
  .split(/^ {6}- (?=id:)/m)
  .slice(1)
  .map((chunk) => {
    const lines = chunk.split('\n').filter((line) => !/^\s*#/.test(line));
    const end = lines.slice(1).findIndex((line) => line.trim() !== '' && !line.startsWith('        '));
    const own = end === -1 ? lines : lines.slice(0, end + 1);
    return { id: /^id: (\S+)/.exec(own[0] ?? '')?.[1] ?? '', lines: own };
  });

/** The value of a hook's `key: value` line, or `undefined` when the hook does not set it. */
const hookValue = (hook: Hook, key: string): string | undefined =>
  hook.lines.map((line) => new RegExp(`^ +${key}: (.+)$`).exec(line)?.[1]).find((value) => value !== undefined);

/** The items of a hook's flow-sequence key (`args: ['--a', '--b']`), or `[]` when unset. */
const hookList = (hook: Hook, key: string): readonly string[] =>
  [...(/^\[(.*)\]$/.exec(hookValue(hook, key) ?? '')?.[1] ?? '').matchAll(/'([^']*)'|([^,\s'][^,]*)/g)].map((match) =>
    (match[1] ?? match[2] ?? '').trim(),
  );

/** The hooks with the given id. */
const hooksWithId = (id: string): readonly Hook[] => hooks.filter((hook) => hook.id === id);

describe('the pre-commit workflow', () => {
  it('should run on pushes to main, pull requests, the merge queue and by hand', () => {
    const on = topLevelBlock(workflow, 'on');
    expect(on).toMatch(/^ {2}push:\n {4}branches: \['main'\]$/m);
    expect(on).toMatch(/^ {2}pull_request:$/m);
    expect(on).toMatch(/^ {2}merge_group:$/m);
    expect(on).toMatch(/^ {2}workflow_dispatch:$/m);
  });

  it('should report its check as pre-commit, so a required status check can name it', () => {
    expect(topLevelBlock(workflow, 'jobs')).toMatch(/^ {2}pre-commit:\n {4}name: pre-commit$/m);
  });

  it('should grant the workflow token no permissions by default', () => {
    expect(workflow).toMatch(/^permissions: \{\}$/m);
  });

  it('should install pre-commit from the pinned requirements file', () => {
    expect(runCommands).toContain('pip install -r .github/requirements-pre-commit.txt');
  });

  it('should run every hook over the whole tree and show what a fixer changed', () => {
    expect(runCommands).toContain('pre-commit run --all-files --show-diff-on-failure');
  });

  it('should scan the whole checked-out tree for secrets with the manual-stage gitleaks hook', () => {
    expect(runCommands).toContain('pre-commit run --hook-stage manual --all-files gitleaks-tree');
  });

  it('should key the hook cache on the Python install, the hook config and the pinned pre-commit version', () => {
    const key = cacheKey();
    expect(key).toContain('${{ env.pythonLocation }}');
    expect(hashedFiles(key)).toEqual(
      expect.arrayContaining(['.pre-commit-config.yaml', '.github/requirements-pre-commit.txt']),
    );
  });
});

describe('the pre-commit config', () => {
  it('should pin every repo to a commit SHA with a frozen version comment', () => {
    const repos = config.match(/^ {2}- repo: /gm) ?? [];
    const revs = config.match(/^ +rev: .*$/gm) ?? [];
    expect(repos.length).toBeGreaterThan(0);
    expect(revs).toHaveLength(repos.length);
    revs.forEach((rev) => expect(rev).toMatch(/^ {4}rev: [0-9a-f]{40} # frozen: v\d+\.\d+\.\d+$/));
  });

  it('should set a minimum pre-commit version', () => {
    expect(config).toMatch(/^minimum_pre_commit_version: '\d+\.\d+\.\d+'$/m);
  });

  it.each(['gitleaks', 'detect-private-key', 'zizmor', 'actionlint-docker', 'shellcheck'])(
    'should run %s at the default stage, so it runs on every commit and in CI',
    (id) => {
      expect(hooksWithId(id).filter((hook) => hookValue(hook, 'stages') === undefined)).toHaveLength(1);
    },
  );

  it.each([
    ['check-yaml', '--allow-multiple-documents'],
    ['check-added-large-files', '--enforce-all'],
    ['check-merge-conflict', '--assume-in-merge'],
    ['trailing-whitespace', '--markdown-linebreak-ext=md'],
  ])('should run %s with %s', (id, arg) => {
    expect(hooksWithId(id).flatMap((hook) => hookList(hook, 'args'))).toContain(arg);
  });

  it('should run zizmor offline and without a progress bar, since local args replace the hook defaults', () => {
    expect(hooksWithId('zizmor').flatMap((hook) => hookList(hook, 'args'))).toEqual(
      expect.arrayContaining(['--no-progress', '--offline']),
    );
  });

  it('should offer a manual-stage gitleaks-tree hook that scans the checked-out tree', () => {
    const tree = hooks.filter((hook) => hookValue(hook, 'alias') === 'gitleaks-tree');
    expect(tree).toHaveLength(1);
    expect(tree[0]?.id).toBe('gitleaks');
    expect(hookValue(tree[0] as Hook, 'entry')).toMatch(/^gitleaks dir(\s|$)/);
    expect(hookList(tree[0] as Hook, 'stages')).toEqual(['manual']);
  });
});
