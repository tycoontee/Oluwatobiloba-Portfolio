import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000);

async function syncCategories() {
  const skills = await prisma.skill.findMany({ select: { category: true }, distinct: ["category"] });
  await Promise.all(
    skills.map(({ category }) =>
      prisma.category.upsert({
        where: { name: category },
        update: {},
        create: { name: category },
      }),
    ),
  );
}

async function main() {
  await syncCategories();
  if ((await prisma.skill.count()) > 0) {
    console.log("Database already has skills, skipping seed.");
    return;
  }

  const skills = [
    { name: "React", category: "Frontend", level: 5, icon: "⚛", learnedAt: daysAgo(500), description: "Component-based UIs, hooks, routing and state." },
    { name: "TypeScript", category: "Frontend", level: 4, icon: "TS", learnedAt: daysAgo(420), description: "Typed JavaScript for safer front and back ends." },
    { name: "Vite", category: "Frontend", level: 4, icon: "⚡", learnedAt: daysAgo(400), description: "Fast dev server and build tool." },
    { name: "CSS", category: "Frontend", level: 4, icon: "◐", learnedAt: daysAgo(600), description: "Responsive layouts, grid, flexbox, custom properties." },
    { name: "Node.js", category: "Backend", level: 4, icon: "⬢", learnedAt: daysAgo(380), description: "Server-side JavaScript and REST APIs." },
    { name: "Express", category: "Backend", level: 4, icon: "Ex", learnedAt: daysAgo(370), description: "Routing, middleware, authentication." },
    { name: "Socket.IO", category: "CRM", level: 3, icon: "↔", learnedAt: daysAgo(200), description: "Live events between server and clients." },
    { name: "LiveKit", category: "Real-time", level: 3, icon: "▶", learnedAt: daysAgo(180), description: "Video and audio rooms for classes and meetings." },
    { name: "PostgreSQL", category: "Database", level: 3, icon: "🐘", learnedAt: daysAgo(300), description: "Relational data, joins, migrations." },
    { name: "Prisma", category: "Database", level: 3, icon: "◭", learnedAt: daysAgo(90), description: "Type-safe database access." },
    { name: "Python", category: "Media & Data", level: 3, icon: "Py", learnedAt: daysAgo(250), description: "Scripting and image processing with OpenCV and Pillow." },
    { name: "Git", category: "Tooling", level: 4, icon: "⎇", learnedAt: daysAgo(450), description: "Branching, pull requests, collaboration." },
    { name: "Docker", category: "Tooling", level: 2, icon: "🐳", learnedAt: daysAgo(5), isLearning: true, description: "Containers for repeatable deployments." },
  ];

  await prisma.skill.createMany({ data: skills });
  await syncCategories();

  const byName = Object.fromEntries((await prisma.skill.findMany()).map((s) => [s.name, s.id]));

  await prisma.project.create({
    data: {
      title: "Sample project: video classroom",
      description: "Replace this with your own project. Describe what it does, who it is for, and what you built.",
      repoUrl: "https://github.com/your-username/your-repo",
      skills: {
        create: ["React", "TypeScript", "Node.js", "Socket.IO", "LiveKit", "PostgreSQL"].map((n) => ({ skillId: byName[n] })),
      },
    },
  });

  await prisma.review.create({
    data: {
      skillId: byName["React"],
      name: "Sample visitor",
      rating: 5,
      comment: "Clean component structure and easy to follow. This is a sample review, delete it from the admin page.",
      approved: true,
    },
  });

  console.log("Seeded sample skills, project and review.");
}

main().finally(() => prisma.$disconnect());
