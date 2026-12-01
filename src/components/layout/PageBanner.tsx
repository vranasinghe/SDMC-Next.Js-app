import { Photograph } from '@/components/media/Photograph';
import { Breadcrumb } from '@/components/navigation/Breadcrumb';
import type { Crumb, PhotoRef } from '@/config';

/** partials/breadcrumb.html — inner-page banner with the page H1, breadcrumb and gold strip. */
export function PageBanner({ heading, breadcrumb, photo, tagline }: { heading: string; breadcrumb: readonly Crumb[]; photo: PhotoRef | null; tagline: string }) {
  return (
    <section className="breadcumb-area sdmc-breadcrumb-area d-flex align-items-center" aria-labelledby="page-title">
      <div className="sdmc-banner-photo">{photo && <Photograph photo={photo} />}</div>
      <div className="container">
        <div className="row align-items-center">
          <div className="col-lg-12">
            <div className="breadcumb-content">
              <h1 id="page-title">{heading}</h1>
              <Breadcrumb items={breadcrumb} />
            </div>
          </div>
        </div>
      </div>
      <div className="britcam-shape" aria-hidden="true">
        <p className="sdmc-britcam-text">{tagline}</p>
      </div>
    </section>
  );
}
