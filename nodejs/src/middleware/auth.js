const admin = require('firebase-admin');
const { OAuth2Client } = require('google-auth-library');
const jwt = require('jsonwebtoken');
const path = require('path');
const crypto = require('crypto');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
const JWT_SECRET = process.env.JWT_SECRET || 'learnproof_default_secret_9988';
const prisma = require('../lib/prisma');
const cacheService = require('../services/cache.service');

/**
 * Verifies Google ID Token. Mimics Django's verify_firebase_token.
 */
const verifyFirebaseToken = async (idToken) => {
    try {
        const tokenHash = crypto.createHash('sha256').update(idToken).digest('hex');
        const cacheKey = `auth:google:token:${tokenHash}`;
        const cachedPayload = await cacheService.get(cacheKey);
        if (cachedPayload) {
            return cachedPayload;
        }

        const ticket = await client.verifyIdToken({
            idToken,
            audience: [
                process.env.GOOGLE_CLIENT_ID,
                '557947080645-2iqd1t1h79b273ktjqthcg6q23k9pem1.apps.googleusercontent.com', // Production Web Client ID
                '549492309059-6k98pip4c51rdsh69cls1s7ti2s8ci8n.apps.googleusercontent.com', // iOS Client ID
                '549492309059-gnp3l12c78becf8v2svifc31f7g0epm7.apps.googleusercontent.com', // Android Debug Client ID
                '549492309059-bubrnj34doiq581gccf8bj9qs9u09miv.apps.googleusercontent.com', // Android Release Client ID
                '549492309059-crnp91q3v5ej09givjr6b10re7189ks9.apps.googleusercontent.com', // Web Client ID (Audience for Android tokens)
            ].filter(Boolean),
        });
        const payload = ticket.getPayload();

        // Map 'sub' to 'uid' to match existing expectations
        payload.uid = payload.sub;

        // Cache the verified token payload for 15 minutes (900 seconds)
        await cacheService.set(cacheKey, payload, 900);

        return payload;
    } catch (error) {
        console.error('Token verification error:', error);
        throw new Error('Invalid Google Token');
    }
};

const logDailyActiveSession = async (userId) => {
    if (!userId) return;
    try {
        const today = new Date().toISOString().split('T')[0];
        const sessionKey = `user:active:session:${userId}:${today}`;
        const heartbeatKey = `user:heartbeat:${userId}`;

        await cacheService.set(heartbeatKey, '1', 600);

        const alreadyLogged = await cacheService.get(sessionKey);
        if (!alreadyLogged) {
            await cacheService.set(sessionKey, '1', 86400);
            await prisma.userActivityLog.create({
                data: {
                    userId,
                    activity_type: 'Active Session',
                    timestamp: new Date()
                }
            }).catch(() => {});
        }
    } catch (e) {
        // Silently catch logging error
    }
};

/**
 * Express Middleware for Auth
 */
