import { SectionHeading } from '@/components/sections/SectionHeading';
import type { SdmcConfig } from '@/config';

type Consultant = SdmcConfig['consultants']['consultants'][number];

/**
 * 09 · Consultants (template: team_area). Shows the neutral placeholder until an approved photo
 * exists; no stock photograph is presented as a real person.
 */
export function ConsultantsSection({ team, consultants }: { team: SdmcConfig['home']['team']; consultants: readonly Consultant[] }) {
  return (
    <section className="team_area" id="team" aria-labelledby="team-title">
      <div className="container">
        <div className="row">
          <div className="col-lg-12">
            <SectionHeading variant="upper text-center pb-5" eyebrow={team.eyebrow} lead={team.headingLead} highlight={team.headingHighlight} id="team-title" />
          </div>
        </div>
        <div className="row justify-content-center">
          {consultants.map((c) => (
            <div className="col-lg-4 col-sm-8" key={c.id}>
              <article className="single_team sdmc-consultant">
                <div className="single_team_content">
                  <div className="team-title">
                    <h3>{c.name}</h3>
                    <span>{c.designation}</span>
                  </div>
                </div>
              </article>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
