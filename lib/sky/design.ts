import type { Actor } from "@/lib/sky/actor";
import { writeAudit } from "@/lib/sky/audit";
import { nextReference } from "@/lib/sky/numbering";
import { notifyPermission, notifyUser } from "@/lib/sky/notify";
import { refreshOrderFinancials } from "@/lib/sky/orders";
import { runSerializable } from "@/lib/sky/tx";

async function assertDesignMayStart(tx: Parameters<Parameters<typeof runSerializable>[0]>[0], orderId: string) {
  const order = await tx.customerOrder.findUniqueOrThrow({ where: { id: orderId } });
  const summary = await refreshOrderFinancials(tx, orderId);
  if (order.orderStatus === "DRAFT" || order.orderStatus === "CANCELLED") {
    throw new Error("Design work cannot start on this order.");
  }
  if (!order.designRequired) throw new Error("This order does not require design preparation.");
  if (!summary.advanceSatisfied) throw new Error("Required advance payment has not been received.");
  return order;
}

export async function assignDesignJob(actor: Actor, jobId: string, designerId: string) {
  return runSerializable(async (tx) => {
    const job = await tx.designJob.findUnique({ where: { id: jobId } });
    if (!job) throw new Error("Design job was not found.");
    await assertDesignMayStart(tx, job.orderId);
    const designer = await tx.user.findFirst({ where: { id: designerId, isActive: true } });
    if (!designer) throw new Error("Select an active designer.");
    await tx.designJob.update({
      where: { id: jobId },
      data: { assignedToId: designerId, status: "ASSIGNED" },
    });
    await notifyUser(tx, designerId, {
      eventKey: `design-assigned:${jobId}:${designerId}`,
      eventType: "DESIGN_ASSIGNED",
      title: "Design job assigned",
      body: `${job.reference} has been assigned to you.`,
      href: `/design/${jobId}`,
      entityType: "DesignJob",
      entityId: jobId,
    });
    await writeAudit(tx, actor, {
      action: "ASSIGN",
      module: "Design",
      entityType: "DesignJob",
      entityId: jobId,
      newData: { designerId },
    });
  });
}

export async function startDesignJob(actor: Actor, jobId: string) {
  return runSerializable(async (tx) => {
    const job = await tx.designJob.findUnique({ where: { id: jobId } });
    if (!job) throw new Error("Design job was not found.");
    await assertDesignMayStart(tx, job.orderId);
    if (!["ASSIGNED", "REVISION_REQUIRED", "PENDING_ASSIGNMENT"].includes(job.status)) {
      throw new Error("This design job cannot be started from its current status.");
    }
    await tx.designJob.update({ where: { id: jobId }, data: { status: "IN_PROGRESS", assignedToId: job.assignedToId || actor.id } });
    await tx.customerOrder.update({ where: { id: job.orderId }, data: { designStatus: "IN_PROGRESS" } });
    await writeAudit(tx, actor, { action: "START", module: "Design", entityType: "DesignJob", entityId: jobId });
  });
}

export async function submitDesignVersion(actor: Actor, jobId: string, notes: string) {
  return runSerializable(async (tx) => {
    const job = await tx.designJob.findUnique({ where: { id: jobId }, include: { versions: true, order: true } });
    if (!job) throw new Error("Design job was not found.");
    await assertDesignMayStart(tx, job.orderId);
    if (job.order.productionStatus !== "NOT_STARTED" && job.order.productionStatus !== "PENDING_REVIEW") {
      throw new Error("Production has started. Use a controlled revision instead of replacing the approved artwork.");
    }
    const versionNo = job.versions.reduce((max, version) => Math.max(max, version.versionNo), 0) + 1;
    const version = await tx.designVersion.create({
      data: { jobId, versionNo, notes: notes || null, createdById: actor.id },
    });
    await tx.designJob.update({ where: { id: jobId }, data: { status: "AWAITING_APPROVAL" } });
    await tx.customerOrder.update({ where: { id: job.orderId }, data: { designStatus: "AWAITING_APPROVAL" } });
    await notifyPermission(tx, "design.approve", {
      eventKey: `design-submitted:${version.id}`,
      eventType: "DESIGN_SUBMITTED",
      title: "Design awaiting approval",
      body: `${job.reference} version ${versionNo} is awaiting approval.`,
      href: `/design/approvals/${version.id}`,
      entityType: "DesignVersion",
      entityId: version.id,
    });
    await writeAudit(tx, actor, {
      action: "SUBMIT",
      module: "Design",
      entityType: "DesignVersion",
      entityId: version.id,
      newData: { versionNo },
    });
    return version;
  });
}

