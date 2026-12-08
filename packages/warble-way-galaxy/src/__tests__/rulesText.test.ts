import { describe, expect, it } from 'vitest';
import { WarbleWayGalaxyGame } from '../index.js';

describe('player rules text', () => {
  it('carries no developer notes or instructions for the game master', () => {
    const text = new WarbleWayGalaxyGame().getRulesText();
    expect(text).not.toMatch(/HOW TO RUN|WARBLE-RULES|reference_data|amendment|\bA\d{1,2}\b/);
  });
});
