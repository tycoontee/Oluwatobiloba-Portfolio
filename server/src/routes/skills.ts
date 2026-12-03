import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db";
import { requireAdmin } from "../middleware/auth";
import { firstError, isNotFound, isValidDate, toId } from "../utils";
import { publicSkillFilter } from "../visibility";

const router = Router();

const skillSchema = z.object({
  name: z.string().trim().min(1, "Skill name is required").max(60),
  category: z.string().trim().min(1, "Category is required").max(40),
  level: z.number().int().min(1).max(5),
  icon: z.string().trim().max(300).nullable().optional(),
  description: z.string().trim().max(600).nullable().optional(),
  learningStory: z.string().trim().max(1200).nullable().optional(),
  learnedAt: z.string().refine(isValidDate, "Invalid date").optional(),
  isLearning: z.boolean().default(false),
  milestones: z.array(z.object({
    title: z.string().trim().min(1, "Milestone title is required").max(100),
    detail: z.string().trim().max(600).nullable().optional(),
    achievedAt: z.string().refine(isValidDate, "Invalid milestone date"),
  })).max(20, "A skill can have at most 20 milestones").optional(),
});
const visibilitySchema = z.object({ isVisible: z.boolean() });

function stats(reviews: { rating: number }[]) {
  const n = reviews.length;
  return { reviewCount: n, avgRating: n ? Math.round((reviews.reduce((a, r) => a + r.rating, 0) / n) * 10) / 10 : null };
}

// Admin: all skills with review stats, including hidden skills
router.get("/admin", requireAdmin, async (_req, res) => {
  const skills = await prisma.skill.findMany({
    orderBy: { learnedAt: "desc" },
    include: { reviews: { where: { approved: true }, select: { rating: true } } },
  });
  res.json(skills.map(({ reviews, ...s }) => ({ ...s, ...stats(reviews) })));
});

// Public: visible skills with review stats
router.get("/", async (_req, res) => {
  const skills = await prisma.skill.findMany({
    where: await publicSkillFilter(),
    orderBy: { learnedAt: "desc" },
    include: { reviews: { where: { approved: true }, select: { rating: true } } },
  });
  res.json(skills.map(({ reviews, ...s }) => ({ ...s, ...stats(reviews) })));
});

// Admin: one skill, including hidden skills
router.get("/admin/:id", requireAdmin, async (req, res) => {
  const id = toId(req.params.id);
  if (!id) return res.status(400).json({ error: "Invalid id" });

  const skill = await prisma.skill.findUnique({
    where: { id },
    include: {
      reviews: {
        where: { approved: true },
        orderBy: { createdAt: "desc" },
        select: { id: true, name: true, rating: true, comment: true, createdAt: true },
      },
      projects: { include: { project: { select: { id: true, title: true } } } },
      milestones: { orderBy: { achievedAt: "asc" } },
    },
  });
  if (!skill) return res.status(404).json({ error: "Skill not found" });

  const { projects, ...rest } = skill;
  res.json({ ...rest, ...stats(skill.reviews), projects: projects.map((p) => p.project) });
});

// Public: one skill with approved reviews and the projects that use it
router.get("/:id", async (req, res) => {
  const id = toId(req.params.id);
  if (!id) return res.status(400).json({ error: "Invalid id" });

  const skill = await prisma.skill.findFirst({
    where: { id, ...await publicSkillFilter() },
    include: {
      reviews: {
        where: { approved: true },
        orderBy: { createdAt: "desc" },
        select: { id: true, name: true, rating: true, comment: true, createdAt: true },
      },
      projects: { include: { project: { select: { id: true, title: true } } } },
      milestones: { orderBy: { achievedAt: "asc" } },
    },
  });
  if (!skill) return res.status(404).json({ error: "Skill not found" });

  const { projects, ...rest } = skill;
  res.json({ ...rest, ...stats(skill.reviews), projects: projects.map((p) => p.project) });
});

router.post("/", requireAdmin, async (req, res) => {
  const parsed = skillSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: firstError(parsed.error) });
  const category = await prisma.category.findUnique({ where: { name: parsed.data.category }, select: { id: true } });
  if (!category) return res.status(400).json({ error: "Choose an existing category" });

  const { learnedAt, milestones, ...data } = parsed.data;
  const skill = await prisma.skill.create({
    data: {
      ...data,
      ...(learnedAt ? { learnedAt: new Date(learnedAt) } : {}),
      milestones: {
        create: (milestones ?? []).map(({ achievedAt, ...milestone }) => ({
          ...milestone,
          achievedAt: new Date(achievedAt),
        })),
      },
    },
  });
  res.status(201).json(skill);
});

router.put("/:id", requireAdmin, async (req, res) => {
  const id = toId(req.params.id);
  const parsed = skillSchema.safeParse(req.body);
  if (!id) return res.status(400).json({ error: "Invalid id" });
  if (!parsed.success) return res.status(400).json({ error: firstError(parsed.error) });
  const category = await prisma.category.findUnique({ where: { name: parsed.data.category }, select: { id: true } });
  if (!category) return res.status(400).json({ error: "Choose an existing category" });

  const { learnedAt, milestones, ...data } = parsed.data;
  try {
    const skill = await prisma.skill.update({
      where: { id },
      data: {
        ...data,
        ...(learnedAt ? { learnedAt: new Date(learnedAt) } : {}),
        ...(milestones
          ? {
              milestones: {
                deleteMany: {},
                create: milestones.map(({ achievedAt, ...milestone }) => ({
                  ...milestone,
                  achievedAt: new Date(achievedAt),
                })),
              },
            }
          : {}),
      },
    });
    res.json(skill);
  } catch (e) {
    if (isNotFound(e)) return res.status(404).json({ error: "Skill not found" });
    throw e;
  }
});

router.patch("/:id/visibility", requireAdmin, async (req, res) => {
  const id = toId(req.params.id);
  const parsed = visibilitySchema.safeParse(req.body);
  if (!id) return res.status(400).json({ error: "Invalid id" });
  if (!parsed.success) return res.status(400).json({ error: firstError(parsed.error) });

  try {
    const skill = await prisma.skill.update({ where: { id }, data: parsed.data });
    res.json({ id: skill.id, isVisible: skill.isVisible });
  } catch (error) {
    if (isNotFound(error)) return res.status(404).json({ error: "Skill not found" });
    throw error;
  }
});

router.delete("/:id", requireAdmin, async (req, res) => {
  const id = toId(req.params.id);
  if (!id) return res.status(400).json({ error: "Invalid id" });
  try {
    await prisma.skill.delete({ where: { id } });
    res.status(204).end();
  } catch (e) {
    if (isNotFound(e)) return res.status(404).json({ error: "Skill not found" });
    throw e;
  }
});

export default router;