function versionApproved(
  policy: string,
  approvals: Array<{ versionId: string; approvalType: string; decision: string }>,
  versionId: string,
) {
  const approved = approvals.filter((entry) => entry.versionId === versionId && entry.decision === "APPROVED");
  const internal = approved.some((entry) => entry.approvalType === "INTERNAL");
  const customer = approved.some((entry) => entry.approvalType === "CUSTOMER");
  if (policy === "INTERNAL") return internal;
  if (policy === "CUSTOMER") return customer;
  if (policy === "BOTH") return internal && customer;
  return false;
}

export async function recordDesignDecision(actor: Actor, input: {
  jobId: string;
  versionId: string;
  approvalType: "INTERNAL" | "CUSTOMER";
  decision: "APPROVED" | "REJECTED" | "REVISION";
  customerContactName?: string;
  contactMethod?: string;
  comments?: string;
}) {
  return runSerializable(async (tx) => {
    const job = await tx.designJob.findUnique({
      where: { id: input.jobId },
      include: { order: { include: { lines: true, productionJobs: true } }, versions: true, approvals: true },
    });
    if (!job) throw new Error("Design job was not found.");
    await assertDesignMayStart(tx, job.orderId);
    const version = job.versions.find((entry) => entry.id === input.versionId);
    if (!version) throw new Error("Select the design version being decided.");
    const latest = job.versions.reduce((max, entry) => (entry.versionNo > max.versionNo ? entry : max), job.versions[0]);
    if (!latest || latest.id !== version.id) throw new Error("Only the latest design version can be approved.");

    if (input.approvalType === "CUSTOMER") {
      if (!input.customerContactName?.trim() || !input.contactMethod?.trim()) {
        throw new Error("Customer approval requires the customer contact name and contact method.");
      }
    }
    if ((input.decision === "REVISION" || input.decision === "REJECTED") && !input.comments?.trim()) {
      throw new Error("Comments are required for rejection and revision requests.");
    }

    await tx.designApproval.create({
      data: {
        jobId: job.id,
        versionId: version.id,
        approvalType: input.approvalType,
        decision: input.decision,
        approverUserId: input.approvalType === "INTERNAL" ? actor.id : null,
        customerContactName: input.approvalType === "CUSTOMER" ? input.customerContactName?.trim() : null,
        contactMethod: input.approvalType === "CUSTOMER" ? input.contactMethod?.trim() : null,
        comments: input.comments || null,
        recordedById: actor.id,
      },
    });

    if (input.decision === "REVISION" || input.decision === "REJECTED") {
      await tx.designJob.update({ where: { id: job.id }, data: { status: "REVISION_REQUIRED" } });
      await tx.customerOrder.update({ where: { id: job.orderId }, data: { designStatus: "REVISION_REQUIRED" } });
      if (job.assignedToId) {
        await notifyUser(tx, job.assignedToId, {
          eventKey: `design-revision:${version.id}:${input.decision}`,
          eventType: "DESIGN_REVISION",
          title: "Design revision requested",
          body: `${job.reference} version ${version.versionNo} needs revision.`,
          href: `/design/${job.id}`,
        });
      }
    } else {
      const approvals = await tx.designApproval.findMany({ where: { jobId: job.id } });
      if (versionApproved(job.order.approvalPolicy, approvals, version.id)) {
        await tx.designJob.update({ where: { id: job.id }, data: { status: "APPROVED" } });
        await tx.customerOrder.update({ where: { id: job.orderId }, data: { designStatus: "APPROVED" } });
        if (job.order.productionJobs.length === 0) {
          for (const line of job.order.lines) {
            const reference = await nextReference(tx, "production", "PRD");
            await tx.productionJob.create({
              data: {
                reference,
                orderId: job.orderId,
                orderLineId: line.id,
                specifications: line.description,
                approvedVersionId: version.id,
                status: "PENDING_REVIEW",
              },
            });
          }
          await tx.customerOrder.update({ where: { id: job.orderId }, data: { productionStatus: "PENDING_REVIEW" } });
        } else {
          await tx.productionJob.updateMany({
            where: { orderId: job.orderId, status: { in: ["PENDING_REVIEW", "SCHEDULED"] } },
            data: { approvedVersionId: version.id },
          });
        }
        await notifyPermission(tx, "production.manage", {
          eventKey: `design-approved:${version.id}`,
          eventType: "DESIGN_APPROVED",
          title: "Design approved",
          body: `${job.order.reference} design version ${version.versionNo} is approved for production review.`,
          href: "/production",
          entityType: "CustomerOrder",
          entityId: job.orderId,
        });
      }
    }

    await writeAudit(tx, actor, {
      action: input.decision,
      module: "Design",
      entityType: "DesignApproval",
      entityId: version.id,
      newData: {
        approvalType: input.approvalType,
        versionNo: version.versionNo,
        customerContactName: input.customerContactName || null,
        recordedBy: actor.name,
      },
    });
  });
}
