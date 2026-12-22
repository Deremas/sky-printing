"use client";
import { Suspense } from "react";
import { CustomerForm } from "../customer-form";
export default function CreateCustomerPage() {
  return <Suspense fallback={<p>Loading customer form...</p>}><CustomerForm /></Suspense>;
}
