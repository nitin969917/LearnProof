const { GoogleGenerativeAI } = require('@google/generative-ai');
const { GoogleGenAI } = require('@google/genai');
const path = require('path');
const fs = require('fs');
const os = require('os');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });
const { fetchTranscript } = require('./transcript.service');
const { translate } = require('google-translate-api-x');

// Legacy AI Studio client
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');

// Modern Google GenAI clients
let vertexAIClient = null;
if (process.env.GCP_PROJECT_ID) {
    if (!process.env.GOOGLE_APPLICATION_CREDENTIALS && process.env.GCP_SERVICE_ACCOUNT_KEY) {
        try {
            const tempKeyPath = path.join(os.tmpdir(), 'gcp-vertex-key.json');
            fs.writeFileSync(tempKeyPath, process.env.GCP_SERVICE_ACCOUNT_KEY.trim());
            process.env.GOOGLE_APPLICATION_CREDENTIALS = tempKeyPath;
            console.log(`[Vertex AI] Auto-configured GOOGLE_APPLICATION_CREDENTIALS using GCP_SERVICE_ACCOUNT_KEY at: ${tempKeyPath}`);
        } catch (err) {
            console.error('[Vertex AI] Failed to write temporary GCP service account key:', err.message);
        }
    }
    console.log(`[Vertex AI] Initializing client for project: ${process.env.GCP_PROJECT_ID} in location: ${process.env.GCP_LOCATION || 'us-central1'}`);
    vertexAIClient = new GoogleGenAI({
        enterprise: true,
        project: process.env.GCP_PROJECT_ID,
        location: process.env.GCP_LOCATION || 'us-central1'
    });
}

// Google AI Studio unified GenAI client with API key (fast, reliable backup)
let aiStudioGenAIClient = null;
if (process.env.GEMINI_API_KEY) {
    aiStudioGenAIClient = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
}

/**
 * Helper to call Gemini content generation using Vertex AI or Google AI Studio GenAI SDK.
 */
const generateGeminiContent = async (modelName, contents, config = {}) => {
    const timeoutMs = config.timeout || 40000; // 40s max timeout for fast response & swift fallback

    // Normalize contents: ensure clean string format to avoid SDK 400 serialization errors
    let normalizedContents = contents;
    if (Array.isArray(contents) && contents.length > 0) {
        if (typeof contents[0] === 'string') {
            normalizedContents = contents.join('\n');
        } else if (contents[0]?.parts && Array.isArray(contents[0].parts)) {
            normalizedContents = contents[0].parts.map(p => p.text || '').join('\n');
        }
    }

    const callPromise = (async () => {
        // 1. Try Google Vertex AI (Credits) if configured with a 12s fast-failover timeout
        if (vertexAIClient) {
            try {
                console.log(`[Google Vertex AI Credits] Calling model: ${modelName}`);
                const vertexCall = vertexAIClient.models.generateContent({
                    model: modelName,
                    contents: normalizedContents,
                    config: {
                        maxOutputTokens: config.maxOutputTokens || 8192,
                        temperature: config.temperature,
                        responseMimeType: config.responseMimeType,
                        ...(config.thinkingBudget !== undefined ? { thinkingConfig: { thinkingBudget: config.thinkingBudget } } : {}),
                    }
                });
                const vertexTimeout = new Promise((_, reject) => 
                    setTimeout(() => reject(new Error('Vertex AI internal timeout')), 12000)
                );
                const response = await Promise.race([vertexCall, vertexTimeout]);
                if (response && response.text) return response.text;
            } catch (vertexErr) {
                console.warn(`[Google Vertex AI Credits] ${modelName} failed (${vertexErr.message}), falling back to Google AI Studio GenAI SDK...`);
            }
        }

        // 2. Google AI Studio GenAI Client (Fast API Key fallback)
        if (aiStudioGenAIClient) {
            console.log(`[Google AI Studio] Calling model: ${modelName}`);
            try {
                const response = await aiStudioGenAIClient.models.generateContent({
                    model: modelName,
                    contents: normalizedContents,
                    config: {
                        maxOutputTokens: config.maxOutputTokens || 8192,
                        temperature: config.temperature,
                        responseMimeType: config.responseMimeType,
                        ...(config.thinkingBudget !== undefined ? { thinkingConfig: { thinkingBudget: config.thinkingBudget } } : {}),
                    }
                });
                if (response && response.text) return response.text;
            } catch (studioErr) {
                console.warn(`[Google AI Studio] ${modelName} failed:`, studioErr.message);
                if (genAI) {
                    const model = genAI.getGenerativeModel({
                        model: modelName,
                        generationConfig: {
                            maxOutputTokens: config.maxOutputTokens || 8192,
                            temperature: config.temperature,
                            responseMimeType: config.responseMimeType
                        }
                    });
                    const result = await model.generateContent(normalizedContents);
                    return result.response.text();
                }
                throw studioErr;
            }
        }

        // 3. Legacy genAI client fallback
        if (genAI) {
            const model = genAI.getGenerativeModel({
                model: modelName,
                generationConfig: {
                    maxOutputTokens: config.maxOutputTokens || 8192,
                    temperature: config.temperature,
                    responseMimeType: config.responseMimeType
                }
            });
            const result = await model.generateContent(normalizedContents);
            return result.response.text();
        }

        throw new Error(`All Gemini providers failed for ${modelName}`);
    })();

    const timeoutPromise = new Promise((_, reject) => {
        setTimeout(() => reject(new Error(`Gemini request timed out after ${timeoutMs}ms`)), timeoutMs);
    });

    return Promise.race([callPromise, timeoutPromise]);
};


const MODELS = {
    // Primary Active Models (Tested on Vertex AI Credits for essential-rider-500415-u6)
    GEMINI_FLASH_LITE: 'gemini-2.5-flash-lite', // Sub-second (<1s) response time on Vertex AI
    GEMINI_FLASH: 'gemini-2.5-flash',           // Fast, balanced, LaTeX & code reasoning (~2s)
    GEMINI_PRO: 'gemini-2.5-pro',               // Deep reasoning target

    // Aliases and future migration targets
    GEMINI_2_5_FLASH_LITE: 'gemini-2.5-flash-lite',
    GEMINI_2_5_FLASH: 'gemini-2.5-flash',
    GEMINI_2_5_PRO: 'gemini-2.5-pro',
    GEMINI_2_5: 'gemini-2.5-flash-lite',
    GEMINI_3: 'gemini-2.5-flash',
    GEMINI_2_5_LITE: 'gemini-2.5-flash-lite',
    GEMINI_3_FLASH_LITE: 'gemini-3.1-flash-lite',
    GEMINI_3_FLASH: 'gemini-3.5-flash',

    // Open-source / Alternative fallbacks
    GROQ_LLAMA_70B: 'openai/gpt-oss-120b',
    GROQ_LLAMA_8B: 'qwen/qwen3.8-27b',
    GROQ_QWEN_32B: 'qwen/qwen3.6-27b',
    GROQ_LLAMA_4_MAVERICK: 'openai/gpt-oss-20b',
    OPENROUTER_MODEL: 'openrouter/free',
    CEREBRAS_MODEL: 'gpt-oss-120b'
};

const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
const OPENROUTER_API_URL = 'https://openrouter.ai/api/v1/chat/completions';
const CEREBRAS_API_URL = 'https://api.cerebras.ai/v1/chat/completions';

/**
 * Repair common AI JSON formatting quirks:
 * - Unescaped or partially-escaped backslashes in LaTeX equations (e.g., \log, \sum, \frac, \tan, \right, \beta)
 * - Trailing commas before closing brackets or braces
 */
