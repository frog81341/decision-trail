// Finds decisions, reversals and open questions in issue text, then works out
// which decisions still stand. Deterministic: no LLM call, so it costs nothing
// to run and gives the same answer every time a judge opens the panel.
import { keyTerms, sentences, truncate } from './text.js';

const DECISION_RE = [
  /^\s*(?:✅\s*)?(?:decision|decided|resolution|resolved|conclusion|final call|outcome)\s*[:\-–]/i,
  /\bwe(?:'ve| have)?\s+(?:decided|agreed|chosen|chose|settled on|aligned on|committed to)\b/i,
  /\b(?:team|we|everyone|group)\s+agreed\b/i,
  /\b(?:let'?s|we(?:'ll| will))\s+go\s+with\b/i,
  /\bgoing\s+(?:forward|ahead)\s+with\b/i,
  /\bapproved\b.*\b(?:plan|approach|design|proposal|option)\b/i,
  /\b(?:ADR|RFC)[-\s]?\d+\b.*\b(?:accepted|approved)\b/i,
];

const REVERSAL_RE = [
  /\brevert(?:ing|ed)?\b/i,
  /\bchange of plan\b/i,
  /\bno longer\b/i,
  /\b(?:scrap|scrapping|drop|dropping|abandon(?:ing)?)\b/i,
  /\bwe(?:'re| are)?\s+(?:switching|moving)\s+(?:back|away)\b/i,
  /\breconsider(?:ing)?\b/i,
  /\boverrid(?:e|ing)\b/i,
  /\breopen(?:ing)?\b.*\b(?:decision|discussion)\b/i,
  /\bactually,?\s+let'?s\b/i,
  /\binstead of\b/i,
];

const QUESTION_RE = /\b(?:should we|do we|can we|are we|which (?:one|option)|any objections|thoughts\??)\b/i;

const RATIONALE_RE = /\b(?:because|since|due to|so that|given that|as it|the reason)\b/i;

function classify(sentence) {
  if (DECISION_RE.some((re) => re.test(sentence))) return 'decision';
  if (REVERSAL_RE.some((re) => re.test(sentence))) return 'reversal';
  if (sentence.trim().endsWith('?') && QUESTION_RE.test(sentence)) return 'question';
  return null;
}

/**
 * @param {Array<{id:string, source:string, issueKey:string, author:string, created:string, text:string, url?:string}>} entries
 * oldest first is not required; entries are sorted by `created`.
 */
export function extractSignals(entries) {
  const sorted = [...entries].sort((a, b) => String(a.created).localeCompare(String(b.created)));
  const signals = [];
  for (const e of sorted) {
    const parts = sentences(e.text);
    parts.forEach((s, i) => {
      const kind = classify(s);
      if (!kind) return;
      // Pull the following sentence in when it carries the "because".
      const next = parts[i + 1] || '';
      const withWhy = !RATIONALE_RE.test(s) && RATIONALE_RE.test(next) ? `${s} ${next}` : s;
      signals.push({
        kind,
        text: truncate(withWhy, 280),
        terms: keyTerms(withWhy),
        hasRationale: RATIONALE_RE.test(withWhy),
        author: e.author || 'Unknown',
        created: e.created,
        source: e.source,
        issueKey: e.issueKey,
        url: e.url || null,
        entryId: e.id,
      });
    });
  }
  return signals;
}

// Words from issue summaries describe the whole thread ("checkout", "session"),
// so they do not tell two decisions apart. Only the remaining words count.
function contextTerms(entries) {
  const out = new Set();
  for (const e of entries) {
    if (!/description/.test(e.source || '')) continue;
    for (const t of keyTerms(String(e.text || '').split('\n')[0], 10)) out.add(t);
  }
  return out;
}

// Words that only signal "this is a reversal" must not link it to a topic.
const SIGNAL_WORDS = new Set(['chang', 'plan', 'drop', 'dropping', 'revert', 'scrap', 'instead', 'longer', 'reconsider', 'abandon', 'overrid', 'reopen', 'actually', 'switch', 'mov', 'back', 'away', 'i\'m', 'im']);

function distinct(a, b, ctx) {
  const bs = new Set(b);
  return [...new Set(a)].filter((t) => bs.has(t) && !ctx.has(t) && !SIGNAL_WORDS.has(t)).length;
}

/**
 * Builds the decision trail: every decision with a status of
 * active | contested | superseded, plus the reversal or newer decision that caused it.
 */
export function buildTrail(entries) {
  const signals = extractSignals(entries);
  const ctx = contextTerms(entries);
  const decisions = [];
  const openQuestions = [];
  signals.forEach((sig, idx) => {
    if (sig.kind === 'decision') {
      // A newer decision on the same topic supersedes older active ones.
      for (const d of decisions) {
        if (d.status !== 'superseded' && distinct(d.terms, sig.terms, ctx) >= 2) {
          d.status = 'superseded';
          d.supersededBy = { text: sig.text, author: sig.author, created: sig.created, url: sig.url };
        }
      }
      decisions.push({ ...sig, id: `d${idx}`, status: 'active', challenges: [] });
    } else if (sig.kind === 'reversal') {
      let matched = false;
      for (const d of decisions) {
        if (d.status === 'superseded') continue;
        if (distinct(d.terms, sig.terms, ctx) >= 1) {
          d.status = 'contested';
          d.challenges.push({ text: sig.text, author: sig.author, created: sig.created, url: sig.url });
          matched = true;
        }
      }
      if (!matched) openQuestions.push({ ...sig, kind: 'unlinked-reversal' });
    } else if (sig.kind === 'question') {
      const answered = signals.slice(idx + 1).some((s) => s.kind === 'decision' && distinct(s.terms, sig.terms, ctx) >= 1);
      if (!answered) openQuestions.push(sig);
    }
  });

  const health = scoreHealth(decisions, openQuestions);
  return { decisions, openQuestions, health };
}

export function scoreHealth(decisions, openQuestions) {
  const active = decisions.filter((d) => d.status === 'active').length;
  const contested = decisions.filter((d) => d.status === 'contested').length;
  const noWhy = decisions.filter((d) => d.status !== 'superseded' && !d.hasRationale).length;
  let score = 100;
  score -= contested * 20;
  score -= noWhy * 8;
  score -= openQuestions.length * 6;
  if (decisions.length === 0) score = Math.min(score, 60);
  score = Math.max(0, Math.min(100, score));
  const label = score >= 80 ? 'Clear' : score >= 50 ? 'Needs attention' : 'At risk';
  const tips = [];
  if (contested) tips.push(`${contested} decision(s) were challenged later in the thread. Confirm or record a new decision.`);
  if (noWhy) tips.push(`${noWhy} decision(s) have no recorded reason. Add a "because" so nobody re-argues it.`);
  if (openQuestions.length) tips.push(`${openQuestions.length} open question(s) never got a decision.`);
  if (!decisions.length) tips.push('No decision has been written down on this issue yet.');
  return { score, label, active, contested, noWhy, openQuestions: openQuestions.length, tips };
}
