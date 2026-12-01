// Runs once when the Next.js server starts.
//
// The security headers (X-Robots-Tag on staging) and the legacy redirects (legal drafts are not
// published in production) are fixed when the site is built, while pages read SDMC_ENV at runtime.
// A staging build started as production (or the reverse) would mix the two (for example, a
// production site sending "noindex"), so the server refuses to start instead.
export function register(): void {
  const built = process.env.SDMC_BUILD_ENV; // inlined at build time by next.config.ts `env`
  const running = process.env.SDMC_ENV?.trim() === 'production' ? 'production' : 'staging';
  if (built && built !== running) {
    console.error(`✖ This build was made for SDMC_ENV=${built}, but the server is starting with SDMC_ENV=${running}. Rebuild with the same SDMC_ENV (docs/admin/08_DEPLOYMENT_GUIDE.md).`);
    // Next.js only logs an error thrown here and keeps serving; stop the process instead.
    if (process.env.NEXT_RUNTIME === 'nodejs') process.exit(1);
    throw new Error('SDMC_ENV does not match the build');
  }
}
