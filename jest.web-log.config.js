// db.ts's suites again, on the web build's log engine (SQLite in IndexedDB) instead of expo-sqlite.
// `npm test` runs this after the main suite. (A Jest "projects" setup hung, so it is its own run.)
const { jest } = require('./package.json');

const suites = ['sighting-store', 'dive-store', 'offline-sync', 'shared-device', 'large-log-sync', 'privacy-sync', 'dive-sync', 'badges-seen', 'demo-mode'];

module.exports = {
  ...jest,
  displayName: 'web-log',
  testMatch: suites.map((s) => `<rootDir>/src/lib/__tests__/${s}.test.ts`),
  setupFilesAfterEnv: ['<rootDir>/src/test-support/web-log-engine-setup.ts'],
};
