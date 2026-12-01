import { SiteLink } from '@/components/navigation/SiteLink';
import type { Crumb } from '@/config';

/** Breadcrumb trail from partials/breadcrumb.html. The last item is the current page. */
export function Breadcrumb({ items }: { items: readonly Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="sdmc-crumbs">
        {items.map((c, i) => (
          <li key={`${i}-${c.label}`}>
            {i === items.length - 1 || c.href === null ? <span aria-current="page">{c.label}</span> : <SiteLink href={c.href}>{c.label}</SiteLink>}
          </li>
        ))}
      </ol>
    </nav>
  );
}
