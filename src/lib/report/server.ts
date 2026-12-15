import "server-only";
/**
 * The report sources live only on the server: docs/report-content.json holds
 * every level's text and docs/form-content.json the spectrum labels. The
 * browser receives one applicant's filled report in the submit response,
 * never these files (test/e2e/bundle_check.mjs checks the scripts).
 */
import form from "../../../docs/form-content.json";
import content from "../../../docs/report-content.json";
import { formatDate, keyDate } from "@/lib/config";
import { buildReport, type FormContent, type Report, type ReportContent, type ReportInput } from "./report";

export function reportFor(input: ReportInput): Report {
  const listed = keyDate("List announced");
  return buildReport(input, {
    form: form as unknown as FormContent,
    content: content as unknown as ReportContent,
    listAnnouncementDate: listed ? formatDate(listed) : null,
  });
}
