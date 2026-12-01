// npm run validate:content — validates ../sdmc/src/config for the current SDMC_ENV.
// Exit code 1 with every problem listed; warnings are printed but do not fail.
import { parseEnv } from '../src/lib/env.ts';
import { ContentValidationError, loadConfig, readFixtureArticles } from '../src/config/load.ts';
import { buildContent } from '../src/config/repositories.ts';

try {
  const env = parseEnv(process.env);
  const { config, warnings } = loadConfig();
  const fixtures = env.fixtures ? readFixtureArticles(undefined, config.articles.categories) : [];
  const content = buildContent(config, env, fixtures);
  for (const w of warnings) console.warn(`  ⚠ ${w}`);
  console.log(
    `✔ Content valid (SDMC_ENV=${env.env}${env.fixtures ? ', fixtures' : ''}): ` +
      `${content.categories.length} categories, ${content.services.length} services, ${content.industries.length} industries, ` +
      `${content.articles.length} published article(s), ${content.faqs.length} FAQs, ${warnings.length} warning(s)`,
  );
} catch (e) {
  console.error(e instanceof ContentValidationError ? `✖ ${e.message}` : `✖ ${(e as Error).message}`);
  process.exit(1);
}
