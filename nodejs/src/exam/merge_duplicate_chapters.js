const fs = require('fs');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient({ datasources: { db: { url: 'postgresql://nitingaikwad@localhost:5432/learnproof_db' } } });

const catalog = JSON.parse(fs.readFileSync(__dirname + '/catalog_chapters.json', 'utf8'));

function norm(s) {
  return (s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

async function mergeDuplicateChapters() {
  console.log('=== Starting Full Chapter Deduplication and Main Site Sync ===');

  const boards = [3, 4]; // MHT-CET PCM (3) and MHT-CET PCB (4)

  for (const boardId of boards) {
    console.log(`\n=============================================`);
    console.log(`Processing Board ID ${boardId}...`);
    console.log(`=============================================`);

    const subjects = await prisma.examSubject.findMany({
      where: { boardId },
      include: {
        chapters: {
          include: { _count: { select: { questions: true } } },
          orderBy: { id: 'asc' }
        }
      }
    });

    for (const sub of subjects) {
      const subCode = sub.code.toLowerCase();
      let catSub = '';
      if (subCode === 'phy') catSub = 'physics';
      else if (subCode === 'chem') catSub = 'chemistry';
      else if (subCode === 'math') catSub = 'mathematics';
      else continue;

      const catChapters = catalog.filter(c => c.subject === catSub);
      console.log(`\n--- Subject: ${sub.name} (DB: ${sub.chapters.length} chapters, Catalog: ${catChapters.length} chapters) ---`);

      for (const catCh of catChapters) {
        const catNorm = norm(catCh.name);
        const catSlugNorm = norm(catCh.slug);

        // Find all matching chapters in DB
        const matches = sub.chapters.filter(ch => {
          const chNorm = norm(ch.name);
          return chNorm === catNorm || chNorm === catSlugNorm;
        });

        if (matches.length === 0) {
          // If chapter doesn't exist, create it
          console.log(`[CREATING MISSING CHAPTER] "${catCh.name}"`);
          await prisma.examChapter.create({
            data: {
              subjectId: sub.id,
              name: catCh.name,
              sortOrder: 0
            }
          });
          continue;
        }

        // Choose primary chapter: the one with the most questions, or first if equal
        matches.sort((a, b) => b._count.questions - a._count.questions);
        const primary = matches[0];
        const duplicates = matches.slice(1);

        if (duplicates.length > 0) {
          console.log(`[MERGING DUPLICATES] "${catCh.name}": Keeping #${primary.id} (was "${primary.name}", ${primary._count.questions} questions)`);
          for (const dup of duplicates) {
            console.log(`  -> Merging #${dup.id} ("${dup.name}", ${dup._count.questions} questions) into #${primary.id}`);
            
            // Move all questions from duplicate to primary
            if (dup._count.questions > 0) {
              const res = await prisma.examQuestion.updateMany({
                where: { chapterId: dup.id },
                data: { chapterId: primary.id }
              });
              console.log(`     Updated ${res.count} questions.`);
            }

            // Delete the duplicate chapter
            await prisma.examChapter.delete({
              where: { id: dup.id }
            });
            console.log(`     Deleted duplicate chapter #${dup.id}.`);
          }
        }

        // Standardize primary chapter name to canonical catalog name
        if (primary.name !== catCh.name) {
          await prisma.examChapter.update({
            where: { id: primary.id },
            data: { name: catCh.name }
          });
        }
      }

      // Handle any lingering orphan/legacy chapters in this subject
      const refreshedChapters = await prisma.examChapter.findMany({
        where: { subjectId: sub.id },
        include: { _count: { select: { questions: true } } }
      });

      for (const ch of refreshedChapters) {
        const chNorm = norm(ch.name);
        const matchedCat = catChapters.find(c => norm(c.name) === chNorm || norm(c.slug) === chNorm);
        if (!matchedCat) {
          console.log(`[ORPHAN/LEGACY CHAPTER DETECTED] #${ch.id} "${ch.name}" (${ch._count.questions} questions)`);
          // Try to map to the best chapter
          let targetCatName = null;
          if (chNorm.includes('somebasicconcept')) targetCatName = 'Some Basic Concepts Of Chemistry';
          else if (chNorm.includes('trigonometry')) targetCatName = 'Trigonometric Ratios Identities';
          else if (chNorm.includes('quadraticequation')) targetCatName = 'Quadratic Equation';

          if (targetCatName) {
            const targetCh = refreshedChapters.find(c => c.name === targetCatName);
            if (targetCh) {
              console.log(`  -> Merging orphan #${ch.id} into #${targetCh.id} ("${targetCatName}")`);
              await prisma.examQuestion.updateMany({
                where: { chapterId: ch.id },
                data: { chapterId: targetCh.id }
              });
              await prisma.examChapter.delete({ where: { id: ch.id } });
            }
          }
        }
      }
    }
  }

  // Alphabetical sortOrder assignment
  console.log('\nAssigning clean sort orders...');
  const allSubjs = await prisma.examSubject.findMany({
    where: { boardId: { in: [3, 4] } },
    include: { chapters: { orderBy: { name: 'asc' } } }
  });

  for (const s of allSubjs) {
    let order = 10;
    for (const ch of s.chapters) {
      await prisma.examChapter.update({
        where: { id: ch.id },
        data: { sortOrder: order }
      });
      order += 10;
    }
  }

  console.log('\n=== Chapter Deduplication and Consolidation Finished! ===');
}

mergeDuplicateChapters()
  .catch(err => {
    console.error('Error during merge:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
