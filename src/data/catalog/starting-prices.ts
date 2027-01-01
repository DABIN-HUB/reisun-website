import { z } from 'astro/zod';
import config from './starting-prices.json' with { type: 'json' };

const model = z.enum([
  'go',
  'plus',
  'pro100',
  'pro200',
  'pro500',
  'codex-250',
  'codex-500',
  'codex-1000',
  'codex-2500',
  'gemini-pro',
  'gemini-ultra-5x',
  'gemini-ultra-200',
  'gro-plus',
  'gro-premium',
]);
export type ModelId = z.infer<typeof model>;
const priceBook = z.strictObject({
  currency: z.literal('CNY'),
  unit: z.literal('fen'),
  prices: z.array(z.strictObject({ modelId: model, priceMinor: z.number().int().positive().max(100_000_000) })),
});

export function startingPrices(input: unknown): ReadonlyMap<ModelId, number> {
  const { prices } = priceBook.parse(input);
  const amounts = new Map(prices.map(({ modelId, priceMinor }) => [modelId, priceMinor]));
  if (amounts.size !== prices.length || amounts.size !== model.options.length)
    throw new Error('Duplicate or missing model');
  return amounts;
}

const amounts = startingPrices(config);
export function startingPrice(id: string) {
  const key = model.safeParse(id);
  if (!key.success) return undefined;
  return { modelId: key.data, priceMinor: amounts.get(key.data)! };
}
