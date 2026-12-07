const axios = require('axios');
const cacheService = require('./cache.service');

/**
 * Extracts the YouTube video ID from a URL or raw ID.
 */
const extractVideoId = (url) => {
    if (!url) return null;
    // Already a bare 11-char ID
    if (/^[a-zA-Z0-9_-]{11}$/.test(url.trim())) return url.trim();
    try {
        const urlObj = new URL(url);
        if (urlObj.hostname === 'youtu.be') return urlObj.pathname.slice(1).split('?')[0];
        return urlObj.searchParams.get('v') || null;
    } catch {
        const match = url.match(/(?:v=|youtu\.be\/|embed\/)([a-zA-Z0-9_-]{11})/);
        return match ? match[1] : null;
    }
};

/**
 * Decode HTML entities in transcript text.
 */
const decodeEntities = (str) =>
    str
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&apos;/g, "'")
        .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(parseInt(code, 10)));

/**
 * Fetch caption tracks list using YouTube's InnerTube API (no API key needed).
 */
const getCaptionTracks = async (videoId) => {
    const INNERTUBE_URL = 'https://www.youtube.com/youtubei/v1/player?prettyPrint=false';
    const CLIENT_VERSION = '20.10.38';

    const response = await axios.post(
        INNERTUBE_URL,
        {
            context: {
                client: {
                    clientName: 'ANDROID',
                    clientVersion: CLIENT_VERSION,
                },
            },
            videoId,
        },
        {
            headers: {
                'Content-Type': 'application/json',
                'User-Agent': `com.google.android.youtube/${CLIENT_VERSION} (Linux; U; Android 14)`,
            },
            timeout: 8000,
        }
    );

    const tracks =
        response.data?.captions?.playerCaptionsTracklistRenderer?.captionTracks;
    return Array.isArray(tracks) ? tracks : [];
};

/**
 * Fetch and parse caption XML from a track baseUrl.
 */
