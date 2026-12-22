import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "../lib/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { PERMISSION_CATALOG, ROLE_TEMPLATES } from "../lib/sky/permission-catalog";
import { DEFAULT_SETTINGS } from "../lib/sky/settings";
import { postStockIn } from "../lib/sky/stock";
import type { Actor } from "../lib/sky/actor";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

const UNITS = [
  ["Piece", "pcs"],
  ["Kilogram", "kg"],
  ["Gram", "g"],
  ["Pair", "pair"],
  ["Pack", "pack"],
  ["Ream", "ream"],
  ["Sheet", "sheet"],
  ["Roll", "roll"],
  ["Meter", "m"],
  ["Square meter", "m²"],
  ["Liter", "L"],
  ["Milliliter", "mL"],
  ["Box", "box"],
  ["Set", "set"],
];

async function main() {
  const databaseUrl = process.env.DATABASE_URL || "";
  if (!databaseUrl || /lanchi|jujukids|placeholder|ep-silent-hall|blueocik_jujukids/i.test(databaseUrl)) {
    throw new Error("Refusing to seed a database that is not the independent Sky Printing database.");
  }

  await prisma.location.upsert({
    where: { id: "loc-sky-printing" },
    update: { name: "Sky Printing", isActive: true },
    create: { id: "loc-sky-printing", name: "Sky Printing" },
  });

  for (const permission of PERMISSION_CATALOG) {
    await prisma.permission.upsert({
      where: { key: permission.key },
      update: { label: permission.label, module: permission.module },
      create: permission,
    });
  }

  const allPermissions = await prisma.permission.findMany();
  for (const template of ROLE_TEMPLATES) {
    const role = await prisma.role.upsert({
      where: { name: template.name },
      update: { description: template.description, isSystem: template.isSystem, isActive: true },
      create: { name: template.name, description: template.description, isSystem: template.isSystem },
    });
    const keys = template.keys === "ALL" ? allPermissions.map((entry) => entry.key) : template.keys;
    await prisma.rolePermission.deleteMany({ where: { roleId: role.id } });
    const selected = allPermissions.filter((entry) => keys.includes(entry.key as never));
    if (selected.length) {
      await prisma.rolePermission.createMany({
        data: selected.map((permission) => ({ roleId: role.id, permissionId: permission.id })),
      });
    }
  }

  const adminRole = await prisma.role.findUniqueOrThrow({ where: { name: "Super Admin" } });
  const passwordHash = await bcrypt.hash(process.env.SEED_ADMIN_PASSWORD || "2456", 10);
  await prisma.user.upsert({
    where: { username: "admin" },
    update: { role: "ADMIN", roleId: adminRole.id, isActive: true, department: "Administration", passwordHash },
    create: {
      firstName: "Sky",
      lastName: "Admin",
      username: "admin",
      passwordHash,
      role: "ADMIN",
      roleId: adminRole.id,
      department: "Administration",
    },
  });

  for (const [name, shortName] of UNITS) {
    await prisma.unit.upsert({
      where: { shortName },
      update: { name },
      create: { name, shortName },
    });
  }

  for (const name of ["Paper", "Ink and Toner", "Banner and Vinyl", "Finishing", "Packaging", "Other Supplies"]) {
    await prisma.category.upsert({ where: { name }, update: {}, create: { name } });
  }

  for (const name of ["Printing", "Advertisement"]) {
    await prisma.serviceCategory.upsert({ where: { name }, update: {}, create: { name } });
  }

  const pcs = await prisma.unit.findUniqueOrThrow({ where: { shortName: "pcs" } });
  const printing = await prisma.serviceCategory.findUniqueOrThrow({ where: { name: "Printing" } });
  const advertisement = await prisma.serviceCategory.findUniqueOrThrow({ where: { name: "Advertisement" } });
  await prisma.service.upsert({
    where: { code: "SRV-PRINT" },
    update: {},
    create: {
      code: "SRV-PRINT",
      name: "General Printing",
      categoryId: printing.id,
      unitId: pcs.id,
      standardPrice: 0,
      designNormallyRequired: true,
    },
  });
  await prisma.service.upsert({
    where: { code: "SRV-AD" },
    update: {},
    create: {
      code: "SRV-AD",
      name: "Advertisement Production",
      categoryId: advertisement.id,
      unitId: pcs.id,
      standardPrice: 0,
      designNormallyRequired: true,
    },
  });

  const admin = await prisma.user.findUniqueOrThrow({ where: { username: "admin" } });
  const actor: Actor = {
    id: admin.id,
    name: "Sky Admin",
    username: "admin",
    role: "Super Admin",
    permissions: [],
    department: "Administration",
  };
  const categories = Object.fromEntries((await prisma.category.findMany()).map((entry) => [entry.name, entry.id]));
  const units = Object.fromEntries((await prisma.unit.findMany()).map((entry) => [entry.shortName, entry.id]));
  const items = [
    { code: "ITM-A4-80", name: "A4 Bond Paper 80gsm", category: "Paper", base: "sheet", purchase: "ream", usage: "sheet", minStock: 500, standardCost: 2.5, conversions: [{ from: "ream", to: "sheet", factor: 500 }], opening: { quantity: 10, unit: "ream", cost: 450 } },
    { code: "ITM-A3-300", name: "A3 Art Card 300gsm", category: "Paper", base: "sheet", purchase: "pack", usage: "sheet", minStock: 200, standardCost: 8, conversions: [{ from: "pack", to: "sheet", factor: 100 }], opening: { quantity: 5, unit: "pack", cost: 780 } },
    { code: "ITM-PHOTO", name: "Glossy Photo Paper A4", category: "Paper", base: "sheet", purchase: "pack", usage: "sheet", minStock: 40, standardCost: 16, conversions: [{ from: "pack", to: "sheet", factor: 20 }], opening: { quantity: 8, unit: "pack", cost: 320 } },
    { code: "ITM-CARD", name: "Business Card Board", category: "Paper", base: "pcs", purchase: "pack", usage: "pcs", minStock: 200, standardCost: 1.8, conversions: [{ from: "pack", to: "pcs", factor: 100 }], opening: { quantity: 12, unit: "pack", cost: 180 } },
    { code: "ITM-VINYL", name: "Vinyl Banner", category: "Banner and Vinyl", base: "m", purchase: "roll", usage: "m", minStock: 20, standardCost: 50, conversions: [{ from: "roll", to: "m", factor: 50 }], opening: { quantity: 3, unit: "roll", cost: 2500 } },
    { code: "ITM-FLEX", name: "Flex Sticker", category: "Banner and Vinyl", base: "m²", purchase: "roll", usage: "m²", minStock: 10, standardCost: 85, conversions: [{ from: "roll", to: "m²", factor: 50 }], opening: { quantity: 2, unit: "roll", cost: 4200 } },
    { code: "ITM-INK-K", name: "Black Eco-solvent Ink", category: "Ink and Toner", base: "L", purchase: "box", usage: "mL", minStock: 2, standardCost: 1800, conversions: [{ from: "box", to: "L", factor: 4 }, { from: "mL", to: "L", factor: 0.001 }], opening: { quantity: 2, unit: "box", cost: 7200 } },
    { code: "ITM-INK-C", name: "Cyan Eco-solvent Ink", category: "Ink and Toner", base: "L", purchase: "box", usage: "mL", minStock: 2, standardCost: 1800, conversions: [{ from: "box", to: "L", factor: 4 }, { from: "mL", to: "L", factor: 0.001 }], opening: { quantity: 2, unit: "box", cost: 7200 } },
    { code: "ITM-TONER", name: "Toner Cartridge", category: "Ink and Toner", base: "pcs", purchase: "box", usage: "pcs", minStock: 2, standardCost: 3500, conversions: [{ from: "box", to: "pcs", factor: 4 }], opening: { quantity: 2, unit: "box", cost: 14000 } },
    { code: "ITM-LAM", name: "Lamination Film 35 micron", category: "Finishing", base: "m", purchase: "roll", usage: "m", minStock: 30, standardCost: 18, conversions: [{ from: "roll", to: "m", factor: 100 }], opening: { quantity: 2, unit: "roll", cost: 1800 } },
    { code: "ITM-WIRE", name: "Binding Wire 3:1", category: "Finishing", base: "kg", purchase: "box", usage: "g", minStock: 1, standardCost: 420, conversions: [{ from: "box", to: "kg", factor: 5 }, { from: "g", to: "kg", factor: 0.001 }], opening: { quantity: 2, unit: "box", cost: 2100 } },
    { code: "ITM-TAPE", name: "Double-sided Tape", category: "Finishing", base: "roll", purchase: "box", usage: "roll", minStock: 6, standardCost: 45, conversions: [{ from: "box", to: "roll", factor: 12 }], opening: { quantity: 2, unit: "box", cost: 540 } },
    { code: "ITM-EYELET", name: "Banner Eyelets", category: "Finishing", base: "pair", purchase: "box", usage: "pair", minStock: 50, standardCost: 1.5, conversions: [{ from: "box", to: "pair", factor: 100 }], opening: { quantity: 3, unit: "box", cost: 150 } },
    { code: "ITM-GLOVE", name: "Cotton Gloves", category: "Other Supplies", base: "pair", purchase: "pair", usage: "pair", minStock: 4, standardCost: 25, conversions: [], opening: { quantity: 10, unit: "pair", cost: 25 } },
    { code: "ITM-STAPLE", name: "Staple Pins 24/6", category: "Packaging", base: "box", purchase: "box", usage: "box", minStock: 5, standardCost: 35, conversions: [], opening: { quantity: 20, unit: "box", cost: 35 } },
    { code: "ITM-CARTON", name: "Packaging Carton", category: "Packaging", base: "pcs", purchase: "set", usage: "pcs", minStock: 20, standardCost: 18, conversions: [{ from: "set", to: "pcs", factor: 10 }], opening: { quantity: 5, unit: "set", cost: 180 } },
    { code: "ITM-CLEAN", name: "Printhead Cleaning Solution", category: "Other Supplies", base: "L", purchase: "L", usage: "mL", minStock: 1, standardCost: 280, conversions: [{ from: "mL", to: "L", factor: 0.001 }], opening: { quantity: 5, unit: "L", cost: 280 } },
  ];

  for (const entry of items) {
    const item = await prisma.item.upsert({
      where: { code: entry.code },
      update: {
        name: entry.name,
        categoryId: categories[entry.category],
        baseUnitId: units[entry.base],
        purchaseUnitId: units[entry.purchase],
        usageUnitId: units[entry.usage],
        minStock: entry.minStock,
        standardCost: entry.standardCost,
        isActive: true,
      },
      create: {
        code: entry.code,
        name: entry.name,
        categoryId: categories[entry.category],
        baseUnitId: units[entry.base],
        purchaseUnitId: units[entry.purchase],
        usageUnitId: units[entry.usage],
        minStock: entry.minStock,
        standardCost: entry.standardCost,
      },
    });
    for (const conversion of entry.conversions) {
      await prisma.itemConversion.upsert({
        where: { itemId_fromUnitId_toUnitId: { itemId: item.id, fromUnitId: units[conversion.from], toUnitId: units[conversion.to] } },
        update: { factor: conversion.factor },
        create: { itemId: item.id, fromUnitId: units[conversion.from], toUnitId: units[conversion.to], factor: conversion.factor },
      });
    }
    const referenceId = `seed-opening-${entry.code}`;
    const existingOpening = await prisma.inventoryMovement.findFirst({ where: { itemId: item.id, referenceId } });
    if (!existingOpening) {
      await prisma.$transaction((tx) => postStockIn(tx, actor, {
        itemId: item.id,
        type: "OPENING",
        quantity: entry.opening.quantity,
        unitId: units[entry.opening.unit],
        referenceType: "OPENING",
        referenceId,
        unitCost: entry.opening.cost,
        note: "Seed opening stock",
      }));
    }
  }

  for (const [code, name] of [["SH-1", "Shelf 1"], ["SH-2", "Shelf 2"], ["SH-3", "Shelf 3"], ["SH-4", "Shelf 4"]]) {
    await prisma.shelf.upsert({
      where: { code },
      update: { name },
      create: { code, name },
    });
  }

  const cash = await prisma.bankAccount.findFirst({ where: { accountType: "CASH" } });
  if (!cash) {
    await prisma.bankAccount.create({ data: { accountType: "CASH", displayName: "Cash", currentBalance: 0 } });
  }
  const bank = await prisma.bankAccount.findFirst({ where: { accountType: "BANK" } });
  if (!bank) {
    await prisma.bankAccount.create({
      data: { accountType: "BANK", displayName: "Main Bank Account", bankName: "", currentBalance: 0 },
    });
  }

  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    await prisma.setting.upsert({ where: { key }, update: {}, create: { key, value } });
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
