// Plain-text helpers shared by the detector, the ledger and the proposal check.

const STOPWORDS = new Set(`a an the and or but if then else of to in on at by for with from into onto over under
is are was were be been being am do does did done have has had having it its this that these those there here
we you they he she i me my our your their them us not no yes so as than too very can could should would will
shall may might must just also only about after before again more most other some such own same both each few
all any once out up down off why how what which who whom when where while during until per via let lets lets'
decided decision decide agreed agree agreement going go goes went use using used will we'll we've we're
issue ticket comment comments jira please thanks thank team ok okay`.split(/\s+/));

export function normalise(text) {
  return String(text || '')
    .replace(/\u00a0/g, ' ')
    .replace(/\r\n?/g, '\n');
}

export function tokens(text) {
  return normalise(text)
    .toLowerCase()
    .replace(/[`*_~>#\[\](){}"“”‘’.,;:!?/\\|+=<>@$%^&]/g, ' ')
    .split(/\s+/)
    .map((t) => t.replace(/^'+|'+$/g, ''))
    .filter((t) => t.length > 1 && !STOPWORDS.has(t) && !/^\d+$/.test(t));
}

// Light stemming so "migrating", "migration", "migrate" meet.
export function stem(t) {
  return t
    .replace(/(ations?|ings?|ers?|ed|es|s)$/u, '')
    .replace(/(e)$/u, '');
}

export function keyTerms(text, limit = 8) {
  const counts = new Map();
  for (const t of tokens(text)) {
    const s = stem(t);
    if (s.length < 2) continue;
    counts.set(s, (counts.get(s) || 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)
    .slice(0, limit)
    .map(([t]) => t);
}

export function overlap(aTerms, bTerms) {
  const a = new Set(aTerms);
  const b = new Set(bTerms);
  let shared = 0;
  for (const t of a) if (b.has(t)) shared += 1;
  const union = new Set([...a, ...b]).size || 1;
  return { shared, jaccard: shared / union };
}

export function sentences(text) {
  return normalise(text)
    .split(/\n+|(?<=[.!?])\s+(?=[A-Z0-9"“])/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function truncate(s, n = 220) {
  s = String(s || '').trim();
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
}
