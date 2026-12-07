// @vitest-environment jsdom
// The motion (build item 7): what moved is read from the view before and the
// view now, and every thing that changes place is marked so the table can fly it.

import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { GlueInput } from '@zekel/glue-kit';
import { beatsBetween, walkBetween } from '../motion.js';
import { readTable } from '../read.js';
import { WwScreen } from '../WwScreen.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const load = (name: string) => JSON.parse(readFileSync(path.resolve(HERE, `fixtures/${name}.json`), 'utf8'));
const reference = load('ww-reference');
const moment = (name: string) => load(`ww/${name}`);
const table = (view: unknown) => readTable(view, reference)!;
const draw = (view: unknown, previous: unknown) => {
  const input = { view, previous, reference, legalMoves: [], unavailable: [], seq: 1, playerId: 'p1', engineMove: null, actorPlayerId: null, memory: new Map() } as unknown as GlueInput;
  return render(<WwScreen input={input} yourTurn={false} busy={false} interactive={false} nameFor={(p) => p} onMove={() => {}} onForm={() => {}} />).container;
};

describe('Warble Way Galaxy motion', () => {
  it('cracks the plates that went dark, and none when nothing was hit', () => {
    const view = moment('pending-card_draw').view;
    const hit = { ...view, ship: { ...view.ship, damage: 'damaged' } };
    const whole = { ...view, ship: { ...view.ship, damage: 'pristine' } };
    expect(beatsBetween(table(whole), table(hit)).cracked).toEqual([3, 4]);
    expect(beatsBetween(table(hit), table(hit)).cracked).toEqual([]);
    expect(beatsBetween(null, table(hit)).cracked).toEqual([]);
    expect(draw(hit, whole).querySelectorAll('.ww-plate.cracking')).toHaveLength(2);
  });

  it('stamps only the row that changed', () => {
    const view = moment('habitat-1').view;
    const rows = view.habitat.shop.map((s: object, i: number) => (i === 1 ? { ...s, purchased: true } : s));
    const sold = { ...view, habitat: { ...view.habitat, shop: rows } };
    expect([...beatsBetween(table(view), table(sold)).stamped]).toEqual(['shop:1']);
    expect(draw(sold, view).querySelectorAll('.ww-stamp.thump')).toHaveLength(1);
    expect(draw(sold, sold).querySelectorAll('.ww-stamp.thump')).toHaveLength(0);
  });

  it('swaps in a captured ship with no cracked plates', () => {
    const view = moment('pending-card_draw').view;
    const taken = { ...view, ship: { ...view.ship, damage: 'hobbled' } };
    const beats = beatsBetween(table(view), table(taken), 'take_ship');
    expect(beats.swapped).toBe(true);
    expect(beats.cracked).toEqual([]);
  });

  it('turns over a card only when it was just drawn', () => {
    const live = moment('pending-hazard_option').view;
    const before = moment('pending-card_draw').view;
    expect(draw(live, before).querySelector('[data-flip-from="ww:deck"] > .ww-turn')).not.toBeNull();
    expect(draw(live, live).querySelector('.ww-turn')).toBeNull();
  });

  it('marks the pieces that change place', () => {
    const habitat = draw(moment('habitat-1').view, null);
    expect(habitat.querySelector('[data-flip-id^="ww:mission:"]')).not.toBeNull();
    expect(habitat.querySelector('[data-flip-id^="ww:shop:"]')).not.toBeNull();
    expect(habitat.querySelector('[data-flip-id^="ww:recruit:"]')).not.toBeNull();
    expect(draw(moment('ruin-being').view, null).querySelector('[data-piece^="party:"]')).not.toBeNull();
  });

  it('walks a piece one square at a time, round the walls', () => {
    const rows = ['...', '.#.', '...'];
    expect(walkBetween(rows, 'r2c1', 'r2c3')).toHaveLength(5);
    expect(walkBetween(rows, 'r1c1', 'r1c3')).toEqual(['r1c1', 'r1c2', 'r1c3']);
    expect(walkBetween(['.#.'], 'r1c1', 'r1c3')).toEqual(['r1c1', 'r1c3']);
  });
});
