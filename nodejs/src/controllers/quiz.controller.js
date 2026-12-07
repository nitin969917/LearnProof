const prisma = require('../lib/prisma');
const { generateQuiz, generateFlashcards } = require('../services/ai.service');
const { generateCertificatePDF } = require('../services/certificate.service');
const cacheService = require('../services/cache.service');
const goalService = require('../services/goal.service');
const videoPartsService = require('../services/videoParts.service');
const { getTranscriptSlice, fetchTranscript } = require('../services/transcript.service');

const inFlightFlashcardRequests = new Map();

const normalizeQuestions = (questionsStr) => {
    let parsed;
    try {
        parsed = typeof questionsStr === 'string' ? JSON.parse(questionsStr) : questionsStr;
    } catch (_) {
        return [];
    }
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const arrayKey = Object.keys(parsed).find(key => Array.isArray(parsed[key]));
        if (arrayKey) parsed = parsed[arrayKey];
    }

    // Normalize correct answers if AI returned A/B/C/D instead of string
    if (Array.isArray(parsed)) {
        parsed = parsed.map(q => {
            let ans = String(q.answer || "").trim().toLowerCase();
            // Match 'a', 'a)', 'a.', etc.
            const letterMatch = ans.match(/^([a-d])[\)\.]?$/);
            if (letterMatch && q.options && q.options.length === 4) {
                const idx = letterMatch[1].charCodeAt(0) - 97; // 'a' is 97
                if (q.options[idx]) {
                    return { ...q, answer: q.options[idx] };
                }
            }
            return q;
        });
    }

    return parsed;
};

/**
 * Quiz & Engagement Controller
 */
