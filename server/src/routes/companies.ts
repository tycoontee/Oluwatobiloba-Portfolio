import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db";
import { requireAdmin } from "../middleware/auth";
import { firstError, isNotFound, isValidDate, toId } from "../utils";

const router = Router();
const companySchema = z.object({
  name: z.string().trim().min(1, "Company name is required").max(100),
  industryId: z.number().int().positive(),
  role: z.string().trim().max(100).nullable().optional(),
  location: z.string().trim().max(150).nullable().optional(),
  locationType: z.enum(["On-site", "Hybrid", "Remote"]).nullable().optional(),
  employmentType: z.enum(["Full-time", "Part-time", "Self-employed", "Freelance", "Contract", "Internship", "Apprenticeship", "Volunteer", "Seasonal"]).nullable().optional(),
  description: z.string().trim().max(600).nullable().optional(),
  websiteUrl: z.string().url("Website must be a full URL").nullable().optional(),
  logoUrl: z.string().max(300).nullable().optional(),
  startedAt: z.string().refine(isValidDate, "Invalid start date").nullable().optional(),
  endedAt: z.string().refine(isValidDate, "Invalid end date").nullable().optional(),
  isCurrent: z.boolean().default(false),
}).superRefine((company, context) => {
  if (company.isCurrent && company.endedAt) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["endedAt"], message: "Current work cannot have an end date" });
  }
  if (company.startedAt && company.endedAt && new Date(company.endedAt) < new Date(company.startedAt)) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["endedAt"], message: "End date must be after the start date" });
  }
});

const include = { industry: { select: { id: true, name: true } } };

async function listCompanies() {
  return prisma.company.findMany({
    orderBy: [{ isCurrent: "desc" }, { startedAt: "desc" }, { name: "asc" }],
    include,
  });
}

function companyData(data: z.infer<typeof companySchema>) {
  const { industryId, startedAt, endedAt, ...fields } = data;
  return {
    ...fields,
    startedAt: startedAt ? new Date(startedAt) : null,
    endedAt: endedAt ? new Date(endedAt) : null,
    industry: { connect: { id: industryId } },
  };
}

router.get("/", async (_req, res) => {
  res.json(await listCompanies());
});

router.get("/admin", requireAdmin, async (_req, res) => {
  res.json(await listCompanies());
});

router.post("/", requireAdmin, async (req, res) => {
  const parsed = companySchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: firstError(parsed.error) });

  try {
    const company = await prisma.company.create({ data: companyData(parsed.data), include });
    res.status(201).json(company);
  } catch (error) {
    if (isNotFound(error)) return res.status(400).json({ error: "Choose an existing industry" });
    throw error;
  }
});

router.put("/:id", requireAdmin, async (req, res) => {
  const id = toId(req.params.id);
  const parsed = companySchema.safeParse(req.body);
  if (!id) return res.status(400).json({ error: "Invalid id" });
  if (!parsed.success) return res.status(400).json({ error: firstError(parsed.error) });

  try {
    const company = await prisma.company.update({ where: { id }, data: companyData(parsed.data), include });
    res.json(company);
  } catch (error) {
    if (isNotFound(error)) return res.status(404).json({ error: "Company or industry not found" });
    throw error;
  }
});

router.delete("/:id", requireAdmin, async (req, res) => {
  const id = toId(req.params.id);
  if (!id) return res.status(400).json({ error: "Invalid id" });
  try {
    await prisma.company.delete({ where: { id } });
    res.status(204).end();
  } catch (error) {
    if (isNotFound(error)) return res.status(404).json({ error: "Company not found" });
    throw error;
  }
});

export default router;
