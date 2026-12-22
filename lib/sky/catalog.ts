import type { Actor } from "@/lib/sky/actor";
import { asMoney, asQty } from "@/lib/sky/calc";
import { writeAudit } from "@/lib/sky/audit";
import { nextReference } from "@/lib/sky/numbering";
import { notifyUser } from "@/lib/sky/notify";
import { runSerializable } from "@/lib/sky/tx";

export async function saveCustomer(actor: Actor, input: {
  id?: string;
  type: string;
  name: string;
  businessName?: string;
  phone?: string;
  email?: string;
  address?: string;
  contactPerson?: string;
  notes?: string;
  isActive?: boolean;
}) {
  if (!input.name.trim()) throw new Error("Customer name is required.");
  return runSerializable(async (tx) => {
    if (input.id) {
      const customer = await tx.customer.update({
        where: { id: input.id },
        data: {
          type: input.type,
          name: input.name.trim(),
          businessName: input.businessName || null,
          phone: input.phone || null,
          email: input.email || null,
          address: input.address || null,
          contactPerson: input.contactPerson || null,
          notes: input.notes || null,
          isActive: input.isActive ?? true,
        },
      });
      await writeAudit(tx, actor, { action: "UPDATE", module: "Customers", entityType: "Customer", entityId: customer.id });
      return customer;
    }
    if (input.phone?.trim()) {
      const duplicate = await tx.customer.findFirst({ where: { phone: input.phone.trim(), isActive: true } });
      if (duplicate) throw new Error(`A customer with this phone already exists: ${duplicate.name}. Select the existing customer.`);
    }
    if (input.email?.trim()) {
      const duplicate = await tx.customer.findFirst({ where: { email: input.email.trim(), isActive: true } });
      if (duplicate) throw new Error(`A customer with this email already exists: ${duplicate.name}. Select the existing customer.`);
    }
    const code = await nextReference(tx, "customer", "CUS");
    const customer = await tx.customer.create({
      data: {
        code,
        type: input.type || "INDIVIDUAL",
        name: input.name.trim(),
        businessName: input.businessName || null,
        phone: input.phone || null,
        email: input.email || null,
        address: input.address || null,
        contactPerson: input.contactPerson || null,
        notes: input.notes || null,
      },
    });
    await writeAudit(tx, actor, { action: "CREATE", module: "Customers", entityType: "Customer", entityId: customer.id });
    return customer;
  });
}

export async function saveLead(actor: Actor, input: {
  id?: string;
  customerId?: string | null;
  contactName: string;
  phone?: string;
  email?: string;
  businessName?: string;
  source: string;
  requestedService?: string;
  details?: string;
  assignedToId?: string | null;
  followUpDate?: string | null;
  status?: string;
  notes?: string;
}) {
  if (!input.contactName.trim()) throw new Error("Contact name is required.");
  if (!input.phone?.trim() && !input.email?.trim()) throw new Error("Enter a phone number or email address.");
  const sources = ["WEBSITE", "WALK_IN", "PHONE", "SOCIAL_MEDIA", "REFERRAL", "OTHER"];
  if (!sources.includes(input.source)) throw new Error("Select a valid lead source.");
  return runSerializable(async (tx) => {
    if (input.id) {
      const existing = await tx.lead.findUnique({ where: { id: input.id } });
      if (!existing) throw new Error("Lead was not found.");
      if (existing.status === "CONVERTED") throw new Error("A converted lead cannot be edited as an open inquiry.");
      if (input.status === "LOST" && !input.notes?.trim()) throw new Error("Enter a reason before closing an unsuccessful inquiry.");
      const lead = await tx.lead.update({
        where: { id: input.id },
        data: {
          customerId: input.customerId || null,
          contactName: input.contactName.trim(),
          phone: input.phone || null,
          email: input.email || null,
          businessName: input.businessName || null,
          source: input.source,
          requestedService: input.requestedService || null,
          details: input.details || null,
          assignedToId: input.assignedToId || null,
          followUpDate: input.followUpDate ? new Date(input.followUpDate) : null,
          status: input.status || existing.status,
          notes: input.notes || null,
        },
      });
      await writeAudit(tx, actor, { action: "UPDATE", module: "Leads", entityType: "Lead", entityId: lead.id });
      return lead;
    }
    const reference = await nextReference(tx, "lead", "LED");
    const lead = await tx.lead.create({
      data: {
        reference,
        customerId: input.customerId || null,
        contactName: input.contactName.trim(),
        phone: input.phone || null,
        email: input.email || null,
        businessName: input.businessName || null,
        source: input.source,
        requestedService: input.requestedService || null,
        details: input.details || null,
        assignedToId: input.assignedToId || actor.id,
        followUpDate: input.followUpDate ? new Date(input.followUpDate) : null,
        status: "NEW",
        notes: input.notes || null,
      },
    });
    if (lead.assignedToId) {
      await notifyUser(tx, lead.assignedToId, {
        eventKey: `lead-assigned:${lead.id}:${lead.assignedToId}`,
        eventType: "LEAD_ASSIGNED",
        title: "Lead assigned",
        body: `${lead.reference} for ${lead.contactName} has been assigned.`,
        href: `/leads/${lead.id}`,
        entityType: "Lead",
        entityId: lead.id,
      });
    }
    await writeAudit(tx, actor, { action: "CREATE", module: "Leads", entityType: "Lead", entityId: lead.id });
    return lead;
  });
}

