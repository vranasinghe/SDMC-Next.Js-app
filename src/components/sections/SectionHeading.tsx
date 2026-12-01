import type { ReactNode } from 'react';

interface Props {
  /** Extra classes after `consen-section-title`, e.g. "white", "upper text-center pb-4", "white wow fadeInDown". */
  variant?: string;
  eyebrow: string;
  lead: string;
  highlight: string;
  /** id of the <h2> (sections reference it with aria-labelledby). */
  id: string;
  /** data-wow-delay when the heading itself is a reveal block. */
  wowDelay?: string;
  /** Anything after the heading inside the same block (intro paragraphs). */
  children?: ReactNode;
}

/**
 * The template's section title block: kicker paragraph + H2 with a highlighted span.
 * "lead " is one text node, as in the static HTML (separate React text nodes measurably shift
 * glyphs, see M3_REPORT C7).
 */
export function SectionHeading({ variant, eyebrow, lead, highlight, id, wowDelay, children }: Props) {
  return (
    <div className={`consen-section-title${variant ? ` ${variant}` : ''}`} data-wow-delay={wowDelay}>
      <p className="sdmc-kicker">{eyebrow}</p>
      <h2 id={id}>{`${lead} `}<span>{highlight}</span></h2>
      {children}
    </div>
  );
}
