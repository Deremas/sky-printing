"use client";
import { Suspense } from "react";
import { ReportView } from "../report-view";
export default function Page() { return <Suspense fallback={<p>Loading...</p>}><ReportView title="Production reports" defaultReport="production-orders" moduleHref="/reports/production" /></Suspense>; }
