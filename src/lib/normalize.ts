import type { ProviderFields } from './providers';
import type { Comment } from './types';

/** Read a dotted path such as "user.username" from an object. */
export function pick(obj: unknown, path: string | undefined): unknown {
  if (!path) return undefined;
  return path.split('.').reduce<unknown>(
    (o, k) => (o == null ? undefined : (o as Record<string, unknown>)[k]),
    obj,
  );
}

/** Replace "{{url}}" and "{{limit}}" anywhere inside an input template. */
export function fillTemplate(template: unknown, vars: { url: string; limit: number }): unknown {
  if (typeof template === 'string') {
    if (template === '{{limit}}') return vars.limit;
    return template.replaceAll('{{url}}', vars.url);
  }
  if (Array.isArray(template)) return template.map((t) => fillTemplate(t, vars));
  if (template && typeof template === 'object') {
    return Object.fromEntries(Object.entries(template).map(([k, v]) => [k, fillTemplate(v, vars)]));
  }
  return template;
}

function toTimestamp(value: unknown): string | undefined {
  if (value == null || value === '') return undefined;
  if (typeof value === 'number') {
    // Seconds or milliseconds since epoch.
    const d = new Date(value < 1e12 ? value * 1000 : value);
    return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
  }
  const d = new Date(String(value));
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

/**
 * Flatten nested replies, drop error records and duplicates, and map each
 * provider's item shape onto Comment.
 */
export function normalize(items: unknown[], fields: ProviderFields) {
  const seen = new Set<string>();
  const comments: Comment[] = [];
  let errorItems = 0;
  let duplicates = 0;

  const add = (raw: unknown, isReply: boolean) => {
    const id = pick(raw, fields.id);
    const username = pick(raw, fields.username);
    if (id == null || username == null || username === '') return;
    const key = String(id);
    if (seen.has(key)) {
      duplicates += 1;
      return;
    }
    seen.add(key);
    const flatReply = fields.isReply ? Boolean(pick(raw, fields.isReply)) : false;
    comments.push({
      id: key,
      username: String(username).replace(/^@/, ''),
      text: String(pick(raw, fields.text) ?? ''),
      isReply: isReply || flatReply,
      timestamp: toTimestamp(pick(raw, fields.timestamp)),
    });
  };

  for (const item of items) {
    if (fields.error && pick(item, fields.error) != null) {
      errorItems += 1;
      continue;
    }
    add(item, false);
    const nested = fields.nestedReplies ? pick(item, fields.nestedReplies) : null;
    if (Array.isArray(nested)) for (const reply of nested) add(reply, true);
  }

  return { comments, stats: { rawItems: items.length, errorItems, duplicates } };
}
