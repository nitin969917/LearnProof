const fs = require('fs');
const path = require('path');
const prisma = require('../lib/prisma');

async function applyEnriched(jsonPath) {
    if (!fs.existsSync(jsonPath)) {
        console.error(`File not found: ${jsonPath}`);
        return;
    }

    const data = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
    console.log(`Applying ${data.length} enriched questions from ${path.basename(jsonPath)}...`);

    let updatedCount = 0;
    for (const q of data) {
        const sourceKey = `cet-${q.qid}`;
        const question = await prisma.examQuestion.findFirst({
            where: { sourceKey },
            include: { locales: true },
        });

        if (!question) continue;

        // Update correct option key if available
        if (q.correct && ['A', 'B', 'C', 'D'].includes(q.correct)) {
            await prisma.examQuestion.update({
                where: { id: question.id },
                data: { correctOptionKey: q.correct },
            });
        }

        // Update English locale
        const locale = question.locales.find((l) => l.lang === 'en');
        if (locale) {
            await prisma.examQuestionLocale.update({
                where: { id: locale.id },
                data: {
                    stem: q.stem,
                    options: JSON.stringify(q.options),
                },
            });
        } else {
            await prisma.examQuestionLocale.create({
                data: {
                    questionId: question.id,
                    lang: 'en',
                    stem: q.stem,
                    options: JSON.stringify(q.options),
                },
            });
        }
        updatedCount++;
    }

    console.log(`Successfully updated ${updatedCount} questions in PostgreSQL database.`);
}

async function main() {
    const file = process.argv[2] || path.resolve(__dirname, 'enriched_gravitation.json');
    await applyEnriched(file);
    await prisma.$disconnect();
}

if (require.main === module) {
    main().catch((err) => {
        console.error(err);
        process.exit(1);
    });
}

module.exports = { applyEnriched };
