import { kvs, WhereConditions } from '@forge/kvs';
import { makeRecord } from './core/ledger.js';

const prefix = (projectKey) => `ledger:${projectKey}:`;

export async function listRecords(projectKey) {
  const out = [];
  let cursor;
  do {
    let q = kvs.query().where('key', WhereConditions.beginsWith(prefix(projectKey))).limit(100);
    if (cursor) q = q.cursor(cursor);
    const page = await q.getMany();
    out.push(...page.results.map((r) => r.value));
    cursor = page.nextCursor;
  } while (cursor && out.length < 500);
  return out.sort((a, b) => String(b.created).localeCompare(String(a.created)));
}

export async function addRecord(input) {
  const counterKey = `counter:${input.projectKey}`;
  const seq = ((await kvs.get(counterKey)) || 0) + 1;
  await kvs.set(counterKey, seq);
  const record = makeRecord(input, seq);
  await kvs.set(`${prefix(input.projectKey)}${record.id}`, record);
  return record;
}

export async function setStatus(projectKey, id, status) {
  const key = `${prefix(projectKey)}${id}`;
  const record = await kvs.get(key);
  if (!record) throw new Error(`Decision ${id} not found`);
  record.status = status;
  record.updated = new Date().toISOString();
  await kvs.set(key, record);
  return record;
}
