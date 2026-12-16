// Motion on the Warble Way table (build item 7). Nothing appears in place.
// A card, a crew member, a leg or an item that changes place carries
// data-flip-id, and the table's own FlipRoot flies or slides it. What is
// here is the rest: the beats that happen to a thing where it is (a plate
// cracking, a stamp coming down, a ship changing) and the pieces stepping
// across a ruin. All of it is read from the view before and the view now.
// Nothing here decides what happened; it only draws the getting there.

import { createContext, useContext, useLayoutEffect, type ReactNode, type RefObject } from 'react';
import { platesLit, type Leg, type Ruin, type WwTable } from './read.js';

export interface Beats {
  /** damage plates (1 to 4) that went dark with this view */
  cracked: number[];
  /** habitat rows ("mission:2") and the pirate ("pirate:captured") stamped with this view */
  stamped: ReadonlySet<string>;
  /** the ship under the captain is another one */
  swapped: boolean;
  /** the card the table is resolving was not there a view ago */
  drawn: boolean;
  /** crew ("crew:name"), legs ("leg:key") and items ("item:id") that are new
   *  with this view: they cross the table from where they came. Anything
   *  already there only slides in its own box when the column shifts. */
  arrived: ReadonlySet<string>;
}

export const STILL: Beats = { cracked: [], stamped: new Set(), swapped: false, drawn: false, arrived: new Set() };

export const legKey = (l: Leg): string => `${l.kind}:${l.missionId ?? l.purpose}`;

const owned = (t: WwTable): string[] => [...t.crew.map((c) => `crew:${c.name}`), ...t.journey.map((l) => `leg:${legKey(l)}`), ...t.items.map((i) => `item:${i.id}`)];

/** Whether the captain changed ships. The engine numbers the ships of a run;
 *  a watcher is told no move, and two ships can carry one name. Without the
 *  number (an engine from before it), the move or a new name has to do. */
function shipSwapped(before: WwTable, now: WwTable, moveType: unknown): boolean {
  const a = before.ship; const b = now.ship;
  if (!a || !b) return false;
  if (a.hull !== undefined && b.hull !== undefined) return a.hull !== b.hull;
  return moveType === 'take_ship' || a.name !== b.name;
}

export function beatsBetween(before: WwTable | null, now: WwTable, moveType?: unknown): Beats {
  if (!before) return STILL;
  const swapped = shipSwapped(before, now, moveType);
  const cracked: number[] = [];
  if (!swapped && before.ship && now.ship) {
    for (let i = platesLit(now.ship.damage) + 1; i <= platesLit(before.ship.damage); i++) cracked.push(i);
  }
  const stamped = new Set<string>();
  const a = before.habitat; const b = now.habitat;
  if (a && b && a.number === b.number) {
    for (const [kind, was, is] of [['mission', a.missions, b.missions], ['shop', a.shop, b.shop], ['cantina', a.cantina, b.cantina]] as const) {
      is.forEach((row, i) => { if (row.status !== 'available' && was[i]?.status !== row.status) stamped.add(`${kind}:${row.index}`); });
    }
  }
  const stage = now.combat?.stage;
  if ((stage === 'disabled' || stage === 'captured') && before.combat?.stage !== stage) stamped.add(`pirate:${stage}`);
  const drawn = now.cardIsLive && !!now.card && (!before.cardIsLive || before.card?.id !== now.card.id);
  const had = new Set(owned(before));
  const arrived = new Set(owned(now).filter((k) => !had.has(k)));
  return { cracked, stamped, swapped, drawn, arrived };
}

const BeatsContext = createContext<Beats>(STILL);
export const BeatsProvider = BeatsContext.Provider;
export const useBeats = (): Beats => useContext(BeatsContext);

/** A travel card that is one thing wherever it is: it flies off the deck,
 *  turns over as it comes, and later slides to the discard. */
export function CardFlight({ id, turn, size, children }: { id: string; turn?: boolean; /** how large the card is drawn here. It is set on the card itself, not on the box around it, so the copy in flight is the same size. */ size?: number; children: ReactNode }) {
  return (
    <div data-flip-id={`ww:card:${id}`} data-flip-from="ww:deck" data-flip-ghost="">
      <div className={turn ? 'ww-turn' : undefined} style={size ? { zoom: size } : undefined}>{children}</div>
    </div>
  );
}

