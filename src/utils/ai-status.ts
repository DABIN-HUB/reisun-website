import { closeSync, openSync, readSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'astro/zod';

const openai = 'https://status.openai.com/';
const claude = 'https://status.claude.com/';
const google = 'https://www.google.com/appsstatus/dashboard/';

export const statusSources = {
  openaiSummary: `${openai}api/v2/summary.json`,
  openaiIncidents: `${openai}api/v2/incidents.json`,
  claudeSummary: `${claude}api/v2/summary.json`,
  googleIncidents: `${google}incidents.json`,
  googleProducts: `${google}products.json`,
} as const;

export const statusServices = {
  chatgpt: {
    name: 'ChatGPT',
    provider: 'OpenAI Status',
    official: openai,
    scope: 'ChatGPT 对话、登录',
    data: statusSources.openaiSummary,
    events: statusSources.openaiIncidents,
  },
  codex: {
    name: 'Codex',
    provider: 'OpenAI Status',
    official: openai,
    scope: 'Codex 网页版、API、CLI、VS Code 扩展',
    data: statusSources.openaiSummary,
    events: statusSources.openaiIncidents,
  },
  gemini: {
    name: 'Gemini',
    provider: 'Google Workspace Status Dashboard',
    official: google,
    scope: 'Workspace 面板的 Gemini 项，不代表所有 Gemini 入口',
    data: statusSources.googleIncidents,
    events: null,
  },
  claude: {
    name: 'Claude',
    provider: 'Claude Status',
    official: claude,
    scope: 'claude.ai，不含 Claude API 或 Claude Code',
    data: statusSources.claudeSummary,
    events: null,
  },
} as const;

export type StatusService = keyof typeof statusServices;
export const statusServiceIds = Object.keys(statusServices) as StatusService[];
export const statusMaxAge = 60 * 60 * 1000;
export const statusSnapshot = resolve('node_modules/.cache/ai-service-status.v1.json');
export const snapshotByteLimit = 32 * 1024;

export const statusTime = z.iso.datetime({ offset: true });
export const incidentId = z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/);
const condition = z.enum(['unknown', 'operational', 'degraded', 'outage', 'maintenance', 'no-report']);
export type ServiceCondition = z.infer<typeof condition>;

const incident = z.object({
  id: incidentId,
  title: z.string().min(1).max(220),
  state: z.enum(['active', 'closed']),
  updatedAt: statusTime,
});
export type StatusIncident = z.infer<typeof incident>;

const service = z.object({
  condition,
  updatedAt: statusTime.nullable(),
  observedAt: statusTime.nullable(),
  incidents: z.array(incident).max(3).nullable(),
});
export type StatusObservation = z.infer<typeof service>;

export const unknownStatus: StatusObservation = {
  condition: 'unknown',
  updatedAt: null,
  observedAt: null,
  incidents: null,
};

export const snapshotSchema = z.object({
  version: z.literal(1),
  services: z.object({ chatgpt: service, codex: service, gemini: service, claude: service }),
});

export function readStatusSnapshot(now = Date.now()): Record<StatusService, StatusObservation> {
  const services = { chatgpt: unknownStatus, codex: unknownStatus, gemini: unknownStatus, claude: unknownStatus };
  try {
    const fd = openSync(statusSnapshot, 'r');
    const bytes = Buffer.alloc(snapshotByteLimit + 1);
    let length = 0;
    try {
      for (let n; length < bytes.length && (n = readSync(fd, bytes, length, bytes.length - length, null));) length += n;
    } finally {
      closeSync(fd);
    }
    if (length > snapshotByteLimit) return services;
    const parsed = snapshotSchema.parse(JSON.parse(bytes.subarray(0, length).toString('utf8')));
    for (const id of statusServiceIds) {
      const row = parsed.services[id];
      if (!row.observedAt) continue;
      const age = now - Date.parse(row.observedAt);
      services[id] =
        age >= 0 && age < statusMaxAge ? row : { ...unknownStatus, observedAt: age >= 0 ? row.observedAt : null };
    }
  } catch {
    // Missing or invalid snapshot must not break the static site.
  }
  return services;
}

export function statusIncidentUrl(id: StatusService, item: StatusIncident): string {
  return `${statusServices[id].official}incidents/${item.id}`;
}
