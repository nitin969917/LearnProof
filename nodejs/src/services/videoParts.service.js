const prisma = require('../lib/prisma');
const youtube = require('../lib/youtube');
const cacheService = require('./cache.service');
const goalService = require('./goal.service');
const { fetchTranscript } = require('./transcript.service');
const { generateGeminiContent, cleanAIJSON, repairAIJSONString, MODELS } = require('./ai.service');

/**
 * Parse a YouTube timestamp string ("MM:SS" or "HH:MM:SS") to integer seconds.
 */
const parseTimestampToSeconds = (ts) => {
    if (!ts || typeof ts !== 'string') return null;
    const parts = ts.trim().split(':').map((n) => parseInt(n, 10));
    if (parts.some((n) => Number.isNaN(n) || n < 0)) return null;
    if (parts.length === 2) {
        return parts[0] * 60 + parts[1];
    }
    if (parts.length === 3) {
        return parts[0] * 3600 + parts[1] * 60 + parts[2];
    }
    return null;
};

/**
 * Format integer seconds into human-readable HH:MM:SS or MM:SS.
 */
const formatSeconds = (totalSec) => {
    const s = Math.max(0, Math.floor(Number(totalSec) || 0));
    const hrs = Math.floor(s / 3600);
    const mins = Math.floor((s % 3600) / 60);
    const secs = s % 60;
    const pad = (n) => String(n).padStart(2, '0');
    if (hrs > 0) return `${hrs}:${pad(mins)}:${pad(secs)}`;
    return `${pad(mins)}:${pad(secs)}`;
};

/**
 * Extract creator-provided chapter timestamps from a YouTube video description.
 */
const parseDescriptionChapters = (description, totalDuration) => {
    if (!description || typeof description !== 'string') return [];
    const lines = description.split(/\r?\n/);
    const timeRegex = /(?:^|[\s([•\-–—|])(\d{1,3}:\d{2}(?::\d{2})?)(?:[\s)\].:\-–—|]|$)/;
    const entries = [];

    for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line) continue;
        const match = line.match(timeRegex);
        if (!match) continue;

        const seconds = parseTimestampToSeconds(match[1]);
        if (seconds === null) continue;
        if (totalDuration > 0 && seconds >= totalDuration) continue;

        let title = line
            .replace(match[1], '')
            .replace(/^[\s\-–—|:•()[\].]+/, '')
            .replace(/[\s\-–—|:•()[\]]+$/, '')
            .trim();
        if (!title) {
            title = `Chapter ${entries.length + 1}`;
        }
        entries.push({ startSeconds: seconds, title: title.slice(0, 120) });
    }

    if (entries.length < 2) return [];

    // Sort & deduplicate identical start timestamps
    entries.sort((a, b) => a.startSeconds - b.startSeconds);
    const deduped = [];
    for (const entry of entries) {
        if (deduped.length === 0 || entry.startSeconds > deduped[deduped.length - 1].startSeconds) {
            deduped.push(entry);
        }
    }

    if (deduped.length < 2) return [];

    // Ensure 0s is covered if first chapter starts later
    if (deduped[0].startSeconds >= 15) {
        deduped.unshift({ startSeconds: 0, title: 'Introduction' });
    } else {
        deduped[0].startSeconds = 0;
    }

    const effectiveEnd = totalDuration > deduped[deduped.length - 1].startSeconds
        ? totalDuration
        : deduped[deduped.length - 1].startSeconds + 300;

    return deduped.map((item, idx) => {
        const nextStart = idx < deduped.length - 1 ? deduped[idx + 1].startSeconds : effectiveEnd;
        return {
            partIndex: idx + 1,
            title: item.title,
            startSeconds: item.startSeconds,
            endSeconds: Math.max(item.startSeconds + 1, nextStart),
            source: 'chapters'
        };
    });
};

/**
 * Split a video into fixed-duration chunks (e.g., 30 min, 60 min).
 */
const buildEqualDurationParts = (totalDuration, chunkMinutes) => {
    const duration = Math.max(60, Math.floor(Number(totalDuration) || 0));
    const chunkSeconds = Math.max(60, Math.min(duration, Math.round(Number(chunkMinutes || 60) * 60)));

    const raw = [];
    let cursor = 0;
    while (cursor < duration) {
        const end = Math.min(duration, cursor + chunkSeconds);
        raw.push({ startSeconds: cursor, endSeconds: end });
        cursor = end;
    }

    // Merge tiny remainder (< 20% of chunk and < 5 minutes) into the previous part
    if (raw.length >= 2) {
        const last = raw[raw.length - 1];
        const remainder = last.endSeconds - last.startSeconds;
        if (remainder < Math.min(300, chunkSeconds * 0.2)) {
            raw[raw.length - 2].endSeconds = last.endSeconds;
            raw.pop();
        }
    }

    return raw.map((slice, idx) => ({
        partIndex: idx + 1,
        title: `Part ${idx + 1}`,
        startSeconds: slice.startSeconds,
        endSeconds: slice.endSeconds,
        source: 'duration'
    }));
};

