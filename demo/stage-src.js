// Jira-like frame for the local demo: renders the sample issue on the left and the
// real Decision Trail panel (Custom UI with mock bridge) on the right.
import { ENTRIES, ISSUE } from './sample-data.js';
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const day = (iso) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const desc = ENTRIES.find((e) => e.id === 'ENG-142-description');
const comments = ENTRIES.filter((e) => e.issueKey === 'ENG-142' && e.source === 'comment');
document.getElementById('issue').innerHTML = `
  <div class="crumb">Projects / Engineering / ${ISSUE.key}</div>
  <h1>${esc(ISSUE.summary)}</h1>
  <div class="label">Description</div><p>${esc(desc.text.split('\n').slice(1).join(' '))}</p>
  <div class="label">Linked issues</div><p class="linked">relates to <b>ENG-131</b> Checkout load test at 2k rps</p>
  <div class="label">Activity</div>
  ${comments.map((c) => `<div class="comment"><div class="avatar">${c.author.split(' ').map((p) => p[0]).join('')}</div><div><b>${esc(c.author)}</b> <span class="when">${day(c.created)}</span><p>${esc(c.text)}</p></div></div>`).join('')}`;
