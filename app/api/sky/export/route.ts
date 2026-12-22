import { requireActor, assertCan } from "@/lib/sky/actor";
import { jsonError } from "@/lib/sky/http";
import { runReport } from "@/lib/sky/reports";
import { reportPdf, reportWorkbook } from "@/lib/sky/export";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const actor = await requireActor();
    assertCan(actor, "reports.export");
    const url = new URL(request.url);
    const report = await runReport(actor, url.searchParams.get("id") || "", url.searchParams);
    const format = url.searchParams.get("format") || "xlsx";
    if (format === "pdf") {
      const pdf = await reportPdf(report);
      return new Response(pdf, {
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="${report.title.replaceAll(" ", "-")}.pdf"`,
        },
      });
    }
    const xlsx = await reportWorkbook(report);
    return new Response(xlsx, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${report.title.replaceAll(" ", "-")}.xlsx"`,
      },
    });
  } catch (error) {
    return jsonError(error);
  }
}
