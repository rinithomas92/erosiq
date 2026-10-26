import 'server-only';

// Types the free result and score parts import (the UI never imports the domain or the engine directly).
// The couple report itself is loaded by ./couple-report.
export type { AreaView, FacetAttribution, FreeResult, PublicScore, ReportPayload } from '@/server/domain/scores';