const repairAIJSONString = (raw) => {
    if (!raw || typeof raw !== 'string') return '';
    return raw
        // Normalize odd backslash runs of length >= 3 before letters (e.g. \\\frac -> \\frac) while leaving even runs untouched
        .replace(/\\+(?=[a-zA-Z])/g, (run) => (run.length >= 3 && run.length % 2 === 1 ? '\\'.repeat(run.length - 1) : run))
        // Escape single backslashes before LaTeX commands starting with JSON control letters (b, f, n, r, t)
        .replace(/(^|[^\\])\\(?=(?:frac|flat|tan|times|theta|tau|text|triangle|tilde|top|therefore|to\b|right|rho|rangle|rightarrow|beta|bar|binom|begin|big|bmatrix|bold|bullet|neq|nabla|nu\b|not\b|natural))/g, '$1\\\\')
        // Fix remaining unescaped backslashes that are not valid JSON escape sequences (\", \\, \/, \b, \f, \n, \r, \t, \uXXXX)
        .replace(/\\(?!["\\/bfnrt]|u[0-9a-fA-F]{4})/g, () => '\\\\')
        // Remove trailing commas before closing brackets or braces
        .replace(/,\s*([\]}])/g, '$1');
};

/**
 * Repairs JSON-unescaped control characters inside already-parsed AI JSON strings
 * (e.g., "\f" + "rac" -> "\frac", "\t" + "an" -> "\tan", "\r" + "ight" -> "\right").
 */
const restoreLatexControlChars = (value) => {
    if (typeof value === 'string') {
        return value
            // Broken \frac from \f -> \u000c (with optional stray backslash/spaces before it)
            .replace(/\\*\s*\x0crac(?=\{|\b)/g, '\\frac')
            .replace(/\\+\s+rac(?=\{)/g, '\\frac')
            .replace(/\x0c/g, '')
            // Broken \beta, \bar, \binom, \begin from \b -> \u0008
            .replace(/\\*\s*\x08(eta|ar|inom|egin|ig|matrix|old)\b/g, '\\b$1')
            .replace(/\x08/g, '')
            // Broken \tan, \times, \theta, \tau, \text, \to from \t -> \u0009
            .replace(/\\*\x09(an\b|an\^|an\(|imes|heta|au\b|ext\{|riangle|ilde)/g, '\\t$1')
            // Broken \right, \rho, \rightarrow from \r -> \u000d
            .replace(/\\*\x0d(ight|ho\b|angle|ightarrow)/g, '\\r$1')
            // Broken \nu, \neq, \nabla from \n -> \u000a inside inline math
            .replace(/\\+\x0a(eq|abla|u\b)/g, '\\n$1');
    }
    if (Array.isArray(value)) {
        return value.map(restoreLatexControlChars);
    }
    if (value && typeof value === 'object') {
        const out = {};
        for (const [k, v] of Object.entries(value)) {
            out[k] = restoreLatexControlChars(v);
        }
        return out;
    }
    return value;
};

/**
 * Clean AI JSON response (removes ```json ... ``` blocks if present and handles LaTeX escapes)
 */
const cleanAIJSON = (text) => {
    if (!text || typeof text !== 'string') return null;
    const trimmed = text.trim();
    const jsonMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/);
    const cleaned = jsonMatch ? jsonMatch[1].trim() : trimmed;

    let parsed = null;

    // Attempt 1: Direct JSON.parse
    try {
        parsed = JSON.parse(cleaned);
    } catch (_) {
        // Attempt 2: Parse with LaTeX backslash & trailing comma repair
        try {
            parsed = JSON.parse(repairAIJSONString(cleaned));
        } catch (_) {
            // Attempt 3: Substring extraction from first '[' to last ']'
            const start = cleaned.indexOf('[');
            const end = cleaned.lastIndexOf(']');
            if (start !== -1 && end > start) {
                const sub = cleaned.substring(start, end + 1);
                try {
                    parsed = JSON.parse(repairAIJSONString(sub));
                } catch (e3) {
                    console.error("Deep parse failed for AI JSON array:", e3.message);
                }
            }

            // Attempt 4: Substring extraction from first '{' to last '}'
            if (!parsed) {
                const oStart = cleaned.indexOf('{');
                const oEnd = cleaned.lastIndexOf('}');
                if (oStart !== -1 && oEnd > oStart) {
                    const oSub = cleaned.substring(oStart, oEnd + 1);
                    try {
                        parsed = JSON.parse(repairAIJSONString(oSub));
                    } catch (e4) {
                        console.error("Deep parse failed for AI JSON object:", e4.message);
                    }
                }
            }
        }
    }

    if (!parsed) {
        console.error("Failed to parse AI JSON. String was:\n", text.slice(0, 400));
        throw new Error("Invalid JSON structure returned by AI");
    }

    parsed = restoreLatexControlChars(parsed);

    // If the AI returned an object containing the array instead of just the array
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const findFirstArray = (obj) => {
            if (Array.isArray(obj)) return obj;
            if (obj && typeof obj === 'object') {
                for (const key of Object.keys(obj)) {
                    if (Array.isArray(obj[key])) return obj[key];
                    const nested = findFirstArray(obj[key]);
                    if (Array.isArray(nested)) return nested;
                }
            }
            return null;
        };
        const extractedArray = findFirstArray(parsed);
        if (extractedArray) {
            parsed = extractedArray;
        }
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
 * Detect subject category based on video metadata and transcript.
 * Supports universal educational taxonomy across all disciplines.
 */
const detectSubjectCategory = (title, description, transcriptText) => {
    const text = `${title || ''} ${description || ''} ${transcriptText ? transcriptText.slice(0, 6000) : ''}`.toLowerCase();

    const codingKeywords = [
        'code', 'coding', 'programming', 'python', 'javascript', 'typescript', 'react', 'node', 'java', 'c++',
        'golang', 'rust', 'html', 'css', 'sql', 'database', 'docker', 'kubernetes', 'api', 'git', 'github',
        'backend', 'frontend', 'fullstack', 'algorithm', 'data structure', 'leetcode', 'debugging', 'compiler',
        'machine learning', 'deep learning', 'neural network', 'devops', 'aws', 'cloud', 'linux', 'cybersecurity',
        'software engineering', 'web development', 'app development'
    ];
    const mathScienceKeywords = [
        'math', 'mathematics', 'calculus', 'algebra', 'geometry', 'physics', 'chemistry', 'quantum',
        'theorem', 'equation', 'derivative', 'integral', 'differential', 'astronomy', 'thermodynamics', 'mechanics',
        'statistics', 'probability', 'linear algebra', 'electromagnetism', 'organic chemistry', 'inorganic',
        'kinematics', 'optics', 'fluid mechanics', 'discrete math', 'trigonometry', 'vector', 'proof', 'matrix'
    ];
    const medicalKeywords = [
        'medicine', 'medical', 'anatomy', 'physiology', 'pathology', 'pharmacology', 'cardiology', 'neurology',
        'surgery', 'nursing', 'biochemistry', 'genetics', 'biology', 'immunology', 'microbiology', 'disease',
        'diagnosis', 'clinical', 'patient', 'therapy', 'symptom', 'syndrome', 'cellular', 'pediatrics', 'oncology',
        'cellular respiration', 'neuroscience', 'histology'
    ];
    const businessKeywords = [
        'finance', 'economics', 'stock market', 'investing', 'trading', 'crypto', 'accounting', 'marketing',
        'startup', 'entrepreneurship', 'business', 'strategy', 'management', 'macroeconomics', 'microeconomics',
        'valuation', 'venture capital', 'revenue', 'roi', 'balance sheet', 'supply and demand', 'corporate finance',
        'cash flow', 'financial statements'
    ];
    const lawHumanitiesKeywords = [
        'law', 'legal', 'constitution', 'statute', 'jurisprudence', 'court', 'history', 'world war', 'revolution',
        'political science', 'government', 'democracy', 'philosophy', 'sociology', 'psychology', 'literature',
        'linguistics', 'ethics', 'geography', 'international relations', 'civics', 'civilization', 'treaty',
        'precedent', 'amendment'
    ];
    const tutorialKeywords = [
        'tutorial', 'how to', 'guide', 'step by step', 'setup', 'install', 'crash course', 'walkthrough',
        'photoshop', 'figma', 'blender', 'editing', 'premiere pro', 'workflow', 'build with me', 'practical workshop',
        'tools setup', 'crafting', 'designing', 'production'
    ];

    const scores = {
        coding: 0,
        math_science: 0,
        medical_health: 0,
        business_finance: 0,
        law_humanities: 0,
        tutorial_workflow: 0,
        theory_humanities: 0
    };

    for (const kw of codingKeywords) {
        if (text.includes(kw)) scores.coding += 1;
    }
    for (const kw of mathScienceKeywords) {
        if (text.includes(kw)) scores.math_science += 1;
    }
    for (const kw of medicalKeywords) {
        if (text.includes(kw)) scores.medical_health += 1;
    }
    for (const kw of businessKeywords) {
        if (text.includes(kw)) scores.business_finance += 1;
    }
    for (const kw of lawHumanitiesKeywords) {
        if (text.includes(kw)) scores.law_humanities += 1;
    }
    for (const kw of tutorialKeywords) {
        if (text.includes(kw)) scores.tutorial_workflow += 1;
    }

    let topCategory = 'theory_humanities';
    let maxScore = 0;
    for (const [cat, sc] of Object.entries(scores)) {
        if (sc > maxScore) {
            maxScore = sc;
            topCategory = cat;
        }
    }

    const labels = {
        coding: 'Computer Science & Software Engineering',
        math_science: 'Mathematics & Physical Sciences',
        medical_health: 'Medicine, Biology & Health Sciences',
        business_finance: 'Business, Economics & Commerce',
        law_humanities: 'Law, History & Humanities',
        tutorial_workflow: 'Hands-on Applied Workshop & Tutorial',
        theory_humanities: 'Universal Academic Theory & Core Curriculum'
    };

    return { category: topCategory, label: labels[topCategory] };
};

/**
 * Resilient regex extractor to parse intuition JSON when LLMs produce unescaped quotes inside markdown content.
 */
const unescapeIntuitionRegexContent = (rawContent) => {
    if (!rawContent) return '';
    let c = rawContent;
    // Protect LaTeX commands before unescaping
    c = c.replace(/\\r(ight|ho|angle|oot|rightarrow|vert|Vert)\b/g, '___LATEX_R_$1');
    c = c.replace(/\\t(imes|heta|au|ext|o)\b/g, '___LATEX_T_$1');
    c = c.replace(/\\n(abla|u|eq|ot)\b/g, '___LATEX_N_$1');
    c = c.replace(/\\b(eta|matrix|egin|oldsymbol|ar)\b/g, '___LATEX_B_$1');
    c = c.replace(/\\f(rac|dots)\b/g, '___LATEX_F_$1');

    c = c
        .replace(/\\n/g, '\n')
        .replace(/\\r/g, '')
        .replace(/\\t/g, '\t')
        .replace(/\\"/g, '"')
        .replace(/\\\\/g, '\\');

    // Restore LaTeX commands
    c = c.replace(/___LATEX_R_(\w+)/g, '\\r$1');
    c = c.replace(/___LATEX_T_(\w+)/g, '\\t$1');
    c = c.replace(/___LATEX_N_(\w+)/g, '\\n$1');
    c = c.replace(/___LATEX_B_(\w+)/g, '\\b$1');
    c = c.replace(/___LATEX_F_(\w+)/g, '\\f$1');

    // Strip leading indentation from code fences so CommonMark never treats closing fence as indented code
    c = c.replace(/^[ \t]+(```[a-zA-Z0-9_+#-]*)/gm, '$1');
    c = c.replace(/([^\n`])\s*(```[a-zA-Z0-9_+#-]*)/g, '$1\n\n$2');
    c = c.replace(/(```(?:[a-zA-Z0-9_+#-]+)?)[ \t]+([^\n\r])/g, '$1\n\n$2');

    return c;
};

const extractIntuitionWithRegex = (text, defaultCategory = 'theory_humanities', defaultLabel = 'Theoretical Foundations & Humanities') => {
    try {
        const catMatch = text.match(/"subjectCategory"\s*:\s*"([^"]+)"/);
        const labelMatch = text.match(/"categoryLabel"\s*:\s*"([^"]+)"/);
        const timeMatch = text.match(/"estimatedReadTimeMinutes"\s*:\s*(\d+)/);

        const pageRegex = /\{\s*"pageNumber"\s*:\s*(\d+)\s*,\s*"title"\s*:\s*"([^"]+)"\s*,\s*"content"\s*:\s*"([\s\S]*?)(?="\s*\}\s*(?:,|\]))/g;
        const pages = [];
        let m;
        while ((m = pageRegex.exec(text)) !== null) {
            let content = unescapeIntuitionRegexContent(m[3]);

            pages.push({
                pageNumber: parseInt(m[1], 10),
                title: (m[2] || '').replace(/^Chapter\s*(\d+)[:\s-]*/i, 'Topic $1: ').trim() || `Topic ${pages.length + 1}`,
                content: content.trim()
            });
        }

        if (pages.length > 0) {
            return {
                subjectCategory: catMatch ? catMatch[1] : defaultCategory,
                categoryLabel: labelMatch ? labelMatch[1] : defaultLabel,
                estimatedReadTimeMinutes: timeMatch ? parseInt(timeMatch[1], 10) : Math.max(3, Math.round(text.split(/\s+/).length / 180)),
                totalPages: pages.length,
                pages: pages
            };
        }
    } catch (err) {
        console.warn("[Intuition] Regex extractor error:", err.message);
    }
    return null;
};

/**
 * Clean and parse paginated intuition JSON.
 */
const cleanIntuitionJSON = (text, defaultCategory = 'theory_humanities', defaultLabel = 'Theoretical Foundations & Humanities') => {
    if (!text || typeof text !== 'string') return null;

    let cleaned = text.trim();
    // Only strip outer code block fences if the response actually starts with ```
    if (/^\s*```/i.test(cleaned)) {
        const jsonMatch = cleaned.match(/^\s*```(?:json)?\s*([\s\S]*?)\s*```/i);
        if (jsonMatch) cleaned = jsonMatch[1].trim();
    }

    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
        cleaned = cleaned.substring(firstBrace, lastBrace + 1);
    }

    // 1. Try standard JSON.parse with LaTeX-safe backslash escape fixing
    try {
        let jsonStringToParse = cleaned;
        try {
            // Protect LaTeX commands so \f (formfeed), \r (carriage return), \b (backspace), \t (tab) aren't swallowed
            jsonStringToParse = jsonStringToParse.replace(/\\(frac|right|rho|rangle|root|rightarrow|times|theta|tau|text|to|nabla|nu|neq|not|beta|bmatrix|begin|end|boldsymbol|bar|alpha|gamma|delta|epsilon|zeta|eta|iota|kappa|lambda|mu|xi|pi|sigma|upsilon|phi|chi|psi|omega|int|sum|prod|lim|sqrt|left|pm|mp|cdot|cdots|vdots|ddots|approx|sim|le|ge|leq|geq|subset|subseteq|cup|cap|in|notin|forall|exists|infty|partial|boxed|matrix|pmatrix|vmatrix|Vmatrix|array|align|cases)\b/g, '\\\\$1');
            jsonStringToParse = jsonStringToParse.replace(/\\(?!["\\/bfnrt]|u[0-9a-fA-F]{4})/g, '\\\\');
        } catch (_) {}

        const parsed = JSON.parse(jsonStringToParse);
        if (parsed && typeof parsed === 'object' && Array.isArray(parsed.pages) && parsed.pages.length > 0) {
            const sanitizedPages = parsed.pages.map((p, idx) => {
                let pageContent = typeof p.content === 'string' ? p.content.trim() : JSON.stringify(p.content);
                // Sanitize any accidentally created control chars
                pageContent = pageContent
                    .replace(/\x0crac\b/g, '\\frac')
                    .replace(/\x0crac\{/g, '\\frac{')
                    .replace(/\x0c/g, '')
                    .replace(/\x08eta\b/g, '\\beta')
                    .replace(/\x08/g, '')
                    .replace(/\0/g, '')
                    .replace(/\\{2,}(?=(?:frac|to|text|lim|sum|int|cos|sin|tan|cot|sec|csc|ln|log|exp|infty|cdot|cdots|vdots|ddots|alpha|beta|gamma|delta|epsilon|varepsilon|zeta|eta|theta|vartheta|iota|kappa|lambda|mu|nu|xi|pi|varpi|rho|varrho|sigma|varsigma|tau|upsilon|phi|varphi|chi|psi|omega|Gamma|Delta|Theta|Lambda|Xi|Pi|Sigma|Upsilon|Phi|Psi|Omega|left|right|quad|qquad|sqrt|times|div|pm|mp|le|ge|leq|geq|ne|neq|approx|sim|simeq|cong|partial|nabla|subset|subseteq|supset|supseteq|in|notin|cap|cup|forall|exists|neg|vee|wedge|boxed|begin|end|over|matrix|pmatrix|bmatrix|vmatrix|Vmatrix|cases|align|aligned|gather|gathered|equiv|parallel|perp|circ|bullet|star|ast|prime|hat|bar|tilde|vec|dot|ddot)\b)/g, () => '\\');

                // Normalize code fences so closing fences with indentation don't break CommonMark
                pageContent = pageContent.replace(/^[ \t]+(```[a-zA-Z0-9_+#-]*)/gm, '$1');
                pageContent = pageContent.replace(/([^\n`])\s*(```[a-zA-Z0-9_+#-]*)/g, '$1\n\n$2');
                pageContent = pageContent.replace(/(```(?:[a-zA-Z0-9_+#-]+)?)[ \t]+([^\n\r])/g, '$1\n\n$2');

                return {
                    pageNumber: p.pageNumber || (idx + 1),
                    title: p.title ? p.title.replace(/^Chapter\s*(\d+)[:\s-]*/i, 'Topic $1: ').trim() : `Topic ${idx + 1}`,
                    content: pageContent
                };
            });
            return {
                subjectCategory: parsed.subjectCategory || defaultCategory,
                categoryLabel: parsed.categoryLabel || defaultLabel,
                estimatedReadTimeMinutes: parsed.estimatedReadTimeMinutes || Math.max(3, Math.round(cleaned.split(/\s+/).length / 180)),
                totalPages: sanitizedPages.length,
                pages: sanitizedPages
            };
        }
    } catch (e) {
        console.warn("[Intuition] Standard JSON.parse failed, trying resilient regex extraction:", e.message);
    }

    // 2. Fallback to resilient regex extraction
    const regexParsed = extractIntuitionWithRegex(cleaned, defaultCategory, defaultLabel);
    if (regexParsed) {
        console.log(`[Intuition] Regex extractor recovered ${regexParsed.pages.length} chapters successfully!`);
        return regexParsed;
    }

    return null;
};


/**
 * Helper to call OpenRouter API (OpenAI compatible)
 */
async function callOpenRouter(prompt, jsonMode = false, temperature = 0.1) {
    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey || apiKey === "PASTE_YOUR_OPENROUTER_API_KEY_HERE") {
        throw new Error("OPENROUTER_API_KEY is not configured");
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000); // 15 seconds timeout

    try {
        const response = await fetch(OPENROUTER_API_URL, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${apiKey}`,
                'Content-Type': 'application/json',
                'HTTP-Referer': 'https://learnproof.vercel.app', // Required by OpenRouter
                'X-Title': 'LearnProof'
            },
            body: JSON.stringify({
                model: MODELS.OPENROUTER_MODEL,
                messages: [{ role: 'user', content: prompt }],
                response_format: jsonMode ? { type: "json_object" } : undefined,
                temperature: temperature,
                frequency_penalty: 0.5, // Prevent looping/repetition
                presence_penalty: 0.3,
                max_tokens: 8000
            }),
            signal: controller.signal
        });

        clearTimeout(timeoutId);

        if (!response.ok) {
            const err = await response.json();
            throw new Error(`OpenRouter API Error: ${err.error?.message || response.statusText}`);
        }

        const data = await response.json();
        if (!data || !data.choices || !data.choices[0] || !data.choices[0].message || typeof data.choices[0].message.content !== 'string') {
            throw new Error(`OpenRouter returned unexpected format: ${JSON.stringify(data)}`);
        }
        return data.choices[0].message.content;
    } catch (error) {
        clearTimeout(timeoutId);
        throw error;
    }
}

/**
 * Helper to call Groq API (OpenAI compatible)
 */
async function callGroq(prompt, jsonMode = false, model = MODELS.GROQ_LLAMA_70B, temperature = 0.1) {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey || apiKey === "PASTE_YOUR_GROQ_API_KEY_HERE") {
        throw new Error("GROQ_API_KEY is not configured");
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000); // 15 seconds timeout

    try {
        const response = await fetch(GROQ_API_URL, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${apiKey}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                model: model,
                messages: [{ role: 'user', content: prompt }],
                response_format: jsonMode ? { type: "json_object" } : undefined,
                temperature: temperature,
                frequency_penalty: 0.5, // Prevent looping/repetition
                presence_penalty: 0.3,
                max_tokens: 8000
            }),
            signal: controller.signal
        });

        clearTimeout(timeoutId);

        if (!response.ok) {
            const err = await response.json();
            throw new Error(`Groq API Error: ${err.error?.message || response.statusText}`);
        }

        const data = await response.json();
        return data.choices[0].message.content;
    } catch (error) {
        clearTimeout(timeoutId);
        throw error;
    }
}

/**
 * Helper to call Cerebras API (OpenAI compatible)
 */
async function callCerebras(prompt, jsonMode = false, temperature = 0.1) {
    const apiKey = process.env.CEREBRAS_API_KEY;
    if (!apiKey || apiKey === "PASTE_YOUR_CEREBRAS_API_KEY_HERE") {
        throw new Error("CEREBRAS_API_KEY is not configured");
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000); // 15 seconds timeout

    try {
        const response = await fetch(CEREBRAS_API_URL, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${apiKey}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                model: MODELS.CEREBRAS_MODEL,
                messages: [{ role: 'user', content: prompt }],
                response_format: jsonMode ? { type: "json_object" } : undefined,
                temperature: temperature,
                frequency_penalty: 0.5, // Prevent looping/repetition
                presence_penalty: 0.3,
                max_tokens: 8000
            }),
            signal: controller.signal
        });

        clearTimeout(timeoutId);

        if (!response.ok) {
            const err = await response.json();
            throw new Error(`Cerebras API Error: ${err.error?.message || response.statusText}`);
        }

        const data = await response.json();
        
        if (!data.choices || !data.choices[0] || !data.choices[0].message || data.choices[0].message.content === undefined || data.choices[0].message.content === null) {
            throw new Error("Cerebras returned an empty response or was interrupted");
        }

        return data.choices[0].message.content;
    } catch (error) {
        clearTimeout(timeoutId);
        throw error;
    }
}

/**
 * Generate quiz using Gemini. Mimics quiz_generator.py logic but with actual AI.
 */
/**
 * Generate quiz strictly grounded in the video/lecture source material.
 * Supports both pre-generated intuition notes OR direct lecture transcript/multimodal video for ultra-fast generation.
 */
const generateQuiz = async (title, description, url = null, intuitionText = null, numQuestions = 10, directSourceText = null) => {
    // 1. Check if intuitionText is JSON with pages, extract all chapters
    let parsedNotes = null;
    try {
        if (typeof intuitionText === 'string' && intuitionText.trim().startsWith('{')) {
            parsedNotes = JSON.parse(intuitionText);
        }
    } catch (e) {}

    let processedSource = null;
    let multiChapterInstructions = '';

    if (parsedNotes && Array.isArray(parsedNotes.pages) && parsedNotes.pages.length > 0) {
        processedSource = parsedNotes.pages
            .map(p => `### ${p.title}\n${p.content}`)
            .join('\n\n---\n\n');

        multiChapterInstructions = `
      - MULTI-CHAPTER COVERAGE: The provided study notes contain ${parsedNotes.pages.length} distinct chapters. You MUST distribute your questions evenly across ALL chapters (at least 1-2 questions from each chapter) to thoroughly test the student's mastery across the entire video.
        `;
    } else if (intuitionText && typeof intuitionText === 'string' && intuitionText.trim()) {
        processedSource = intuitionText.trim();
    } else if (directSourceText && typeof directSourceText === 'string' && directSourceText.trim()) {
        // Fast path: Grounding directly from the lecture transcript
        processedSource = directSourceText.length > 50000 
            ? `${directSourceText.slice(0, 25000)}\n\n[... Lecture Continuation ...]\n\n${directSourceText.slice(-25000)}` 
            : directSourceText;
    }

    const isMultimodalQuiz = !processedSource && !!url && (!!vertexAIClient || !!aiStudioGenAIClient);

    const sourceSection = processedSource 
        ? `\n=== ACTUAL LECTURE SOURCE MATERIAL (MANDATORY GROUND TRUTH) ===\n${processedSource}\n=== END OF LECTURE SOURCE MATERIAL ===\n`
        : (isMultimodalQuiz 
            ? `\n(You have been provided with the direct YouTube video link. Watch the video frames, listen to the speaker's audio, and ground every question strictly in what is taught.)\n`
            : null);

    if (!sourceSection) {
        console.warn(`[Quiz] Neither intuition, transcript, nor direct video available for ${title}.`);
    }

    const quizPrompt = `
      Act as an expert university educator. Based EXCLUSIVELY on the provided lecture source material below, generate a highly comprehensive, challenging, and DIVERSE quiz with BETWEEN 8 and 10 multiple-choice questions (STRICTLY AT MOST 10). 
      
      STRICT CONSTRAINTS (ZERO OUTSIDE HALLUCINATION):
      - 100% GROUNDED IN LECTURE: Every single question and answer MUST be factually and conceptually verifiable directly from the lecture material provided.
      - ABSOLUTELY NO OUTSIDE TOPICS: Do NOT test any concepts, libraries, formulas, or historical facts that were NOT explicitly mentioned or explained in the lecture.
      - EVERY question must be unique. Do NOT repeat the same concept or wording across questions.
      - Each question must cover a different sub-topic, technical detail, or specific insight from the lecture.
      - Vary the question types across the lecture: 
        1. 25% Conceptual (High-level principles taught by the instructor)
        2. 25% Fact-based (Specific definitions, formulas, or syntax explicitly shown)
        3. 25% Scenario-based (Applying what the instructor demonstrated)
        4. 25% Analysis-based (Comparison, debugging, or tradeoffs explained)
      ${multiChapterInstructions}
      It is absolutely critical that every single question is directly derived from the concepts explained in the lecture source material below.
      
      Title: ${title}
      URL: ${url || 'Not provided'}
      Description: ${description}
      ${sourceSection || ''}
      
      Format the output as a JSON array of objects, where each object has:
      - "question": The question text
      - "options": An array of 4 strings
      - "answer": The exact full text string of the correct option (MUST exactly match one of the 4 strings in 'options'. DO NOT just return the letter A/B/C/D)
      - MATHEMATICAL FORMULAS: Whenever questions or options contain mathematical formulas, equations, or symbols (derivatives, integrals, fractions, powers, series, limits, Greek letters), format them using clean, standard LaTeX enclosed in single dollar signs like $f(x) = \\sum_{n=0}^{\\infty} \\frac{f^{(n)}(a)}{n!} (x-a)^n$ or $e^x$. Always escape backslashes in JSON (e.g. "\\\\sum", "\\\\frac").
      - CODE & PROGRAMMING IDENTIFIERS: Whenever questions or options refer to programming variables, code expressions, or syntax (e.g. \`largest_element\`, \`nums[i] <= k * nums[j]\`, \`min_val\`, \`O(N log N)\`), enclose them in inline backticks (\`...\`). Do NOT put dollar signs inside code backticks.
      
      Respond ONLY with the JSON array. No preamble, no markdown blocks.
    `;

    // Helper to deduplicate locally after AI response
    const deduplicateQuestions = (qs) => {
        if (!Array.isArray(qs)) return qs;
        const seen = new Set();
        return qs.filter(q => {
            const normalized = q.question.trim().toLowerCase();
            if (seen.has(normalized)) return false;
            seen.add(normalized);
            return true;
        });
    };

    // Priority: Fast Gemini models first for instant ~1-3s response time, with robust fallbacks
    const chain = [
        { type: 'gemini', model: MODELS.GEMINI_FLASH_LITE },
        { type: 'gemini', model: MODELS.GEMINI_FLASH },
        { type: 'groq', model: MODELS.GROQ_LLAMA_70B }
    ];

    for (const provider of chain) {
        try {
            const providerName = provider.type === 'groq' ? provider.model : (provider.type === 'cerebras' ? MODELS.CEREBRAS_MODEL : (provider.type === 'openrouter' ? MODELS.OPENROUTER_MODEL : provider.model));
            console.log(`[Quiz] Attempting with ${providerName}...`);
            let text;
            if (provider.type === 'gemini') {
                text = await generateGeminiContent(provider.model, quizPrompt, {
                    responseMimeType: "application/json",
                    maxOutputTokens: 2500,
                    temperature: 0.3
                });
            } else if (provider.type === 'groq') {
                text = await callGroq(quizPrompt, true, provider.model, 0.3);
            } else if (provider.type === 'cerebras') {
                text = await callCerebras(quizPrompt, true, 0.3);
            } else if (provider.type === 'openrouter') {
                text = await callOpenRouter(quizPrompt, true, 0.3);
            }

            const rawQs = cleanAIJSON(text);
            const cleanQs = deduplicateQuestions(rawQs);

            if (!Array.isArray(cleanQs) || cleanQs.length === 0) {
                throw new Error("AI did not return a valid array of questions");
            }

            return {
                questions: cleanQs,
                isFallback: provider.model !== MODELS.GEMINI_FLASH_LITE && provider.model !== MODELS.GEMINI_3_FLASH_LITE,
                isSystemFallback: false
            };
        } catch (error) {
            const providerName = provider.type === 'groq' ? provider.model : (provider.type === 'cerebras' ? MODELS.CEREBRAS_MODEL : (provider.type === 'openrouter' ? MODELS.OPENROUTER_MODEL : provider.model));
            console.warn(`[Quiz] ${providerName} failed:`, error.message);
            if (provider === chain[chain.length - 1]) throw error; // Re-throw if last in chain
        }
    }
};

/**
 * Fast dedicated Flashcard generator (~1-2s response time)
 * Generates concise question + answer pairs without slow 4-distractor choices.
 */
const generateFlashcards = async (title, description, url = null, intuitionText = null, numCards = 8, directSourceText = null) => {
    let sourceContent = '';
    if (intuitionText && typeof intuitionText === 'string') {
        try {
            if (intuitionText.trim().startsWith('{')) {
                const parsed = JSON.parse(intuitionText);
                if (Array.isArray(parsed?.pages) && parsed.pages.length > 0) {
                    sourceContent = parsed.pages.map(p => `### ${p.title}\n${p.content}`).join('\n\n');
                }
            }
        } catch (_) {}
        if (!sourceContent) sourceContent = intuitionText;
    } else if (directSourceText && typeof directSourceText === 'string') {
        sourceContent = directSourceText;
    }

    if (sourceContent && sourceContent.length > 12000) {
        sourceContent = sourceContent.slice(0, 12000);
    }

    const flashcardsPrompt = `
      Act as an expert educator. Based EXCLUSIVELY on the lecture source material below, generate exactly ${numCards} high-yield study flashcards for quick revision and active recall.
      
      STRICT CONSTRAINTS:
      - Grounded 100% in the provided material (definitions, formulas, key insights, syntax, algorithmic concepts).
      - Do NOT include multiple-choice options or distractors.
      - "question": A sharp, clear, specific question or concept prompt.
      - "answer": A direct, concise, and accurate answer (1-2 sentences maximum).
      - MATHEMATICAL FORMULAS: Format in LaTeX inside dollar signs like $O(N \\log N)$ or $\\sum_{i=1}^n x_i$. Always escape backslashes in JSON (e.g. "\\\\sum", "\\\\frac").
      - CODE & VARIABLES: Enclose in inline backticks like \`nums[i]\` or \`binary_search()\`.
      
      Title: ${title}
      Context:
      ${sourceContent || description || 'Lecture video on ' + title}
      
      Format the output as a raw JSON array of objects:
      [
        {
          "question": "Question text?",
          "answer": "Concise answer"
        }
      ]
      Respond ONLY with the raw JSON array. No preamble, no markdown code block wrappers.
    `;

    const chain = [
        { type: 'gemini', model: MODELS.GEMINI_FLASH_LITE },
        { type: 'gemini', model: MODELS.GEMINI_FLASH },
        { type: 'groq', model: MODELS.GROQ_LLAMA_70B }
    ];

    for (const provider of chain) {
        try {
            console.log(`[Flashcards] Generating fast cards with ${provider.model}...`);
            let text;
            if (provider.type === 'gemini') {
                text = await generateGeminiContent(provider.model, flashcardsPrompt, {
                    responseMimeType: "application/json",
                    maxOutputTokens: 2048,
                    temperature: 0.2
                });
            } else if (provider.type === 'groq') {
                text = await callGroq(flashcardsPrompt, true, provider.model, 0.2);
            }

            const rawCards = cleanAIJSON(text);
            if (Array.isArray(rawCards) && rawCards.length > 0) {
                const validCards = rawCards
                    .map(c => ({
                        question: (c.question || c.front || '').trim(),
                        answer: (c.answer || c.back || '').trim()
                    }))
                    .filter(c => c.question && c.answer);

                if (validCards.length > 0) {
                    return {
                        questions: validCards,
                        isFallback: false
                    };
                }
            }
        } catch (err) {
            console.warn(`[Flashcards] ${provider.model} failed:`, err.message);
            if (provider === chain[chain.length - 1]) throw err;
        }
    }

    throw new Error("Unable to generate flashcards from AI providers");
};


/**
 * Helper to strip leading indentation from template literals.
 */
const dedent = (str) => {
    const lines = str.split('\n');
    const minIndent = lines
        .filter(line => line.trim())
        .reduce((min, line) => {
            const match = line.match(/^(\s*)/);
            return match ? Math.min(min, match[1].length) : min;
        }, Infinity);
    
    if (minIndent === Infinity) return str;
    
    return lines
        .map(line => {
            if (line.trim() === '') return '';
            return line.startsWith(' '.repeat(minIndent)) ? line.substring(minIndent) : line.trimStart();
        })
        .join('\n')
        .trim();
};

/**
 * Generate intuition/study notes using the actual video transcript as the primary source.
 * Dynamically scales depth and chapter count based on lecture duration and subject matter.
 */
const generateIntuition = async (title, description, url = null, targetLanguage = null, forceDeepVisual = false, durationSeconds = 0, partOptions = null) => {
    // --- STEP 1: Determine Routing Path ---
    let transcriptResult = { transcript: null, language: null, isFallback: true };
    let hasTranscript = false;
    let transcriptText = null;

    if (partOptions?.overrideTranscriptResult) {
        transcriptResult = partOptions.overrideTranscriptResult;
        hasTranscript = !transcriptResult.isFallback && !!transcriptResult.transcript;
        if (hasTranscript) {
            transcriptText = transcriptResult.transcript;
        }
    } else if (!forceDeepVisual && url) {
        transcriptResult = await fetchTranscript(url);
        hasTranscript = !transcriptResult.isFallback && !!transcriptResult.transcript;

        if (hasTranscript) {
            console.log(`[Intuition] Routing to Transcript-Only Analysis. Transcript fetched (${transcriptResult.transcript.length} chars)`);
            transcriptText = transcriptResult.transcript;
        } else {
            console.log(`[Intuition] Transcript unavailable or disabled for ${url}. Will route to Gemini direct video analysis.`);
        }
    }

    // Direct YouTube Multimodal Analysis (Gemini watches & listens directly) when transcript is missing or deepVisual is forced
    const isMultimodalVideoRouting = (forceDeepVisual || !hasTranscript) && (!!vertexAIClient || !!aiStudioGenAIClient) && !!url;

    if (isMultimodalVideoRouting) {
        console.log(`[Intuition] 🎥 Routing to Direct YouTube Multimodal Analysis (Video + Audio) for URL: ${url}`);
    } else if (!hasTranscript) {
        console.log(`[Intuition] ⚠️ Transcript and Multimodal both unavailable. Using metadata.`);
    }

    const detectedLanguage = transcriptResult.language || 'English';
    const finalLanguage = targetLanguage || detectedLanguage;

    // --- STEP 2: Subject & Duration Classification ---
    const subjectInfo = detectSubjectCategory(title, description, transcriptText);
    const durationMin = durationSeconds > 0 ? Math.round(durationSeconds / 60) : 0;

    let targetPages = 2;
    if (durationMin > 0) {
        if (durationMin <= 20) {
            targetPages = 1;
        } else if (durationMin <= 60) {
            targetPages = 2;
        } else if (durationMin <= 150) {
            targetPages = 3;
        } else {
            targetPages = 4; // 4 rich, progressive topics covering the entire long/mega lecture
        }
    } else if (transcriptText) {
        const chars = transcriptText.length;
        if (chars <= 12000) {
            targetPages = 1;
        } else if (chars <= 45000) {
            targetPages = 2;
        } else if (chars <= 90000) {
            targetPages = 3;
        } else {
            targetPages = 4;
        }
    } else {
        targetPages = 2;
    }

    // High-capacity transcript preservation for long lectures (up to 180k chars / ~45k tokens)
    let effectiveTranscript = transcriptText;
    if (transcriptText && transcriptText.length > 180000) {
        const fourth = Math.floor(transcriptText.length / 4);
        const chunk1 = transcriptText.slice(0, 50000);
        const chunk2 = transcriptText.slice(fourth, fourth + 40000);
        const chunk3 = transcriptText.slice(fourth * 2, fourth * 2 + 40000);
        const chunk4 = transcriptText.slice(-40000);
        effectiveTranscript = `${chunk1}\n\n[... Lecture Progression Part 1 ...]\n\n${chunk2}\n\n[... Lecture Progression Part 2 ...]\n\n${chunk3}\n\n[... Lecture Conclusion ...]\n\n${chunk4}`;
    }

    // Universal Educational Discipline-Specific Guidance
    let categoryGuidance = '';
    switch (subjectInfo.category) {
        case 'coding':
            categoryGuidance = `
- SUBJECT SPECIALIZATION: Computer Science & Software Engineering.
- Provide clean, robust, syntax-highlighted code implementations (with appropriate language tags like \`\`\`python, \`\`\`javascript, etc.).
- Include algorithmic breakdowns, data structure choices, and time/space complexity analysis using LaTeX $O(n)$ notation.
- Emphasize edge cases, common pitfalls, debugging tips, and real-world system architecture tradeoffs.`;
            break;
        case 'math_science':
            categoryGuidance = `
- SUBJECT SPECIALIZATION: Mathematics, Pure Sciences & Engineering.
- Use rigorous LaTeX notation for ALL equations, variables, constants, and formulas (using $...$ for inline and $$...$$ for block formulas).
- Include formal theorems, axioms, intuitive physical/mathematical explanations, step-by-step mathematical proofs or derivations, and worked practice problems.
- Detail scientific laws, chemical reactions/pathways, physical laws, units, and dimensional analysis.`;
            break;
        case 'medical_health':
            categoryGuidance = `
- SUBJECT SPECIALIZATION: Medicine, Health Sciences, Biology & Pharmacology.
- Detail anatomical structures, physiological mechanisms, cellular pathways, and biological cascades.
- Include clinical definitions, diagnostic criteria, etiology, pathology, drug actions/receptors, and clinical correlations.
- Organize symptoms, classifications, and therapeutic principles into clear, high-retention exam tables or bullet hierarchies.`;
            break;
        case 'business_finance':
            categoryGuidance = `
- SUBJECT SPECIALIZATION: Business, Economics, Finance, Accounting & Management.
- Provide structured analytical frameworks (e.g., SWOT, Porter's Five Forces, Unit Economics, DCF, Cost-Benefit Analysis).
- Detail financial metrics, formulas (e.g. $ROI = \\frac{\\text{Net Profit}}{\\text{Cost}}$, $LTV/CAC$), and quantitative business dynamics.
- Include empirical case studies, risk assessments, market mechanisms, and strategic decision-making tradeoffs.`;
            break;
        case 'law_humanities':
            categoryGuidance = `
- SUBJECT SPECIALIZATION: Law, History, Political Science, Philosophy & Social Sciences.
- Provide structured chronological timelines, key historical context, legislative acts/statutes, legal precedents, and case holdings.
- Detail dialectics, philosophical arguments, cause-and-effect relationships, and institutional structures.
- Include structured synthesis and thesis arguments suitable for university descriptive essay questions.`;
            break;
        case 'tutorial_workflow':
            categoryGuidance = `
- SUBJECT SPECIALIZATION: Hands-on Workshop, Creative Tools & Technical Workflow.
- Detail prerequisite dependencies, environment configurations, and tools/software settings needed.
- Provide comprehensive, step-by-step execution procedures.
- Highlight common errors, configuration gotchas, keyboard shortcuts, and production best practices checklist.`;
            break;
        default:
            categoryGuidance = `
- SUBJECT SPECIALIZATION: Universal Academic Theory & Core Curriculum.
- Provide rigorous conceptual foundations, key definitions, underlying logic, and formal mechanisms.
- Detail cause-and-effect relationships, analytical viewpoints, and comparative evaluations.
- Include structured synthesis suitable for university exam descriptive answers.`;
            break;
    }

    const transcriptSection = isMultimodalVideoRouting
        ? `\n=== DIRECT YOUTUBE VIDEO MULTIMODAL SOURCE ===\n(You are provided with the direct YouTube video link. Watch the visual frames, listen carefully to the speaker's voice, read all slides/diagrams/equations on screen, and ground all notes strictly in this video.)\n`
        : (hasTranscript
            ? `\n=== ACTUAL VIDEO TRANSCRIPT (PRIMARY SOURCE — Ground truth for all concepts) ===\n${effectiveTranscript}\n=== END OF TRANSCRIPT ===\n`
            : `\n(Note: No transcript or direct video feed available. Provide foundational notes based on the video title and description in ${finalLanguage}.)\n`);

    const topicStructureGuidance = targetPages === 1
        ? `Generate 1 deeply detailed, comprehensive topic that covers the complete subject matter thoroughly.`
        : `Generate exactly ${targetPages} distinct, progressive topics that conceptually and practically master the lecture chronologically from fundamentals to advanced applications.`;

    const intuitionPrompt = dedent(`
        Act as a Distinguished University Professor, Subject Matter Authority, and Master Educator in ${subjectInfo.label}.
        Your goal is to produce comprehensive, user-friendly, and engaging DIGITAL STUDY NOTES for the video lecture below.
        
        The student should be able to read these notes to achieve total academic mastery and ace examinations.
        
        STRICT RULES & GUIDELINES:
        1. NO TIMELINES OR TIMESTAMPS: Absolutely DO NOT write timestamps or timelines (e.g., do NOT write "[00:14:20]" or "At 12 minutes"). The notes must read like cohesive, structured digital study notes.
        2. STRICT VIDEO BOUNDARY & ZERO OUTSIDE HALLUCINATION (CRITICAL):
           - Ground every single concept, theorem, definition, and example EXCLUSIVELY in what is taught in this video lecture.
           - DO NOT introduce external textbook chapters, unrelated prerequisites, unmentioned frameworks, or outside trivia that the instructor never taught or referenced.
           - Cover what the video actually contains from start to finish. Do NOT extrapolate outside the scope of this lecture.
        3. EXHAUSTIVE INTERNAL DEPTH & EXAM MASTERY:
           - For the concepts, formulas, processes, and ideas that ARE taught in the video, provide total academic depth so a student can write high-scoring university examination descriptive answers.
           - Break down underlying mechanisms, explain 'why' and 'how', walk through derivations and proofs step-by-step, and detail edge cases or pitfalls mentioned by the instructor.
        4. FULL LECTURE PROGRESSION (COVER ENTIRE VIDEO):
           - The notes must chronologically/thematically encompass the entire video from the opening concepts to the concluding remarks without skipping middle or late segments.
        5. SUBJECT-ADAPTIVE SPECIALIZATION:
        ${categoryGuidance}
        6. MATHEMATICAL RIGOR & LATEX:
           - Wrap ALL mathematical equations, variables, and formulas in standard delimiters.
           - Inline math: $...$ (e.g., $f(x) = \\int e^{-t^2} dt$, $O(n \\log n)$, $\\Delta H$).
           - Block math: $$...$$ (e.g., $$\\lim_{n \\to \\infty} \\left(1 + \\frac{1}{n}\\right)^n = e$$).
           - Never output naked LaTeX commands outside dollar signs.
        7. DYNAMIC, CONTENT-DRIVEN TOPIC STRUCTURE (NO FORCED STATIC HEADERS):
           - DO NOT copy-paste rigid generic headers. Dynamically formulate 3 to 6 descriptive, subject-tailored section headers (using Markdown ### with an appropriate contextual emoji) that organically reflect what is actually taught in this specific video lecture.
           - Every section header must be descriptive and specific to the lesson material. For example:
             • Computer Science / Coding: "### 💡 Algorithmic Intuition & Invariant", "### 📊 Step-by-Step Dry Run & State Table", "### 💻 Optimal Implementation", "### ⏱️ Time & Space Complexity Analysis", "### ⚠️ Boundary Edge Cases & Traps"
             • Mathematics / Physics: "### 📐 First Principles & Axioms", "### ✍️ Step-by-Step Mathematical Derivation", "### 📈 Physical Interpretation & Boundary Conditions", "### 📝 Solved University Exam Problems"
             • Medicine / Healthcare: "### 🧬 Pathophysiology & Cellular Cascades", "### 🩺 Clinical Presentation & Symptoms", "### 🔬 Diagnostic Criteria & Differential Diagnosis", "### 💊 Pharmacological / Clinical Management"
             • History / Law / Humanities: "### 🏛️ Historical Context & Underlying Catalysts", "### ⏳ Chronology of Key Events & Turning Points", "### ⚖️ Treaties, Statutes & Strategic Shifts", "### 🌍 Global Impact & Modern Precedents"
             • Business / Finance: "### 📈 Market Mechanics & Strategic Frameworks", "### 💵 Quantitative Financial Models & Valuation", "### 🏢 Real-World Corporate Case Study", "### ⚠️ Risk Factors & Sensitivity Analysis"
           - Recommended pedagogical progression for each topic:
             1. Foundational Intuition / Core Definitions / Context
             2. In-Depth Technical Breakdown (mechanisms, derivations, chronological events, biological pathways, or system architectures as taught in the video)
             3. Practical Walkthrough / Real-World Application / Code Implementation / Case Study (grounded directly in the lecture)
             4. Critical Nuances, Common Traps, Edge Cases, or Misconceptions (what students get wrong on exams or in practice)
             5. High-Yield Revision Takeaways / Exam Memory Hooks
           - Use Markdown headers (###, ####), bullet points (- **Term**: Definition), bolding (**text**), and syntax-highlighted code/formula blocks where relevant. NO raw HTML tags (<br>, <b>, <i>).
           - CODE & PSEUDOCODE BLOCKS (CRITICAL):
             • ALWAYS place opening and closing code fences (\`\`\`) on their own separate lines with ZERO leading spaces.
             • Always specify the programming language on the opening fence (e.g., \`\`\`python, \`\`\`cpp, \`\`\`javascript, \`\`\`pseudocode).
             • NEVER put explanations, bullet points, or headings on the same line as a closing \`\`\` fence.
        8. TOPIC-BY-TOPIC BREAKDOWN:
           - Target topic count: exactly ${targetPages} topics.
           - ${topicStructureGuidance}
           - Each topic must have a clear, descriptive title (e.g., "Topic 1: Theoretical Foundations & First Principles", "Topic 2: Mechanisms, Derivations & Applications").
           - Each topic should contain 500-1200 words of rich, high-density study material.
           - CRITICAL JSON ESCAPING: Inside the "content" string, do NOT use unescaped double quotes (use single quotes 'like this' or escaped \\"like this\\").
        
        Video Title: '${title}'
        Video URL: '${url || 'Not provided'}'
        Video Description: '${description}'
        ${partOptions?.partLabel ? `ACTIVE PART SCOPE: Focus strictly on the section "${partOptions.partLabel}". Do NOT cover unrelated parts of the full lecture.` : ''}
        ${transcriptSection}
        
        IMPORTANT: Your entire response MUST be formatted strictly as valid JSON matching this schema:
        {
          "subjectCategory": "${subjectInfo.category}",
          "categoryLabel": "${subjectInfo.label}",
          "estimatedReadTimeMinutes": <estimated total reading time in minutes as integer>,
          "totalPages": ${targetPages},
          "pages": [
            {
              "pageNumber": 1,
              "title": "Topic 1: ...",
              "content": "### 🎯 [Dynamic Context-Specific Header 1]\\nMarkdown content...\\n\\n### ⚙️ [Dynamic Context-Specific Header 2]\\n...\\n\\n### 💡 [Dynamic High-Yield Summary]\\n..."
            }
          ]
        }
        
        Language: All topic titles and content MUST be written in ${finalLanguage}.
        Respond ONLY with the JSON object. Do not include markdown code block tags or conversational filler.
    `);

    // --- STEP 3: Setup Provider Routing Chain ---
    // Primary: Gemini 2.5 Flash Lite (ultra-fast ~8-12s generation on Vertex AI), followed by Flash & Pro
    let chain = [
        { type: 'gemini', model: MODELS.GEMINI_FLASH_LITE },
        { type: 'gemini', model: MODELS.GEMINI_FLASH },
        { type: 'gemini', model: MODELS.GEMINI_PRO },
        { type: 'groq', model: MODELS.GROQ_LLAMA_70B },
        { type: 'cerebras', model: MODELS.CEREBRAS_MODEL },
        { type: 'openrouter', model: MODELS.OPENROUTER_MODEL }
    ];

    for (const provider of chain) {
        try {
            const providerName = provider.type === 'groq' ? provider.model : (provider.type === 'cerebras' ? MODELS.CEREBRAS_MODEL : (provider.type === 'openrouter' ? MODELS.OPENROUTER_MODEL : provider.model));
            console.log(`[Intuition] Attempting with ${providerName} (${targetPages} chapters, ${subjectInfo.category})...`);
            let text;
            if (provider.type === 'gemini') {
                text = await generateGeminiContent(provider.model, intuitionPrompt, {
                    maxOutputTokens: 8192,
                    temperature: 0.2,
                    timeout: 45000,
                    responseMimeType: "application/json"
                });
            } else if (provider.type === 'groq') {
                text = await callGroq(intuitionPrompt, true, provider.model, 0.2);
            } else if (provider.type === 'cerebras') {
                text = await callCerebras(intuitionPrompt, true, 0.2);
            } else if (provider.type === 'openrouter') {
                text = await callOpenRouter(intuitionPrompt, true, 0.2);
            }

            if (!text || text.trim() === '') {
                throw new Error("Model returned empty or null content");
            }

            let parsedNotes = cleanIntuitionJSON(text, subjectInfo.category, subjectInfo.label);
            if (!parsedNotes) {
                // If model returned markdown directly instead of JSON, wrap it cleanly
                parsedNotes = {
                    subjectCategory: subjectInfo.category,
                    categoryLabel: subjectInfo.label,
                    estimatedReadTimeMinutes: Math.max(3, Math.round(text.split(/\s+/).length / 180)),
                    totalPages: 1,
                    pages: [
                        {
                            pageNumber: 1,
                            title: "Topic 1: Comprehensive Study Notes",
                            content: text.trim()
                        }
                    ]
                };
            }

            return {
                content: JSON.stringify(parsedNotes),
                isFallback: provider.model !== MODELS.GEMINI_FLASH && provider.model !== MODELS.GEMINI_3_FLASH,
                isSystemFallback: false,
                transcript_used: hasTranscript || isMultimodalVideoRouting,
                model_name: (provider.type === 'cerebras' ? MODELS.CEREBRAS_MODEL : (provider.type === 'groq' ? provider.model : (provider.type === 'openrouter' ? MODELS.OPENROUTER_MODEL : provider.model))) + (isMultimodalVideoRouting ? ' (multimodal)' : '')
            };
        } catch (error) {
            const providerName = provider.type === 'groq' ? provider.model : (provider.type === 'cerebras' ? MODELS.CEREBRAS_MODEL : (provider.type === 'openrouter' ? MODELS.OPENROUTER_MODEL : provider.model));
            console.warn(`[Intuition] ${providerName} failed:`, error.message);
            if (provider === chain[chain.length - 1]) {
                const fallbackData = {
                    subjectCategory: subjectInfo.category,
                    categoryLabel: subjectInfo.label,
                    estimatedReadTimeMinutes: 3,
                    totalPages: 1,
                    pages: [
                        {
                            pageNumber: 1,
                            title: "Topic 1: Core Concepts & Overview",
                            content: `
### 🎯 Core Concept
${title} is a learning resource covering important educational topics in ${subjectInfo.label}.

### 💡 Key Takeaways
- Fundamental principles of the subject matter.
- Practical applications and core methods introduced in the lecture.

### 🧠 Why This Matters
Mastering this topic establishes a solid foundation for advanced studies and examinations.

### 📚 Additional Study Guidance
*(Note: Detailed AI-generated study notes are temporarily regenerating due to high demand. Please review the video description for immediate reference: ${description})*
                            `.trim()
                        }
                    ]
                };
                return {
                    content: JSON.stringify(fallbackData),
                    isFallback: true,
                    isSystemFallback: true
                };
            }
        }
    }
};


/**
 * Helper to translate a single block of text into a target language.
 */
const translateRawBlock = async (text, targetLanguage, targetCode) => {
    if (!text || text.trim() === '') return text;
    try {
        const res = await translate(text, { to: targetCode });
        if (res.text && (res.text.length >= text.length * 0.2 || text.length < 50)) {
            return res.text;
        }
    } catch (err) {
        console.warn(`[Translate] Free translator failed for block:`, err.message);
    }

    // Fallback: Gemini translation
    const translationPrompt = `
        Act as a professional polyglot translator. 
        Translate the following academic content accurately into ${targetLanguage}.
        IMPORTANT: Keep all Markdown formatting (headings, lists, bold text, code blocks, math) intact.
        Do NOT summarize. Provide a 1:1 translation.
        
        TEXT TO TRANSLATE:
        ${text}
    `;

    try {
        return await generateGeminiContent(MODELS.GEMINI_FLASH_LITE, translationPrompt, {
            maxOutputTokens: 8192,
            temperature: 0.2
        });
    } catch (e) {
        try {
            return await callGroq(translationPrompt, false, MODELS.GROQ_LLAMA_70B, 0.3);
        } catch (groqErr) {
            return text; // Return original if fallback fails
        }
    }
};

/**
 * Translate a block of text into a target language using FREE Google Translate.
 * This saves AI API quota for more complex generation tasks.
 */
const translateText = async (text, targetLanguage) => {
    if (!targetLanguage || targetLanguage === 'English' || targetLanguage === 'auto') {
        return { content: text, model_name: 'Original' };
    }

    // Map common names to ISO codes for Google Translate
    const langMap = {
        'Hindi': 'hi',
        'Marathi': 'mr',
        'Bengali': 'bn',
        'Telugu': 'te',
        'Tamil': 'ta',
        'Gujarati': 'gu',
        'Urdu': 'ur',
        'Kannada': 'kn',
        'Odia': 'or',
        'Malayalam': 'ml',
        'Punjabi': 'pa',
        'English': 'en'
    };

    const targetCode = langMap[targetLanguage] || targetLanguage.slice(0, 2).toLowerCase();

    // Check if text is paginated JSON notes
    let parsedNotes = null;
    try {
        if (typeof text === 'string' && text.trim().startsWith('{')) {
            parsedNotes = JSON.parse(text);
        }
    } catch (e) {}

    if (parsedNotes && Array.isArray(parsedNotes.pages) && parsedNotes.pages.length > 0) {
        console.log(`[Translate] Translating ${parsedNotes.pages.length} chapters to ${targetLanguage}...`);
        try {
            const translatedPages = await Promise.all(
                parsedNotes.pages.map(async (page) => {
                    const [translatedTitle, translatedContent] = await Promise.all([
                        translateRawBlock(page.title, targetLanguage, targetCode),
                        translateRawBlock(page.content, targetLanguage, targetCode)
                    ]);
                    return {
                        ...page,
                        title: translatedTitle || page.title,
                        content: translatedContent || page.content
                    };
                })
            );
            const translatedCategoryLabel = await translateRawBlock(parsedNotes.categoryLabel, targetLanguage, targetCode);

            const translatedJson = {
                ...parsedNotes,
                categoryLabel: translatedCategoryLabel || parsedNotes.categoryLabel,
                pages: translatedPages
            };
            return { content: JSON.stringify(translatedJson), model_name: 'Google Translate (Paginated)' };
        } catch (e) {
            console.error("[Translate] Paginated translation error:", e.message);
        }
    }

    // Default plain text translation for non-JSON strings
    try {
        console.log(`[Translate] Using FREE Google Translate to ${targetLanguage} (${targetCode})...`);
        const res = await translate(text, { to: targetCode });

        // Basic check for repetition/shortness in free translator output
        if (res.text && res.text.length < text.length * 0.2 && text.length > 500) {
            throw new Error("Translation looks truncated or corrupted");
        }

        return { content: res.text, model_name: 'Free Google Translate' };
    } catch (err) {
        console.warn(`[Translate] Free Google Translate failed, falling back to Cerebras/Groq:`, err.message);

        // --- FALLBACK: Use LLM as backup if free service is blocked/down ---
        const translationPrompt = `
            Act as a professional polyglot translator. 
            Translate the following academic content exactly into ${targetLanguage}.
            IMPORTANT: Keep all Markdown formatting (headings, lists, bold text) intact.
            Do NOT summarize. Provide a 1:1 translation.
            
            TEXT TO TRANSLATE (in English):
            ${text}
        `;

        try {
            const translated = await generateGeminiContent(MODELS.GEMINI_FLASH_LITE, translationPrompt, {
                maxOutputTokens: 8192,
                temperature: 0.2
            });
            return { content: translated, model_name: `${MODELS.GEMINI_FLASH_LITE} (Vertex AI Translation)` };
        } catch (vertexErr) {
            try {
                const translated = await generateGeminiContent(MODELS.GEMINI_FLASH, translationPrompt, {
                    maxOutputTokens: 8192,
                    temperature: 0.2
                });
                return { content: translated, model_name: `${MODELS.GEMINI_FLASH} (Vertex AI Translation)` };
            } catch (llmErr) {
                const translated = await callGroq(translationPrompt, false, MODELS.GROQ_LLAMA_70B, 0.5);
                return { content: translated, model_name: `${MODELS.GROQ_LLAMA_70B} (LLM Translation)` };
            }
        }
    }
};

/**
 * Benchmark all available models for a given title and description.
 */
const benchmarkAllModels = async (title, description, url = null) => {
    const intuitionPrompt = `
        Act as an expert, highly engaging educational tutor.
        Provide a concise yet complete intuition and breakdown of the core concepts for the video.
        
        STRICT FORMATTING RULES:
        1. NO HTML TAGS: Do NOT output raw HTML tags (e.g., do NOT use <br>, <b>, <i>, etc.). Use standard Markdown syntax (like double newlines) for line breaks and paragraphs.
        2. STANDARD MATH FORMATTING: If you write mathematical formulas, variables, equations, or LaTeX commands, you MUST wrap them in standard delimiters:
           - Wrap the ENTIRE equation, function, or formula (including all variables, operators, spacing commands, and fractions) in a single set of delimiters.
           - Use single dollar signs ($...$) for inline math (e.g., $t \\ge A_i$, $P(A \\cup B) = P(A) + P(B)$).
           - Use double dollar signs ($$...$$) for block equations (e.g., $$\\boxed{P(A \\cup B) = P(A) + P(B) - P(A \\cap B)}$$).
           - CRITICAL: Never write LaTeX commands (like \\frac, \\cup, \\cap, \\boxed, \\qquad, \\Omega, \\varnothing, \\cdot, \\setminus) as plain text outside math delimiters. They will fail to render.
           - CRITICAL: Never nest dollar signs inside other delimiters (e.g., do NOT write \\boxed{P$A\\cup B$} or P$A\\cup B$. Instead write $\\boxed{P(A\\cup B)}$ or $P(A\\cup B)$).
           - Do NOT use parenthesis delimiters like (t \\ge A_i) or square brackets like [t \\ge A_i] for math.
        3. STRICT MARKDOWN BOLDING & HEADERS: Ensure every opening bold marker "**" has a matching closing bold marker "**". Do not leave trailing or loose asterisks. Do NOT use single asterisks (*) for headers or titles; always use double asterisks (**) to bold them.
        
        Title: '${title}'
        URL: '${url || 'Not provided'}'
        Description: '${description}'.
        
        Format your response in markdown with these headings. Aim for a high-quality depth of ~600-800 words total:
        ### 🎯 Core Concept
        ### 💡 Key Takeaways
        ### 🧠 Why This Matters
        ### 📚 Deep Dive
        ### 🛠️ Practical Examples
    `;

    const providers = [
        { name: 'Gemini 2.5 Flash', type: 'gemini', model: MODELS.GEMINI_2_5 },
        { name: 'Gemini 3 Flash', type: 'gemini', model: MODELS.GEMINI_3 },
        { name: 'Groq (Llama 3.3 70B)', type: 'groq', model: MODELS.GROQ_LLAMA_70B },
        { name: 'Cerebras (Fast Inference)', type: 'cerebras' },
    ];

    const results = {};
    const promises = providers.map(async (p) => {
        try {
            let text;
            if (p.type === 'gemini') {
                text = await generateGeminiContent(p.model, intuitionPrompt, { maxOutputTokens: 8192 });
            } else if (p.type === 'groq') {
                text = await callGroq(intuitionPrompt, false, p.model);
            } else if (p.type === 'cerebras') {
                text = await callCerebras(intuitionPrompt);
            }
            results[p.name] = { content: text, status: 'success' };
        } catch (error) {
            results[p.name] = { content: error.message, status: 'error' };
        }
    });

    await Promise.all(promises);
    return results;
};

/**
 * Answer student doubt / questions regarding the video lecture in real-time
 */
const answerVideoDoubt = async ({ videoId, title, description, intuition, question, chatHistory = [], language = 'English', partContext = null }) => {
    // 1. Cleanly parse the intuition content if it is JSON
    let parsedNotes = '';
    let subjectCategory = 'theory_humanities';
    let categoryLabel = 'Academic Theory';
    if (intuition && typeof intuition === 'string') {
        try {
            const parsed = JSON.parse(intuition);
            if (parsed && typeof parsed === 'object') {
                if (parsed.subjectCategory) subjectCategory = parsed.subjectCategory;
                if (parsed.categoryLabel) categoryLabel = parsed.categoryLabel;
                if (Array.isArray(parsed.pages)) {
                    parsedNotes = parsed.pages
                        .map(p => `### ${p.title}\n${p.content}`)
                        .join('\n\n')
                        .slice(0, 16000); // ample grounded knowledge
                }
            }
        } catch (e) {
            parsedNotes = intuition.slice(0, 10000);
        }
    }

    if (!parsedNotes && intuition) {
        parsedNotes = typeof intuition === 'string' ? intuition.slice(0, 10000) : '';
    }

    // 2. Build Subject-Adaptive Guidance
    let specializationGuidance = '';
    const cleanTitleLower = (title || '').toLowerCase();
    if (subjectCategory === 'coding' || /code|python|java|c\+\+|javascript|react|sql|algorithm|data structure|os|operating system|linux|mutex|deadlock|thread|concurrency/i.test(cleanTitleLower)) {
        specializationGuidance = `
- SUBJECT SPECIALIZATION: Computer Science & Software Engineering.
- Provide clean, robust, syntax-highlighted code implementations (\`\`\`python, \`\`\`cpp, \`\`\`javascript, \`\`\`c, etc.) where appropriate.
- Include execution flow, memory/process dynamics, and computational complexity ($O(1)$, $O(n)$) where relevant.`;
    } else if (subjectCategory === 'math_science' || /math|calculus|algebra|physics|chemistry|equation|theorem|derivative|integral/i.test(cleanTitleLower)) {
        specializationGuidance = `
- SUBJECT SPECIALIZATION: Mathematics, Science & Engineering.
- Use rigorous LaTeX formatting for all formulas (inline $...$ and display $$...$$).
- Provide step-by-step mathematical logic and intuitive physical explanations.`;
    } else {
        specializationGuidance = `
- SUBJECT SPECIALIZATION: Academic Theory & Conceptual Foundations.
- Provide structured analytical points, cause-and-effect mechanisms, and clear distinctions.`;
    }

    const prompt = `
You are a World-Class University Professor and Elite 1-on-1 AI Tutor for LearnProof AI.
A student is watching this educational video lecture and asking a doubt or question.

Video Lecture Title: "${title || 'Educational Lecture'}"
Video Description: "${description || 'None'}"
${partContext ? `Active Part Scope: "${partContext.title}" (${partContext.rangeLabel}). Prioritize answering based on what is taught in this specific part.` : ''}
${partContext?.transcriptSlice ? `\n=== ACTIVE PART TRANSCRIPT EXCERPT ===\n${partContext.transcriptSlice.slice(0, 14000)}\n=== END EXCERPT ===\n` : ''}
${parsedNotes ? `\n=== LECTURE KNOWLEDGE BASE & DETAILED STUDY NOTES ===\n${parsedNotes}\n=== END OF NOTES ===\n` : ''}

Student's Question: "${question}"

Conversation Context so far:
${chatHistory.map(m => `${m.role === 'user' ? 'Student' : 'AI Tutor'}: ${m.content}`).join('\n')}

TEACHING & FORMATTING GUIDELINES:
1. DIRECT & ENGAGING: Begin with a direct, crystal-clear conceptual answer. Ground your explanation directly in the specific subject matter and lecture context.
2. PEDAGOGICAL STRUCTURE:
   - 🎯 **Core Concept**: Direct answer to the student's question in simple, crisp terms.
   - 💡 **Intuitive Analogy / Real-World Explanation**: Make it click immediately using an intuitive, memorable real-world analogy.
   - ⚙️ **Detailed Breakdown / Code / Formulas**: Provide the technical mechanism, step-by-step trace, commented code snippet (with language identifier like \`\`\`cpp or \`\`\`python), or LaTeX formulas ($...$ and $$...$$).
   - 🎓 **Exam & Interview Takeaway**: Highlight a common trap, exam tip, or key distinction.
3. ADAPTIVE SPECIALIZATION:
${specializationGuidance}
4. INTERACTIVE NEXT QUESTIONS:
   At the very end of your response, provide exactly 2-3 relevant, highly specific follow-up questions formatted as:
---
💡 **Suggested Next Questions:**
- [Question 1]
- [Question 2]
- [Question 3]

5. LANGUAGE: Respond naturally in ${language || 'English'}. Keep equations and code variable names standard.
`;

    // Priority: Google Cloud Vertex AI (funded by startup credits)
    const chain = [
        { type: 'gemini', model: MODELS.GEMINI_FLASH_LITE },
        { type: 'gemini', model: MODELS.GEMINI_FLASH },
        { type: 'gemini', model: MODELS.GEMINI_PRO },
        { type: 'groq', model: MODELS.GROQ_LLAMA_70B }
    ];

    for (const provider of chain) {
        try {
            if (provider.type === 'gemini') {
                const text = await generateGeminiContent(provider.model, prompt, {
                    maxOutputTokens: 2500,
                    temperature: 0.2
                });
                if (text && text.trim()) return text.trim();
            } else if (provider.type === 'groq') {
                const text = await callGroq(prompt, false, provider.model, 0.2);
                if (text && text.trim()) return text.trim();
            } else if (provider.type === 'openrouter') {
                const text = await callOpenRouter(prompt, false, 0.2);
                if (text && text.trim()) return text.trim();
            } else if (provider.type === 'cerebras') {
                const text = await callCerebras(prompt, false, 0.2);
                if (text && text.trim()) return text.trim();
            }
        } catch (err) {
            console.warn(`[Video Doubt AI] ${provider.type} failed, falling back:`, err.message);
        }
    }

    throw new Error('Unable to generate answer right now. Please try again.');
};

const EXAM_IMAGES_DIR = path.resolve(__dirname, '../../media/exam_images');

function loadExamImageParts(filenames = []) {
    const parts = [];
    const seen = new Set();
    const mimeByExt = {
        '.webp': 'image/webp',
        '.png': 'image/png',
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
    };
    for (const rawName of filenames) {
        if (!rawName || parts.length >= 4) break;
        const safeName = path.basename(String(rawName).split('?')[0].split('#')[0]);
        if (!safeName || seen.has(safeName)) continue;
        seen.add(safeName);
        const ext = path.extname(safeName).toLowerCase();
        const mimeType = mimeByExt[ext];
        if (!mimeType) continue;
        const fullPath = path.join(EXAM_IMAGES_DIR, safeName);
        if (!fullPath.startsWith(EXAM_IMAGES_DIR)) continue;
        try {
            if (!fs.existsSync(fullPath)) continue;
            const stat = fs.statSync(fullPath);
            if (!stat.isFile() || stat.size > 2 * 1024 * 1024) continue;
            parts.push({
                inlineData: {
                    mimeType,
                    data: fs.readFileSync(fullPath).toString('base64'),
                },
            });
        } catch {
            // Skip unreadable image and continue with text context
        }
    }
    return parts;
}

async function callGeminiMultimodal(modelName, promptText, imageParts = [], config = {}) {
    if (!imageParts.length) {
        return generateGeminiContent(modelName, promptText, config);
    }
    const contents = [{ role: 'user', parts: [{ text: promptText }, ...imageParts] }];
    const genConfig = {
        maxOutputTokens: config.maxOutputTokens || 8192,
        temperature: config.temperature ?? 0.2,
        ...(config.thinkingBudget !== undefined ? { thinkingConfig: { thinkingBudget: config.thinkingBudget } } : {}),
    };
    if (vertexAIClient) {
        try {
            const call = vertexAIClient.models.generateContent({ model: modelName, contents, config: genConfig });
            const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error('Vertex AI multimodal timeout')), 15000));
            const res = await Promise.race([call, timeout]);
            if (res?.text) return res.text;
        } catch (err) {
            console.warn(`[Exam AI] Vertex multimodal ${modelName} failed:`, err.message);
        }
    }
    if (aiStudioGenAIClient) {
        const res = await aiStudioGenAIClient.models.generateContent({ model: modelName, contents, config: genConfig });
        if (res?.text) return res.text;
    }
    throw new Error(`Multimodal call failed for ${modelName}`);
}

/**
 * Interactive AI doubt solver & step-by-step tutor for competitive exam scorecard questions.
 */
const answerExamDoubt = async ({
    boardName,
    subjectName,
    chapterName,
    stem,
    options = [],
    questionType = 'mcq',
    selectedKey = null,
    correctOptionKey = '',
    storedSolution = '',
    isAnswered = false,
    isRight = false,
    studentMessage = '',
    chatHistory = [],
    imageFilenames = [],
}) => {
    const cleanStem = String(stem || '').replace(/!\[[^\]]*\]\([^)]+\)/g, '[Diagram attached]').trim();
    const formattedOptions = Array.isArray(options) && options.length > 0
        ? options.map((opt) => {
            const label = opt.text ? String(opt.text).trim() : (opt.image ? '[Option diagram attached]' : '');
            return `  ${opt.key}: ${label}`;
        }).join('\n')
        : '  (Numerical / Integer type question — no multiple-choice options)';

    const statusLine = !isAnswered
        ? 'Student skipped this question.'
        : isRight
        ? `Student answered CORRECTLY (${selectedKey}).`
        : `Student answered INCORRECTLY (chosen: ${selectedKey}, official correct answer: ${correctOptionKey}).`;

    const historyLines = Array.isArray(chatHistory) && chatHistory.length > 0
        ? chatHistory
            .slice(-10)
            .filter((m) => m && m.content && (m.role === 'user' || m.role === 'assistant'))
            .map((m) => `${m.role === 'user' ? 'Student' : 'AI Tutor'}: ${String(m.content).slice(0, 1800)}`)
            .join('\n\n')
        : '';

    const cleanStudentMsg = String(studentMessage || '').trim();
    const isInitialSolve = !cleanStudentMsg;

    const taskInstruction = isInitialSolve
        ? `Give a complete, crystal-clear, exam-ready solution from start to finish (do NOT truncate):
1. **Key Concept**: 1-2 crisp lines naming the core formula or principle.
2. **Step-by-Step Solution**: Use 3 to 5 clear numbered steps (1., 2., 3.).
   - Put EVERY major equation or derivation step in its own display LaTeX block ($$...$$ with a blank line above and below).
   - NEVER chain multiple equations with "=" on the same line or separated by only one newline.
   - Keep inline symbols in $...$ (with NO spaces inside $ delimiters, e.g. $n=6$).
${!isRight && isAnswered ? `3. **Why Option ${selectedKey} is Incorrect**: 1 short sentence identifying the mistake.` : ''}
4. **Final Answer**: State clearly as **${questionType === 'integer' ? correctOptionKey : `Option ${correctOptionKey}`}**.`
        : `Answer the student's follow-up doubt completely, clearly, and concisely while staying grounded in this question and its official answer (${correctOptionKey}). Put key equations in standalone $$...$$ blocks with blank lines around them, and inline symbols in $...$ (no inner spaces).`;

    const prompt = `You are an expert ${boardName || 'Competitive Exam'} (${subjectName || 'Science'}) AI Tutor on LearnProof.
You are helping a student review a question on their exam scorecard.

=== QUESTION DETAILS ===
Exam: ${boardName || 'Competitive Exam'}
Subject: ${subjectName || 'General'}
Chapter / Topic: ${chapterName || 'General'}
Question Type: ${questionType}
Question:
${cleanStem}

Options:
${formattedOptions}

Official Correct Answer: ${correctOptionKey}
Student Attempt: ${statusLine}
${storedSolution ? `\nOfficial Reference Solution Note (use to verify accuracy, but explain cleanly in your own clear steps):\n${String(storedSolution).slice(0, 2500)}\n` : ''}
${historyLines ? `\n=== PREVIOUS CONVERSATION ===\n${historyLines}\n` : ''}
${cleanStudentMsg ? `\n=== STUDENT'S DOUBT ===\n${cleanStudentMsg}\n` : ''}

