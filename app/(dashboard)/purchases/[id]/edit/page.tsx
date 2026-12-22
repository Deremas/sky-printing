import { redirect } from "next/navigation";
export default async function PurchaseEditBlocked({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/purchases/${id}`);
}