export async function saveService(actor: Actor, input: {
  id?: string;
  code: string;
  name: string;
  categoryId: string;
  description?: string;
  unitId: string;
  standardPrice: number | string;
  designNormallyRequired?: boolean;
  defaultApprovalPolicy?: string;
  isActive?: boolean;
}) {
  if (!input.code.trim() || !input.name.trim()) throw new Error("Service code and name are required.");
  const price = asMoney(input.standardPrice);
  if (price.lt(0)) throw new Error("Standard price cannot be negative.");
  return runSerializable(async (tx) => {
    const data = {
      code: input.code.trim(),
      name: input.name.trim(),
      categoryId: input.categoryId,
      description: input.description || null,
      unitId: input.unitId,
      standardPrice: price,
      designNormallyRequired: input.designNormallyRequired ?? true,
      defaultApprovalPolicy: input.defaultApprovalPolicy || "CUSTOMER",
      isActive: input.isActive ?? true,
    };
    const service = input.id
      ? await tx.service.update({ where: { id: input.id }, data })
      : await tx.service.create({ data });
    await writeAudit(tx, actor, {
      action: input.id ? "UPDATE" : "CREATE",
      module: "Services",
      entityType: "Service",
      entityId: service.id,
    });
    return service;
  });
}

export async function saveItem(actor: Actor, input: {
  id?: string;
  code: string;
  name: string;
  categoryId: string;
  baseUnitId: string;
  purchaseUnitId: string;
  usageUnitId: string;
  description?: string;
  minStock?: number | string;
  standardCost?: number | string;
  isActive?: boolean;
}) {
  if (!input.code.trim() || !input.name.trim()) throw new Error("Item code and name are required.");
  return runSerializable(async (tx) => {
    const data = {
      code: input.code.trim(),
      name: input.name.trim(),
      categoryId: input.categoryId,
      baseUnitId: input.baseUnitId,
      purchaseUnitId: input.purchaseUnitId,
      usageUnitId: input.usageUnitId,
      description: input.description || null,
      minStock: asQty(input.minStock || 0),
      standardCost: asMoney(input.standardCost || 0),
      isActive: input.isActive ?? true,
    };
    const item = input.id ? await tx.item.update({ where: { id: input.id }, data }) : await tx.item.create({ data });
    await writeAudit(tx, actor, {
      action: input.id ? "UPDATE" : "CREATE",
      module: "Stock",
      entityType: "Item",
      entityId: item.id,
    });
    return item;
  });
}

export async function saveConversion(actor: Actor, input: { itemId: string; fromUnitId: string; toUnitId: string; factor: number | string }) {
  const factor = asQty(input.factor);
  if (factor.lte(0)) throw new Error("Conversion factor must be greater than zero.");
  if (input.fromUnitId === input.toUnitId) throw new Error("Conversion units must be different.");
  return runSerializable(async (tx) => {
    const conversion = await tx.itemConversion.upsert({
      where: { itemId_fromUnitId_toUnitId: { itemId: input.itemId, fromUnitId: input.fromUnitId, toUnitId: input.toUnitId } },
      update: { factor },
      create: { itemId: input.itemId, fromUnitId: input.fromUnitId, toUnitId: input.toUnitId, factor },
    });
    await writeAudit(tx, actor, { action: "UPSERT", module: "Stock", entityType: "ItemConversion", entityId: conversion.id });
    return conversion;
  });
}

export async function saveServiceCategory(actor: Actor, input: { id?: string; name: string; description?: string; isActive?: boolean }) {
  if (!input.name.trim()) throw new Error("Category name is required.");
  return runSerializable(async (tx) => {
    const category = input.id
      ? await tx.serviceCategory.update({ where: { id: input.id }, data: { name: input.name.trim(), description: input.description || null, isActive: input.isActive ?? true } })
      : await tx.serviceCategory.create({ data: { name: input.name.trim(), description: input.description || null } });
    await writeAudit(tx, actor, { action: input.id ? "UPDATE" : "CREATE", module: "Services", entityType: "ServiceCategory", entityId: category.id });
    return category;
  });
}

