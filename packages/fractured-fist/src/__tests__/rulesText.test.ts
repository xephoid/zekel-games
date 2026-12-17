import { describe, expect, it } from 'vitest';
import { FracturedFistGame } from '../index.js';
import { FF_RULE_SECTIONS } from '../rulesSections.js';

// Players read this text on zekel.games (T63): it must not speak to the AI
// assistant. snake_case catches every tool, move and field name at once.
describe('player rules text', () => {
  const game = new FracturedFistGame();

  it('carries no tool, move or field names and no notes for the assistant', () => {
    const texts = [game.getRulesText(), ...FF_RULE_SECTIONS.map((s) => s.title)];
    for (const text of texts) {
      expect(text).not.toMatch(/\b[a-z]+_[a-z_]+\b/);
      expect(text).not.toMatch(/\bget_|apply_move|next_step/);
      expect(text).not.toMatch(/\bserver\b|reference data/i);
    }
  });

  it('the assistant still gets what left the players\' text', () => {
    for (const table of ['physical', 'digital'] as const) {
      const g = game.getSessionStartGuidance(table);
      expect(g).toContain('get_legal_moves is the only authority');
      expect(g).toContain('unavailable_moves');
      expect(g).toContain('advance_phase');
      expect(g).toContain('skip_refine');
      expect(g).toContain('max_stamina and starting_hand_size from get_state');
    }
  });
});
