import { SiteLink } from '@/components/navigation/SiteLink';
import type { SdmcConfig } from '@/config';

/** Header and mobile-bar mark. The file is the client's logo (transparent background). */
export function Logo({ logo }: { logo: SdmcConfig['brand']['logo'] }) {
  return (
    <SiteLink className="sdmc-logo logo" href="/">
      <img src="/brand/sdmc-logo.png" alt={logo.alt} width={logo.width} height={logo.height} />
    </SiteLink>
  );
}
