import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTrail } from '../src/core/detect.js';
import { adfToText } from '../src/core/adf.js';
import { makeRecord, checkProposal, searchLedger } from '../src/core/ledger.js';
import { ENTRIES, SEED_LEDGER } from '../demo/sample-data.js';

test('finds decisions and flags the quiet reversal', () => {
  const t = buildTrail(ENTRIES);
  const redis = t.decisions.find((d) => /Redis/.test(d.text));
  assert.ok(redis, 'redis decision found');
  assert.equal(redis.status, 'contested');
  assert.equal(redis.challenges[0].author, 'Dev Patel');
  assert.ok(redis.hasRationale);
  const expiry = t.decisions.find((d) => /30 minutes/.test(d.text));
  assert.equal(expiry.status, 'active');
  const load = t.decisions.find((d) => /2k rps/.test(d.text));
  assert.equal(load.issueKey, 'ENG-131');
  assert.ok(t.openQuestions.some((q) => /feature flag/i.test(q.text)), 'unanswered question kept');
  assert.ok(!t.openQuestions.some((q) => /Redis or move/.test(q.text)), 'answered question dropped');
  assert.ok(t.health.score < 80);
});

test('newer decision supersedes older one on same topic', () => {
  const t = buildTrail([
    { id: 'a', author: 'A', created: '2026-01-01', text: 'Decision: use Auth0 for login because of SSO.' },
    { id: 'b', author: 'B', created: '2026-02-01', text: 'Decision: use Okta for login SSO because Auth0 pricing changed.' },
  ]);
  assert.equal(t.decisions[0].status, 'superseded');
  assert.equal(t.decisions[1].status, 'active');
});

test('ADF decision items become explicit decisions', () => {
  const doc = { type: 'doc', content: [{ type: 'decisionList', content: [{ type: 'decisionItem', content: [{ type: 'text', text: 'Ship on Friday' }] }] }] };
  assert.match(adfToText(doc), /DECISION: Ship on Friday/);
  const t = buildTrail([{ id: 'x', author: 'A', created: '2026-01-01', text: adfToText(doc) }]);
  assert.equal(t.decisions.length, 1);
});

test('proposal check catches the conflict', () => {
  const ledger = SEED_LEDGER.map((r, i) => makeRecord(r, i + 1));
  ledger.push(makeRecord({ projectKey: 'ENG', issueKey: 'ENG-142', text: 'Keep checkout sessions in Redis.', rationale: 'Postgres added 40 ms p95 latency in the load test.', author: 'Marco Rossi' }, 3));
  const res = checkProposal('Move checkout sessions from Redis to Postgres to save infra cost', ledger);
  assert.equal(res.verdict, 'conflict');
  assert.equal(res.matches[0].decisionId, 'ENG-D003');
  const ok = checkProposal('Add dark mode to the account settings page', ledger);
  assert.equal(ok.verdict, 'clear');
  const flag = checkProposal('Use homegrown env toggles for the checkout feature flag', ledger);
  assert.notEqual(flag.verdict, 'clear');
  assert.equal(flag.matches[0].decisionId, 'ENG-D002');
});

test('ledger search by topic', () => {
  const ledger = SEED_LEDGER.map((r, i) => makeRecord(r, i + 1));
  assert.equal(searchLedger('payment processor', ledger)[0].id, 'ENG-D001');
});

test('a single shared topic word is never a conflict', () => {
  const ledger = [
    makeRecord({ projectKey: 'ENG', issueKey: 'ENG-1', text: 'Keep checkout sessions in Redis.', rationale: 'Postgres added 40 ms p95 latency.', author: 'A' }, 1),
  ];
  const res = checkProposal('Redesign the checkout button on the marketing site', ledger);
  assert.equal(res.verdict, 'clear');
  if (res.matches.length) assert.equal(res.matches[0].level, 'low');
});

test('an empty ledger returns a clear verdict', () => {
  const res = checkProposal('Move checkout sessions from Redis to Postgres', []);
  assert.equal(res.verdict, 'clear');
  assert.equal(res.matches.length, 0);
});

test('issue-summary words do not falsely supersede unrelated decisions', () => {
  const t = buildTrail([
    { id: 'd', source: 'description', issueKey: 'ENG-1', author: 'Sys', created: '2026-01-01', text: 'Session storage for the new checkout\nWe need to pick a store.' },
    { id: 'a', source: 'comment', issueKey: 'ENG-1', author: 'A', created: '2026-01-02', text: 'Decision: keep checkout sessions in Redis because of latency.' },
    { id: 'b', source: 'comment', issueKey: 'ENG-1', author: 'B', created: '2026-01-03', text: 'Decision: expire checkout sessions after 30 minutes because PCI reviews require it.' },
  ]);
  const redis = t.decisions.find((d) => /Redis/.test(d.text));
  const expiry = t.decisions.find((d) => /30 minutes/.test(d.text));
  assert.ok(redis && expiry);
  assert.equal(redis.status, 'active');
  assert.equal(expiry.status, 'active');
});

test('unlinked reversal is kept as an open item, and health score is capped', () => {
  const t = buildTrail([
    { id: 'a', author: 'A', created: '2026-01-01', text: 'Decision: use Postgres for analytics because the warehouse is already there.' },
    { id: 'b', author: 'B', created: '2026-01-02', text: 'Change of plan: dropping the mobile redesign entirely.' },
  ]);
  assert.equal(t.decisions[0].status, 'active');
  assert.ok(t.openQuestions.some((q) => /mobile redesign/i.test(q.text)));
  assert.ok(t.health.score <= 100);
  assert.ok(t.health.tips.length >= 1);
});

test('no decisions on an issue caps health at 60', () => {
  const t = buildTrail([
    { id: 'a', author: 'A', created: '2026-01-01', text: 'We should probably look at caching later.' },
  ]);
  assert.equal(t.decisions.length, 0);
  assert.ok(t.health.score <= 60);
});

