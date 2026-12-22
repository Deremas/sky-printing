"use client";
import { Suspense } from "react";
import { ReportView } from "../report-view";
export default function Page() { return <Suspense fallback={<p>Loading...</p>}><ReportView title="Store reports" defaultReport="stored-orders" moduleHref="/reports/store" /></Suspense>; }
