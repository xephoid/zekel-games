// The site loads the table's stylesheets and the rulebook's on every page, so a
// class name in both lets each change the other's look. These keep them apart.

import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { GameReferenceResponse } from '@zekel/wire-types';
import { NggRulebook } from '../rulebook/NggRulebook.js';

afterEach(cleanup);

const here = path.dirname(fileURLToPath(import.meta.url));
const glue = path.join(here, '..');

/** Every file under a folder of src/glue with this ending. */
const filesIn = (folder: string, ending: string) =>
  readdirSync(path.join(glue, folder), { recursive: true, encoding: 'utf8' })
    .filter((f) => f.endsWith(ending))
    .map((f) => readFileSync(path.join(glue, folder, f), 'utf8'));

/** The class names a stylesheet's selectors use. */
function styledClasses(css: string): string[] {
  const selectors = css.replace(/\/\*[\s\S]*?\*\//g, '').match(/[^{};]+(?=\{)/g) ?? [];
  return selectors.flatMap((s) => [...s.matchAll(/\.(-?[A-Za-z_][\w-]*)/g)].map((m) => m[1]!));
}

const tableStyles = new Set(filesIn('table', '.css').flatMap(styledClasses));
const rulebookStyles = new Set(filesIn('rulebook', '.css').flatMap(styledClasses));

describe("the table's and the rulebook's class names", () => {
  it('reads both sets of stylesheets', () => {
    expect([...tableStyles]).toEqual(expect.arrayContaining(['ngg-token', 'ngr-token', 'ngr-scroll', 'ngb-rung']));
    expect([...rulebookStyles]).toEqual(expect.arrayContaining(['ngg-rulebook', 'ngr-map-token', 'ngr-wide']));
  });

  it('no class is styled by both', () => {
    expect([...rulebookStyles].filter((c) => tableStyles.has(c))).toEqual([]);
  });

  it('the rulebook page draws nothing the table styles', () => {
    const referenceData = JSON.parse(readFileSync(path.join(here, 'fixtures', 'reference.json'), 'utf8'));
    const reference: GameReferenceResponse = { gameId: 'neither-guts-nor-gears', rules: '', referenceData, moveSchema: null, optionsSchema: null };
    const { container } = render(<NggRulebook reference={reference} />);
    const drawn = new Set([...container.querySelectorAll('[class]')].flatMap((el) => [...el.classList]));
    expect(drawn).toContain('ngr-map-token');
    expect([...drawn].filter((c) => tableStyles.has(c))).toEqual([]);
  });

  it('the table screens name no ngr- class the rulebook styles', () => {
    const named = new Set(filesIn('table', '.tsx').flatMap((src) => src.match(/\bngr-[\w-]*\w/g) ?? []));
    expect(named).toContain('ngr-token');
    expect([...named].filter((c) => rulebookStyles.has(c))).toEqual([]);
  });
});
