import { notFound } from 'next/navigation';

// Unknown admin addresses render the admin 404 inside the shell (not the public site's page,
// whose stylesheets are not loaded in the admin area).
export default function MissingAdminPage(): never {
  notFound();
}
