const fs = require('fs');
const path = require('path');
const prisma = require('../lib/prisma');

async function auditQuestions() {
    console.log('=== Comprehensive Question Bank Quality Audit ===\n');

    const totalQuestions = await prisma.examQuestion.count();
    const locales = await prisma.examQuestionLocale.findMany({
        where: { lang: 'en' },
        include: {
            question: {
                include: {
                    subject: true,
                    chapter: true,
                },
            },
        },
    });

    console.log(`Total Question Records: ${totalQuestions}`);
    console.log(`Total English Locales: ${locales.length}`);

    let truncatedStems = 0;
    let placeholderOptions = 0;
    let validFullQuestions = 0;
    let questionsWithImages = 0;
    let missingImageFiles = 0;

    const mediaDir = path.resolve(__dirname, '../../media/exam_images');
    const publicMediaDir = path.resolve(__dirname, '../../../frontend/public/media/exam_images');

    const chapterStats = {};

    for (const loc of locales) {
        const stem = (loc.stem || '').trim();
        const chName = loc.question?.chapter?.name || 'General';
        const subjName = loc.question?.subject?.name || 'General';
        const key = `${subjName} :: ${chName}`;

        if (!chapterStats[key]) {
            chapterStats[key] = { total: 0, proper: 0, placeholder: 0, truncated: 0 };
        }
        chapterStats[key].total++;

        const isTruncated = stem.endsWith('…') || stem.endsWith('...');
        if (isTruncated) {
            truncatedStems++;
            chapterStats[key].truncated++;
        }

        let opts = [];
        try {
            opts = JSON.parse(loc.options || '[]');
        } catch {
            opts = [];
        }

        const isPlaceholder = opts.some((o) => /^Option\s+[A-D]$/i.test(o.text?.trim() || ''));
        if (isPlaceholder || opts.length < 4) {
            placeholderOptions++;
            chapterStats[key].placeholder++;
        }

        if (!isTruncated && !isPlaceholder && opts.length >= 4) {
            validFullQuestions++;
            chapterStats[key].proper++;
        }

        // Check images in stem or options
        const imgMatches = stem.match(/\/media\/exam_images\/[a-zA-Z0-9._-]+\.webp/g) || [];
        for (const o of opts) {
            if (o.image) imgMatches.push(o.image);
        }

        if (imgMatches.length > 0) {
            questionsWithImages++;
            for (const imgUrl of imgMatches) {
                const base = path.basename(imgUrl);
                const p1 = path.join(mediaDir, base);
                const p2 = path.join(publicMediaDir, base);
                if (!fs.existsSync(p1) || !fs.existsSync(p2)) {
                    missingImageFiles++;
                    console.warn(`[Missing Media] ${base} in question ${loc.questionId}`);
                }
            }
        }
    }

    console.log('\n--- Overall Quality Summary ---');
    console.log(`✅ Fully Proper & Complete Questions: ${validFullQuestions}`);
    console.log(`⚠️ Placeholder Options (Option A/B/C/D): ${placeholderOptions}`);
    console.log(`⚠️ Truncated Stems (... / …): ${truncatedStems}`);
    console.log(`🖼️ Questions Referencing Images: ${questionsWithImages}`);
    console.log(`❌ Missing Media Files: ${missingImageFiles}`);

    console.log('\n--- Sample Chapter Breakdown (First 15 chapters) ---');
    const sortedChapters = Object.entries(chapterStats).slice(0, 15);
    for (const [ch, s] of sortedChapters) {
        console.log(`  ${ch.padEnd(45)}: Total ${s.total} | Proper: ${s.proper} | Placeholder: ${s.placeholder}`);
    }

    await prisma.$disconnect();
    return { totalQuestions, validFullQuestions, placeholderOptions, truncatedStems, missingImageFiles };
}

if (require.main === module) {
    auditQuestions().catch((err) => {
        console.error(err);
        process.exit(1);
    });
}

module.exports = { auditQuestions };
