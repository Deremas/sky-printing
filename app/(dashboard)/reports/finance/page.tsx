"use client";
import { Suspense } from "react";
import { ReportView } from "../report-view";
export default function Page() { return <Suspense fallback={<p>Loading...</p>}><ReportView title="Finance reports" defaultReport="collections" moduleHref="/reports/finance" /></Suspense>; }
