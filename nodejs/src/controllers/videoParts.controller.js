const prisma = require('../lib/prisma');
const videoPartsService = require('../services/videoParts.service');

/**
 * Get all parts & summary for a user's video.
 */
const getVideoParts = async (req, res) => {
    const { videoId, durationSeconds } = req.body;
    const user = req.user;

    if (!videoId) return res.status(400).json({ error: 'Missing videoId' });

    try {
        const video = await prisma.video.findUnique({
            where: { userId_vid: { userId: user.id, vid: videoId } },
            include: { playlist: { select: { pid: true } } }
        });

        if (!video) return res.status(404).json({ error: 'Video not found' });

        const meta = await videoPartsService.hydrateVideoMeta(video, durationSeconds);

        const rawParts = await prisma.videoPart.findMany({
            where: { userId: user.id, videoId: video.id },
            orderBy: { partIndex: 'asc' }
        });
        const parts = await videoPartsService.enrichPartsWithStudyStatus(user.id, video.vid, rawParts);

        const detectedChapters = videoPartsService.parseDescriptionChapters(
            meta.description,
            meta.durationSeconds
        );

        res.status(200).json({
            video: {
                id: video.id,
                vid: video.vid,
                name: video.name,
                url: video.url,
                duration_seconds: meta.durationSeconds,
                watch_progress: video.watch_progress,
                is_completed: video.is_completed,
                playlistPid: video.playlist?.pid || null
            },
            parts,
            summary: videoPartsService.formatPartsSummary(parts),
            duration_seconds: meta.durationSeconds,
            hasDescriptionChapters: detectedChapters.length >= 2,
            detectedChapterCount: detectedChapters.length
        });
    } catch (error) {
        console.error('[VideoParts] getVideoParts error:', error);
        res.status(500).json({ error: error.message });
    }
};

/**
 * Generate & persist parts for a video using chapters, duration chunks, fixed count, or AI topics.
 */
const generateVideoParts = async (req, res) => {
    const { videoId, mode, value, durationSeconds } = req.body;
    const user = req.user;

    if (!videoId || !mode) {
        return res.status(400).json({ error: 'Missing videoId or split mode' });
    }

    try {
        const video = await prisma.video.findUnique({
            where: { userId_vid: { userId: user.id, vid: videoId } },
            include: { playlist: { select: { pid: true } } }
        });

        if (!video) return res.status(404).json({ error: 'Video not found' });

        const meta = await videoPartsService.hydrateVideoMeta(video, durationSeconds);
        const totalDuration = meta.durationSeconds;

        if (totalDuration <= 0 && mode !== 'chapters') {
            return res.status(400).json({ error: 'Video duration not yet available. Wait a second for the player to load and try again.' });
        }

        let candidateParts = [];
        if (mode === 'chapters') {
            candidateParts = videoPartsService.parseDescriptionChapters(meta.description, totalDuration);
            if (candidateParts.length < 2) {
                return res.status(400).json({ error: 'No chapter timestamps were found in this video description. Try splitting by time, equal parts, or AI topics.' });
            }
        } else if (mode === 'duration') {
            const mins = Number(value) || 60;
            if (mins < 1) return res.status(400).json({ error: 'Part duration must be at least 1 minute.' });
            candidateParts = videoPartsService.buildEqualDurationParts(totalDuration, mins);
        } else if (mode === 'count') {
            const count = Number(value) || 4;
            if (count < 2) return res.status(400).json({ error: 'Split count must be at least 2 parts.' });
            candidateParts = videoPartsService.buildFixedCountParts(totalDuration, count);
        } else if (mode === 'ai') {
            candidateParts = await videoPartsService.buildAiTopicParts(video.vid, video.name, meta.description, totalDuration);
        } else {
            return res.status(400).json({ error: 'Invalid split mode' });
        }

        const normalized = videoPartsService.normalizeAndValidateParts(candidateParts, totalDuration);
        if (normalized.length === 0) {
            return res.status(400).json({ error: 'Could not divide this video into valid parts.' });
        }

        const existingParts = await prisma.videoPart.findMany({
            where: { userId: user.id, videoId: video.id },
            orderBy: { partIndex: 'asc' }
        });

        const mergedParts = videoPartsService.preserveProgressOnResplit(existingParts, normalized);

        await prisma.$transaction(async (tx) => {
            await tx.videoPart.deleteMany({
                where: { userId: user.id, videoId: video.id }
            });
            await tx.videoPart.createMany({
                data: mergedParts.map((p) => ({
                    userId: user.id,
                    videoId: video.id,
                    partIndex: p.partIndex,
                    title: p.title,
                    startSeconds: p.startSeconds,
                    endSeconds: p.endSeconds,
                    watchProgress: p.watchProgress,
                    lastPositionSeconds: p.lastPositionSeconds,
                    isCompleted: p.isCompleted,
                    source: p.source || mode
                }))
            });
        });

        const rollup = await videoPartsService.rollupVideoProgress(user.id, user.uid, video);

        res.status(200).json({
            parts: rollup.parts,
            summary: rollup.summary,
            watch_progress: rollup.watch_progress,
            is_completed: rollup.is_completed,
            duration_seconds: totalDuration
        });
    } catch (error) {
        console.error('[VideoParts] generateVideoParts error:', error);
        res.status(500).json({ error: error.message });
    }
};

/**
 * Save custom user-edited parts (renames, custom timestamps, live splits, reordering).
 */
