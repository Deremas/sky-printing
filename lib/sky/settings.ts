import { prisma } from "@/lib/prisma";

export const DEFAULT_SETTINGS: Record<string, string> = {
  businessName: "Sky Printing",
  businessAddress: "",
  businessPhone: "",
  businessEmail: "",
  currency: "ETB",
  orderPrefix: "ORD",
  defaultAdvancePreset: "P50",
  defaultApprovalPolicy: "CUSTOMER",
  requirePaymentVerification: "false",
  maxUploadMb: "25",
  notifyLowStock: "true",
};

export async function getSettings() {
  const rows = await prisma.setting.findMany();
  const map = { ...DEFAULT_SETTINGS };
  for (const row of rows) map[row.key] = row.value;
  return map;
}

export async function getSetting(key: string) {
  const row = await prisma.setting.findUnique({ where: { key } });
  return row?.value ?? DEFAULT_SETTINGS[key] ?? "";
}
