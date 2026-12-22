"use client";
import { Suspense } from "react";
import { ReportView } from "../report-view";
export default function Page() { return <Suspense fallback={<p>Loading...</p>}><ReportView title="Design reports" defaultReport="design-jobs" moduleHref="/reports/design" /></Suspense>; }
