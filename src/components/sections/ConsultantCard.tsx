import type { SdmcConfig } from '@/config';

type Consultant = SdmcConfig['consultants']['consultants'][number];

/** Consultant profile card (template: single_team). Neutral placeholder until an approved photo exists. */
export function ConsultantCard({ consultant: c }: { consultant: Consultant }) {
  return (
    <article className="single_team sdmc-consultant">
      <div className="single_team_content">
        <div className="team-title">
          <h3>{c.name}</h3>
          <span>{c.designation}</span>
        </div>
      </div>
    </article>
  );
}
