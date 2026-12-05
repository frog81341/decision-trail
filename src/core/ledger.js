// The project decision ledger: decisions pinned by people (or by the Rovo agent)
// and checked against new proposals before work starts.
import { keyTerms, overlap, stem, tokens, truncate } from './text.js';

// Show people the real words, not stems ("Redis", not "redi").
function surface(stems, text) {
  const words = tokens(text);
  return stems.map((s) => words.find((w) => stem(w) === s) || s);
}

const CHANGE_WORDS = /\b(?:remove|drop|replace|switch(?:ing)?|migrat\w*|move|deprecat\w*|stop|disable|rewrite|instead|revert|abandon|change|swap)\b/i;
const NEGATIONS = /\b(?:not|never|no|don'?t|won'?t|avoid|without|against|reject(?:ed)?)\b/i;

export function makeRecord({ projectKey, issueKey, text, rationale, author, created, source, url }, seq) {
  const clean = truncate(text, 400);
  return {
    id: `${projectKey}-D${String(seq).padStart(3, '0')}`,
    projectKey,
    issueKey: issueKey || null,
    text: clean,
    rationale: truncate(rationale || '', 400),
    terms: keyTerms(`${clean} ${rationale || ''}`, 12),
    author: author || 'Unknown',
    created: created || new Date().toISOString(),
    source: source || 'manual',
    url: url || null,
    status: 'active',
  };
}

/**
 * Compares a proposed change with every active decision in the ledger.
 * Returns matches sorted by risk, so the agent can say "this would undo PROJ-D004".
 */
export function checkProposal(proposal, records, { limit = 5 } = {}) {
  const pTerms = keyTerms(proposal, 12);
  const pTokens = new Set(tokens(proposal));
  const isChange = CHANGE_WORDS.test(proposal);
  const pNeg = NEGATIONS.test(proposal);
  const results = [];
  for (const r of records) {
    if (r.status === 'superseded') continue;
    const o = overlap(pTerms, r.terms);
    if (o.shared === 0) continue;
    const rNeg = NEGATIONS.test(r.text);
    const polarityFlip = pNeg !== rNeg;
    let risk = o.jaccard * 100 + o.shared * 10;
    if (isChange) risk += 15;
    if (polarityFlip) risk += 15;
    // One shared word ("checkout") is a topic hint, never a conflict.
    const level = o.shared < 2 ? 'low' : risk >= 55 ? 'high' : risk >= 30 ? 'medium' : 'low';
    const sharedTerms = surface(r.terms.filter((t) => pTerms.includes(t) || pTokens.has(t)), `${r.text} ${r.rationale}`);
    results.push({
      decisionId: r.id,
      decision: r.text,
      rationale: r.rationale,
      author: r.author,
      created: r.created,
      issueKey: r.issueKey,
      url: r.url,
      level,
      risk: Math.round(risk),
      sharedTerms,
      why: level === 'low'
        ? `Mentions the same topic (${sharedTerms.join(', ')}).`
        : `${isChange ? 'The proposal changes' : 'The proposal touches'} what ${r.id} settled (${sharedTerms.join(', ')})${polarityFlip ? ' and points the other way' : ''}.`,
    });
  }
  results.sort((a, b) => b.risk - a.risk);
  const top = results.slice(0, limit);
  const verdict = top.some((m) => m.level === 'high')
    ? 'conflict'
    : top.some((m) => m.level === 'medium')
      ? 'review'
      : 'clear';
  return { verdict, matches: top };
}

export function searchLedger(query, records, limit = 10) {
  const q = keyTerms(query || '', 12);
  if (!q.length) return records.slice(0, limit);
  return records
    .map((r) => ({ r, o: overlap(q, r.terms) }))
    .filter((x) => x.o.shared > 0)
    .sort((a, b) => b.o.shared - a.o.shared || b.o.jaccard - a.o.jaccard)
    .slice(0, limit)
    .map((x) => x.r);
}
