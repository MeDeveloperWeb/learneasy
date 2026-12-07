import { PrismaClient } from "@prisma/client";
import "dotenv/config";
import { readFileSync } from "node:fs";
import path from "node:path";

// Seeds Semester III from sem3/seed-data.json.
//
//   npx tsx prisma/seed-sem3.ts           -> dry run, prints what would be created
//   npx tsx prisma/seed-sem3.ts --apply   -> writes to the database
//   npx tsx prisma/seed-sem3.ts --sync-dates [--apply]
//                                         -> only updates examDate of the
//                                            already-seeded Semester III papers
//
// Groups in the JSON are only for reviewing; they are flattened into the
// unit's topic list in order. A paper whose code already exists in
// Semester III is skipped, so re-running does not create duplicates.

type TopicGroup = { group: string; topics: string[] };

type SeedPaper = {
  title: string;
  code: string;
  credit: string;
  examDate: string | null;
  units: Record<string, TopicGroup[]>;
};

type SeedData = {
  semester: { number: number; title: string };
  papers: SeedPaper[];
};

const DATA_FILE = path.join(__dirname, "..", "sem3", "seed-data.json");
const apply = process.argv.includes("--apply");
const syncDates = process.argv.includes("--sync-dates");

// Re-seeding skips existing papers, so a changed exam schedule needs its own
// path: match Semester III papers by code and update only examDate.
async function syncExamDates(data: SeedData) {
  const prisma = new PrismaClient();
  try {
    const semester = await prisma.semester.findUnique({ where: { number: data.semester.number } });
    if (!semester) throw new Error(`Semester ${data.semester.number} not found; seed it first.`);

    console.log(apply ? "Syncing exam dates..." : "DRY RUN (pass --apply to write). Exam date changes:");
    for (const paper of data.papers) {
      const target = paper.examDate ? new Date(paper.examDate) : null;
      const current = await prisma.paper.findFirst({
        where: { code: paper.code, semesterId: semester.id },
        select: { id: true, examDate: true },
      });
      if (!current) {
        console.log(`  ${paper.code}: not in database, skipped`);
        continue;
      }

      const from = current.examDate?.toISOString().slice(0, 10) ?? "none";
      const to = target?.toISOString().slice(0, 10) ?? "none";
      if (from === to) {
        console.log(`  ${paper.code}: ${from} (unchanged)`);
        continue;
      }

      console.log(`  ${paper.code}: ${from} -> ${to}`);
      if (apply) {
        await prisma.paper.update({ where: { id: current.id }, data: { examDate: target } });
      }
    }
  } finally {
    await prisma.$disconnect();
  }
}

function loadData(): SeedData {
  const data: SeedData = JSON.parse(readFileSync(DATA_FILE, "utf8"));

  // Fail before touching the database if the JSON has obvious mistakes.
  const problems: string[] = [];
  for (const paper of data.papers) {
    if (!paper.title || !paper.code) problems.push(`Paper missing title/code: ${JSON.stringify(paper.title ?? paper.code)}`);
    if (paper.examDate && Number.isNaN(new Date(paper.examDate).getTime())) {
      problems.push(`${paper.code}: invalid examDate "${paper.examDate}"`);
    }

    const seen = new Set<string>();
    for (const [unitTitle, groups] of Object.entries(paper.units)) {
      const topics = groups.flatMap((g) => g.topics);
      if (topics.length === 0) problems.push(`${paper.code} ${unitTitle}: no topics`);
      for (const topic of topics) {
        const key = topic.trim().toLowerCase();
        if (!key) problems.push(`${paper.code} ${unitTitle}: empty topic title`);
        if (seen.has(key)) problems.push(`${paper.code} ${unitTitle}: duplicate topic "${topic}"`);
        seen.add(key);
      }
    }
  }

  if (problems.length > 0) {
    throw new Error(`Invalid ${DATA_FILE}:\n  - ${problems.join("\n  - ")}`);
  }
  return data;
}

async function main() {
  const data = loadData();
  if (syncDates) return syncExamDates(data);

  console.log(apply ? "Seeding Semester III..." : "DRY RUN (pass --apply to write). Semester III would get:");

  let totalTopics = 0;
  for (const paper of data.papers) {
    const unitSummary = Object.entries(paper.units)
      .map(([unit, groups]) => `${unit}: ${groups.flatMap((g) => g.topics).length}`)
      .join(", ");
    const count = Object.values(paper.units).flat().flatMap((g) => g.topics).length;
    totalTopics += count;
    console.log(`  ${paper.code} ${paper.title} — ${count} topics (${unitSummary})`);
  }
  console.log(`  Total: ${data.papers.length} papers, ${totalTopics} topics`);

  if (!apply) return;

  const prisma = new PrismaClient();
  try {
    const semester = await prisma.semester.upsert({
      where: { number: data.semester.number },
      update: {},
      create: { number: data.semester.number, title: data.semester.title },
    });

    for (const paper of data.papers) {
      const existing = await prisma.paper.findFirst({
        where: { code: paper.code, semesterId: semester.id },
        select: { id: true },
      });
      if (existing) {
        console.log(`Skipping ${paper.code} ${paper.title} (already seeded)`);
        continue;
      }

      // The paper page orders units by createdAt. One nested create can stamp
      // every unit with the same time, so give each unit its own, 1 ms apart.
      const base = Date.now();
      const unitTitles = [...Object.keys(paper.units), "Unit V: Community Topics"];
      const unitCreatedAt = (title: string) => new Date(base + unitTitles.indexOf(title));

      // One nested create per paper, so a paper is either fully seeded or not at all.
      await prisma.paper.create({
        data: {
          title: paper.title,
          code: paper.code,
          credit: paper.credit,
          examDate: paper.examDate ? new Date(paper.examDate) : null,
          semesterId: semester.id,
          units: {
            create: [
              ...Object.entries(paper.units).map(([unitTitle, groups]) => ({
                title: unitTitle,
                createdAt: unitCreatedAt(unitTitle),
                topics: {
                  create: groups
                    .flatMap((g) => g.topics)
                    .map((title, order) => ({ title: title.trim(), order })),
                },
              })),
              {
                title: "Unit V: Community Topics",
                isCustom: true,
                createdAt: unitCreatedAt("Unit V: Community Topics"),
              },
            ],
          },
        },
      });
      console.log(`Created ${paper.code} ${paper.title}`);
    }

    console.log("Seeding completed.");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