/**
 * Split a video into an exact number of equal parts.
 */
const buildFixedCountParts = (totalDuration, requestedCount) => {
    const duration = Math.max(60, Math.floor(Number(totalDuration) || 0));
    const maxAllowed = Math.max(2, Math.min(100, Math.floor(duration / 30)));
    const count = Math.max(2, Math.min(maxAllowed, Math.floor(Number(requestedCount) || 2)));

    const step = duration / count;
    const parts = [];
    for (let i = 0; i < count; i++) {
        const startSeconds = i === 0 ? 0 : Math.round(i * step);
        const endSeconds = i === count - 1 ? duration : Math.round((i + 1) * step);
        if (endSeconds > startSeconds) {
            parts.push({
                partIndex: parts.length + 1,
                title: `Part ${parts.length + 1}`,
                startSeconds,
                endSeconds,
                source: 'count'
            });
        }
    }
    if (parts.length > 0) {
        parts[parts.length - 1].endSeconds = duration;
    }
    return parts;
};

/**
 * Generate topic-based parts using transcript + Gemini, with graceful fallback.
 */
const buildAiTopicParts = async (vid, title, description, totalDuration) => {
    const duration = Math.max(60, Math.floor(Number(totalDuration) || 0));
    const targetCount = Math.max(3, Math.min(24, Math.round(duration / 2700) || 4)); // ~45 min per topic

    try {
        const segments = await fetchTranscript(vid);
        if (Array.isArray(segments) && segments.length > 10) {
            // Downsample transcript into evenly spaced timestamped snippets (~80 buckets max)
            const bucketSize = Math.max(60, Math.floor(duration / 80));
            const buckets = [];
            let currentBucketEnd = bucketSize;
            let currentText = [];
            let bucketStart = 0;

            for (const seg of segments) {
                const sec = Number(seg.offset) > duration * 2 ? Math.floor(Number(seg.offset) / 1000) : Math.floor(Number(seg.offset));
                if (sec >= currentBucketEnd && currentText.length > 0) {
                    buckets.push(`[${formatSeconds(bucketStart)}] ${currentText.join(' ').slice(0, 180)}`);
                    currentText = [];
                    bucketStart = sec;
                    while (sec >= currentBucketEnd) currentBucketEnd += bucketSize;
                }
                if (currentText.length < 15) {
                    currentText.push(seg.text);
                }
            }
            if (currentText.length > 0) {
                buckets.push(`[${formatSeconds(bucketStart)}] ${currentText.join(' ').slice(0, 180)}`);
            }

            if (buckets.length >= 3) {
                const prompt = `You are structuring a long educational lecture video into clear study chapters so students can study part by part.
Video Title: "${title}"
Total Duration: ${duration} seconds (${formatSeconds(duration)})

Transcript timeline snippets:
${buckets.slice(0, 80).join('\n')}

Divide the video into roughly ${targetCount} cohesive study parts covering the entire timeline from 0 seconds to ${duration} seconds.
Return ONLY a JSON array of objects, sorted by startSeconds ascending, with the first item starting at 0:
[
  { "title": "Topic Title", "startSeconds": 0 },
  { "title": "Next Topic", "startSeconds": 1800 }
]`;

                const raw = await generateGeminiContent(MODELS.GEMINI_FLASH_LITE, prompt, {
                    maxOutputTokens: 2048,
                    temperature: 0.2,
                    responseMimeType: 'application/json'
                });
                const cleaned = repairAIJSONString(cleanAIJSON(raw));
                const parsed = JSON.parse(cleaned);
                if (Array.isArray(parsed) && parsed.length >= 2) {
                    const valid = parsed
                        .map((item, idx) => ({
                            startSeconds: Math.max(0, Math.min(duration - 30, Math.floor(Number(item.startSeconds) || 0))),
                            title: String(item.title || `Part ${idx + 1}`).trim().slice(0, 120)
                        }))
                        .sort((a, b) => a.startSeconds - b.startSeconds);

                    const deduped = [];
                    for (const item of valid) {
                        if (deduped.length === 0 || item.startSeconds - deduped[deduped.length - 1].startSeconds >= 30) {
                            deduped.push(item);
                        }
                    }

                    if (deduped.length >= 2) {
                        deduped[0].startSeconds = 0;
                        return deduped.map((item, idx) => ({
                            partIndex: idx + 1,
                            title: item.title || `Part ${idx + 1}`,
                            startSeconds: item.startSeconds,
                            endSeconds: idx < deduped.length - 1 ? deduped[idx + 1].startSeconds : duration,
                            source: 'ai'
                        }));
                    }
                }
            }
        }
    } catch (err) {
        console.warn('[VideoParts] AI topic split fell back:', err.message);
    }

    // Fallback 1: Creator description chapters
    const descChapters = parseDescriptionChapters(description, duration);
    if (descChapters.length >= 2) {
        return descChapters;
    }

    // Fallback 2: Equal-duration chunks (~45m-60m)
    const fallbackMinutes = duration >= 7200 ? 60 : duration >= 1800 ? 30 : 15;
    return buildEqualDurationParts(duration, fallbackMinutes);
};

