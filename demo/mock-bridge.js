// Local stand-in for @forge/bridge. It runs the app's real core logic on the
// sample thread so the UI can be shown outside Jira (screenshots, demo video).
// The deployed app uses the real bridge and real Jira data.
import { buildTrail } from '../src/core/detect.js';
import { makeRecord, checkProposal } from '../src/core/ledger.js';
import { ENTRIES, ISSUE, SEED_LEDGER } from './sample-data.js';

const ledger = SEED_LEDGER.map((r, i) => makeRecord(r, i + 1));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export const router = { open: (url) => console.log('open', url) };

export async function invoke(name, payload = {}) {
  await wait(250);
  if (name === 'getTrail') {
    const t = buildTrail(ENTRIES);
    const pinned = new Set(ledger.map((r) => r.text));
    t.decisions = t.decisions.map((d) => ({ ...d, pinned: pinned.has(d.text) }));
    return { issueKey: ISSUE.key, summary: ISSUE.summary, projectKey: 'ENG', scanned: ENTRIES.length, ...t, ledgerCount: ledger.length };
  }
  if (name === 'ledger') return { projectKey: 'ENG', records: [...ledger].sort((a, b) => b.created.localeCompare(a.created)) };
  if (name === 'pin') {
    const rec = makeRecord({ projectKey: 'ENG', issueKey: ISSUE.key, ...payload, source: 'issue-panel', created: payload.created }, ledger.length + 1);
    ledger.push(rec);
    return rec;
  }
  if (name === 'check') return { projectKey: 'ENG', proposal: payload.proposal, checked: ledger.length, ...checkProposal(payload.proposal, ledger) };
  if (name === 'setStatus') { const r = ledger.find((x) => x.id === payload.id); r.status = payload.status; return r; }
  throw new Error(`unknown ${name}`);
}
