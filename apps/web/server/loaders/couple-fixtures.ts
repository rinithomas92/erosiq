import 'server-only';

// Dev preview only (/design/report/:n): the ten fixtures behind a loader, so the UI never imports the engine.
export { FIXTURE_SPECS, fixture } from '@/server/domain/couple-fixtures';