/**
 * Validate & normalize a list of user-supplied or generated parts.
 */
const normalizeAndValidateParts = (rawParts, totalDuration = 0) => {
    if (!Array.isArray(rawParts) || rawParts.length === 0) return [];

    const sanitized = rawParts
        .map((p, idx) => {
            const start = Math.max(0, Math.floor(Number(p.startSeconds) || 0));
            let end = Math.floor(Number(p.endSeconds) || 0);
            if (totalDuration > 0) {
                end = Math.min(Math.floor(totalDuration), end);
            }
            return {
                title: String(p.title || `Part ${idx + 1}`).trim().slice(0, 120) || `Part ${idx + 1}`,
                startSeconds: start,
                endSeconds: end,
                source: String(p.source || 'custom').slice(0, 30),
                isCompleted: Boolean(p.isCompleted),
                watchProgress: Math.max(0, Math.min(100, Number(p.watchProgress) || 0)),
                lastPositionSeconds: Math.max(start, Math.floor(Number(p.lastPositionSeconds) || start))
            };
        })
        .filter((p) => p.endSeconds > p.startSeconds)
        .sort((a, b) => a.startSeconds - b.startSeconds);

    return sanitized.map((p, idx) => ({
        ...p,
        partIndex: idx + 1,
        lastPositionSeconds: Math.max(p.startSeconds, Math.min(p.endSeconds, p.lastPositionSeconds))
    }));
};

/**
 * When re-splitting a video that already had part progress, transfer overlapping progress cleanly.
 */
const preserveProgressOnResplit = (existingParts, newParts) => {
    if (!Array.isArray(existingParts) || existingParts.length === 0) {
        return newParts.map((p) => ({
            ...p,
            watchProgress: 0,
            lastPositionSeconds: p.startSeconds,
            isCompleted: false
        }));
    }

    return newParts.map((np) => {
        const span = Math.max(1, np.endSeconds - np.startSeconds);
        let coveredWatchedSeconds = 0;
        let maxPosInside = np.startSeconds;

        for (const ep of existingParts) {
            const overlapStart = Math.max(np.startSeconds, ep.startSeconds);
            const overlapEnd = Math.min(np.endSeconds, ep.endSeconds);
            if (overlapEnd <= overlapStart) continue;

            const overlapSpan = overlapEnd - overlapStart;
            const epProgressRatio = ep.isCompleted ? 1 : Math.max(0, Math.min(1, (ep.watchProgress || 0) / 100));
            coveredWatchedSeconds += overlapSpan * epProgressRatio;

            if (ep.lastPositionSeconds >= overlapStart && ep.lastPositionSeconds <= overlapEnd) {
                maxPosInside = Math.max(maxPosInside, ep.lastPositionSeconds);
            }
        }

        const watchProgress = Math.min(100, Math.round((coveredWatchedSeconds / span) * 1000) / 10);
        const isCompleted = watchProgress >= 98;
        return {
            ...np,
            watchProgress: isCompleted ? 100 : watchProgress,
            lastPositionSeconds: isCompleted ? np.endSeconds : maxPosInside,
            isCompleted
        };
    });
};

/**
 * Hydrate duration_seconds and description on Video if missing.
 */