=== YOUR TASK ===
${taskInstruction}
IMPORTANT RULES:
- Your explanation MUST conclude consistently with the official answer (${correctOptionKey}).
- Do NOT ask unnecessary filler questions; be direct, structured, and easy to read on mobile.`;

    const imageParts = loadExamImageParts(imageFilenames);
    const chain = [
        { type: 'gemini', model: MODELS.GEMINI_FLASH },
        { type: 'gemini', model: MODELS.GEMINI_FLASH_LITE },
        { type: 'gemini', model: MODELS.GEMINI_PRO },
        { type: 'groq', model: MODELS.GROQ_LLAMA_70B },
    ];

    for (const provider of chain) {
        try {
            if (provider.type === 'gemini') {
                const text = await callGeminiMultimodal(provider.model, prompt, imageParts, {
                    maxOutputTokens: 8192,
                    temperature: 0.2,
                    thinkingBudget: provider.model.includes('lite') ? 0 : 1024,
                });
                if (text && text.trim()) return text.trim();
            } else if (provider.type === 'groq') {
                const text = await callGroq(prompt, false, provider.model, 0.2);
                if (text && text.trim()) return text.trim();
            }
        } catch (err) {
            console.warn(`[Exam Doubt AI] ${provider.type} (${provider.model}) failed:`, err.message);
        }
    }

    throw new Error('Unable to generate AI solution right now. Please try again.');
};

function parseAIJsonObject(text) {
    if (!text || typeof text !== 'string') return null;
    const trimmed = text.trim();
    const fence = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/);
    const body = fence ? fence[1].trim() : trimmed;
    try {
        const parsed = JSON.parse(body);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return restoreLatexControlChars(parsed);
    } catch (_) {
        try {
            const parsed = JSON.parse(repairAIJSONString(body));
            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return restoreLatexControlChars(parsed);
        } catch (_) {
            const start = body.indexOf('{');
            const end = body.lastIndexOf('}');
            if (start !== -1 && end > start) {
                const sub = body.slice(start, end + 1);
                try {
                    const parsed = JSON.parse(repairAIJSONString(sub));
                    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return restoreLatexControlChars(parsed);
                } catch {
                    return null;
                }
            }
        }
    }
    return null;
}

/**
 * Generates deep subject-by-subject and chapter-level weak-topic & recovery analysis for a completed exam attempt.
 */
const analyzeExamAttempt = async ({
    boardName,
    title,
    mode,
    score,
    maxScore,
    correctCount,
    wrongCount,
    unansweredCount,
    negativeLost,
    accuracy,
    durationSeconds,
    avgSecondsPerAttempted,
    subjectBreakdown = [],
    chapterSummary = [],
    wrongSamples = [],
    skippedSamples = [],
    correctSamples = [],
    trend = null,
}) => {
    const formatList = (rows, withAnswer = true) => rows.map((r) => (
        withAnswer
            ? `- Q${r.sortOrder} [${r.subject || 'Subject'} > ${r.chapter || r.section || 'General'}] "${String(r.stem || '').slice(0, 200)}" (Chosen: ${r.selectedKey || 'None'}, Correct: ${r.correctOptionKey})`
            : `- Q${r.sortOrder} [${r.subject || 'Subject'} > ${r.chapter || r.section || 'General'}] "${String(r.stem || '').slice(0, 170)}"`
    )).join('\n');

    const subjectLines = subjectBreakdown.map((s) => (
        `- ${s.subjectName}: Score ${s.score}/${s.maxScore}, Accuracy ${s.accuracy}% (${s.correct} right, ${s.wrong} wrong, ${s.skipped} skipped, -${s.negativeLost} neg lost, +${s.recoverableMarks} marks recoverable)`
    )).join('\n');

    const chapterLines = chapterSummary.slice(0, 36).map((c) => (
        `- [${c.subjectName || 'General'}] ${c.name}: ${c.correct} right, ${c.wrong} wrong, ${c.skipped} skipped (${c.accuracy}% acc, ${c.marksLost} marks upside, tag: ${c.priority})`
    )).join('\n');

    const trendText = trend
        ? `Previous attempt "${trend.previousTitle}" score: ${trend.prevScorePct}%, current: ${trend.curScorePct}% (${trend.scorePctDelta >= 0 ? '+' : ''}${trend.scorePctDelta}% delta).`
        : 'First analyzed attempt for this exam.';

    const prompt = `You are an expert JEE / NEET / MHT-CET performance mentor on LearnProof talking directly to the student in 2nd person ("You", "Your").
