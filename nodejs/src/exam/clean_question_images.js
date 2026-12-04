const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient({ datasources: { db: { url: 'postgresql://nitingaikwad@localhost:5432/learnproof_db' } } });

const DIAGRAM_KEYWORDS = /(?:\[diagram\]|figure|fig\.|shown in|in the figure|as shown|in the circuit|circuit shown|given circuit|graph|curve|chart|table|reaction|compound|structure|represented by|p-v diagram|v-t graph|arrangement|network)/i;

async function cleanQuestionImages() {
  console.log('=== Starting Database-Wide Diagram Image Cleanup ===');
  
  const locales = await prisma.examQuestionLocale.findMany({
    where: {
      OR: [
        { stem: { contains: '![Diagram]' } },
        { stem: { contains: '[diagram]' } }
      ]
    },
    select: {
      id: true,
      questionId: true,
      stem: true,
      question: { select: { sourceKey: true } }
    }
  });

  console.log(`Found ${locales.length} question locales to inspect.`);

  let strippedCount = 0;
  let deduplicatedCount = 0;
  let cleanedSingleCount = 0;
  let unchangedCount = 0;

  const BATCH_SIZE = 100;
  let batch = [];

  for (const loc of locales) {
    const rawImgs = [...loc.stem.matchAll(/!\[Diagram\]\(([^)]+)\)/g)].map(m => m[1]);
    let cleanText = loc.stem.replace(/!\[Diagram\]\([^)]+\)/g, '').trim();
    const hasKw = DIAGRAM_KEYWORDS.test(cleanText);

    let newStem = '';

    if (!hasKw) {
      // Pure text question that erroneously picked up footer image(s)
      cleanText = cleanText.replace(/\s*\[diagram\]\s*/gi, ' ').trim();
      newStem = cleanText;
      if (rawImgs.length > 0) strippedCount++;
    } else {
      // Legitimate diagram question
      const primaryImg = rawImgs.length > 0 ? rawImgs[0] : null;

      if (/\[diagram\]/i.test(cleanText)) {
        if (primaryImg) {
          newStem = cleanText.replace(/\[diagram\]/i, `\n\n![Diagram](${primaryImg})\n\n`);
        } else {
          newStem = cleanText.replace(/\s*\[diagram\]\s*/gi, ' ').trim();
        }
      } else {
        if (primaryImg) {
          newStem = `${cleanText}\n\n![Diagram](${primaryImg})\n\n`;
        } else {
          newStem = cleanText;
        }
      }

      if (rawImgs.length > 1) {
        deduplicatedCount++;
      } else if (rawImgs.length === 1) {
        cleanedSingleCount++;
      }
    }

    // Normalize whitespace & multiple empty lines
    newStem = newStem.replace(/\n{3,}/g, '\n\n').trim();

    if (newStem !== loc.stem) {
      batch.push(
        prisma.examQuestionLocale.update({
          where: { id: loc.id },
          data: { stem: newStem }
        })
      );
    } else {
      unchangedCount++;
    }

    if (batch.length >= BATCH_SIZE) {
      await prisma.$transaction(batch);
      process.stdout.write('.');
      batch = [];
    }
  }

  if (batch.length > 0) {
    await prisma.$transaction(batch);
    process.stdout.write('.\n');
  }

  console.log('\n=== Cleanup Summary ===');
  console.log(`- Questions with irrelevant footer images completely stripped: ${strippedCount}`);
  console.log(`- Questions with multiple diagrams deduplicated to ONLY valid diagram: ${deduplicatedCount}`);
  console.log(`- Questions with 1 valid diagram cleaned & embedded: ${cleanedSingleCount}`);
  console.log(`- Questions unchanged: ${unchangedCount}`);
  console.log('=== Database cleanup complete! ===');
}

cleanQuestionImages()
  .catch(err => {
    console.error('Error during cleanup:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
