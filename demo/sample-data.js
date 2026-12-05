// Realistic sample thread used by the tests, the local demo and the screenshots.
export const SITE = 'https://acme-demo.atlassian.net';
export const ISSUE = { key: 'ENG-142', summary: 'Session storage for the new checkout', projectKey: 'ENG' };

const u = (key, id) => `${SITE}/browse/${key}${id ? `?focusedCommentId=${id}` : ''}`;

export const ENTRIES = [
  { id: 'ENG-142-description', source: 'description', issueKey: 'ENG-142', author: 'Priya Nair', created: '2026-10-01T09:12:00.000+0900',
    text: 'Session storage for the new checkout\nThe new checkout needs a session store. Options are Redis (today) or Postgres (one less system to run).', url: u('ENG-142') },
  { id: 'c1', source: 'comment', issueKey: 'ENG-142', author: 'Priya Nair', created: '2026-10-02T10:00:00.000+0900',
    text: 'Should we keep checkout sessions in Redis or move them to Postgres?', url: u('ENG-142', 10101) },
  { id: 'c2', source: 'comment', issueKey: 'ENG-142', author: 'Marco Rossi', created: '2026-10-03T15:40:00.000+0900',
    text: 'Decision: we keep checkout sessions in Redis because Postgres added 40 ms p95 latency in the load test (ENG-131).', url: u('ENG-142', 10102) },
  { id: 'c3', source: 'comment', issueKey: 'ENG-142', author: 'Aiko Tanaka', created: '2026-10-09T11:05:00.000+0900',
    text: 'We agreed to expire checkout sessions after 30 minutes since the PCI review requires it.', url: u('ENG-142', 10103) },
  { id: 'c4', source: 'comment', issueKey: 'ENG-142', author: 'Dev Patel', created: '2026-11-20T18:22:00.000+0900',
    text: "Change of plan: I'm dropping Redis and moving checkout sessions into Postgres to cut infra cost.", url: u('ENG-142', 10104) },
  { id: 'c5', source: 'comment', issueKey: 'ENG-142', author: 'Sam Okafor', created: '2026-11-21T09:30:00.000+0900',
    text: 'Which feature flag tool should we use for the gradual rollout?', url: u('ENG-142', 10105) },
  { id: 'ENG-131-c1', source: 'linked ENG-131 comment', issueKey: 'ENG-131', author: 'Marco Rossi', created: '2026-09-28T16:00:00.000+0900',
    text: 'We agreed to run the checkout load test at 2k rps before any storage change ships.', url: u('ENG-131', 10050) },
  { id: 'c6', source: 'comment', issueKey: 'ENG-142', author: 'Aiko Tanaka', created: '2026-11-22T10:10:00.000+0900',
    text: 'Thanks, I will update the runbook once this lands.', url: u('ENG-142', 10106) },
];

export const SEED_LEDGER = [
  { projectKey: 'ENG', issueKey: 'ENG-88', text: 'Stripe is the only payment processor for checkout.', rationale: 'One PCI scope and one reconciliation flow.', author: 'Lena Fischer', created: '2026-06-12T10:00:00.000+0900', source: 'issue-panel', url: u('ENG-88') },
  { projectKey: 'ENG', issueKey: 'ENG-104', text: 'Feature flags go through LaunchDarkly, not homegrown env toggles.', rationale: 'Audit trail and instant kill switch.', author: 'Sam Okafor', created: '2026-08-03T14:30:00.000+0900', source: 'rovo', url: u('ENG-104') },
];
