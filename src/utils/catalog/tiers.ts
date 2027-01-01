export const tierLabels = {
  plus: 'ChatGPT Plus',
  pro100: 'ChatGPT Pro 100',
  pro200: 'ChatGPT Pro 200',
  pro500: 'ChatGPT Pro 500',
  go: 'ChatGPT Go',
  codex: 'Codex 点数',
  'gemini-pro': 'Gemini Pro',
  'gemini-ultra': 'Gemini Ultra',
  'gro-plus': 'Gro Plus',
  'gro-premium': 'Gro Premium',
} as const;
export type Tier = keyof typeof tierLabels;
