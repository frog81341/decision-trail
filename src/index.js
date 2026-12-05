import * as ResolverModule from '@forge/resolver';
import {
  checkAgainstLedger, ledgerSearch, listRecords, pickIssueKey, pinDecision, projectOf, setStatus, trailForIssue,
} from './service.js';

// ---------- Issue panel (Custom UI) ----------
// Forge bundles @forge/resolver as CommonJS; accept either interop shape.
const Resolver = ResolverModule.default?.default || ResolverModule.default || ResolverModule;
const resolver = new Resolver();

resolver.define('getTrail', async ({ context }) => {
  const issueKey = context.extension.issue.key;
  return trailForIssue(issueKey);
});

resolver.define('pin', async ({ payload, context }) => {
  const issueKey = context.extension.issue.key;
  return pinDecision({ ...payload, issueKey, accountId: context.accountId });
});

resolver.define('check', async ({ payload, context }) => {
  const projectKey = projectOf(context.extension.issue.key);
  return checkAgainstLedger({ projectKey, proposal: payload.proposal });
});

resolver.define('ledger', async ({ context }) => {
  const projectKey = projectOf(context.extension.issue.key);
  return { projectKey, records: await listRecords(projectKey) };
});

resolver.define('setStatus', async ({ payload, context }) => {
  const projectKey = projectOf(context.extension.issue.key);
  return setStatus(projectKey, payload.id, payload.status);
});

export const handler = resolver.getDefinitions();

// ---------- Rovo actions (also exposed as MCP tools) ----------
const fail = (message) => ({ ok: false, error: message });

export async function getIssueDecisions(payload) {
  const issueKey = pickIssueKey(payload);
  if (!issueKey) return fail('Give me a Jira issue key such as ENG-42, or open an issue first.');
  const t = await trailForIssue(issueKey);
  return {
    ok: true,
    issueKey,
    summary: t.summary,
    health: t.health,
    decisions: t.decisions.map(({ text, status, author, created, url, hasRationale, challenges, supersededBy }) => ({
      text, status, author, created, url, hasRationale, challenges, supersededBy,
    })),
    openQuestions: t.openQuestions.map(({ text, author, created, url }) => ({ text, author, created, url })),
  };
}

export async function checkProposal(payload) {
  const issueKey = pickIssueKey(payload);
  const projectKey = String(payload.projectKey || (issueKey ? projectOf(issueKey) : '')).toUpperCase();
  if (!projectKey) return fail('Tell me which Jira project (for example ENG) to check against.');
  try {
    return { ok: true, ...(await checkAgainstLedger({ projectKey, proposal: payload.proposal })) };
  } catch (e) {
    return fail(e.message);
  }
}

export async function recordDecision(payload, context) {
  const issueKey = pickIssueKey(payload);
  if (!issueKey) return fail('A decision has to belong to an issue. Give me the issue key.');
  try {
    const rec = await pinDecision({
      issueKey,
      text: payload.decision,
      rationale: payload.rationale,
      author: payload.decidedBy || 'Recorded via Rovo',
      source: 'rovo',
      accountId: context?.principal?.accountId,
    });
    return { ok: true, recorded: rec };
  } catch (e) {
    return fail(e.message);
  }
}

export async function searchDecisions(payload) {
  const issueKey = pickIssueKey(payload);
  const projectKey = String(payload.projectKey || (issueKey ? projectOf(issueKey) : '')).toUpperCase();
  if (!projectKey) return fail('Tell me which Jira project to search.');
  return { ok: true, ...(await ledgerSearch({ projectKey, query: payload.query })) };
}
