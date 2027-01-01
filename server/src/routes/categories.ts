import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db";
import { requireAdmin } from "../middleware/auth";
import { firstError, isNotFound, toId } from "../utils";

const router = Router();
const categorySchema = z.object({
  name: z.string().trim().min(1, "Category name is required").max(40),
});
const visibilitySchema = z.object({ isVisible: z.boolean() });

async function listCategories(includeHidden: boolean) {
  const [categories, skills] = await Promise.all([
    prisma.category.findMany({ where: includeHidden ? {} : { isVisible: true }, orderBy: { name: "asc" } }),
    prisma.skill.groupBy({
      by: ["category"],
      where: includeHidden ? {} : { isVisible: true },
      _count: { _all: true },
    }),
  ]);
  const counts = new Map(skills.map(({ category, _count }) => [category, _count._all]));
  return categories.map(({ id, name, isVisible }) => ({ id, name, isVisible, skillCount: counts.get(name) ?? 0 }));
}

router.get("/", async (_req, res) => {
  res.json(await listCategories(false));
});

router.get("/admin", requireAdmin, async (_req, res) => {
  res.json(await listCategories(true));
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

router.put("/:id", requireAdmin, async (req, res) => {
  const id = toId(req.params.id);
  const parsed = categorySchema.safeParse(req.body);
  if (!id) return res.status(400).json({ error: "Invalid id" });
  if (!parsed.success) return res.status(400).json({ error: firstError(parsed.error) });

  try {
    const category = await prisma.category.findUnique({ where: { id } });
    if (!category) return res.status(404).json({ error: "Category not found" });
    const updated = await prisma.$transaction(async (tx) => {
      const nameChanged = category.name !== parsed.data.name;
      if (nameChanged) {
        const existing = await tx.category.findUnique({ where: { name: parsed.data.name } });
        if (existing) throw Object.assign(new Error("That category already exists"), { code: "P2002" });
      }
      await tx.skill.updateMany({
        where: { category: category.name },
        data: { category: parsed.data.name },
      });
      return tx.category.update({ where: { id }, data: parsed.data });
    });
    res.json({ ...updated, skillCount: await prisma.skill.count({ where: { category: updated.name } }) });
  } catch (error) {
    if (isNotFound(error)) return res.status(404).json({ error: "Category not found" });
    if ((error as { code?: string }).code === "P2002") return res.status(409).json({ error: "That category already exists" });
    throw error;
  }
});

router.patch("/:id/visibility", requireAdmin, async (req, res) => {
  const id = toId(req.params.id);
  const parsed = visibilitySchema.safeParse(req.body);
  if (!id) return res.status(400).json({ error: "Invalid id" });
  if (!parsed.success) return res.status(400).json({ error: firstError(parsed.error) });

  try {
    const category = await prisma.category.update({ where: { id }, data: parsed.data });
    res.json({ id: category.id, isVisible: category.isVisible });
  } catch (error) {
    if (isNotFound(error)) return res.status(404).json({ error: "Category not found" });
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
