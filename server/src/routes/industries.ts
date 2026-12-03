import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db";
import { requireAdmin } from "../middleware/auth";
import { firstError, isNotFound, toId } from "../utils";

const router = Router();
const industrySchema = z.object({
  name: z.string().trim().min(1, "Industry name is required").max(60),
});

async function listIndustries() {
  const industries = await prisma.industry.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { companies: true } } },
  });
  return industries.map(({ _count, ...industry }) => ({ ...industry, companyCount: _count.companies }));
}

router.get("/", async (_req, res) => {
  res.json(await listIndustries());
});

router.get("/admin", requireAdmin, async (_req, res) => {
  res.json(await listIndustries());
});

router.post("/", requireAdmin, async (req, res) => {
  const parsed = industrySchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: firstError(parsed.error) });

  try {
    const industry = await prisma.industry.create({ data: parsed.data });
    res.status(201).json({ ...industry, companyCount: 0 });
  } catch (error) {
    if ((error as { code?: string }).code === "P2002") return res.status(409).json({ error: "That industry already exists" });
    throw error;
  }
});

router.put("/:id", requireAdmin, async (req, res) => {
  const id = toId(req.params.id);
  const parsed = industrySchema.safeParse(req.body);
  if (!id) return res.status(400).json({ error: "Invalid id" });
  if (!parsed.success) return res.status(400).json({ error: firstError(parsed.error) });

  try {
    const industry = await prisma.industry.update({
      where: { id },
      data: parsed.data,
      include: { _count: { select: { companies: true } } },
    });
    res.json({ id: industry.id, name: industry.name, createdAt: industry.createdAt, companyCount: industry._count.companies });
  } catch (error) {
    if (isNotFound(error)) return res.status(404).json({ error: "Industry not found" });
    if ((error as { code?: string }).code === "P2002") return res.status(409).json({ error: "That industry already exists" });
    throw error;
  }
});

router.delete("/:id", requireAdmin, async (req, res) => {
  const id = toId(req.params.id);
  if (!id) return res.status(400).json({ error: "Invalid id" });

  const industry = await prisma.industry.findUnique({ where: { id }, include: { _count: { select: { companies: true } } } });
  if (!industry) return res.status(404).json({ error: "Industry not found" });
  if (industry._count.companies > 0) return res.status(409).json({ error: "Remove or move this industry's companies before deleting it" });

  await prisma.industry.delete({ where: { id } });
  res.status(204).end();
});

export default router;
