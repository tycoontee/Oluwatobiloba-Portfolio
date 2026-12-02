import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db";
import { requireAdmin } from "../middleware/auth";
import { firstError, toId } from "../utils";

const router = Router();
const categorySchema = z.object({
  name: z.string().trim().min(1, "Category name is required").max(40),
});

router.get("/", async (_req, res) => {
  const [categories, skills] = await Promise.all([
    prisma.category.findMany({ orderBy: { name: "asc" } }),
    prisma.skill.groupBy({ by: ["category"], _count: { _all: true } }),
  ]);
  const counts = new Map(skills.map(({ category, _count }) => [category, _count._all]));
  res.json(categories.map(({ id, name }) => ({ id, name, skillCount: counts.get(name) ?? 0 })));
});

router.post("/", requireAdmin, async (req, res) => {
  const parsed = categorySchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: firstError(parsed.error) });

  try {
    const category = await prisma.category.create({ data: parsed.data });
    res.status(201).json({ ...category, skillCount: 0 });
  } catch (error) {
    if ((error as { code?: string }).code === "P2002") {
      return res.status(409).json({ error: "That category already exists" });
    }
    throw error;
  }
});

router.delete("/:id", requireAdmin, async (req, res) => {
  const id = toId(req.params.id);
  if (!id) return res.status(400).json({ error: "Invalid id" });

  const deletedSkills = await prisma.$transaction(async (tx) => {
    const category = await tx.category.findUnique({ where: { id } });
    if (!category) return null;

    const result = await tx.skill.deleteMany({ where: { category: category.name } });
    await tx.category.delete({ where: { id } });
    return result.count;
  });
  if (deletedSkills === null) return res.status(404).json({ error: "Category not found" });

  res.json({ deletedSkills });
});

export default router;
