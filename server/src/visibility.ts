import { prisma } from "./db";

export async function publicSkillFilter() {
  const categories = await prisma.category.findMany({ where: { isVisible: true }, select: { name: true } });
  return {
    isVisible: true,
    category: { in: categories.map((category) => category.name) },
  };
}
