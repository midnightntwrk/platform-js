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

// Renovate's config (`renovate.json`) must agree with the Yarn setup it updates (`.yarnrc.yml`): the release-age hold,
// the TypeScript ceiling, the changesets hold and the catalog range strategy. `.yarnrc.yml` is read as text, so no
// YAML parser is needed.

type PackageRule = {
  readonly matchDatasources?: readonly string[];
  readonly matchFileNames?: readonly string[];
  readonly matchManagers?: readonly string[];
  readonly matchPackageNames?: readonly string[];
  readonly matchUpdateTypes?: readonly string[];
  readonly minimumReleaseAge?: string;
  readonly allowedVersions?: string;
  readonly rangeStrategy?: string;
  readonly enabled?: boolean;
};

type RenovateConfig = {
  readonly minimumReleaseAge?: string;
  readonly packageRules: readonly PackageRule[];
};

const readRepoFile = (file: string): string => fs.readFileSync(path.join(repoRoot, file), 'utf8');

const renovate = JSON.parse(readRepoFile('renovate.json')) as RenovateConfig;
const yarnrc = readRepoFile('.yarnrc.yml');

/** The value of a top-level `key: value` line in `.yarnrc.yml`, without quotes. */
const yarnSetting = (key: string): string | undefined =>
  new RegExp(`^${key}:\\s*"?([^"\\n]*)"?\\s*$`, 'm').exec(yarnrc)?.[1];

/** The version range the Yarn catalog gives a package. */
const catalogRange = (name: string): string | undefined =>
  new RegExp(`^  "?${name}"?:\\s*(\\S+)\\s*$`, 'm').exec(yarnrc)?.[1];

/** A Yarn age such as `7d`, or a Renovate age such as `7 days`, in whole days. */
const days = (age: string | undefined): number | undefined => {
  const match = /^(\d+)\s*(d|days?)$/.exec(age ?? '');
  return match === null ? undefined : Number(match[1]);
};

const sameMembers = (actual: readonly string[] | undefined, expected: readonly string[]): boolean =>
  actual !== undefined && actual.length === expected.length && expected.every((item) => actual.includes(item));

describe('renovate.json', () => {
  it('should hold npm updates for the same number of days as Yarn npmMinimalAgeGate', () => {
    const yarnDays = days(yarnSetting('npmMinimalAgeGate'));
    const npmRules = renovate.packageRules.filter(
      (rule) => rule.matchDatasources?.includes('npm') === true && rule.minimumReleaseAge !== undefined,
    );

    expect(yarnDays).toBeGreaterThan(0);
    expect(days(renovate.minimumReleaseAge)).toBe(yarnDays);
    expect(npmRules.map((rule) => days(rule.minimumReleaseAge))).toEqual([yarnDays]);
  });

  it('should hold typescript below the next minor while the catalog range is a tilde range', () => {
    const range = catalogRange('typescript');
    const tilde = /^~(\d+)\.(\d+)\.\d+$/.exec(range ?? '');
    const rules = renovate.packageRules.filter((rule) => rule.matchPackageNames?.includes('typescript') === true);

    expect(tilde, `typescript catalog range ${range}`).not.toBeNull();
    expect(rules.map((rule) => rule.allowedVersions)).toEqual([`<${tilde?.[1]}.${Number(tilde?.[2]) + 1}.0`]);
  });

  it('should disable major updates of changesets/action and @changesets/cli together', () => {
    const holds = renovate.packageRules.filter(
      (rule) =>
        rule.enabled === false &&
        sameMembers(rule.matchUpdateTypes, ['major']) &&
        sameMembers(rule.matchPackageNames, ['changesets/action', '@changesets/cli']),
    );

    expect(holds).toHaveLength(1);
    expect(holds[0]?.matchManagers).toBeUndefined();
  });

  it('should bump the catalog range for updates in .yarnrc.yml', () => {
    const rules = renovate.packageRules.filter((rule) => rule.matchFileNames?.includes('.yarnrc.yml') === true);

    expect(rules.map((rule) => rule.rangeStrategy)).toEqual(['bump']);
  });
});
