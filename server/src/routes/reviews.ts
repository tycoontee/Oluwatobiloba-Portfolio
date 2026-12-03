import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { prisma } from "../db";
import { requireAdmin } from "../middleware/auth";
import { firstError, isNotFound, toId } from "../utils";
import { publicSkillFilter } from "../visibility";

const router = Router();
const submitLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 10, message: { error: "Too many reviews from this connection. Try again later" } });

const reviewSchema = z
  .object({
    skillId: z.number().int().optional(),
    projectId: z.number().int().optional(),
    name: z.string().trim().min(1, "Enter your name").max(60),
    rating: z.number().int().min(1, "Choose a star rating").max(5),
    comment: z.string().trim().min(5, "Write at least a few words").max(800),
  })
  .refine((d) => d.skillId || d.projectId, "Choose a skill or project to review");

// Public: submit a review. It stays hidden until you approve it.
router.post("/", submitLimiter, async (req, res) => {
  // Honeypot: real visitors never fill this hidden field, bots usually do.
  if (req.body?.website) return res.status(201).json({ ok: true });

  const parsed = reviewSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: firstError(parsed.error) });

  const { skillId, projectId } = parsed.data;
  if (skillId && !(await prisma.skill.findFirst({ where: { id: skillId, ...await publicSkillFilter() } }))) {
    return res.status(404).json({ error: "Skill not found" });
  }
  if (projectId && !(await prisma.project.findUnique({ where: { id: projectId } }))) return res.status(404).json({ error: "Project not found" });

  await prisma.review.create({ data: parsed.data });
  res.status(201).json({ ok: true });
});

// Admin: every review, newest first
router.get("/admin", requireAdmin, async (_req, res) => {
  const reviews = await prisma.review.findMany({
    orderBy: { createdAt: "desc" },
    include: { skill: { select: { name: true } }, project: { select: { title: true } } },
  });
  res.json(reviews);
});

router.patch("/:id/approve", requireAdmin, async (req, res) => {
  const id = toId(req.params.id);
  if (!id) return res.status(400).json({ error: "Invalid id" });
  try {
    res.json(await prisma.review.update({ where: { id }, data: { approved: true } }));
  } catch (e) {
    if (isNotFound(e)) return res.status(404).json({ error: "Review not found" });
    throw e;
  }
});

router.delete("/:id", requireAdmin, async (req, res) => {
  const id = toId(req.params.id);
  if (!id) return res.status(400).json({ error: "Invalid id" });
  try {
    await prisma.review.delete({ where: { id } });
    res.status(204).end();
  } catch (e) {
    if (isNotFound(e)) return res.status(404).json({ error: "Review not found" });
    throw e;
  }
});

export default router;
