import type { Metadata } from "next";
import { shell } from "@/content/shell";
import { Submitted } from "./Submitted";

/**
 * Application submitted (PRD 4.3). Built only from the submit response,
 * held in the browser's memory: the application is detached and cannot be
 * fetched again. noindex; Cache-Control: no-store is set by the proxy.
 */
export const metadata: Metadata = { title: shell.submitted.title, robots: { index: false, follow: false } };

export default function SubmittedPage() {
  return <Submitted />;
}
