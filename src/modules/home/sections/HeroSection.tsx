import { Photograph } from '@/components/media/Photograph';
import { DecorImage } from '@/components/media/DecorImage';
import { SiteLink } from '@/components/navigation/SiteLink';
import type { PhotoRef, SdmcConfig } from '@/config';
import { toRoute } from '@/lib/routing/legacy';

type Hero = SdmcConfig['home']['hero'];

/** 01 · Hero (template: slider-area slider2). The hero image is eager with fetchpriority=high and a mobile <source>. */
export function HeroSection({ hero, photo }: { hero: Hero; photo: PhotoRef | null }) {
  return (
    <section className="slider-area slider2 sdmc-hero d-flex align-items-center" aria-labelledby="hero-title">
      <div className="sdmc-hero-photo">{photo && <Photograph photo={photo} priority />}</div>
      <div className="container">
        <div className="row align-items-center">
          <div className="col-lg-7">
            <div className="slider-content sdmc-on-dark">
              <p className="sdmc-eyebrow sdmc-hero__eyebrow">{hero.eyebrow}</p>
              <h1 id="hero-title"><span className="d-block">{hero.headingLine1}</span><span className="d-block">{`${hero.headingLine2Lead} `}<span className="sdmc-hero__highlight">{hero.headingLine2Highlight}</span></span></h1>
              <p>{hero.text}</p>
            </div>
            <div className="sdmc-hero__actions sdmc-on-dark">
              <SiteLink className="sdmc-btn" href={toRoute(hero.primaryCta.href)}><i className="bi bi-calendar-check" aria-hidden="true"></i>{` ${hero.primaryCta.label}`}</SiteLink>
              <SiteLink className="sdmc-btn sdmc-btn--outline" href={toRoute(hero.secondaryCta.href)}>{`${hero.secondaryCta.label} `}<i className="bi bi-arrow-right" aria-hidden="true"></i></SiteLink>
            </div>
          </div>
        </div>
      </div>
      <div className="slider-shape" aria-hidden="true">
        <div className="slider-shape-thumb2"><DecorImage src="/assets/images/slider/shape2.png" width={481} height={460} lazy={false} /></div>
        <div className="slider-shape-thumb4"><DecorImage src="/assets/images/slider/shape3.png" width={404} height={287} lazy={false} /></div>
        <div className="slider-shape-thumb5 dance"><DecorImage src="/assets/images/slider/circle1.png" width={54} height={53} lazy={false} /></div>
        <div className="slider-shape-thumb6 bounce-animate"><DecorImage src="/assets/images/slider/circle2.png" width={9} height={9} lazy={false} /></div>
        <div className="slider-shape-thumb7 bounce-animate2"><DecorImage src="/assets/images/slider/circle3.png" width={30} height={30} lazy={false} /></div>
        <div className="slider-shape-thumb8 bounce-animate3"><DecorImage src="/assets/images/slider/white-dot.png" width={117} height={117} lazy={false} /></div>
        <div className="slider-shape-thumb9"><DecorImage src="/assets/images/slider/line.png" width={675} height={300} lazy={false} /></div>
      </div>
    </section>
  );
}
