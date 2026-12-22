"use client";
import { Suspense } from "react";
import { OrderForm } from "../order-form";
export default function CreateOrderPage() {
  return <Suspense fallback={<p>Loading order form...</p>}><OrderForm /></Suspense>;
}