const getQuizList = async (req, res) => {
    const { uid } = req.user;

    try {
        const user = req.user;
        const cacheKey = `user:quiz-list:${user.id}`;
        const cached = await cacheService.get(cacheKey);
        if (cached) {
            return res.status(200).json(cached);
        }

        const allPlaylists = await prisma.playlist.findMany({
            where: { userId: user.id },
            select: {
                id: true,
                pid: true,
                name: true,
                url: true,
                thumbnail: true,
                imported_at: true,
                duration_goal: true,
                videos: {
                    select: {
                        id: true,
                        is_completed: true,
                        quizzes: {
                            where: { userId: user.id, passed: true },
                            select: { id: true },
                            take: 1
                        }
                    }
                }
            }
        });

        const playlistProgress = allPlaylists.map(pl => {
            const totalVideos = pl.videos.length;
            const passedVideos = pl.videos.filter(v => v.quizzes.length > 0).length;
            const allVideosCompleted = pl.videos.every(v => v.is_completed);

            return {
                id: pl.id,
                pid: pl.pid,
                name: pl.name,
                url: pl.url,
                thumbnail: pl.thumbnail,
                imported_at: pl.imported_at,
                duration_goal: pl.duration_goal,
                total_videos: totalVideos,
                passed_video_quizzes: passedVideos,
                is_eligible: passedVideos >= totalVideos && allVideosCompleted && totalVideos > 0
            };
        });

        const result = {
            videos: [], // Removing standalone videos from the main dashboard
            playlists: playlistProgress
        };

        await cacheService.set(cacheKey, result, 3600); // Cache for 1 hour

        res.status(200).json(result);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

const startQuiz = async (req, res) => {
    const { contentType, contentId, partId } = req.body;
    const { uid } = req.user;

    try {
        const user = req.user;
        let questions = null;
        let target = null;
        if (contentType === 'video') {
            target = await prisma.video.findUnique({
                where: { userId_vid: { userId: user.id, vid: contentId } }
            });
            if (!target) {
                target = await prisma.video.findFirst({
                    where: { vid: contentId }
                });
            }
        } else {
            target = await prisma.playlist.findUnique({
                where: { userId_pid: { userId: user.id, pid: contentId } }
            });
            if (!target) {
                target = await prisma.playlist.findFirst({
                    where: { pid: contentId }
                });
            }
        }

        if (!target) return res.status(404).json({ error: 'Content not found' });

        // NEW: For playlists, verify all videos have been passed
        if (contentType === 'playlist') {
            const playlistWithVideos = await prisma.playlist.findUnique({
                where: { id: target.id },
                include: {
                    videos: {
                        include: {
                            quizzes: {
                                where: { userId: user.id, passed: true },
                                orderBy: { attempted_at: 'desc' },
                                take: 1
                            }
                        }
                    }
                }
            });

            const totalv = playlistWithVideos.videos.length;
            const passedv = playlistWithVideos.videos.filter(v => v.quizzes.length > 0).length;

            if (passedv < totalv) {
                return res.status(403).json({
                    error: 'Prerequisite not met',
                    message: `You must pass all video tests in this playlist before taking the certification test. Progress: ${passedv}/${totalv}`,
                    totalVideos: totalv,
                    passedVideos: passedv
                });
            }

            // Aggregate all questions from all passed video quizzes
            let aggregatedQuestions = [];
            playlistWithVideos.videos.forEach(v => {
                if (v.quizzes.length > 0) {
                    const quizQuestions = normalizeQuestions(v.quizzes[0].questions);
                    aggregatedQuestions = aggregatedQuestions.concat(quizQuestions);
                }
            });

            // Shuffle and select a subset (e.g., 25-30 questions or all if fewer)
            const shuffled = aggregatedQuestions.sort(() => 0.5 - Math.random());
            questions = shuffled.slice(0, 30); // Limit to 30 questions for certification
            
            if (questions.length === 0) {
                return res.status(500).json({ error: "Failed to aggregate questions for certification test." });
            }
        }

        const baseTitle = target.name;
        const partCtx = (contentType === 'video' && partId)
            ? await videoPartsService.resolvePartContext(user.id, contentId, partId)
            : null;
        const scopedContentKey = partCtx ? partCtx.scopedVid : contentId;
        const title = partCtx ? `${baseTitle} — ${partCtx.title} (${partCtx.rangeLabel})` : baseTitle;
        const description = target.description || 'No description available';

        // For videos (or parts), check if we already have generated questions cached
        if (contentType === 'video') {
            const cachedQuiz = await prisma.videoQuizData.findUnique({ where: { vid: scopedContentKey } });
            if (cachedQuiz) {
                const parsed = normalizeQuestions(cachedQuiz.questions);
                // Strict validation: must be genuine MCQ questions with options
                if (Array.isArray(parsed) && parsed.length > 0 && Array.isArray(parsed[0]?.options) && parsed[0].options.length >= 2) {
                    questions = parsed;
                } else {
                    console.warn(`[startQuiz] Cached questions for vid ${scopedContentKey} are not valid MCQ questions. Cleaning and re-generating.`);
                    await prisma.videoQuizData.delete({ where: { vid: scopedContentKey } }).catch(() => {});
                }
            }
        }

        if (!questions) {
            if (contentType === 'playlist') {
                return res.status(500).json({ error: "No questions found in this playlist's video quizzes." });
            }

            const { generateQuiz, generateIntuition } = require('../services/ai.service');

            let intuitionText = null;
            // 1. Fetch cached intuition for this scope if it exists
            const intuition = await prisma.videoIntuition.findUnique({ where: { vid: scopedContentKey } });
            if (intuition) intuitionText = intuition.content;

            if (intuitionText) {
                console.log(`[Quiz] Using cached intuition for ${scopedContentKey} to generate quiz...`);
                try {
                    const quizRes = await generateQuiz(title, description, target.url, intuitionText, 10);
                    questions = (quizRes.questions || []).slice(0, 10);

                    if (questions && questions.length > 0 && !quizRes.isSystemFallback) {
                        await prisma.videoQuizData.upsert({
                            where: { vid: scopedContentKey },
                            update: { questions: JSON.stringify(questions) },
                            create: { vid: scopedContentKey, questions: JSON.stringify(questions) }
                        });
                    }
                } catch (e) {
                    console.error("[Quiz] Grounded quiz generation from intuition failed:", e.message);
                }
            }

            // 2. If intuition is NOT cached, FAST DIRECT GROUNDED PATH using sliced transcript
            if (!questions || questions.length === 0) {
                console.log(`[Quiz] Generating fast direct grounded quiz for ${scopedContentKey}...`);
                let transcriptText = null;
                let sliceRes = null;
                try {
                    sliceRes = partCtx
                        ? await getTranscriptSlice(target.url, contentId, partCtx.startSeconds, partCtx.endSeconds)
                        : await fetchTranscript(target.url);
                    if (!sliceRes.isFallback && sliceRes.transcript) {
                        transcriptText = sliceRes.transcript;
                    }
                } catch (trErr) {
                    console.warn(`[Quiz] Fast transcript fetch failed for ${scopedContentKey}:`, trErr.message);
                }

                try {
                    const quizRes = await generateQuiz(title, description, target.url, null, 10, transcriptText);
                    questions = (quizRes.questions || []).slice(0, 10);

                    if (questions && questions.length > 0 && !quizRes.isSystemFallback) {
                        await prisma.videoQuizData.upsert({
                            where: { vid: scopedContentKey },
                            update: { questions: JSON.stringify(questions) },
                            create: { vid: scopedContentKey, questions: JSON.stringify(questions) }
                        });
                    }

                    // Background pre-generation of scoped study notes
                    if (!intuitionText) {
                        const partOptions = partCtx ? { overrideTranscriptResult: sliceRes, partLabel: `${partCtx.title} (${partCtx.rangeLabel})` } : null;
                        const bgDur = partCtx ? partCtx.durationSeconds : (target.duration_seconds || 0);
                        generateIntuition(title, description, target.url, 'English', false, bgDur, partOptions)
                            .then(async (intuitionRes) => {
                                if (intuitionRes && intuitionRes.content && !intuitionRes.isSystemFallback) {
                                    await prisma.videoIntuition.upsert({
                                        where: { vid: scopedContentKey },
                                        update: { 
                                            content: intuitionRes.content, 
                                            model_name: intuitionRes.model_name,
                                            transcript_used: !!intuitionRes.transcript_used
                                        },
                                        create: { 
                                            vid: scopedContentKey, 
                                            content: intuitionRes.content, 
                                            model_name: intuitionRes.model_name,
                                            transcript_used: !!intuitionRes.transcript_used
                                        }
                                    });
                                    await cacheService.del(`video:intuition:${scopedContentKey}:English`);
                                    console.log(`[Quiz -> Background Intuition] Successfully pre-cached notes for ${scopedContentKey}`);
                                }
                            })
                            .catch(err => console.warn(`[Quiz -> Background Intuition] Pre-cache failed:`, err.message));
                    }
                } catch (e) {
                    console.error("[Quiz] Direct quiz generation failed:", e.message);
                    throw new Error("AI failed to generate quiz questions grounded in this video. Please try again.");
                }
            }

            if (!questions || questions.length === 0) {
                throw new Error("No questions were generated for this video.");
            }
        }

        const quiz = await prisma.quiz.create({
            data: {
                userId: user.id,
                videoId: contentType === 'video' ? target.id : null,
                partId: partCtx?.id || null,
                partTitle: partCtx?.title || null,
                playlistId: contentType === 'playlist' ? target.id : null,
                questions: JSON.stringify(questions),
                is_combined: contentType === 'playlist',
                time_limit: contentType === 'playlist' ? 60 : 15,
                attempted_at: new Date()
            }
        });

        await prisma.userActivityLog.create({
            data: {
                userId: user.id,
                activity_type: contentType === 'video'
                    ? `Quiz Started: ${title}`
                    : `Playlist Quiz Started: ${target.name}`
            }
        });

        res.status(200).json({
            quiz: {
                quiz_id: quiz.id,
                partId: quiz.partId,
                partTitle: quiz.partTitle,
                questions: questions,
                time_limit: quiz.time_limit,
                is_combined: quiz.is_combined
            }
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

const submitQuiz = async (req, res) => {
    const { quizId, answers } = req.body;
    const { uid } = req.user;

    try {
        const user = req.user;
        const quiz = await prisma.quiz.findUnique({
            where: { id: parseInt(quizId), userId: user.id },
            include: { 
                playlist: { include: { videos: true } },
                video: true 
            }
        });

        if (!quiz) return res.status(404).json({ error: 'Quiz not found' });

        const questions = normalizeQuestions(quiz.questions);
        let score = 0;
        questions.forEach((q, i) => {
            const userAns = String(answers[i] || "").trim().toLowerCase();
            const targetAns = String(q.answer || "").trim().toLowerCase();
            if (userAns === targetAns) score++;
        });

        const finalScore = Math.round((score / questions.length) * 100 * 100) / 100;
        const passed = finalScore >= 50;

        await prisma.quiz.update({
            where: { id: quiz.id },
            data: {
                score: finalScore,
                passed,
                user_answers: JSON.stringify(answers)
            }
        });

        const activitySubject = quiz.video ? `Quiz Submitted: ${quiz.video.name}` : (quiz.playlist ? `Playlist Quiz Submitted: ${quiz.playlist.name}` : 'Quiz Submitted');
        await prisma.userActivityLog.create({
            data: {
                userId: user.id,
                activity_type: activitySubject
            }
        });

        let certificate_url = null;
        let can_request_certificate = false;
        let certificate_request_status = null;
        let certificate_request_id = null;

        if (passed) {
            let xpGain = quiz.videoId ? 10 : (quiz.playlist ? quiz.playlist.videos.length * 5 : 20);
            const newXp = (user.xp || 0) + xpGain;
            const newLevel = Math.floor(newXp / 100) + 1;

            await prisma.userProfile.update({
                where: { id: user.id },
                data: { xp: newXp, level: newLevel }
            });

            // Auto-progress matching daily goal for quiz
            await goalService.recordActivityGoalProgress(user.id, 'QUIZ', 1).catch(e => console.error('[Goal Hook Error]:', e));

            // Certificate flow: check if combined playlist quiz
            if (quiz.playlistId && quiz.is_combined && quiz.playlist) {
                can_request_certificate = true;
                
                // Check if user already requested or received a certificate
                const existingRequest = await prisma.certificateRequest.findFirst({
                    where: {
                        userId: user.id,
                        playlistId: quiz.playlistId
                    },
                    include: { certificate: true },
                    orderBy: { created_at: 'desc' }
                });

                if (existingRequest) {
                    certificate_request_status = existingRequest.status;
                    certificate_request_id = existingRequest.id;
                    if (existingRequest.certificate?.download_url) {
                        certificate_url = existingRequest.certificate.download_url;
                    }
                }
            }
        }

        const updatedQuiz = await prisma.quiz.findUnique({
            where: { id: quiz.id },
            include: {
                video: { select: { name: true, vid: true } },
                playlist: { select: { name: true, pid: true } }
            }
        });

        // Invalidate caches
        await cacheService.del(`user:quiz-list:${user.id}`);
        await cacheService.del(`user:quiz-history:${user.id}`);
        if (quiz.partId) {
            await cacheService.delByPattern(`classroom:v1:${user.id}:*`);
        }

        res.status(200).json({
            score: finalScore,
            passed,
            certificate_url,
            can_request_certificate,
            certificate_request_status,
            certificate_request_id,
            playlist_id: quiz.playlistId,
            quiz: updatedQuiz
        });
    } catch (error) {
        console.error("Submit Quiz Error:", error);
        res.status(500).json({ error: error.message });
    }
};

const getCertificates = async (req, res) => {
    const { uid } = req.user;

    try {
        const user = req.user;
        const certificates = await prisma.certificate.findMany({
            where: { userId: user.id, status: 'ACTIVE' },
            include: {
                video: { select: { name: true } },
                playlist: { select: { name: true, pid: true } },
                template: true,
                request: true
            },
            orderBy: { issued_at: 'desc' }
        });

        // Map to include title for frontend
        const result = certificates.map(c => ({
            ...c,
            download_url: c.download_url || `/api/certificates/${c.certificate_id}/pdf`,
            title: c.video?.name || c.playlist?.name || "Certificate",
            description: `Earned for completing ${c.video ? 'video' : 'playlist'}: ${c.video?.name || c.playlist?.name}`,
            recipient_name: c.request?.fullName || user.name
        }));

        res.status(200).json(result);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

const getActivityGraph = async (req, res) => {
    const { uid } = req.user;

    try {
        const user = req.user;

        const sixtyDaysAgo = new Date();
        sixtyDaysAgo.setDate(sixtyDaysAgo.getDate() - 60);

        const logs = await prisma.userActivityLog.findMany({
            where: {
                userId: user.id,
                timestamp: { gte: sixtyDaysAgo }
            },
            orderBy: { timestamp: 'desc' }
        });

        // Group by date
        const streak_data = [];
        const activityByDate = {};

        for (let i = 60; i >= 0; i--) {
            const date = new Date();
            date.setDate(date.getDate() - i);
            const dateStr = date.toISOString().split('T')[0];

            const dayLogs = logs.filter(l => l.timestamp.toISOString().split('T')[0] === dateStr);
            const seen = new Set();
            const activities = [];

            dayLogs.forEach(l => {
                const activity = l.activity_type;

                if (!seen.has(activity)) {
                    seen.add(activity);
                    activities.push(activity);
                }
            });

            const dayData = {
                date: dateStr,
                activity_count: activities.length,
                activities
            };
            streak_data.push(dayData);
            activityByDate[dateStr] = dayData;
        }

        // Calculate dynamic streak
        let currentStreak = 0;
        const today = new Date().toISOString().split('T')[0];
        const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];

        // Start checking from today or yesterday
        let checkDate = (activityByDate[today]?.activity_count > 0) ? today : yesterday;

        if (activityByDate[checkDate]?.activity_count > 0) {
            let tempDate = new Date(checkDate);
            while (true) {
                const dateKey = tempDate.toISOString().split('T')[0];
                if (activityByDate[dateKey]?.activity_count > 0) {
                    currentStreak++;
                    tempDate.setDate(tempDate.getDate() - 1);
                } else {
                    break;
                }
            }
        }

        res.status(200).json({
            graph: streak_data,
            streak_count: currentStreak
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

const getQuizHistory = async (req, res) => {
    try {
        const user = req.user;
        const cacheKey = `user:quiz-history:${user.id}`;
        const cached = await cacheService.get(cacheKey);
        if (cached) {
            return res.status(200).json(cached);
        }

        const history = await prisma.quiz.findMany({
            where: { userId: user.id },
            select: {
                id: true,
                userId: true,
                videoId: true,
                partId: true,
                partTitle: true,
                playlistId: true,
                score: true,
                passed: true,
                is_combined: true,
                time_limit: true,
                attempted_at: true,
                questions: true,
                user_answers: true,
                video: { select: { name: true, vid: true } },
                playlist: { select: { name: true, pid: true } }
            },
            orderBy: { attempted_at: 'desc' }
        });

        await cacheService.set(cacheKey, history, 3600); // Cache for 1 hour

        res.status(200).json(history);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

const getQuizHistoryDetails = async (req, res) => {
    const { id } = req.params;
    const user = req.user;

    try {
        const quiz = await prisma.quiz.findUnique({
            where: { id: parseInt(id) },
            include: {
                video: { select: { name: true, vid: true } },
                playlist: { select: { name: true, pid: true } }
            }
        });

        if (!quiz) {
            return res.status(404).json({ error: 'Quiz attempt not found' });
        }

        if (quiz.userId !== user.id) {
            return res.status(403).json({ error: 'Forbidden: You do not own this quiz attempt' });
        }

        const normalizedQuiz = {
            ...quiz,
            questions: JSON.stringify(normalizeQuestions(quiz.questions))
        };

        res.status(200).json(normalizedQuiz);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

const verifyCertificate = async (req, res) => {
    const { certId } = req.params;

    try {
        const certificate = await prisma.certificate.findUnique({
            where: { certificate_id: certId },
            include: {
                user: { select: { name: true, joined_at: true, profile_pic: true, xp: true, level: true } },
                video: { select: { name: true, description: true, duration_seconds: true } },
                playlist: { 
                    select: { 
                        name: true, 
                        pid: true, 
                        videos: { select: { id: true } } 
                    } 
                },
                template: true,
                request: true
            }
        });

        if (!certificate) {
            return res.status(404).json({ error: 'Certificate not found' });
        }

        // Add formatted title and summary
        const result = {
            ...certificate,
            title: certificate.video?.name || certificate.playlist?.name || "Certificate",
            type: certificate.playlistId ? 'Specialization' : 'Course',
            issued_to: certificate.user.name,
            total_videos: certificate.playlist?.videos?.length || 1
        };

        res.status(200).json(result);
    } catch (error) {
        console.error("Verify Certificate Error:", error);
        res.status(500).json({ error: "Internal Server Error" });
    }
};

const deleteQuizHistory = async (req, res) => {
    const { id } = req.params;
    const user = req.user;

    try {
        const quiz = await prisma.quiz.findUnique({
            where: { id: parseInt(id) }
        });

        if (!quiz) {
            return res.status(404).json({ error: 'Quiz attempt not found' });
        }

        // Security check: ensure the user owns this quiz attempt
        if (quiz.userId !== user.id) {
            return res.status(403).json({ error: 'Forbidden: You do not own this quiz attempt' });
        }

        await prisma.quiz.delete({
            where: { id: parseInt(id) }
        });

        // Invalidate caches
        await cacheService.del(`user:quiz-list:${user.id}`);
        await cacheService.del(`user:quiz-history:${user.id}`);
        if (quiz.partId) {
            await cacheService.delByPattern(`classroom:v1:${user.id}:*`);
        }

        res.status(200).json({ success: true, message: 'Quiz attempt deleted successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

const getQuizFlashcards = async (req, res) => {
    const contentType = req.body?.contentType || req.query?.contentType || 'video';
    const contentId = req.body?.contentId || req.query?.contentId;
    const partId = req.body?.partId || req.query?.partId;
    const user = req.user;

    if (!contentId) {
        return res.status(400).json({ error: 'contentId is required' });
    }

    try {
        const partCtx = (contentType === 'video' && partId)
            ? await videoPartsService.resolvePartContext(user.id, contentId, partId)
            : null;
        const scopedContentKey = partCtx ? partCtx.scopedVid : contentId;
        const cacheKey = `flashcards:${contentType}:${scopedContentKey}`;
        
        // 1. Fast Redis memory cache check (<1ms)
        const memoryCached = await cacheService.get(cacheKey);
        if (memoryCached && Array.isArray(memoryCached) && memoryCached.length > 0) {
            return res.status(200).json({
                questions: memoryCached,
                title: req.body?.videoTitle || req.query?.videoTitle || 'Flashcards'
            });
        }

        let questions = null;
        let target = null;

        if (contentType === 'video') {
            target = await prisma.video.findUnique({
                where: { userId_vid: { userId: user.id, vid: contentId } }
            });
            if (!target) {
                target = await prisma.video.findFirst({
                    where: { vid: contentId }
                });
            }
            if (!target) {
                target = {
                    id: null,
                    vid: contentId,
                    name: req.body?.videoTitle || req.query?.videoTitle || 'Video Study Concept',
                    url: `https://www.youtube.com/watch?v=${contentId}`,
                    description: 'Video lesson'
                };
            }
        } else {
            target = await prisma.playlist.findUnique({
                where: { userId_pid: { userId: user.id, pid: contentId } }
            });
        }

        // 2. If generation is already in-flight for this scoped contentKey, await it to prevent duplicate AI calls
        const inFlightKey = `${contentType}:${scopedContentKey}`;
        if (inFlightFlashcardRequests.has(inFlightKey)) {
            const inFlightResult = await inFlightFlashcardRequests.get(inFlightKey);
            return res.status(200).json({
                questions: inFlightResult || [],
                title: partCtx ? `${target?.name || 'Flashcards'} — ${partCtx.title}` : (target?.name || 'Flashcards')
            });
        }

        // 3. Generate high-speed dedicated flashcards (~1-2s response time)
        const generateTask = (async () => {
            if (!target) return [];
            const title = partCtx ? `${target.name} — ${partCtx.title} (${partCtx.rangeLabel})` : target.name;
            const description = target.description || 'No description available';

            let intuitionText = null;
            const intuition = await prisma.videoIntuition.findUnique({ where: { vid: scopedContentKey } });
            if (intuition) intuitionText = intuition.content;

            let transcriptText = null;
            if (!intuitionText) {
                try {
                    const transcriptRes = partCtx
                        ? await getTranscriptSlice(target.url, contentId, partCtx.startSeconds, partCtx.endSeconds)
                        : await fetchTranscript(target.url);
                    if (!transcriptRes.isFallback && transcriptRes.transcript) {
                        transcriptText = transcriptRes.transcript;
                    }
                } catch (_) {}
            }

            try {
                // Use fast generateFlashcards (concise question/answer pairs, no slow distractors)
                const flashRes = await generateFlashcards(title, description, target.url, intuitionText, 8, transcriptText);
                const generatedCards = flashRes.questions || [];

                if (generatedCards.length > 0) {
                    await cacheService.set(cacheKey, generatedCards, 30 * 86400);
                }
                return generatedCards;
            } catch (err) {
                console.error("[Flashcards] Fast generation failed, attempting quiz fallback:", err.message);
                try {
                    const quizRes = await generateQuiz(title, description, target.url, intuitionText, 8, transcriptText);
                    const fallbackCards = (quizRes.questions || []).map(q => ({
                        question: q.question,
                        answer: q.answer || (q.options && q.options[0]) || ''
                    }));
                    if (fallbackCards.length > 0) {
                        await cacheService.set(cacheKey, fallbackCards, 30 * 86400);
                    }
                    return fallbackCards;
                } catch (fallbackErr) {
                    console.error("[Flashcards] Fallback also failed:", fallbackErr.message);
                    return [];
                }
            }
        })();

        inFlightFlashcardRequests.set(inFlightKey, generateTask);
        try {
            questions = await generateTask;
        } finally {
            inFlightFlashcardRequests.delete(inFlightKey);
        }

        res.status(200).json({
            questions: questions || [],
            title: target?.name || 'Flashcards'
        });
    } catch (error) {
        console.error("Get Quiz Flashcards Error:", error);
        res.status(500).json({ error: error.message });
    }
};

module.exports = {
    getQuizList,
    startQuiz,
    submitQuiz,
    getCertificates,
    getActivityGraph,
    getQuizHistory,
    getQuizHistoryDetails,
    verifyCertificate,
    deleteQuizHistory,
    getQuizFlashcards,
};
