import type { ReactNode } from 'react';
import { parseInline } from '@/lib/content/article-body';
import type { ArticleBlock, InlineToken } from '@/lib/content/article-body';

/**
 * Renders a structured article body as React elements. No HTML string is ever injected: inline
 * markup is parsed into tokens (src/lib/content/article-body.ts), unsafe links render as text,
 * and external links open in a new tab with rel="noopener noreferrer".
 * Headings and paragraphs produce the same <h2>/<p> markup as the static site's article template.
 */
export function RichText({ blocks }: { blocks: readonly ArticleBlock[] }) {
  return (
    <>
      {blocks.map((b, i) => {
        if (b.type === 'heading') return b.level === 2 ? <h2 key={i}>{inline(b.text)}</h2> : <h3 key={i}>{inline(b.text)}</h3>;
        if (b.type === 'list') {
          const items = b.items.map((item, j) => <li key={j}>{inline(item)}</li>);
          return b.style === 'number' ? <ol key={i}>{items}</ol> : <ul key={i}>{items}</ul>;
        }
        return <p key={i}>{inline(b.text)}</p>;
      })}
    </>
  );
}

function inline(text: string): ReactNode {
  return render(parseInline(text));
}

function render(tokens: readonly InlineToken[]): ReactNode {
  // A single plain-text token renders as a bare string, so plain paragraphs are byte-identical to before.
  if (tokens.length === 1 && tokens[0]?.type === 'text') return tokens[0].value;
  return tokens.map((t, i) => {
    if (t.type === 'text') return t.value;
    if (t.type === 'strong') return <strong key={i}>{render(t.children)}</strong>;
    if (t.type === 'em') return <em key={i}>{render(t.children)}</em>;
    const external = /^https:\/\//i.test(t.href);
    return external
      ? <a key={i} href={t.href} target="_blank" rel="noopener noreferrer">{render(t.children)}<span className="sdmc-visually-hidden"> (opens in a new tab)</span></a>
      : <a key={i} href={t.href}>{render(t.children)}</a>;
  });
}