/** The squares a piece is shown passing, from one square to another: the
 *  shortest walk over the map's floor, one square up, down or across at a
 *  time. A picture of the way there, not a ruling on it; with no such walk
 *  the piece goes straight. */
export function walkBetween(rows: string[], from: string, to: string): string[] {
  const parse = (id: string) => { const m = /^r(\d+)c(\d+)$/.exec(id); return m ? [Number(m[1]), Number(m[2])] as const : null; };
  if (!parse(from) || !parse(to)) return [from, to];
  const came = new Map<string, string>([[from, '']]);
  const queue = [from];
  for (let q = 0; q < queue.length && !came.has(to); q++) {
    const [r, c] = parse(queue[q]!)!;
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const glyph = rows[r + dr - 1]?.[c + dc - 1];
      const id = `r${r + dr}c${c + dc}`;
      if (!glyph || glyph === '#' || (glyph === '~' && id !== to) || came.has(id)) continue;
      came.set(id, queue[q]!);
      queue.push(id);
    }
  }
  if (!came.has(to)) return [from, to];
  const path = [to];
  while (path[0] !== from) path.unshift(came.get(path[0]!)!);
  return path;
}

/** Where every piece in a ruin stands, by the name its token carries. */
export function piecesOf(ruin: Ruin | null): Map<string, string> {
  const out = new Map<string, string>();
  for (const t of ruin?.party ?? []) if (t.cell) out.set(`party:${t.name}`, t.cell);
  for (const a of ruin?.attackers ?? []) if (a.cell && !a.defeated) out.set(`foe:${a.id}`, a.cell);
  return out;
}

const STEP_MS = 140;
const DROP_MS = 420;

/** Pieces step square by square from where they were a view ago; one that
 *  was not on the map drops onto its square. */
export function useRuinSteps(map: RefObject<HTMLElement | null>, ruin: Ruin, before: Ruin | null | undefined, reduced: boolean): void {
  const now = piecesOf(ruin);
  const key = [...now].join('|');
  useLayoutEffect(() => {
    // undefined: there was no view before this one (a page just opened).
    const root = map.current;
    if (!root || before === undefined) return;
    // Another level is another map: its pieces all arrive.
    const was = before && before.level === ruin.level && before.map === ruin.map ? piecesOf(before) : new Map<string, string>();
    const square = (cell: string) => root.querySelector<HTMLElement>(`[data-cell="${cell}"]`);
    for (const [id, cell] of now) {
      const from = was.get(id);
      if (from === cell) continue;
      const el = [...root.querySelectorAll<HTMLElement>('[data-piece]')].find((e) => e.dataset.piece === id);
      const end = square(cell);
      if (!el || !end || typeof el.animate !== 'function') continue;
      if (reduced) { el.animate([{ opacity: 0.15 }, { opacity: 1 }], { duration: DROP_MS }); continue; }
      if (!from) {
        el.animate([{ transform: 'translateY(-28px) scale(1.25)' }, { transform: 'none' }], { duration: DROP_MS, easing: 'cubic-bezier(0.2, 0.9, 0.3, 1.2)' });
        continue;
      }
      const stops = walkBetween(ruin.rows, from, cell).map(square).filter((s): s is HTMLElement => !!s);
      const at = (x: number, y: number, lift = 0) => ({ transform: `translate(${x - end.offsetLeft}px, ${y - end.offsetTop - lift}px)` });
      const frames: Keyframe[] = [];
      stops.forEach((s, i) => {
        const prev = stops[i - 1];
        if (prev) frames.push(at((prev.offsetLeft + s.offsetLeft) / 2, (prev.offsetTop + s.offsetTop) / 2, 8));
        frames.push(at(s.offsetLeft, s.offsetTop));
      });
      if (frames.length > 1) el.animate(frames, { duration: STEP_MS * (stops.length - 1), easing: 'linear' });
    }
    // The pieces' places are the key; `before` belongs to the same view.
  }, [key]);
}
