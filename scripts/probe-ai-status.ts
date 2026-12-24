import { randomUUID } from 'node:crypto';
import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { z } from 'astro/zod';
import {
  incidentId,
  snapshotSchema,
  statusServiceIds,
  statusSnapshot,
  statusSources,
  statusTime,
  unknownStatus,
  type ServiceCondition,
  type StatusIncident,
  type StatusObservation,
} from '../src/utils/ai-status.ts';

const timeoutMs = 6_000;
const maxBytes = 768 * 1024;
const openaiPage = '01JMDK9XYNY6RXSED6SDWW50WY';
const claudePage = 'tymt9n04zgry';
const claudeWeb = 'rwppv331jlwc';
const geminiProduct = 'npdyhgECDJ6tB66MxXyo';
const chatgptComponents = ['01JMXBNJXGV1T5GT2M9XA83XNG', '01JMXBNJXG1S2D9V65P1ZZTD94'];
const codexComponents = [
  '01JVCV8YSWZFRSM1G5CVP253SK',
  '01KMP3KP5MGE23B80K1EK4S8PV',
  '01KMKFAMWKNQ84Z1766MV08ZDE',
  '01KMP3KP5M8X0EBTVW6KN327EE',
];

const incidentRefs = z.array(z.object({ id: incidentId })).max(100);
const vendorIncidents = z
  .array(
    z.object({
      id: incidentId,
      name: z.string().trim().min(1),
      status: z.enum(['investigating', 'identified', 'monitoring', 'resolved', 'postmortem']),
      updated_at: statusTime,
      components: incidentRefs.optional(),
    })
  )
  .max(300);
const pageFor = (id: string) => z.object({ id: z.literal(id) });
const componentSummary = (id: string) =>
  z.object({
    page: pageFor(id),
    components: z.array(z.object({ id: incidentId, status: z.string(), updated_at: statusTime })).max(150),
  });
const googleProducts = z.object({ products: z.array(z.object({ id: incidentId, title: z.string() })).max(200) });
const googleIncidents = z
  .array(
    z.object({
      id: incidentId,
      affected_products: incidentRefs.optional(),
      service_key: z.string().optional(),
      modified: statusTime,
      end: statusTime.optional(),
      external_desc: z.string().min(1),
      status_impact: z.string(),
    })
  )
  .max(1500);

async function readFeed<T>(source: keyof typeof statusSources, schema: z.ZodType<T>) {
  try {
    const response = await fetch(statusSources[source], {
      method: 'GET',
      redirect: 'error',
      credentials: 'omit',
      cache: 'no-store',
      signal: AbortSignal.timeout(timeoutMs),
      headers: { Accept: 'application/json' },
    });
    if (
      !response.ok ||
      !response.body ||
      !/^application\/json(?:;|$)/i.test(response.headers.get('content-type') ?? '') ||
      Number(response.headers.get('content-length')) > maxBytes
    ) {
      void response.body?.cancel().catch(() => {});
      console.log(`${source}: unusable HTTP ${response.status}`);
      return null;
    }
    const reader = response.body.getReader();
    const bytes = Buffer.alloc(maxBytes);
    let length = 0;
    try {
      for (;;) {
        const chunk = await reader.read();
        if (chunk.done) break;
        if (length + chunk.value.length > maxBytes) throw new Error('size limit');
        bytes.set(chunk.value, length);
        length += chunk.value.length;
      }
    } finally {
      void reader.cancel().catch(() => {});
    }
    const payload = schema.parse(
      JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, length)))
    );
    const observedAt = new Date().toISOString();
    const modified = Date.parse(response.headers.get('last-modified') ?? '');
    console.log(`${source}: verified HTTP ${response.status}, ${length} bytes`);
    return { payload, observedAt, modified: Number.isFinite(modified) ? new Date(modified).toISOString() : null };
  } catch (error) {
    const kind =
      error instanceof z.ZodError ? 'unexpected schema' : error instanceof Error ? error.name : 'request failed';
    console.log(`${source}: ${kind}`);
    return null;
  }
}

const levels = ['operational', 'under_maintenance', 'degraded_performance', 'partial_outage', 'major_outage'];
const mapped: ServiceCondition[] = ['operational', 'maintenance', 'degraded', 'outage', 'outage'];

function summarizeComponents(rows: z.infer<ReturnType<typeof componentSummary>>['components'], selected: string[]) {
  const scoped = selected.map((id) => rows.filter((row) => row.id === id));
  if (scoped.some((matches) => matches.length !== 1)) return null;
  const components = scoped.map(([row]) => row);
  const ranks = components.map((row) => levels.indexOf(row.status));
  if (ranks.some((rank) => rank < 0)) return null;
  return {
    condition: mapped[Math.max(...ranks)],
    updatedAt: components.map((row) => row.updated_at).sort((a, b) => Date.parse(b) - Date.parse(a))[0],
  };
}