Your goal is to give genuinely valuable, specific, chapter-by-chapter & subject-by-subject study diagnosis — NEVER vague filler.

=== TEST TELEMETRY ===
Exam: ${boardName || 'Competitive Exam'}
Test Title: ${title}
Mode: ${mode}
Score: ${score} / ${maxScore}
Correct: ${correctCount} | Incorrect: ${wrongCount} | Skipped: ${unansweredCount}
Negative Marks Lost: ${negativeLost}
Accuracy on Attempted: ${accuracy}%
Time Taken: ${durationSeconds}s (${avgSecondsPerAttempted}s per attempted question)
Trend vs Prior Test: ${trendText}

${subjectLines ? `=== SUBJECT SCORECARD ===\n${subjectLines}\n` : ''}
${chapterLines ? `=== ALL CHAPTER BREAKDOWN BY MARK IMPACT ===\n${chapterLines}\n` : ''}
${wrongSamples.length ? `=== INCORRECT QUESTIONS SAMPLE ===\n${formatList(wrongSamples, true)}\n` : ''}
${skippedSamples.length ? `=== SKIPPED QUESTIONS SAMPLE ===\n${formatList(skippedSamples, false)}\n` : ''}
${correctSamples.length ? `=== CORRECT QUESTIONS SAMPLE ===\n${formatList(correctSamples, false)}\n` : ''}

