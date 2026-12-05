// Shared by the issue panel resolver and the Rovo actions / MCP tools.
import { buildTrail } from './core/detect.js';
import { checkProposal, searchLedger } from './core/ledger.js';
import { loadIssueEntries } from './jira.js';
import { addRecord, listRecords, setStatus } from './storage.js';

const ISSUE_KEY = /^[A-Z][A-Z0-9_]+-\d+$/;
export const projectOf = (issueKey) => String(issueKey).split('-')[0];

export function pickIssueKey(payload = {}) {
  const fromInput = String(payload.issueKey || '').trim().toUpperCase();
  if (ISSUE_KEY.test(fromInput)) return fromInput;
  const ctx = payload.context?.jira;
  if (ctx?.issueKey && ISSUE_KEY.test(String(ctx.issueKey))) return String(ctx.issueKey);
  if (ctx?.url) {
    const m = String(ctx.url).match(/browse\/([A-Z][A-Z0-9_]+-\d+)/);
    if (m) return m[1];
  }
  return null;
}

export async function trailForIssue(issueKey) {
  const loaded = await loadIssueEntries(issueKey);
  const trail = buildTrail(loaded.entries);
  const ledger = await listRecords(loaded.projectKey);
  const pinned = new Set(ledger.map((r) => r.text));
  trail.decisions = trail.decisions.map((d) => ({ ...d, pinned: pinned.has(d.text) }));
  return {
    issueKey,
    summary: loaded.summary,
    projectKey: loaded.projectKey,
    scanned: loaded.entries.length,
    ...trail,
    ledgerCount: ledger.length,
  };
}

export async function pinDecision({ issueKey, text, rationale, author, created, url, source, accountId }) {
  if (!text || String(text).trim().length < 5) throw new Error('A decision needs some text.');
  const projectKey = projectOf(issueKey);
  return addRecord({ projectKey, issueKey, text, rationale, author, created, url, source: source || 'issue-panel', accountId });
}

export async function checkAgainstLedger({ projectKey, proposal }) {
  if (!proposal || String(proposal).trim().length < 5) throw new Error('Describe the proposed change first.');
  const records = await listRecords(projectKey);
  return { projectKey, proposal, checked: records.length, ...checkProposal(proposal, records) };
}

export async function ledgerSearch({ projectKey, query }) {
  const records = await listRecords(projectKey);
  return { projectKey, total: records.length, results: searchLedger(query, records) };
}

export { listRecords, setStatus };