export async function saveCategory(actor: Actor, input: { id?: string; name: string; code?: string; description?: string; isActive?: boolean }) {
  if (!input.name.trim()) throw new Error("Category name is required.");
  return runSerializable(async (tx) => {
    const category = input.id
      ? await tx.category.update({ where: { id: input.id }, data: { name: input.name.trim(), code: input.code || null, description: input.description || null, isActive: input.isActive ?? true } })
      : await tx.category.create({ data: { name: input.name.trim(), code: input.code || null, description: input.description || null } });
    await writeAudit(tx, actor, { action: input.id ? "UPDATE" : "CREATE", module: "Stock", entityType: "Category", entityId: category.id });
    return category;
  });
}

export async function saveUnit(actor: Actor, input: { id?: string; name: string; shortName: string; description?: string; classification?: string; isActive?: boolean }) {
  if (!input.name.trim() || !input.shortName.trim()) throw new Error("Unit name and symbol are required.");
  return runSerializable(async (tx) => {
    const unit = input.id
      ? await tx.unit.update({
          where: { id: input.id },
          data: {
            name: input.name.trim(),
            shortName: input.shortName.trim(),
            description: input.description || null,
            classification: input.classification || "COUNT",
            isActive: input.isActive ?? true,
          },
        })
      : await tx.unit.create({
          data: {
            name: input.name.trim(),
            shortName: input.shortName.trim(),
            description: input.description || null,
            classification: input.classification || "COUNT",
          },
        });
    await writeAudit(tx, actor, { action: input.id ? "UPDATE" : "CREATE", module: "Stock", entityType: "Unit", entityId: unit.id });
    return unit;
  });
}

export async function saveSupplier(actor: Actor, input: {
  id?: string;
  name: string;
  contactPerson?: string;
  phone?: string;
  email?: string;
  address?: string;
  note?: string;
  isActive?: boolean;
}) {
  if (!input.name.trim()) throw new Error("Supplier name is required.");
  return runSerializable(async (tx) => {
    if (input.id) {
      const supplier = await tx.supplier.update({
        where: { id: input.id },
        data: {
          name: input.name.trim(),
          contactPerson: input.contactPerson || null,
          phone: input.phone || null,
          email: input.email || null,
          address: input.address || null,
          note: input.note || null,
          isActive: input.isActive ?? true,
        },
      });
      await writeAudit(tx, actor, { action: "UPDATE", module: "Purchases", entityType: "Supplier", entityId: supplier.id });
      return supplier;
    }
    const { nextReference } = await import("@/lib/sky/numbering");
    const code = await nextReference(tx, "supplier", "SUP");
    const supplier = await tx.supplier.create({
      data: {
        code,
        name: input.name.trim(),
        contactPerson: input.contactPerson || null,
        phone: input.phone || null,
        email: input.email || null,
        address: input.address || null,
        note: input.note || null,
      },
    });
    await writeAudit(tx, actor, { action: "CREATE", module: "Purchases", entityType: "Supplier", entityId: supplier.id });
    return supplier;
  });
}

export async function recordCommunication(actor: Actor, input: {
  orderId?: string;
  leadId?: string;
  method: string;
  outcome: string;
  notes?: string;
  contactedAt: string;
  nextFollowUp?: string | null;
}) {
  if (!input.orderId && !input.leadId) throw new Error("Select an order or lead for this communication.");
  return runSerializable(async (tx) => {
    if (input.orderId) {
      const order = await tx.customerOrder.findUnique({ where: { id: input.orderId } });
      if (!order) throw new Error("Order was not found.");
    }
    if (input.leadId) {
      const lead = await tx.lead.findUnique({ where: { id: input.leadId } });
      if (!lead) throw new Error("Lead was not found.");
      if (lead.status === "NEW") {
        await tx.lead.update({ where: { id: lead.id }, data: { status: "CONTACTED" } });
      }
      if (input.nextFollowUp) {
        await tx.lead.update({ where: { id: lead.id }, data: { followUpDate: new Date(input.nextFollowUp) } });
      }
    }
    const communication = await tx.customerCommunication.create({
      data: {
        orderId: input.orderId || null,
        leadId: input.leadId || null,
        method: input.method,
        outcome: input.outcome,
        notes: input.notes || null,
        contactedAt: new Date(input.contactedAt),
        nextFollowUp: input.nextFollowUp ? new Date(input.nextFollowUp) : null,
        staffId: actor.id,
      },
    });
    await writeAudit(tx, actor, {
      action: "COMMUNICATE",
      module: "Customer Service",
      entityType: "CustomerCommunication",
      entityId: communication.id,
    });
    return communication;
  });
}