const parseCaptionXml = (xml, langCode) => {
    const segments = [];
    // Match both old <text> and new <p t="..." d="..."> formats
    const oldFormat = /<text start="([^"]*)" dur="([^"]*)">([^<]*)<\/text>/g;
    const newFormat = /<p\s+t="(\d+)"\s+d="(\d+)"[^>]*>([\s\S]*?)<\/p>/g;

    let match;
    // Try new format first (<p t="ms" d="ms">)
    while ((match = newFormat.exec(xml)) !== null) {
        const raw = match[3].replace(/<[^>]+>/g, '').trim();
        const text = decodeEntities(raw);
        const offsetMs = parseInt(match[1], 10);
        if (text) {
            segments.push({
                text,
                offset: offsetMs,
                offsetSec: offsetMs / 1000,
                lang: langCode
            });
        }
    }

    // Fallback to old format (<text start="sec" dur="sec">) if nothing found
    if (segments.length === 0) {
        while ((match = oldFormat.exec(xml)) !== null) {
            const text = decodeEntities(match[3]).trim();
            const offsetSec = parseFloat(match[1]);
            if (text) {
                segments.push({
                    text,
                    offset: offsetSec,
                    offsetSec,
                    lang: langCode
                });
            }
        }
    }

    return segments;
};

/**
 * Detect the spoken language from transcript text using Unicode block heuristics.
 */
const detectLanguage = (text) => {
    if (/[\u0900-\u097F]/.test(text)) return 'Hindi';
    if (/[\u0B80-\u0BFF]/.test(text)) return 'Tamil';
    if (/[\u0C00-\u0C7F]/.test(text)) return 'Telugu';
    if (/[\u0C80-\u0CFF]/.test(text)) return 'Kannada';
    if (/[\u0600-\u06FF]/.test(text)) return 'Arabic';
    if (/[\u4E00-\u9FFF]/.test(text)) return 'Chinese';
    if (/[\u3040-\u30FF]/.test(text)) return 'Japanese';
    if (/[\uAC00-\uD7AF]/.test(text)) return 'Korean';
    return 'English';
};

/**
 * Main export: Fetches the YouTube transcript for a given video URL.
 * Returns: { transcript, language, isFallback, reason }
 *
 * No API key needed. Uses YouTube's public InnerTube endpoint.
 * Gracefully falls back if transcripts are disabled or unavailable.
 */
const fetchTranscript = async (url, videoId = null) => {
    const vid = videoId || extractVideoId(url);
    if (!vid) {
        return { transcript: null, language: null, isFallback: true, reason: 'Could not extract video ID' };
    }

    try {
        const tracks = await getCaptionTracks(vid);

        if (!tracks || tracks.length === 0) {
            return { transcript: null, language: null, isFallback: true, reason: 'No caption tracks found' };
        }

        // Prefer manual captions over auto-generated; pick first available
        const preferred =
            tracks.find((t) => !t.kind || t.kind !== 'asr') || // manual first
            tracks[0]; // then auto-generated

        const langCode = preferred.languageCode || 'unknown';
        const captionUrl = preferred.baseUrl;

        const captionResponse = await axios.get(captionUrl, {
            headers: { 'User-Agent': 'Mozilla/5.0' },
            timeout: 8000,
        });

        const segments = parseCaptionXml(captionResponse.data, langCode);

        if (!segments || segments.length === 0) {
            return { transcript: null, language: null, isFallback: true, reason: 'Empty caption data received' };
        }

        const fullText = segments.map((s) => s.text).join(' ').trim();
        const language = detectLanguage(fullText) || langCode;

        // Increase to ~250,000 chars (~60k-80k tokens) to support full 4-5 hour deep-dive lectures
        const transcript = fullText.slice(0, 250000);

        console.log(`[Transcript] ✅ Fetched ${transcript.length} chars | lang: ${language} | tracks available: ${tracks.length}`);

        return { transcript, language, isFallback: false };

    } catch (error) {
        console.warn(`[Transcript] ⚠️  Could not fetch transcript for ${vid}: ${error.message}`);
        return { transcript: null, language: null, isFallback: true, reason: error.message };
    }
};

/**
 * Fetch and cache timestamped transcript segments for a video ID.
 */
const fetchTranscriptSegments = async (url, videoId = null) => {
    const vid = videoId || extractVideoId(url);
    if (!vid) {
        return { segments: [], language: null, isFallback: true, reason: 'Could not extract video ID' };
    }

    const cacheKey = `video:transcript_segments:v1:${vid}`;
    try {
        const cached = await cacheService.get(cacheKey);
        if (cached && Array.isArray(cached.segments) && cached.segments.length > 0) {
            return { segments: cached.segments, language: cached.language, isFallback: false };
        }
    } catch (_) {}

    try {
        const tracks = await getCaptionTracks(vid);
        if (!tracks || tracks.length === 0) {
            return { segments: [], language: null, isFallback: true, reason: 'No caption tracks found' };
        }

        const preferred = tracks.find((t) => !t.kind || t.kind !== 'asr') || tracks[0];
        const langCode = preferred.languageCode || 'unknown';
        const captionResponse = await axios.get(preferred.baseUrl, {
            headers: { 'User-Agent': 'Mozilla/5.0' },
            timeout: 8000,
        });

        const segments = parseCaptionXml(captionResponse.data, langCode);
        if (!segments || segments.length === 0) {
            return { segments: [], language: null, isFallback: true, reason: 'Empty caption data received' };
        }

        const fullText = segments.map((s) => s.text).join(' ').trim();
        const language = detectLanguage(fullText) || langCode;

        await cacheService.set(cacheKey, { segments, language }, 86400).catch(() => {});
        return { segments, language, isFallback: false };
    } catch (error) {
        console.warn(`[Transcript] ⚠️  Could not fetch transcript segments for ${vid}: ${error.message}`);
        return { segments: [], language: null, isFallback: true, reason: error.message };
    }
};

/**
 * Fetch transcript sliced strictly to a specific [startSeconds, endSeconds] video part window.
 */
const getTranscriptSlice = async (url, videoId = null, startSeconds = 0, endSeconds = 0) => {
    const res = await fetchTranscriptSegments(url, videoId);
    if (res.isFallback || !res.segments.length) {
        return { transcript: null, language: null, isFallback: true, reason: res.reason };
    }

    const start = Math.max(0, Number(startSeconds) - 15);
    const end = Number(endSeconds) > startSeconds ? Number(endSeconds) + 15 : Number.MAX_SAFE_INTEGER;
    const sliced = res.segments.filter((seg) => {
        const sec = typeof seg.offsetSec === 'number' ? seg.offsetSec : Number(seg.offset) || 0;
        return sec >= start && sec <= end;
    });

    if (sliced.length === 0) {
        return { transcript: null, language: res.language, isFallback: true, reason: 'No transcript segments in part range' };
    }

    const text = sliced.map((s) => s.text).join(' ').trim().slice(0, 180000);
    return {
        transcript: text,
        language: res.language,
        isFallback: !text
    };
};

module.exports = { fetchTranscript, fetchTranscriptSegments, getTranscriptSlice, extractVideoId };

