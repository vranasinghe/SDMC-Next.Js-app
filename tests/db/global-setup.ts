// Database integration tests (npm run test:db) run against TEST_DATABASE_URL, never DATABASE_URL
// (tests/helpers/test-database.ts refuses any database whose name does not end in "_test").
import { migrateTestDatabase } from '../helpers/test-database.ts';

export default function setup(): void {
  migrateTestDatabase();
}
