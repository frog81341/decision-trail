import { asApp, asUser, route } from '@forge/api';
import { adfToText } from './core/adf.js';

async function getJson(res) {
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Jira API ${res.status}: ${body.slice(0, 200)}`);
  }
  return res.json();
}

// Reads as the current user so the app never shows text the user cannot already see.
let useApp = false;
function jira(path) {
  const who = useApp ? asApp() : asUser();
  return who.requestJira(path, { headers: { Accept: 'application/json' } });
}

export async function loadIssueEntries(issueKey, { includeLinked = true, asApp: app = false } = {}) {
  useApp = app;
  const issue = await getJson(await jira(route`/rest/api/3/issue/${issueKey}?fields=summary,description,issuelinks,project,created,reporter`));
  const base = issue.self ? issue.self.split('/rest/')[0] : '';
  const entries = [];
  const push = (key, list) => entries.push(...list);

  push(issueKey, await entriesFor(issueKey, issue, base));

  if (includeLinked) {
    const linkedKeys = (issue.fields.issuelinks || [])
      .map((l) => (l.outwardIssue || l.inwardIssue)?.key)
      .filter(Boolean)
      .slice(0, 5);
    for (const key of linkedKeys) {
      try {
        const linked = await getJson(await jira(route`/rest/api/3/issue/${key}?fields=summary,description,project,created,reporter`));
        push(key, await entriesFor(key, linked, base, 'linked'));
      } catch (e) {
        console.warn(`Skipping linked issue ${key}: ${e.message}`);
      }
    }
  }
  return {
    issueKey,
    summary: issue.fields.summary,
    projectKey: issue.fields.project?.key,
    entries,
  };
}

async function entriesFor(key, issue, base, origin = 'issue') {
  const out = [];
  const browse = `${base}/browse/${key}`;
  out.push({
    id: `${key}-description`,
    source: origin === 'linked' ? `linked ${key} description` : 'description',
    issueKey: key,
    author: issue.fields.reporter?.displayName || 'Reporter',
    created: issue.fields.created,
    text: `${issue.fields.summary}\n${adfToText(issue.fields.description)}`,
    url: browse,
  });
  const comments = await getJson(await jira(route`/rest/api/3/issue/${key}/comment?maxResults=100&orderBy=created`));
  for (const c of comments.comments || []) {
    out.push({
      id: `${key}-c${c.id}`,
      source: origin === 'linked' ? `linked ${key} comment` : 'comment',
      issueKey: key,
      author: c.author?.displayName || 'Unknown',
      created: c.created,
      text: adfToText(c.body),
      url: `${browse}?focusedCommentId=${c.id}`,
    });
  }
  return out;
}