function incidentList(events: StatusIncident[]) {
  return events
    .sort(
      (a, b) =>
        Number(b.state === 'active') - Number(a.state === 'active') || Date.parse(b.updatedAt) - Date.parse(a.updatedAt)
    )
    .slice(0, 3);
}

function vendorEvents(events: z.infer<typeof vendorIncidents>, ids: string[], product?: RegExp) {
  return incidentList(
    events
      .filter((event) =>
        event.components?.length ? event.components.some((item) => ids.includes(item.id)) : product?.test(event.name)
      )
      .map((event) => ({
        id: event.id,
        title: event.name.slice(0, 220),
        state: event.status === 'resolved' || event.status === 'postmortem' ? 'closed' : 'active',
        updatedAt: event.updated_at,
      }))
  );
}

function googleTitle(description: string) {
  return (
    (
      description
        .split('\n')
        .map((line) => line.trim())
        .find((line) => line && !/^\*\*.*\*\*$/.test(line)) || description
    )
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 220) || 'Gemini 官方事件'
  );
}

async function probe() {
  const [openai, openaiEvents, claude, products, events] = await Promise.all([
    readFeed('openaiSummary', componentSummary(openaiPage)),
    readFeed('openaiIncidents', z.object({ page: pageFor(openaiPage), incidents: vendorIncidents })),
    readFeed(
      'claudeSummary',
      componentSummary(claudePage).extend({ incidents: vendorIncidents.nullable().optional() })
    ),
    readFeed('googleProducts', googleProducts),
    readFeed('googleIncidents', googleIncidents),
  ]);
  const openaiRow = (ids: string[], product: RegExp): StatusObservation => {
    const status = openai && summarizeComponents(openai.payload.components, ids);
    const incidents = openaiEvents && vendorEvents(openaiEvents.payload.incidents, ids, product);
    return {
      ...(status || unknownStatus),
      observedAt: (status && openai?.observedAt) || openaiEvents?.observedAt || null,
      incidents,
    };
  };
  const claudeStatus = claude && summarizeComponents(claude.payload.components, [claudeWeb]);
  const claudeEvents = claude?.payload.incidents;
  const claudeRow: StatusObservation = {
    ...(claudeStatus || unknownStatus),
    observedAt: claude?.observedAt ?? null,
    incidents:
      claudeEvents && !claudeEvents.some((event) => !event.components?.length)
        ? vendorEvents(claudeEvents, [claudeWeb])
        : null,
  };

  let gemini = unknownStatus;
  if (events && products?.payload.products.filter((p) => p.id === geminiProduct && p.title === 'Gemini').length === 1) {
    const scoped = events.payload.filter((e) =>
      e.affected_products?.length
        ? e.affected_products.some((p) => p.id === geminiProduct)
        : e.service_key === geminiProduct
    );
    const active = scoped.filter((event) => !event.end || Date.parse(event.end) > Date.parse(events.observedAt));
    const impacts = active.map((event) => event.status_impact);
    const condition = impacts.includes('SERVICE_OUTAGE')
      ? 'outage'
      : impacts.includes('SERVICE_DISRUPTION')
        ? 'degraded'
        : active.length
          ? 'unknown'
          : 'no-report';
    gemini = {
      condition,
      observedAt: events.observedAt,
      updatedAt: events.modified,
      incidents: incidentList(
        scoped.map((event) => ({
          id: event.id,
          title: googleTitle(event.external_desc),
          state: active.includes(event) ? 'active' : 'closed',
          updatedAt: event.modified,
        }))
      ),
    };
  }

  return snapshotSchema.parse({
    version: 1,
    services: {
      chatgpt: openaiRow(chatgptComponents, /\bChatGPT\b/i),
      codex: openaiRow(codexComponents, /\bCodex\b/i),
      gemini,
      claude: claudeRow,
    },
  });
}

async function main() {
  if (process.argv.length > 2) {
    console.error('Usage: node --use-env-proxy scripts/probe-ai-status.ts (no arguments)');
    process.exitCode = 2;
    return;
  }
  const snapshot = await probe();
  const pending = `${statusSnapshot}.${randomUUID()}.tmp`;
  await mkdir(dirname(statusSnapshot), { recursive: true });
  try {
    await writeFile(pending, `${JSON.stringify(snapshot, null, 2)}\n`, { flag: 'wx' });
    await rename(pending, statusSnapshot);
  } finally {
    await rm(pending, { force: true });
  }
  for (const key of statusServiceIds) {
    const row = snapshot.services[key];
    console.log(
      `${key}: ${row.condition}; incidents=${row.incidents?.length ?? 'unknown'}; observed=${row.observedAt ?? 'none'}`
    );
  }
}

main().catch(() => {
  console.error('Status snapshot could not be written.');
  process.exitCode = 1;
});
