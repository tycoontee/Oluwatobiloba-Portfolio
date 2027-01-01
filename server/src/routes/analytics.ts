import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db";
import { requireAdmin } from "../middleware/auth";

const router = Router();
const visitSchema = z.object({
  sessionKey: z.string().trim().min(8).max(120),
});

router.post("/visit", async (req, res) => {
  const parsed = visitSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid visit session" });

  await prisma.pageVisit.upsert({
    where: { sessionKey: parsed.data.sessionKey },
    update: { visitedAt: new Date() },
    create: parsed.data,
  });
  res.status(204).end();
});

router.get("/admin", requireAdmin, async (_req, res) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const [visitors, todayVisitors, pendingReviews] = await Promise.all([
    prisma.pageVisit.count(),
    prisma.pageVisit.count({ where: { visitedAt: { gte: today } } }),
    prisma.review.count({ where: { approved: false } }),
  ]);
  res.json({ visitors, todayVisitors, pendingReviews });
});

router.get("/visits", requireAdmin, async (_req, res) => {
  const visits = await prisma.pageVisit.findMany({
    orderBy: { visitedAt: "desc" },
    take: 100,
    select: { sessionKey: true, visitedAt: true },
  });
  res.json(visits.map(({ sessionKey, visitedAt }) => ({
    id: sessionKey.slice(0, 8),
    visitedAt,
  })));
});

export default router;
