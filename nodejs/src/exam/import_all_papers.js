const fs = require('fs');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient({ datasources: { db: { url: 'postgresql://nitingaikwad@localhost:5432/learnproof_db' } } });

const papers = JSON.parse(fs.readFileSync(__dirname + '/all_papers_extracted.json', 'utf8'));

async function importAllPapers() {
  console.log('=== Starting Full Question Papers Import to Database ===');

  const boardId = 3; // MHT-CET PCM
  const subjects = await prisma.examSubject.findMany({
    where: { boardId }
  });

  const phySub = subjects.find(s => s.code === 'PHY');
  const chemSub = subjects.find(s => s.code === 'CHEM');
  const mathSub = subjects.find(s => s.code === 'MATH');

  if (!phySub || !chemSub || !mathSub) {
    throw new Error('Could not find PCM subjects in database for boardId 3');
  }

  // Pre-load all questions in memory for fast lookup
  console.log('Loading question lookup cache from database...');
  const allQuestions = await prisma.examQuestion.findMany({
    select: { id: true, sourceKey: true, subjectId: true }
  });

  const qMap = new Map();
  for (const q of allQuestions) {
    qMap.set(q.sourceKey, q);
  }
  console.log(`Loaded ${qMap.size} questions into cache.`);

  console.log(`Processing ${papers.length} official shift papers...`);

  let importedPapersCount = 0;
  let totalItemsCount = 0;

  for (let pIdx = 0; pIdx < papers.length; pIdx++) {
    const p = papers[pIdx];
    if (!p.qids || p.qids.length === 0) continue;

    // Clean title: "MHT CET 2026 · 11 April Shift 1"
    const titleParts = p.title.replace(/^MHT\s*CET\s*/i, '').trim();
    const cleanTitle = `MHT CET ${p.year} (${p.date_shift || titleParts})`;

    // Check if paper already exists
    let paper = await prisma.examPaper.findUnique({
      where: { boardId_title: { boardId, title: cleanTitle } }
    });

    if (!paper) {
      paper = await prisma.examPaper.create({
        data: {
          boardId,
          title: cleanTitle,
          kind: 'FULL_MOCK',
          status: 'PUBLISHED',
          durationSeconds: 10800, // 3 hours
          sectionLock: 'NONE',
          practiceNote: `Official MHT-CET ${p.year} Shift Question Paper · 150 Questions · 200 Marks`,
          publishedAt: new Date()
        }
      });
    }

    // Ensure 3 sections exist for this paper
    let existingSections = await prisma.examSection.findMany({
      where: { paperId: paper.id }
    });

    let sPhy = existingSections.find(s => s.subjectId === phySub.id || s.name === 'Physics');
    let sChem = existingSections.find(s => s.subjectId === chemSub.id || s.name === 'Chemistry');
    let sMath = existingSections.find(s => s.subjectId === mathSub.id || s.name === 'Mathematics');

    if (!sPhy) {
      sPhy = await prisma.examSection.create({
        data: {
          paperId: paper.id,
          name: 'Physics',
          subjectId: phySub.id,
          sortOrder: 0,
          marksPerCorrect: 1.0,
          negativePerWrong: 0,
          groupKey: 'GROUP_1',
          groupOrder: 0,
          groupDurationSeconds: 5400
        }
      });
    }

    if (!sChem) {
      sChem = await prisma.examSection.create({
        data: {
          paperId: paper.id,
          name: 'Chemistry',
          subjectId: chemSub.id,
          sortOrder: 1,
          marksPerCorrect: 1.0,
          negativePerWrong: 0,
          groupKey: 'GROUP_1',
          groupOrder: 0,
          groupDurationSeconds: 5400
        }
      });
    }

    if (!sMath) {
      sMath = await prisma.examSection.create({
        data: {
          paperId: paper.id,
          name: 'Mathematics',
          subjectId: mathSub.id,
          sortOrder: 2,
          marksPerCorrect: 2.0,
          negativePerWrong: 0,
          groupKey: 'GROUP_2',
          groupOrder: 1,
          groupDurationSeconds: 5400
        }
      });
    }

    // Check existing paper items
    const existingItems = await prisma.examPaperItem.findMany({
      where: { paperId: paper.id },
      select: { questionId: true }
    });
    const linkedQIds = new Set(existingItems.map(i => i.questionId));

    const newItems = [];
    let sort = existingItems.length + 1;

    for (const qid of p.qids) {
      const q = qMap.get('cet-' + qid);
      if (!q || linkedQIds.has(q.id)) continue;

      let secId = sPhy.id;
      if (q.subjectId === chemSub.id) secId = sChem.id;
      else if (q.subjectId === mathSub.id) secId = sMath.id;

      newItems.push({
        paperId: paper.id,
        sectionId: secId,
        questionId: q.id,
        sortOrder: sort++
      });
      linkedQIds.add(q.id);
    }

    if (newItems.length > 0) {
      await prisma.examPaperItem.createMany({
        data: newItems,
        skipDuplicates: true
      });
      totalItemsCount += newItems.length;
    }

    importedPapersCount++;
    if ((pIdx + 1) % 10 === 0 || pIdx + 1 === papers.length) {
      console.log(`[${pIdx + 1}/${papers.length}] Imported ${cleanTitle} (${linkedQIds.size} total questions linked)`);
    }
  }

  console.log(`\n=== All Question Papers Successfully Imported! ===`);
  console.log(`Total Published Question Papers: ${importedPapersCount}`);
  console.log(`Total Questions Linked to Papers: ${totalItemsCount}`);
}

importAllPapers()
  .catch(err => {
    console.error('Error importing papers:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
