import { prisma } from "../src/index.ts";

const milestones = [
  {
    title: "Morning pages",
    summary: "Write three pages before opening messages.",
    category: "Focus",
    sortOrder: 1,
    status: "DONE" as const,
    completedAt: new Date("2026-12-28T08:10:00.000Z"),
  },
  {
    title: "Deep work block",
    summary: "Ninety minutes on the Pelican brief, notifications off.",
    category: "Craft",
    sortOrder: 2,
  },
  {
    title: "Walk the long way",
    summary: "Twenty minutes outside with no headphones.",
    category: "Body",
    sortOrder: 3,
  },
  {
    title: "Close the loop",
    summary: "Reply to the two threads that unblock tomorrow.",
    category: "People",
    sortOrder: 4,
  },
  {
    title: "Evening review",
    summary: "Mark what moved and set tomorrow's spotlight.",
    category: "Reflect",
    sortOrder: 5,
  },
];

async function main() {
  const existing = await prisma.milestone.count();
  if (existing === 0) {
    await prisma.milestone.createMany({ data: milestones });
  }

  const streak = await prisma.dailyStreak.findFirst();
  if (!streak) {
    await prisma.dailyStreak.create({
      data: {
        currentStreak: 4,
        longestStreak: 11,
        lastActiveOn: new Date("2026-12-27"),
      },
    });
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error: unknown) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
