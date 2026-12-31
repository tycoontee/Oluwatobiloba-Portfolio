import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db";
import { requireAdmin } from "../middleware/auth";
import { firstError, isNotFound, toId } from "../utils";
import { publicSkillFilter } from "../visibility";

const router = Router();

const projectSchema = z.object({
  title: z.string().trim().min(1, "Project title is required").max(100),
  description: z.string().trim().min(1, "Description is required").max(2000),
  imageUrl: z.string().max(300).nullable().optional(),
  media: z.array(z.object({
    url: z.string().max(300),
    type: z.enum(["image", "video"]),
    position: z.number().int().min(0).optional(),
  })).max(11, "A project can have at most 10 images and 1 video").refine(
    (media) => media.filter((item) => item.type === "image").length <= 10 &&
      media.filter((item) => item.type === "video").length <= 1,
    "A project can have at most 10 images and 1 video",
  ).optional(),
  liveUrl: z.string().url("Live link must be a full URL").nullable().optional(),
  repoUrl: z.string().url("Repository link must be a full URL").nullable().optional(),
  skillIds: z.array(z.number().int()).default([]),
});

const include = {
  skills: { include: { skill: { select: { id: true, name: true, icon: true } } } },
  media: { orderBy: [{ position: "asc" as const }, { createdAt: "asc" as const }] },
};
const publicInclude = async () => ({
  skills: {
    where: { skill: await publicSkillFilter() },
    include: { skill: { select: { id: true, name: true, icon: true } } },
  },
  media: { orderBy: [{ position: "asc" as const }, { createdAt: "asc" as const }] },
});

const flatten = <T extends { skills: { skill: unknown }[] }>(p: T) => ({ ...p, skills: p.skills.map((s) => s.skill) });

router.get("/admin", requireAdmin, async (_req, res) => {
  const projects = await prisma.project.findMany({ orderBy: { createdAt: "desc" }, include });
  res.json(projects.map(flatten));
});

router.get("/", async (_req, res) => {
  const projectInclude = await publicInclude();
  const projects = await prisma.project.findMany({ orderBy: { createdAt: "desc" }, include: projectInclude });
  res.json(projects.map(flatten));
});

// Public: one project with visible skills and approved reviews
router.get("/:id", async (req, res) => {
  const id = toId(req.params.id);
  if (!id) return res.status(400).json({ error: "Invalid id" });

  const project = await prisma.project.findUnique({
    where: { id },
    include: {
      ...await publicInclude(),
      reviews: {
        where: { approved: true },
        orderBy: { createdAt: "desc" },
        select: { id: true, name: true, rating: true, comment: true, createdAt: true },
      },
    },
  });
  if (!project) return res.status(404).json({ error: "Project not found" });
  res.json(flatten(project));
});

router.post("/", requireAdmin, async (req, res) => {
  const parsed = projectSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: firstError(parsed.error) });

  const { skillIds, media = [], ...data } = parsed.data;
  const project = await prisma.project.create({
    data: { ...data, skills: { create: skillIds.map((skillId) => ({ skillId })) }, media: { create: media.map((item, position) => ({ ...item, position: item.position ?? position })) } },
    include,
  });
  res.status(201).json(flatten(project));
});

router.put("/:id", requireAdmin, async (req, res) => {
  const id = toId(req.params.id);
  const parsed = projectSchema.safeParse(req.body);
  if (!id) return res.status(400).json({ error: "Invalid id" });
  if (!parsed.success) return res.status(400).json({ error: firstError(parsed.error) });

  const { skillIds, media = [], ...data } = parsed.data;
  try {
    const [, , project] = await prisma.$transaction([
      prisma.projectSkill.deleteMany({ where: { projectId: id } }),
      prisma.projectMedia.deleteMany({ where: { projectId: id } }),
      prisma.project.update({
        where: { id },
        data: { ...data, skills: { create: skillIds.map((skillId) => ({ skillId })) }, media: { create: media.map((item, position) => ({ ...item, position: item.position ?? position })) } },
        include,
      }),
    ]);
    res.json(flatten(project));
  } catch (e) {
    if (isNotFound(e)) return res.status(404).json({ error: "Project not found" });
    throw e;
  }
});

router.delete("/:id", requireAdmin, async (req, res) => {
  const id = toId(req.params.id);
  if (!id) return res.status(400).json({ error: "Invalid id" });
  try {
    await prisma.project.delete({ where: { id } });
    res.status(204).end();
  } catch (e) {
    if (isNotFound(e)) return res.status(404).json({ error: "Project not found" });
    throw e;
  }
});

export default router;
