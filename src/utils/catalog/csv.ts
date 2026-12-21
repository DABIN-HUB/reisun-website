import { validateCatalog, type Catalog } from './schema.ts';

export const columns = {
  categories: 'id,slug,label,dimension,value,sort,enabled,description',
  products: 'id,slug,provider,name,categoryIds,summary,status,updatedAt',
  plans: 'id,productId,tier,region,termMonths,eligibility,delivery,restrictions,support',
  sources: 'id,kind,displayName,sourceUrl,verifiedAt,saleApproved',
  offers:
    'id,planId,sourceId,externalItemId,purchaseUrl,priceMinor,currency,feeBasis,stock,observedAt,expiresAt,state,reviewedAt',
  observations: 'offerId,observationId,observedAt,priceMinor,currency,stock,evidenceRef,correctionReason',
} as const;
export type Table = keyof typeof columns;
const boolean = new Set(['enabled', 'saleApproved']);
const integer = new Set(['sort', 'termMonths', 'priceMinor']);
const optional = new Set([
  'externalItemId',
  'purchaseUrl',
  'priceMinor',
  'expiresAt',
  'reviewedAt',
  'correctionReason',
]);
const lists = new Set(['categoryIds', 'eligibility']);

export function parseCsv(source: string, table: Table) {
  const input = source.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  const rows: { values: string[]; line: number }[] = [];
  let values: string[] = [],
    cell = '',
    quoted = false,
    closed = false,
    line = 1,
    start = 1;
  const fail = (message: string): never => {
    throw new Error(`${table}.csv:${line}: ${message}`);
  };
  const finishCell = () => {
    values.push(cell);
    cell = '';
    closed = false;
  };
  const finishRow = () => {
    finishCell();
    if (values.some(Boolean) || values.length > 1) rows.push({ values, line: start });
    values = [];
    start = line + 1;
  };
  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    if (quoted) {
      if (char === '"' && input[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (char === '"') {
        quoted = false;
        closed = true;
      } else {
        cell += char;
        if (char === '\n') line++;
      }
    } else if (char === ',') finishCell();
    else if (char === '\n') {
      finishRow();
      line++;
    } else if (char === '"' && cell === '' && !closed) quoted = true;
    else if (closed || char === '"' || char === '\r') fail('invalid CSV quoting');
    else cell += char;
  }
  if (quoted) fail('unclosed quoted field');
  finishRow();
  const fields = columns[table].split(',');
  if (rows.shift()?.values.join(',') !== columns[table]) fail('header does not match the template');
  return rows.map((row) => {
    line = row.line;
    if (row.values.length !== fields.length) fail('wrong number of columns');
    const values: Record<string, unknown> = {};
    fields.forEach((field, i) => {
      const v = row.values[i].trim();
      if (!v && field === 'correctionReason') return;
      if (!v && optional.has(field)) values[field] = null;
      else if (lists.has(field)) values[field] = v ? v.split('|').map((part) => part.trim()) : [];
      else if (boolean.has(field)) {
        if (v !== 'true' && v !== 'false') fail(`invalid boolean ${field}`);
        values[field] = v === 'true';
      } else if (integer.has(field)) {
        if (!/^\d+$/.test(v)) fail(`invalid integer ${field}`);
        values[field] = Number(v);
      } else values[field] = v;
    });
    return { row: values, line };
  });
}

export function mergeBatch(current: Catalog, batch: Partial<Record<Table, string>>, now: Date) {
  const changes: { table: Table; id: string; action: string }[] = [];
  const candidate: Record<string, unknown[]> = {};
  const encode = (o: object) => JSON.stringify(o, Object.keys(o).sort());
  for (const key of Object.keys(columns) as Table[]) {
    const rowId = (row: Record<string, unknown>) =>
      key === 'observations' ? `${row.offerId}/${row.observationId}` : String(row.id);
    const rows = new Map<string, Record<string, unknown>>(current[key].map((row) => [rowId(row), row]));
    const seen = new Set<string>();
    const text = batch[key];
    if (text !== undefined)
      for (const { row, line } of parseCsv(text, key)) {
        const id = rowId(row);
        if (seen.has(id)) throw new Error(`${key}.csv:${line}:${id}: duplicate batch key`);
        seen.add(id);
        const old = rows.get(id);
        if (old && encode(old) === encode(row)) continue;
        if (old && (key === 'observations' || (row.slug !== undefined && old.slug !== row.slug)))
          throw new Error(`${key}.csv:${line}:${id}: immutable identifier or observation conflict`);
        if (key === 'offers' && old && Date.parse(String(row.observedAt)) < Date.parse(String(old.observedAt))) {
          changes.push({ table: key, id, action: 'older quote skipped' });
          continue;
        }
        const action = !old
          ? 'added'
          : row.state === 'expired' || row.state === 'paused' || row.state === 'retired'
            ? 'deactivated'
            : row.priceMinor !== old.priceMinor
              ? 'price changed'
              : 'updated';
        rows.set(id, row);
        changes.push({ table: key, id, action });
      }
    candidate[key] = [...rows.values()];
  }
  return { catalog: validateCatalog(candidate, now, 'CSV batch'), changes };
}