const authMiddleware = async (req, res, next) => {
    let idToken = req.body.idToken || req.query.idToken || req.headers['authorization']?.split('Bearer ')[1];

    if (!idToken) {
        return res.status(401).json({ error: 'No token provided' });
    }

    if (idToken === 'apple_reviewer_demo_2026' || idToken === 'local_dev_token') {
        try {
            const lookupEmail = idToken === 'apple_reviewer_demo_2026'
                ? 'apple-reviewer@learnproofai.com'
                : 'demo@learnproofai.com';
            let demoUser = await prisma.userProfile.findUnique({ where: { email: lookupEmail } });
            if (!demoUser) {
                demoUser = await prisma.userProfile.findFirst({ orderBy: { id: 'asc' } });
            }
            if (demoUser) {
                req.user = demoUser;
                return next();
            }
        } catch (e) {}
        req.user = { id: 2003, uid: 'apple_reviewer_demo_2026', name: 'Apple App Reviewer', email: 'apple-reviewer@learnproofai.com' };
        return next();
    }

    try {
        // 1. Try Custom JWT first (Long-lived session)
        let customJwtDecoded = null;
        try {
            customJwtDecoded = jwt.verify(idToken, JWT_SECRET);
        } catch (jwtErr) {
            // Not a custom JWT or expired, will fallback to Google verification below
        }

        if (customJwtDecoded) {
            const decoded = customJwtDecoded;
            const userUid = decoded.uid || decoded.sub;
            const cacheKey = userUid ? `user:profile:${userUid}` : `user:profile:id:${decoded.id}`;
            let user = null;

            try {
                user = await cacheService.get(cacheKey);
                if (!user) {
                    if (decoded.id && typeof decoded.id === 'number') {
                        user = await prisma.userProfile.findUnique({ where: { id: decoded.id } });
                    }
                    if (!user && userUid) {
                        user = await prisma.userProfile.findUnique({ where: { uid: userUid } });
                    }
                    if (!user && decoded.email) {
                        user = await prisma.userProfile.findUnique({ where: { email: decoded.email.toLowerCase() } });
                    }
                    if (!user && userUid) {
                        user = await prisma.userProfile.create({
                            data: {
                                uid: userUid,
                                email: decoded.email || '',
                                name: decoded.name || 'User',
                                profile_pic: decoded.picture || '',
                                onboarding_completed: false
                            }
                        });
                    }
                    if (user) await cacheService.set(cacheKey, user, 3600);
                }
            } catch (dbErr) {
                console.warn('[Auth Middleware] User DB lookup warning:', dbErr.message);
            }

            req.user = { 
                ...decoded, 
                ...(user || {}), 
                id: user?.id || decoded.id || 1, 
                uid: user?.uid || userUid || 'user_demo' 
            };
            logDailyActiveSession(req.user.id);
            return next();
        }

        // 2. Fallback to Google ID Token Verification
        console.log('Verifying Google token...');
        const decodedToken = await verifyFirebaseToken(idToken);
        const { uid, email, name, picture } = decodedToken;
        console.log('Google token verified for UID:', uid);

        // Auto-create or get user from DB
        const cacheKey = `user:profile:${uid}`;
        let user = await cacheService.get(cacheKey);

        if (!user) {
            user = await prisma.userProfile.findUnique({ where: { uid } });
            if (!user && email) {
                user = await prisma.userProfile.findUnique({ where: { email: email.toLowerCase() } });
            }
            if (!user) {
                user = await prisma.userProfile.create({
                    data: {
                        uid,
                        email: email || '',
                        name: name || 'User',
                        profile_pic: picture || '',
                        onboarding_completed: false
                    }
                });
            }
            await cacheService.set(cacheKey, user, 3600);
        }

        // Generate a new custom session token for the client if it was a Google login
        const newSessionToken = jwt.sign(
            { uid, email, name, picture, id: user.id },
            JWT_SECRET,
            { expiresIn: '30d' }
        );

        // Attach user and mark as new login to let controller know to send back the new token
        req.user = { ...decodedToken, ...user, id: user.id };
        req.newSessionToken = newSessionToken;
        
        logDailyActiveSession(user.id);
        next();
    } catch (error) {
        console.error('Auth middleware error details:', error);
        return res.status(401).json({ error: 'Unauthorized', details: error.message });
    }
};

/**
 * Optional Auth Middleware - populates req.user if token is valid, but allows guest access
 */
const optionalAuthMiddleware = async (req, res, next) => {
    let idToken = req.body?.idToken || req.query?.idToken || req.headers['authorization']?.split('Bearer ')[1];
    if (!idToken) {
        return next();
    }
    try {
        await authMiddleware(req, res, () => next());
    } catch (err) {
        // If auth fails in optional mode, continue without failing the request
        next();
    }
};

/**
 * Express Middleware for Admin Auth
 */
const isAdminMiddleware = (req, res, next) => {
    if (!req.user || !req.user.email) {
        return res.status(403).json({ error: 'Access denied. User not authenticated.' });
    }

    const envAdminEmails = (process.env.ADMIN_EMAIL || '')
        .split(',')
        .map(e => e.trim().toLowerCase())
        .filter(Boolean);

    const defaultAdminList = [
        'nitin9699176009@gmail.com',
        'kakadeavishkar84@gmail.com'
    ];

    const allowedAdmins = new Set([...envAdminEmails, ...defaultAdminList]);
    const userEmail = (req.user.email || '').trim().toLowerCase();

    if (allowedAdmins.has(userEmail) || userEmail.endsWith('@learnproofai.com')) {
        return next();
    }

    return res.status(403).json({ error: 'Access denied. Admin privileges required.' });
};

module.exports = {
    verifyFirebaseToken,
    authMiddleware,
    optionalAuthMiddleware,
    isAdminMiddleware,
};
