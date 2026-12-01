import type { SdmcConfig } from '@/config';

/** partials/topbar.html */
export function TopBar({ contact, tagline }: { contact: SdmcConfig['contact']; tagline: string }) {
  return (
    <div className="header_top_menu d-flex align-items-center" role="region" aria-label="Contact information">
      <div className="container">
        <div className="row align-items-center">
          <div className="col-lg-8">
            <ul className="sdmc-topbar">
              <li><i className="bi bi-geo-alt" aria-hidden="true"></i>{` ${contact.address.short}`}</li>
              <li><i className="bi bi-telephone" aria-hidden="true"></i> <a href={contact.telephone.href}>{contact.telephone.display}</a></li>
              <li><i className="bi bi-envelope" aria-hidden="true"></i> <a href={contact.email.href}>{contact.email.display}</a></li>
            </ul>
          </div>
          <div className="col-lg-4 d-none d-lg-block">
            <p className="sdmc-topbar-tagline">{tagline}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