STRICT WRITING RULES:
- ALWAYS address the user directly as "You" / "Your". NEVER say "The student" or talk in 3rd person.
- Name exact SUBJECT + exact CHAPTER from the telemetry above when giving recommendations.
- Be concrete and high-signal: explain *which exact subtopic, trap, or calculation error* is hurting you based on the wrong/skipped questions and chapter stats.
- NEVER write sarcastic or discouraging phrases.
- If Correct === 0, return "strongAreas": [].

Return ONLY a valid JSON object matching this exact schema:
{
  "verdictHeadline": "Clear, encouraging 1-2 sentence diagnosis naming your biggest subject/chapter mark leak directly.",
  "behaviorTag": "One of: Guessing Trap | Needs Revision | Speed Alert | Strong Grip | Unattempted",
  "behaviorSummary": "1-2 direct sentences on accuracy, negative-mark bleed vs skipped opportunities, and pacing.",
  "subjectWiseAdvice": [
    {
      "subjectName": "Exact subject name from SUBJECT SCORECARD (e.g. Physics, Chemistry, Mathematics, Biology)",
      "statusTag": "e.g. Top Priority Fix | High Skips | Watch Negatives | Strong Scoring",
      "diagnosis": "Specific 1-2 sentence diagnosis of your performance in this subject.",
      "topChaptersToStudy": ["Up to 4 exact weak/skipped chapter names in this subject ranked by priority"],
      "targetGainMarks": "e.g. '+14 marks possible by fixing 2 chapters'"
    }
  ],
  "chapterPriorityList": [
    {
      "subjectName": "Exact subject name",
      "chapterName": "Exact chapter name from CHAPTER BREAKDOWN",
      "severity": "critical or moderate",
      "errorType": "One of: Concept Gap | Negative Trap | Skipped Chapter | Speed Error",
      "whatToRevise": "1-2 crisp sentences naming the exact subtopics/problem types to revise from this chapter.",
      "keyFormula": "Optional 1 crisp formula wrapped in $...$ with proper double-escaped JSON backslashes (e.g. \"$\\\\phi = \\\\tan^{-1}(\\\\frac{X_L - X_C}{R})$\"), or empty string if none",
      "practiceAction": "Concrete next drill, e.g. 'Review wrong Qs & solve Set 1–2'"
    }
  ],
  "strongAreas": [
    "Up to 3 specific subject/chapter strengths when Correct > 0, else []"
  ],
  "studyPlan": [
    {
      "step": "Session/Day title (e.g. 'Day 1–2: Fix Chemistry Negatives')",
      "detail": "Direct actionable step naming the exact subject & chapters and what drill to finish."
    }
  ]
}
Include one entry in subjectWiseAdvice for EVERY subject present in SUBJECT SCORECARD. Include 5 to 8 chapters in chapterPriorityList (or all weak/skipped chapters if fewer than 5), and 4 to 5 concrete steps in studyPlan.`;

    const chain = [
        { type: 'gemini', model: MODELS.GEMINI_FLASH },
        { type: 'gemini', model: MODELS.GEMINI_FLASH_LITE },
        { type: 'gemini', model: MODELS.GEMINI_PRO },
        { type: 'groq', model: MODELS.GROQ_LLAMA_70B },
    ];

    for (const provider of chain) {
        try {
            let raw = '';
            if (provider.type === 'gemini') {
                raw = await generateGeminiContent(provider.model, prompt, {
                    maxOutputTokens: 4200,
                    temperature: 0.2,
                    responseMimeType: 'application/json',
                    thinkingBudget: provider.model.includes('lite') ? 0 : 512,
                });
            } else if (provider.type === 'groq') {
                raw = await callGroq(prompt, true, provider.model, 0.2);
            }
            const parsed = parseAIJsonObject(raw);
            if (parsed && parsed.verdictHeadline) {
                return parsed;
            }
        } catch (err) {
            console.warn(`[Exam Analyser AI] ${provider.type} (${provider.model}) failed:`, err.message);
        }
    }

    return null;
};

/**
 * Generates a subject-by-subject study roadmap from cumulative weak chapters across a board.
 */
const analyzeBoardStudyPlan = async ({ boardName, totalAttempts, avgAccuracy, weakChapters = [], subjectSummary = [] }) => {
    const prompt = `You are a competitive exam study mentor for ${boardName} talking directly to the student ("You", "Your").
