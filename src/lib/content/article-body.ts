import { z } from 'zod';
import { isSafeHref } from './safe-url.ts';

// Structured article body (docs/admin/05_PUBLISHING_WORKFLOW.md §6). Articles are stored as typed
// blocks, never as HTML. Inline formatting is a deliberately tiny markup:
//   **bold**   *italic*   [link text](https://example.gov.lk/page)  or  [text](/services/tax-advisory)
// It is parsed into tokens and rendered as React elements, so stored content cannot inject markup,
// scripts or unsafe URLs. Links must be https:// or site-relative (/…); everything else is
// rejected by validation and, defensively, rendered as plain text.

export const MAX_BLOCKS = 200;
const blockText = z.string().trim().min(1, 'cannot be empty').max(5000, 'is too long (max 5000 characters)');

export const articleBlockSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('heading'), level: z.union([z.literal(2), z.literal(3)]), text: z.string().trim().min(1, 'cannot be empty').max(200) }),
  z.strictObject({ type: z.literal('paragraph'), text: blockText }),
  z.strictObject({ type: z.literal('list'), style: z.enum(['bullet', 'number']), items: z.array(z.string().trim().min(1, 'list items cannot be empty').max(1000)).min(1, 'needs at least one item').max(50) }),
]);

export type ArticleBlock = z.infer<typeof articleBlockSchema>;

export const articleBodySchema = z.array(articleBlockSchema).max(MAX_BLOCKS).superRefine((blocks, ctx) => {
  blocks.forEach((b, i) => {
    const texts = b.type === 'list' ? b.items : [b.text];
    for (const t of texts) for (const problem of inlineProblems(t)) ctx.addIssue({ code: 'custom', path: [i], message: problem });
  });
});

/** Legacy articles.json body ({ heading?, text }[]) → blocks, for imported or fixture articles. */
export function fromLegacyBody(body: ReadonlyArray<{ heading?: string | undefined; text: string }>): ArticleBlock[] {
  return body.flatMap((b) => [
    ...(b.heading ? [{ type: 'heading' as const, level: 2 as const, text: b.heading }] : []),
    { type: 'paragraph' as const, text: b.text },
  ]);
}

// ------------------------------------------------------------------ inline markup

export type InlineToken =
  | { type: 'text'; value: string }
  | { type: 'strong'; children: InlineToken[] }
  | { type: 'em'; children: InlineToken[] }
  | { type: 'link'; href: string; children: InlineToken[] };

const LINK = /\[([^\]\n]+)\]\(([^)\s]+)\)/;
const STRONG = /\*\*([^*\n]+(?:\*(?!\*)[^*\n]*)*)\*\*/;
const EM = /\*([^*\n]+)\*/;

/** Parses inline markup into tokens. Unsafe links are returned as plain text (never as links). */
export function parseInline(text: string, depth = 0): InlineToken[] {
  if (!text) return [];
  if (depth > 4) return [{ type: 'text', value: text }];
  const candidates = [
    { re: LINK, kind: 'link' as const },
    { re: STRONG, kind: 'strong' as const },
    { re: EM, kind: 'em' as const },
  ]
    .map((c) => ({ ...c, m: c.re.exec(text) }))
    .filter((c): c is typeof c & { m: RegExpExecArray } => c.m !== null)
    .sort((a, b) => a.m.index - b.m.index);
  const first = candidates[0];
  if (!first) return [{ type: 'text', value: text }];
  const before = text.slice(0, first.m.index);
  const after = text.slice(first.m.index + first.m[0].length);
  const inner = first.m[1] ?? '';
  let token: InlineToken;
  if (first.kind === 'link') {
    const href = first.m[2] ?? '';
    token = isSafeHref(href) ? { type: 'link', href, children: parseInline(inner, depth + 1).filter((t) => t.type !== 'link') } : { type: 'text', value: first.m[0] };
  } else {
    token = { type: first.kind, children: parseInline(inner, depth + 1) };
  }
  return [...(before ? [{ type: 'text' as const, value: before }] : []), token, ...parseInline(after, depth)];
}

/** Validation messages for inline markup (unsafe links). */
export function inlineProblems(text: string): string[] {
  const problems: string[] = [];
  const re = new RegExp(LINK.source, 'g');
  for (const m of text.matchAll(re)) {
    const href = m[2] ?? '';
    if (!isSafeHref(href)) problems.push(`link "${href}" is not allowed (use https:// or a site path starting with /)`);
  }
  if (/<\s*\/?\s*[a-z!]/i.test(text)) problems.push('HTML tags are not allowed; use the formatting buttons instead');
  return problems;
}

/** Plain text of a body (search, excerpts, word counts). */
export function bodyPlainText(blocks: readonly ArticleBlock[]): string {
  const strip = (t: string) => t.replace(new RegExp(LINK.source, 'g'), '$1').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\*([^*]+)\*/g, '$1');
  return blocks.map((b) => (b.type === 'list' ? b.items.map(strip).join(' ') : strip(b.text))).join(' ');
}
