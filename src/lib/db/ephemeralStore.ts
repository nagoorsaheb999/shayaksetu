import type { ReportPayload } from "@/features/reports/createReport";

export interface EphemeralReportRecord extends ReportPayload {
  verificationNotes: string;
  possibleDuplicateOf: string | null;
}

const globalStore = globalThis as typeof globalThis & {
  __sahayakEphemeralReports?: Map<string, EphemeralReportRecord>;
};

const reportsMap =
  globalStore.__sahayakEphemeralReports ??
  new Map<string, EphemeralReportRecord>();
globalStore.__sahayakEphemeralReports = reportsMap;

export function saveEphemeralReport(report: EphemeralReportRecord) {
  reportsMap.set(report.reportId, report);
}

export function getEphemeralReport(
  reportId: string
): EphemeralReportRecord | undefined {
  return reportsMap.get(reportId);
}

export function listEphemeralReports(): EphemeralReportRecord[] {
  return Array.from(reportsMap.values());
}

export function updateEphemeralReport(
  reportId: string,
  patch: { status?: string; verificationNotes?: string }
): EphemeralReportRecord | null {
  const existing = reportsMap.get(reportId);
  if (!existing) return null;
  const updated: EphemeralReportRecord = {
    ...existing,
    ...(patch.status
      ? { status: patch.status as EphemeralReportRecord["status"] }
      : {}),
    ...(patch.verificationNotes !== undefined
      ? { verificationNotes: patch.verificationNotes }
      : {}),
  };
  reportsMap.set(reportId, updated);
  return updated;
}