const hydrateVideoMeta = async (video, fallbackDurationSeconds = 0) => {
    let duration = Number(video.duration_seconds) || 0;
    let description = video.description || '';
    const clientDur = Math.floor(Number(fallbackDurationSeconds) || 0);

    let needsUpdate = false;
    if ((duration <= 0 || !description) && video.vid) {
        try {
            const details = await youtube.getVideosDetails([video.vid]);
            const ytItem = Array.isArray(details) ? details[0] : null;
            if (ytItem) {
                if (duration <= 0 && ytItem.contentDetails?.duration) {
                    const parsedDur = youtube.parseDuration(ytItem.contentDetails.duration);
                    if (parsedDur > 0) {
                        duration = parsedDur;
                        needsUpdate = true;
                    }
                }
                if (!description && ytItem.snippet?.description) {
                    description = String(ytItem.snippet.description);
                    needsUpdate = true;
                }
            }
        } catch (err) {
            console.warn('[VideoParts] YouTube metadata hydration skipped:', err.message);
        }
    }

    if (duration <= 0 && clientDur > 0) {
        duration = clientDur;
        needsUpdate = true;
    }

    if (needsUpdate) {
        await prisma.video.update({
            where: { id: video.id },
            data: {
                duration_seconds: duration,
                description
            }
        });
    }

    return { durationSeconds: duration, description };
};

/**
 * Build compact summary metadata for parts lists & dashboard cards.
 */
const formatPartsSummary = (parts) => {
    if (!Array.isArray(parts) || parts.length === 0) return null;
    const totalParts = parts.length;
    const completedParts = parts.filter((p) => p.isCompleted).length;
    const remainingParts = Math.max(0, totalParts - completedParts);

    let totalSpan = 0;
    let watchedSpan = 0;
    for (const p of parts) {
        const span = Math.max(1, (p.endSeconds || 0) - (p.startSeconds || 0));
        totalSpan += span;
        const pct = p.isCompleted ? 100 : Math.max(0, Math.min(100, Number(p.watchProgress) || 0));
        watchedSpan += span * (pct / 100);
    }

    const watchedSeconds = Math.min(totalSpan, Math.round(watchedSpan));
    const remainingSeconds = Math.max(0, totalSpan - watchedSeconds);
    const passedQuizCount = parts.filter((p) => p.quizPassed).length;
    const notesCount = parts.filter((p) => p.hasNotes).length;
    const overallProgress = totalSpan > 0
        ? Math.min(100, Math.round((watchedSpan / totalSpan) * 1000) / 10)
        : 0;

    // Pick next incomplete part (preferring one already started, otherwise first incomplete)
    const inProgressPart = parts.find((p) => !p.isCompleted && (p.watchProgress > 0 || p.lastPositionSeconds > p.startSeconds));
    const firstIncomplete = parts.find((p) => !p.isCompleted);
    const activePart = inProgressPart || firstIncomplete || parts[parts.length - 1];

    return {
        totalParts,
        completedParts,
        remainingParts,
        totalSeconds: totalSpan,
        watchedSeconds,
        remainingSeconds,
        passedQuizCount,
        notesCount,
        overallProgress,
        activePartId: activePart?.id || null,
        activePartIndex: activePart?.partIndex || 1,
        activePartTitle: activePart?.title || null,
        activePartProgress: activePart?.watchProgress || 0,
        activePartResumeSeconds: activePart?.lastPositionSeconds ?? activePart?.startSeconds ?? 0
    };
};

/**
 * Resolve & authorize a user's VideoPart by ID and build canonical scoping keys.
 */
const resolvePartContext = async (userId, vid, partId) => {
    const parsedId = parseInt(partId, 10);
    if (!partId || Number.isNaN(parsedId)) return null;

    const part = await prisma.videoPart.findFirst({
        where: {
            id: parsedId,
            userId,
            video: { vid }
        }
    });
    if (!part) return null;

    return {
        id: part.id,
        partIndex: part.partIndex,
        title: part.title,
        startSeconds: part.startSeconds,
        endSeconds: part.endSeconds,
        durationSeconds: Math.max(60, part.endSeconds - part.startSeconds),
        rangeLabel: `${formatSeconds(part.startSeconds)}–${formatSeconds(part.endSeconds)}`,
        scopeKey: `part_${part.id}`,
        scopedVid: `${vid}::part_${part.startSeconds}_${part.endSeconds}`
    };
};

/**
 * Enrich an array of VideoPart rows with per-part hasNotes and quizPassed metadata.
 */