Based on this student's cumulative test history, build a concrete subject-wise and chapter-wise weekly recovery roadmap.

Stats: ${totalAttempts} completed tests, ${avgAccuracy}% overall accuracy.
${subjectSummary.length ? `Subject Summary:\n${subjectSummary.map((s) => `- ${s.subjectName}: ${s.accuracy}% accuracy (${s.correct} right, ${s.wrong} wrong, ${s.unresolvedMistakes} open mistakes)`).join('\n')}\n` : ''}
Top Weak Chapters (ranked by open mistakes & errors):
${weakChapters.slice(0, 12).map((c) => `- [${c.subjectName}] ${c.chapterName}: ${c.unresolvedMistakes} open mistakes, ${c.accuracy}% accuracy across ${c.attempted} attempted`).join('\n')}

Return ONLY a valid JSON object:
{
  "headline": "Clear 1-2 sentence diagnosis naming which subject & chapters need immediate focus",
  "priorityFocus": [
    "4 concrete action bullets formatted like 'Subject — Chapter: what to fix & target goal'"
  ],
  "dailyRoutine": "Practical 2-3 sentence daily routine combining Weak Chapter PYQ sets + Mistake Vault re-tests"
}`;

    const chain = [
        { type: 'gemini', model: MODELS.GEMINI_FLASH_LITE },
        { type: 'gemini', model: MODELS.GEMINI_FLASH },
        { type: 'groq', model: MODELS.GROQ_LLAMA_70B },
    ];

    for (const provider of chain) {
        try {
            const raw = provider.type === 'gemini'
                ? await generateGeminiContent(provider.model, prompt, { maxOutputTokens: 1200, temperature: 0.25, responseMimeType: 'application/json' })
                : await callGroq(prompt, true, provider.model, 0.25);
            const parsed = parseAIJsonObject(raw);
            if (parsed && parsed.headline) return parsed;
        } catch (err) {
            console.warn(`[Board Study Plan AI] ${provider.type} failed:`, err.message);
        }
    }
    throw new Error('Unable to generate study roadmap right now.');
};

module.exports = {
    generateQuiz,
    generateFlashcards,
    generateIntuition,
    translateText,
    benchmarkAllModels,
    generateGeminiContent,
    cleanAIJSON,
    repairAIJSONString,
    answerVideoDoubt,
    answerExamDoubt,
    analyzeExamAttempt,
    analyzeBoardStudyPlan,
    detectSubjectCategory,
    MODELS
};
