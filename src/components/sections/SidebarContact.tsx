export interface SidebarContactItem {
  icon: string;
  text: string;
  /** tel:/mailto: link; without it the item is plain text (the address on the consultation page). */
  href?: string;
}

/** `ul.sdmc-sidebar-contact` used in the consultation and article sidebars. */
export function SidebarContact({ items }: { items: readonly SidebarContactItem[] }) {
  return (
    <ul className="sdmc-sidebar-contact">
      {items.map((it) => (
        <li key={it.text}>
          {it.href
            ? <a href={it.href}><i className={`bi ${it.icon}`} aria-hidden="true"></i>{` ${it.text}`}</a>
            : <span><i className={`bi ${it.icon}`} aria-hidden="true"></i>{` ${it.text}`}</span>}
        </li>
      ))}
    </ul>
  );
}
