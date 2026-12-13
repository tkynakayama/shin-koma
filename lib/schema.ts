import { orders } from "./orders";
import { z } from "zod";
import { deckError, npcs, skills } from "./data";
export const number = z.number().int(),
  skill = number.min(0).max(skills.length - 1),
  deck = z
    .array(skill)
    .max(5)
    .refine((v) => !deckError(v));
export const code = z.string().regex(/^[A-F0-9]{12}$/),
  time = number.refine((t) => [3, 5, 10, 15, 30].includes(t)),
  bool = z.boolean();
export const settings = z.object({
  volume: number.min(0).max(100),
  confirm: bool,
  light: bool,
  decks: z.array(deck).length(3),
  fav: z.array(skill).max(skills.length),
  names: z.record(
    z.string().regex(/^(?:[0-9]|[12][0-9]|3[0-4])$/),
    z.string().max(16),
  ),
  config: z.object({
    spell: number.min(0).max(9).default(4),
    npc: number.min(0).max(npcs.length - 1),
    level: number.min(1).max(10),
    magic: bool,
    first: number.min(0).max(2),
    time: z.union([z.literal(0), time]),
    deck: number.min(0).max(8),
    style: number.min(-1).max(5),
    enemy: number.min(-1).max(5),
    hints: bool,
    undo: bool,
    handicap: number.min(0).max(3),
    bonus: number.refine((n) => [0, 3, 8, -3, -8].includes(n)),
    fx: bool,
  }),
});
export const moveInput = z.strictObject({
  from: number,
  to: number,
  id: number,
  up: bool.optional(),
  ability: skill.optional(),
  order: number
    .min(0)
    .max(orders.length - 1)
    .optional(),
});
