import { invoke, router } from '@forge/bridge';

const state = { tab: 'trail', trail: null, ledger: null, check: null, ledgerQuery: '', busy: false, error: null };
const $app = document.getElementById('app');

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const day = (iso) => (iso ? new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '');
const link = (url, text) => (url ? `<a href="${esc(url)}" data-link="${esc(url)}">${esc(text)}</a>` : esc(text));

function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2500);
}

function tabs() {
  const items = [['trail', 'Decision trail'], ['check', 'Check a change'], ['ledger', `Ledger${state.ledger ? ` (${state.ledger.records.length})` : ''}`]];
  return `<div class="tabs">${items.map(([k, l]) => `<button class="tab ${state.tab === k ? 'on' : ''}" data-tab="${k}">${l}</button>`).join('')}</div>`;
}

function healthCard(h) {
  const cls = h.label.split(' ')[0];
  return `<div class="health"><div class="score ${cls}">${h.score}</div><div>
    <h3>Decision health: ${esc(h.label)}</h3>
    <div class="meta">${h.active} active · ${h.contested} contested · ${h.openQuestions} open question(s)</div>
    ${h.tips.length ? `<ul>${h.tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
  </div></div>`;
}

function decisionCard(d, i) {
  const challenges = (d.challenges || []).map((c) => `<div class="challenge">⚠ ${esc(c.author)}, ${day(c.created)}: “${esc(c.text)}” ${c.url ? link(c.url, 'view') : ''}</div>`).join('');
  const sup = d.supersededBy ? `<div class="meta">Replaced by ${esc(d.supersededBy.author)} on ${day(d.supersededBy.created)}: “${esc(d.supersededBy.text)}”</div>` : '';
  const pin = d.status === 'superseded' ? '' : d.pinned
    ? '<span class="meta">✓ In ledger</span>'
    : `<button class="btn" data-pin="${i}">Pin to ledger</button>`;
  return `<div class="card ${d.status}">
    <p><span class="badge ${d.status}">${d.status}</span>${d.hasRationale ? '' : '<span class="badge nowhy">no reason given</span>'}</p>
    <p>${esc(d.text)}</p>
    <div class="row"><span class="meta">${esc(d.author)} · ${day(d.created)} · ${link(d.url, d.source)}</span>${pin}</div>
    ${challenges}${sup}
  </div>`;
}

function viewTrail() {
  const t = state.trail;
  if (!t) return '<div class="loading">Reading the issue thread…</div>';
  const order = { contested: 0, active: 1, superseded: 2 };
  const ds = t.decisions.map((d, i) => ({ d, i })).sort((a, b) => order[a.d.status] - order[b.d.status]);
  return `${healthCard(t.health)}
    <div class="meta">Scanned ${t.scanned} description(s) and comment(s), including linked issues.</div>
    <div class="section-title">Decisions</div>
    ${ds.length ? ds.map(({ d, i }) => decisionCard(d, i)).join('') : '<div class="empty">No decisions found. Write one as “Decision: … because …” in a comment.</div>'}
    <div class="section-title">Open questions</div>
    ${t.openQuestions.length ? t.openQuestions.map((q) => `<div class="card question"><p>${esc(q.text)}</p><span class="meta">${esc(q.author)} · ${day(q.created)} · ${link(q.url, q.source)}</span></div>`).join('') : '<div class="empty">None. Every question got an answer.</div>'}`;
}

function viewCheck() {
  const c = state.check;
  const verdictText = { conflict: 'Likely conflicts with an earlier decision', review: 'Related decisions exist. Review before starting', clear: 'No recorded decision is affected' };
  return `<p class="meta">Describe the change you are about to make. Decision Trail compares it with every decision in this project's ledger.</p>
    <textarea id="proposal" placeholder="e.g. Switch session storage from Redis to Postgres">${esc(c?.proposal || '')}</textarea>
    <div class="row" style="margin-top:8px"><button class="btn primary" id="run-check" ${state.busy ? 'disabled' : ''}>Check against decisions</button></div>
    ${c ? `<div class="verdict ${c.verdict}">${verdictText[c.verdict]}</div>
      <div class="meta">Checked ${c.checked} recorded decision(s).</div>
      ${c.matches.map((m) => `<div class="card ${m.level === 'high' ? 'contested' : ''}">
        <p><span class="badge ${m.level}">${m.level} risk</span><strong>${esc(m.decisionId)}</strong></p>
        <p>${esc(m.decision)}</p>
        ${m.rationale ? `<p class="meta">Because: ${esc(m.rationale)}</p>` : ''}
        <p class="meta">${esc(m.why)} · ${esc(m.author)} · ${day(m.created)} ${m.issueKey ? `· ${esc(m.issueKey)}` : ''}</p>
      </div>`).join('')}
      ${c.verdict === 'conflict' && c.matches[0] ? `<p class="next">Next step: talk to ${esc(c.matches[0].author)} about ${esc(c.matches[0].decisionId)}, or record a new decision, before starting work.</p>` : ''}` : ''}
    <p class="hint">Coding agents can run this check too. Add the Decision Trail MCP tools, or the open-source skill in the GitHub repo, and call <code>check-proposal</code> before writing the change. Ctrl or ⌘ + Enter also runs the check.</p>`;
}

function viewLedger() {
  const l = state.ledger;
  if (!l) return '<div class="loading">Loading ledger…</div>';
  if (!l.records.length) return '<div class="empty">No decisions pinned yet. Pin one from the Decision trail tab, or ask the Decision Keeper agent in Rovo to record one.</div>';
  const q = (state.ledgerQuery || '').trim().toLowerCase();
  const records = q
    ? l.records.filter((r) => `${r.id} ${r.text} ${r.rationale || ''} ${r.author} ${r.issueKey || ''}`.toLowerCase().includes(q))
    : l.records;
  const search = `<input id="ledger-q" type="search" placeholder="Search this project's ledger…" value="${esc(state.ledgerQuery || '')}" aria-label="Search the decision ledger">`;
  const body = records.length
    ? records.map((r) => `<div class="card ${r.status}">
    <p><span class="badge ${r.status}">${r.status}</span><strong>${esc(r.id)}</strong> <span class="meta">${esc(r.issueKey || '')}</span></p>
    <p>${esc(r.text)}</p>${r.rationale ? `<p class="meta">Because: ${esc(r.rationale)}</p>` : ''}
    <div class="row"><span class="meta">${esc(r.author)} · ${day(r.created)} · via ${esc(r.source)}</span>
    ${r.status === 'active' ? `<button class="btn" data-supersede="${esc(r.id)}">Mark superseded</button>` : ''}</div>
  </div>`).join('')
    : `<div class="empty">No ledger entries match “${esc(state.ledgerQuery)}”.</div>`;
  return search + body;
}

function render() {
  const body = state.error ? `<div class="card contested"><p>${esc(state.error)}</p></div>`
    : state.tab === 'trail' ? viewTrail() : state.tab === 'check' ? viewCheck() : viewLedger();
  $app.innerHTML = tabs() + body;
}

async function loadTrail() {
  try { state.trail = await invoke('getTrail'); } catch (e) { state.error = `Could not read this issue: ${e.message}`; }
  render();
}
async function loadLedger() {
  try { state.ledger = await invoke('ledger'); } catch (e) { state.error = e.message; }
  render();
}

$app.addEventListener('click', async (ev) => {
  const el = ev.target.closest('[data-tab],[data-pin],[data-supersede],#run-check,[data-link]');
  if (!el) return;
  if (el.dataset.link) { ev.preventDefault(); router.open(el.dataset.link); return; }
  if (el.dataset.tab) { state.tab = el.dataset.tab; state.error = null; render(); if (el.dataset.tab === 'ledger') loadLedger(); return; }
  if (el.dataset.pin) {
    const d = state.trail.decisions[Number(el.dataset.pin)];
    el.disabled = true;
    const rationaleMatch = d.text.match(/\b(?:because|since|due to|so that|given that)\b(.*)$/i);
    const rec = await invoke('pin', { text: d.text, rationale: rationaleMatch ? rationaleMatch[1].trim() : '', author: d.author, created: d.created, url: d.url });
    d.pinned = true; state.ledger = null; toast(`Pinned as ${rec.id}`); loadLedger(); render(); return;
  }
  if (el.dataset.supersede) { await invoke('setStatus', { id: el.dataset.supersede, status: 'superseded' }); toast(`${el.dataset.supersede} marked superseded`); loadLedger(); return; }
  if (el.id === 'run-check') {
    const proposal = document.getElementById('proposal').value;
    state.busy = true; render();
    try { state.check = await invoke('check', { proposal }); } catch (e) { toast(e.message); }
    state.busy = false; render();
  }
});

$app.addEventListener('input', (ev) => {
  if (ev.target.id !== 'ledger-q') return;
  state.ledgerQuery = ev.target.value;
  const pos = ev.target.selectionStart;
  render();
  const el = document.getElementById('ledger-q');
  if (el) {
    el.focus();
    try { el.setSelectionRange(pos, pos); } catch (e) { /* some browsers reject on type=search */ }
  }
});

$app.addEventListener('keydown', (ev) => {
  if (ev.target.id === 'proposal' && (ev.ctrlKey || ev.metaKey) && ev.key === 'Enter') {
    ev.preventDefault();
    document.getElementById('run-check')?.click();
  }
});

render();
loadTrail();
loadLedger();