const saveCustomVideoParts = async (req, res) => {
    const { videoId, parts: rawParts, durationSeconds, preserveProgress = true } = req.body;
    const user = req.user;

    if (!videoId || !Array.isArray(rawParts) || rawParts.length === 0) {
        return res.status(400).json({ error: 'Missing videoId or parts array' });
    }

    try {
        const video = await prisma.video.findUnique({
            where: { userId_vid: { userId: user.id, vid: videoId } },
            include: { playlist: { select: { pid: true } } }
        });

        if (!video) return res.status(404).json({ error: 'Video not found' });

        const meta = await videoPartsService.hydrateVideoMeta(video, durationSeconds);
        const normalized = videoPartsService.normalizeAndValidateParts(rawParts, meta.durationSeconds);

        if (normalized.length === 0) {
            return res.status(400).json({ error: 'All parts must have valid end time greater than start time.' });
        }

        const existingParts = preserveProgress
            ? await prisma.videoPart.findMany({
                where: { userId: user.id, videoId: video.id },
                orderBy: { partIndex: 'asc' }
            })
            : [];

        const finalParts = preserveProgress && existingParts.length > 0
            ? videoPartsService.preserveProgressOnResplit(existingParts, normalized)
            : normalized;

        await prisma.$transaction(async (tx) => {
            await tx.videoPart.deleteMany({
                where: { userId: user.id, videoId: video.id }
            });
            await tx.videoPart.createMany({
                data: finalParts.map((p) => ({
                    userId: user.id,
                    videoId: video.id,
                    partIndex: p.partIndex,
                    title: p.title,
                    startSeconds: p.startSeconds,
                    endSeconds: p.endSeconds,
                    watchProgress: p.watchProgress,
                    lastPositionSeconds: p.lastPositionSeconds,
                    isCompleted: p.isCompleted,
                    source: p.source || 'custom'
                }))
            });
        });

        const rollup = await videoPartsService.rollupVideoProgress(user.id, user.uid, video);

        res.status(200).json({
            parts: rollup.parts,
            summary: rollup.summary,
            watch_progress: rollup.watch_progress,
            is_completed: rollup.is_completed,
            duration_seconds: meta.durationSeconds
        });
    } catch (error) {
        console.error('[VideoParts] saveCustomVideoParts error:', error);
        res.status(500).json({ error: error.message });
    }
};

/**
 * Update watch position & completion for a single VideoPart and roll up to parent Video.
 */
const updatePartProgress = async (req, res) => {
    const { partId, positionSeconds, progress, isCompleted } = req.body;
    const user = req.user;

    if (!partId) return res.status(400).json({ error: 'Missing partId' });

    try {
        const part = await prisma.videoPart.findUnique({
            where: { id: Number(partId) },
            include: {
                video: {
                    include: { playlist: { select: { pid: true } } }
                }
            }
        });

        if (!part || part.userId !== user.id) {
            return res.status(404).json({ error: 'Video part not found' });
        }

        const span = Math.max(1, part.endSeconds - part.startSeconds);
        const data = {};

        if (positionSeconds !== undefined) {
            const clampedPos = Math.max(part.startSeconds, Math.min(part.endSeconds, Math.floor(Number(positionSeconds) || part.startSeconds)));
            data.lastPositionSeconds = clampedPos;
            if (progress === undefined && !part.isCompleted) {
                const derivedPct = Math.min(100, Math.round(((clampedPos - part.startSeconds) / span) * 1000) / 10);
                if (derivedPct > part.watchProgress) {
                    data.watchProgress = derivedPct;
                }
            }
        }

        if (progress !== undefined) {
            const pct = Math.max(0, Math.min(100, parseFloat(progress) || 0));
            if (isCompleted === false || pct > part.watchProgress) {
                data.watchProgress = pct;
            }
        }

        if (typeof isCompleted === 'boolean') {
            data.isCompleted = isCompleted;
            if (isCompleted) {
                data.watchProgress = 100;
                data.lastPositionSeconds = part.endSeconds;
            } else if (progress === undefined) {
                data.watchProgress = 0;
                data.lastPositionSeconds = part.startSeconds;
            }
        }

        const updatedPart = await prisma.videoPart.update({
            where: { id: part.id },
            data
        });

        const rollup = await videoPartsService.rollupVideoProgress(user.id, user.uid, part.video);

        res.status(200).json({
            part: updatedPart,
            parts: rollup.parts,
            summary: rollup.summary,
            watch_progress: rollup.watch_progress,
            is_completed: rollup.is_completed
        });
    } catch (error) {
        console.error('[VideoParts] updatePartProgress error:', error);
        res.status(500).json({ error: error.message });
    }
};

/**
 * Remove all splits/parts for a video (returns video to single-timeline playback).
 */
const deleteVideoParts = async (req, res) => {
    const { videoId } = req.body;
    const user = req.user;

    if (!videoId) return res.status(400).json({ error: 'Missing videoId' });

    try {
        const video = await prisma.video.findUnique({
            where: { userId_vid: { userId: user.id, vid: videoId } },
            include: { playlist: { select: { pid: true } } }
        });

        if (!video) return res.status(404).json({ error: 'Video not found' });

        await prisma.videoPart.deleteMany({
            where: { userId: user.id, videoId: video.id }
        });

        await videoPartsService.invalidateVideoPartsCaches(
            user.id,
            user.uid,
            video.vid,
            video.playlist?.pid || null
        );

        res.status(200).json({
            parts: [],
            summary: null,
            watch_progress: video.watch_progress,
            is_completed: video.is_completed
        });
    } catch (error) {
        console.error('[VideoParts] deleteVideoParts error:', error);
        res.status(500).json({ error: error.message });
    }
};

module.exports = {
    getVideoParts,
    generateVideoParts,
    saveCustomVideoParts,
    updatePartProgress,
    deleteVideoParts
};