const enrichPartsWithStudyStatus = async (userId, vid, parts) => {
    if (!Array.isArray(parts) || parts.length === 0) return [];
    const partIds = parts.map((p) => p.id);

    const [notes, quizzes] = await Promise.all([
        prisma.videoNote.findMany({
            where: { userId, vid, partId: { in: partIds } },
            select: { partId: true, content: true, files: { select: { id: true }, take: 1 } }
        }),
        prisma.quiz.findMany({
            where: { userId, partId: { in: partIds }, score: { not: null } },
            select: { partId: true, score: true, passed: true }
        })
    ]);

    const noteSet = new Set();
    for (const n of notes) {
        const plain = String(n.content || '').replace(/<[^>]*>/g, '').trim();
        if (plain.length > 0 || (n.files && n.files.length > 0)) {
            noteSet.add(n.partId);
        }
    }

    const quizMap = new Map();
    for (const q of quizzes) {
        const prev = quizMap.get(q.partId) || { quizPassed: false, bestQuizScore: null, quizAttempts: 0 };
        const scoreVal = typeof q.score === 'number' ? Math.round(q.score) : null;
        quizMap.set(q.partId, {
            quizPassed: prev.quizPassed || Boolean(q.passed),
            bestQuizScore: prev.bestQuizScore === null ? scoreVal : Math.max(prev.bestQuizScore, scoreVal ?? 0),
            quizAttempts: prev.quizAttempts + 1
        });
    }

    return parts.map((p) => {
        const qInfo = quizMap.get(p.id) || { quizPassed: false, bestQuizScore: null, quizAttempts: 0 };
        return {
            ...p,
            hasNotes: noteSet.has(p.id),
            quizPassed: qInfo.quizPassed,
            bestQuizScore: qInfo.bestQuizScore,
            quizAttempts: qInfo.quizAttempts
        };
    });
};

/**
 * Clear all caches related to a user's video / playlist views.
 */
const invalidateVideoPartsCaches = async (userId, uid, vid, playlistPid = null) => {
    await Promise.allSettled([
        uid ? cacheService.del(`user:profile:${uid}`) : Promise.resolve(),
        cacheService.del(`user:continue:${userId}`),
        cacheService.del(`user:completed:${userId}`),
        cacheService.delByPattern(`classroom:v1:${userId}:*`),
        cacheService.delByPattern(`user:learnings:${userId}:*`),
        playlistPid ? cacheService.del(`playlist:detail:${userId}:${playlistPid}`) : Promise.resolve(),
        cacheService.del(`user:quiz-list:${userId}`)
    ]);
};

/**
 * Recompute parent Video.watch_progress & is_completed from its VideoPart rows.
 */
const rollupVideoProgress = async (userId, uid, video) => {
    const rawParts = await prisma.videoPart.findMany({
        where: { userId, videoId: video.id },
        orderBy: { partIndex: 'asc' }
    });

    if (rawParts.length === 0) {
        return { parts: [], summary: null, videoUpdated: false };
    }

    const parts = await enrichPartsWithStudyStatus(userId, video.vid, rawParts);
    const summary = formatPartsSummary(parts);
    const allCompleted = parts.every((p) => p.isCompleted);
    const nextProgress = allCompleted ? 100 : summary.overallProgress;

    const wasCompleted = Boolean(video.is_completed);
    await prisma.video.update({
        where: { id: video.id },
        data: {
            watch_progress: nextProgress,
            is_completed: allCompleted
        }
    });

    // Reward daily goal & activity log when transitioning to fully completed via parts
    if (!wasCompleted && allCompleted) {
        await prisma.userActivityLog.create({
            data: { userId, activity_type: `Completed: ${video.name}` }
        }).catch(() => {});
        try {
            await goalService.recordActivityGoalProgress(userId, 'VIDEO', 1, { reference_id: video.vid });
        } catch (e) {
            console.error('[VideoParts Goal Hook Error]:', e.message);
        }
    }

    const playlistPid = video.playlist?.pid || null;
    await invalidateVideoPartsCaches(userId, uid, video.vid, playlistPid);

    return {
        parts,
        summary,
        videoUpdated: true,
        watch_progress: nextProgress,
        is_completed: allCompleted
    };
};

module.exports = {
    parseTimestampToSeconds,
    formatSeconds,
    parseDescriptionChapters,
    buildEqualDurationParts,
    buildFixedCountParts,
    buildAiTopicParts,
    normalizeAndValidateParts,
    preserveProgressOnResplit,
    hydrateVideoMeta,
    formatPartsSummary,
    invalidateVideoPartsCaches,
    rollupVideoProgress,
    resolvePartContext,
    enrichPartsWithStudyStatus
};
