// Atlassian Document Format (ADF) -> plain text, keeping paragraph and list breaks.
export function adfToText(node) {
  if (node == null) return '';
  if (typeof node === 'string') return node;
  if (Array.isArray(node)) return node.map(adfToText).join('');
  const { type, text, content, attrs } = node;
  if (type === 'text') return text || '';
  if (type === 'hardBreak') return '\n';
  if (type === 'mention') return attrs?.text || '@user';
  if (type === 'emoji') return attrs?.text || attrs?.shortName || '';
  if (type === 'inlineCard' || type === 'blockCard') return attrs?.url || '';
  if (type === 'status') return `[${attrs?.text || ''}]`;
  if (type === 'date') return attrs?.timestamp ? new Date(Number(attrs.timestamp)).toISOString().slice(0, 10) : '';
  const inner = adfToText(content || []);
  const block = new Set(['paragraph', 'heading', 'blockquote', 'codeBlock', 'rule', 'panel', 'decisionItem', 'taskItem']);
  if (type === 'listItem') return `- ${inner.trim()}\n`;
  // Native ADF decision items ("Decision" blocks in Confluence/Jira editor) are explicit decisions.
  if (type === 'decisionItem') return `DECISION: ${inner.trim()}\n`;
  if (block.has(type)) return `${inner}\n`;
  return inner;
}
