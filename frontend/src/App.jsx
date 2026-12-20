import React, { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import ProtectedRoute from "./routes/ProtectedRoute";
import AdminRoute from "./routes/AdminRoute";
import { AuthProvider, useAuth } from './context/AuthContext';
import { ModalProvider } from './context/ModalContext';
import { initializeLaunch } from './utils/launch';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { Browser as CapBrowser } from '@capacitor/browser';
import { StatusBar, Style } from '@capacitor/status-bar';
import { useLiveRoomPipStore } from './store/liveRoomPipStore';
import { useSocialMessageStore } from './store/socialMessageStore';
import { useSocialFeedStore } from './store/socialFeedStore';
import { updateAppBadge } from './utils/fcm';
import ParticipantMeetingEndedModal from './components/Dashboard/LanguagePractice/ParticipantMeetingEndedModal';
import toast from 'react-hot-toast';
import { resolvePostAuthRedirect, clearAuthRedirect, showAuthSuccessToast } from './utils/authRedirect';
import ExamHostRedirect from './exam/ExamHostRedirect';

// Direct static imports for core dashboard shell and primary mobile tabs
// Guarantees 0ms instant mobile tab switching, zero network chunk requests, and zero Suspense fallbacks
import DashboardLayout from './components/Dashboard/DashboardLayout';
import DashboardHome from './components/Dashboard/DashboardHome';
import YouTubeExplorer from './components/Dashboard/YouTubeExplorer';
import MyLearnings from './components/Dashboard/MyLearnings';
import SocialDashboard from './components/Dashboard/Social/SocialDashboard';
import LanguageLearning from './components/Dashboard/LanguagePractice/LanguageLearning';
import LanguageRoom from './components/Dashboard/LanguagePractice/LanguageRoom';
import LiveKitActiveRoomWrapper from './components/Dashboard/LanguagePractice/LiveKitActiveRoomWrapper';

// Resilient lazy load helper: retries chunk loading up to 2 times on transient network drops
// Never triggers full-page reloads or empty black-screen dummy components
const lazyWithRetry = (componentImport, retries = 2, interval = 500) => {
    return lazy(() => new Promise((resolve, reject) => {
        const attempt = (remaining) => {
            componentImport()
                .then((module) => {
                    if (module && (module.default || typeof module === 'function')) {
                        resolve(module);
                    } else {
                        reject(new Error("Module default export is undefined"));
                    }
                })
                .catch((error) => {
                    if (remaining > 0) {
                        setTimeout(() => attempt(remaining - 1), interval);
                    } else {
                        console.error('Failed to load dynamic chunk asset:', error);
                        reject(error);
                    }
                });
        };
        attempt(retries);
    }));
};

// Lazy load secondary/nested sub-features to optimize initial download
const LandingPage = lazyWithRetry(() => import('./components/Landing'));
const MyCertificates = lazyWithRetry(() => import('./components/Dashboard/MyCertificates'));
const Inbox = lazyWithRetry(() => import('./components/Dashboard/Inbox'));
const Quiz = lazyWithRetry(() => import('./components/Dashboard/Quiz'));
const Classroom = lazyWithRetry(() => import('./components/Classroom'));
const PlaylistProgress = lazyWithRetry(() => import('./components/Dashboard/PlaylistProgress'));
const VideoPartsProgress = lazyWithRetry(() => import('./components/Dashboard/VideoPartsProgress'));
const AIBenchmark = lazyWithRetry(() => import('./components/Dashboard/AIBenchmark'));
const AskMyNotes = lazyWithRetry(() => import('./components/Dashboard/AskMyNotesComingSoon'));
const AskMyNotesOriginal = lazyWithRetry(() => import('./components/Dashboard/AskMyNotes'));
const WorkspaceQuizPage = lazyWithRetry(() => import('./components/Dashboard/WorkspaceQuizPage'));
const RoadmapDetail = lazyWithRetry(() => import('./components/Dashboard/RoadmapDetail'));
const DailyGoalsPage = lazyWithRetry(() => import('./components/Dashboard/DailyGoalsPage'));
const LoginPage = lazyWithRetry(() => import('./components/Common/LoginPage'));
const ExamHome = lazyWithRetry(() => import('./exam/ExamHome'));
const ExamSubjectChapters = lazyWithRetry(() => import('./exam/ExamSubjectChapters'));
const ExamRunner = lazyWithRetry(() => import('./exam/ExamRunner'));
const ExamResult = lazyWithRetry(() => import('./exam/ExamResult'));
const ExamProgress = lazyWithRetry(() => import('./exam/ExamProgress'));
const ExamMistakes = lazyWithRetry(() => import('./exam/ExamMistakes'));
const ExamBookmarks = lazyWithRetry(() => import('./exam/ExamBookmarks'));
const ExamCustomTestBuilder = lazyWithRetry(() => import('./exam/ExamCustomTestBuilder'));
const ExamPerformanceAnalyzer = lazyWithRetry(() => import('./exam/ExamPerformanceAnalyzer'));
const ExamAdminApp = lazyWithRetry(() => import('./exam/ExamAdminApp'));

const AdminLayout = lazyWithRetry(() => import('./components/Admin/AdminLayout'));
const AdminDashboardHome = lazyWithRetry(() => import('./components/Admin/pages/AdminDashboardHome'));
const AdminUsersList = lazyWithRetry(() => import('./components/Admin/pages/AdminUsersList'));
const AdminContentList = lazyWithRetry(() => import('./components/Admin/pages/AdminContentList'));
const AdminUserDetails = lazyWithRetry(() => import('./components/Admin/pages/AdminUserDetails'));
const AdminInbox = lazyWithRetry(() => import('./components/Admin/pages/AdminInbox'));
const AdminAppsManagement = lazyWithRetry(() => import('./components/Admin/pages/AdminAppsManagement'));
const AdminReferrals = lazyWithRetry(() => import('./components/Admin/pages/AdminReferrals'));
const AdminCertificates = lazyWithRetry(() => import('./components/Admin/pages/AdminCertificates'));
const AdminReportsManagement = lazyWithRetry(() => import('./components/Admin/pages/AdminReportsManagement'));
const AdminGroupsManagement = lazyWithRetry(() => import('./components/Admin/pages/AdminGroupsManagement'));
const AdminExamManagement = lazyWithRetry(() => import('./components/Admin/pages/AdminExamManagement'));
const AdminBillingManagement = lazyWithRetry(() => import('./components/Admin/pages/AdminBillingManagement'));

const VerifyCertificate = lazyWithRetry(() => import('./components/Common/VerifyCertificate'));
const Support = lazyWithRetry(() => import('./components/Common/SupportPage'));
const AdminSupportList = lazyWithRetry(() => import('./components/Admin/pages/AdminSupportList'));
const PrivacyPolicy = lazyWithRetry(() => import('./components/Common/PrivacyPolicy'));
const DeleteAccount = lazyWithRetry(() => import('./components/Common/DeleteAccount'));
const TermsOfService = lazyWithRetry(() => import('./components/Common/TermsOfService'));
const AboutPage = lazyWithRetry(() => import('./components/Common/AboutPage'));
const DownloadPage = lazyWithRetry(() => import('./components/Common/DownloadPage'));
const ContactCardPage = lazyWithRetry(() => import('./components/Common/ContactCardPage'));
const FounderContactPage = lazyWithRetry(() => import('./components/Common/FounderContactPage'));
const AmbassadorLanding = lazyWithRetry(() => import('./components/Common/AmbassadorLanding'));
const AmbassadorDashboard = lazyWithRetry(() => import('./components/Dashboard/AmbassadorDashboard'));
const LinkedInCallback = lazyWithRetry(() => import('./components/Common/LinkedInCallback'));

const PageLoader = () => (
    <div className="flex items-center justify-center min-h-screen bg-slate-900 text-white">
        <div className="flex flex-col items-center gap-3">
            <div className="w-10 h-10 border-4 border-orange-500 border-t-transparent rounded-full animate-spin"></div>
            <p className="text-sm font-medium text-slate-400">Loading LearnProof AI...</p>
        </div>
    </div>
);

// Preload primary dashboard sections in background idle time so mobile tab switching is instant with 0ms delay
if (typeof window !== 'undefined') {
    const idlePreloadTabs = () => {
        const schedule = window.requestIdleCallback || ((cb) => setTimeout(cb, 1200));
        schedule(() => {
            import('./components/Dashboard/Quiz');
            import('./components/Dashboard/MyCertificates');
            import('./components/Dashboard/DailyGoalsPage');
            import('./components/Dashboard/Inbox');
            import('./components/Dashboard/PlaylistProgress');
            import('./components/Dashboard/AIBenchmark');
        });
    };

    if (document.readyState === 'complete') {
        idlePreloadTabs();
    } else {
        window.addEventListener('load', idlePreloadTabs, { once: true });
    }
}

// In-memory cold launch tracker. Initialized to true only on fresh JS engine process boot (cold start).
// During in-session multitasking (backgrounding/resuming), this stays false so active pages are never reset.
let isAppColdBoot = true;

// ColdStartGuard: If the user completely closed the app and opens it fresh, ensure they start from the main dashboard.
// If the app was NOT closed completely (multitasking / background switch), this does nothing and preserves their page.
const ColdStartGuard = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const { user, loading } = useAuth();
    const hasChecked = React.useRef(false);

    React.useEffect(() => {
        if (loading || hasChecked.current || !isAppColdBoot) return;
        hasChecked.current = true;
        isAppColdBoot = false;

        // Clean up any stale route caches left by older app versions
        try {
            localStorage.removeItem('learnproof_last_route');
            sessionStorage.removeItem('learnproof_session_active');
            sessionStorage.removeItem('learnproof_last_route');
        } catch {
            // ignore storage errors
        }

        const isNativeApp = (
            Capacitor.isNativePlatform() || 
            (typeof navigator !== 'undefined' && navigator.userAgent.includes('LearnProofApp'))
        );

        // On cold start of the native mobile app, reset any restored subpage back to dashboard,
        // UNLESS the app was opened from a notification or deep-link to a specific section!
        if (isNativeApp && user) {
            const pendingNotif = sessionStorage.getItem('pending_notification_route') || localStorage.getItem('pending_notification_route');
            if (pendingNotif) {
                console.log('[ColdStartGuard] Notification deep-link detected (' + pendingNotif + '). Bypassing dashboard reset.');
                return;
            }

            const path = location.pathname;
            const isBypass = (
                path === '/' ||
                path === '/dashboard' ||
                path.startsWith('/dashboard/live-rooms') ||
                path.startsWith('/dashboard/social') ||
                path.startsWith('/ambassador') ||
                path.startsWith('/campus-ambassador') ||
                path.startsWith('/referrals') ||
                path.startsWith('/referral-program') ||
                path === '/download' ||
                path.startsWith('/contact') ||
                path.startsWith('/verify') ||
                path.startsWith('/privacy') ||
                path.startsWith('/terms') ||
                path.startsWith('/about') ||
                path.startsWith('/delete-account') ||
                path.startsWith('/support') ||
                window.location.hash.includes('id_token=') ||
                window.location.hash.includes('credential=')
            );

            if (!isBypass) {
                console.log('[ColdStartGuard] App opened from cold start on subpage (' + path + '). Resetting to dashboard.');
                navigate('/dashboard', { replace: true });
            }
        }
    }, [loading, user, location.pathname, navigate]);

    return null;
};

// Root route handler:
// 1. Authenticated users opening the app at root start directly on the intended destination (e.g. /ambassador/portal or /dashboard).
// 2. Unauthenticated mobile app users go to /login.
// 3. Unauthenticated web visitors see the public landing page.
const RootRoute = () => {
    const { user, loading } = useAuth();
    const isNativeApp = typeof window !== 'undefined' && (
        Capacitor.isNativePlatform() || 
        navigator.userAgent.includes('LearnProofApp')
    );

    if (loading) return <PageLoader />;

    if (user) {
        const target = resolvePostAuthRedirect();
        return <Navigate to={target} replace />;
    }

    if (isNativeApp) {
        return <LoginPage />;
    }

    return <LandingPage />;
};

// Global OAuth Hash & Redirect Interceptor
const OAuthRedirectHandler = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { login } = useAuth();
    const isProcessed = React.useRef(false);

    // Clear stored redirect target once the user has moved away from '/' to their target page
    React.useEffect(() => {
        if (location.pathname !== '/' && location.pathname !== '/login') {
            const timer = setTimeout(() => {
                clearAuthRedirect();
            }, 600);
            return () => clearTimeout(timer);
        }
    }, [location.pathname]);

    React.useEffect(() => {
        if (isProcessed.current) return;

        // 1. Check for LinkedIn OAuth deep link token in search params (?token=...)
        const searchParams = new URLSearchParams(window.location.search);
        const searchToken = searchParams.get('token');
        if (searchToken && (window.location.pathname.includes('/auth/linkedin') || searchParams.get('isNewUser') !== null || window.location.search.includes('isNewUser='))) {
            isProcessed.current = true;
            const isNewUser = searchParams.get('isNewUser') === '1';
            window.history.replaceState(null, '', window.location.pathname);
            login({ credential: searchToken });
            if (isNewUser) {
                sessionStorage.setItem('prompt_student_profile', 'true');
            }
            showAuthSuccessToast("Welcome to LearnProof AI!");
            const targetRedirect = resolvePostAuthRedirect();
            const finalTarget = (targetRedirect && targetRedirect.startsWith('/')) ? targetRedirect : "/dashboard";
            navigate(finalTarget, { replace: true });
            return;
        }

        // 2. Check for Google / ID token in hash
        const hash = window.location.hash;
        if (hash && (hash.includes('id_token=') || hash.includes('credential='))) {
            isProcessed.current = true;
            const params = new URLSearchParams(hash.substring(1));
            const idToken = params.get('id_token') || params.get('credential');
            const targetRedirect = resolvePostAuthRedirect();

            // Immediately wipe the hash from URL so child pages don't re-parse or trigger duplicate logins
            window.history.replaceState(null, '', window.location.pathname);

            if (idToken) {
                // Optimistic instant login (< 1ms)
                login({ credential: idToken });
                const finalTarget = (targetRedirect && targetRedirect.startsWith('/')) ? targetRedirect : "/dashboard";
                // Instant client-side transition — zero full-page reload
                navigate(finalTarget, { replace: true });
            }
        }
    }, [login, navigate]);

    return null;
};

// Global LiveKit Meeting & Picture-in-Picture Manager
// Keeps active rooms connected across ALL sections of the application
// (Dashboard, Library, Classroom, Notes, Quizzes, etc.) with floating Google Meet-style PiP.
const GlobalLiveRoomManager = ({ children }) => {
    const { activeRoom, showPip, participantEndedData, clearSummaryModals, isExplicitlyLeft } = useLiveRoomPipStore();
    const navigate = useNavigate();
    const location = useLocation();

    const isInsideLanguageRoom = location.pathname.startsWith('/dashboard/live-rooms/');

    const handleDismissParticipantEnded = (target) => {
        clearSummaryModals();
        const pip = useLiveRoomPipStore.getState();
        pip.setShowPip(false);
        pip.clearActiveRoom();
        if (target === 'dashboard') {
            navigate('/dashboard');
        } else {
            const navSrc = sessionStorage.getItem('nav_source');
            navigate(navSrc === 'social' ? '/dashboard/social' : '/dashboard/live-rooms');
        }
    };

    const modalElement = (participantEndedData && !isInsideLanguageRoom && !isExplicitlyLeft) ? (
        <ParticipantMeetingEndedModal
            data={participantEndedData}
            onDismiss={handleDismissParticipantEnded}
        />
    ) : null;

    if (activeRoom) {
        return (
            <LiveKitActiveRoomWrapper
                activeRoom={activeRoom}
                showPip={showPip}
                isExplicitlyLeft={isExplicitlyLeft}
                modalElement={modalElement}
            >
                {children}
            </LiveKitActiveRoomWrapper>
        );
    }

    return (
        <>
            {children}
            {modalElement}
        </>
    );
};

// Deep-Link Navigation Manager for Notifications (Live Rooms, Chats, Direct & Group Messages)
const NotificationDeepLinkHandler = () => {
    const navigate = useNavigate();
    const location = useLocation();

    const safeNavigate = React.useCallback((pathOrUrl) => {
        if (!pathOrUrl) return;
        let path = pathOrUrl;
        if (typeof path === 'string' && (path.startsWith('http://') || path.startsWith('https://'))) {
            try {
                const u = new URL(path);
                path = u.pathname + u.search + u.hash;
            } catch {
                // ignore URL parse errors
            }
        }
        if (path && path !== location.pathname) {
            console.log('[Notification Deep-Link] Navigating to target route:', path);
            navigate(path);
        }
    }, [navigate, location.pathname]);

    React.useEffect(() => {
        window.lpNavigate = safeNavigate;

        const handleNav = (e) => {
            const path = e.detail;
            if (path) {
                console.log('[Notification Deep-Link] Navigating via lp_navigate:', path);
                safeNavigate(path);
            }
        };

        const handleNativeNotif = (e) => {
            const data = e.detail || {};
            let targetPath = '/dashboard';
            if (data.roomName) {
                targetPath = `/dashboard/live-rooms/${data.roomName}`;
            } else if (data.type === 'CHAT_MESSAGE' && data.senderId) {
                targetPath = `/dashboard/social/chats/direct/${data.senderId}`;
            } else if (data.type === 'GROUP_MESSAGE' && data.groupId) {
                targetPath = `/dashboard/social/chats/group/${data.groupId}`;
            } else if (data.type === 'FRIEND_REQUEST_RECEIVED' || data.type === 'FRIEND_REQUEST') {
                targetPath = `/dashboard/social?tab=friends&sub=pending`;
            } else if (data.type === 'FRIEND_REQUEST_ACCEPTED' || data.type === 'FRIEND_ACCEPTED') {
                targetPath = `/dashboard/social?tab=friends`;
            } else if (data.clickAction && data.clickAction !== '/dashboard') {
                targetPath = data.clickAction;
            } else if (data.click_action && data.click_action !== '/dashboard') {
                targetPath = data.click_action;
            } else if (data.targetUrl) {
                targetPath = data.targetUrl;
            } else if (data.url) {
                targetPath = data.url;
            } else if (data.path) {
                targetPath = data.path;
            }
            console.log('[Notification Deep-Link] Navigating from native notification click:', targetPath);
            safeNavigate(targetPath);
        };

        window.addEventListener('lp_navigate', handleNav);
        window.addEventListener('lp_notification_click', handleNativeNotif);

        // Global callback for direct evaluation from native MainActivity
        window.handleNativeNotificationClick = (data) => {
            handleNativeNotif({ detail: data });
        };

        // Service Worker message listener (for web push clicks when tab is already open)
        const handleSwMessage = (event) => {
            if (event.data && event.data.type === 'LP_NOTIFICATION_CLICK' && event.data.path) {
                console.log('[Notification Deep-Link] SW message received:', event.data.path);
                safeNavigate(event.data.path);
            }
        };
        if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
            navigator.serviceWorker.addEventListener('message', handleSwMessage);
        }

        // AppUrlOpen listener for Capacitor deep linking (e.g. app schema or domain links)
        let appUrlHandle = null;
        if (Capacitor.isNativePlatform()) {
            CapApp.addListener('appUrlOpen', (event) => {
                try {
                    let rawUrl = event?.url || '';
                    if (rawUrl.startsWith('learnproofai://')) {
                        rawUrl = rawUrl.replace('learnproofai://', 'https://learnproofai.com/');
                    }
                    const url = new URL(rawUrl);
                    // OAuth callbacks (e.g. learnproofai://auth/linkedin) are handled directly by login listeners.
                    // Payment return callbacks close the in-app browser sheet & sync the paywall in place.
                    if (url.pathname.includes('/auth/')) {
                        return;
                    }
                    if (url.pathname.includes('/payment-return')) {
                        CapBrowser.close().catch(() => {});
                        window.dispatchEvent(new Event('learnproof:restore-ios-viewport'));
                        window.dispatchEvent(new CustomEvent('learnproof:payment-return', {
                            detail: {
                                orderId: url.searchParams.get('orderId') || '',
                                status: url.searchParams.get('status') || '',
                            },
                        }));
                        return;
                    }
                    if (url.searchParams.get('payment_sync') === '1') {
                        CapBrowser.close().catch(() => {});
                        window.dispatchEvent(new Event('learnproof:restore-ios-viewport'));
                    }
                    const pathWithSearch = url.pathname + url.search;
                    console.log('[Notification Deep-Link] appUrlOpen event:', pathWithSearch);
                    if (pathWithSearch) {
                        safeNavigate(pathWithSearch);
                    }
                } catch {
                    console.warn('[Notification Deep-Link] Failed to parse appUrlOpen url:', event?.url);
                }
            }).then(h => {
                appUrlHandle = h;
            }).catch(() => {});
        }

        // Check for any pending notification click from launch / cold start
        const pending = sessionStorage.getItem('pending_notification_route') || localStorage.getItem('pending_notification_route');
        if (pending && pending !== '/dashboard' && pending !== '/') {
            sessionStorage.removeItem('pending_notification_route');
            localStorage.removeItem('pending_notification_route');
            console.log('[Notification Deep-Link] Processing launch pending route:', pending);
            setTimeout(() => safeNavigate(pending), 100);
            setTimeout(() => safeNavigate(pending), 500);
        }

        return () => {
            window.removeEventListener('lp_navigate', handleNav);
            window.removeEventListener('lp_notification_click', handleNativeNotif);
            if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
                navigator.serviceWorker.removeEventListener('message', handleSwMessage);
            }
            delete window.lpNavigate;
            delete window.handleNativeNotificationClick;
            if (appUrlHandle) {
                appUrlHandle.remove();
            }
        };
    }, [safeNavigate]);

    return null;
};

const ScrollToTop = () => {
    const { pathname } = useLocation();
    React.useEffect(() => {
        try {
            window.scrollTo(0, 0);
            if (document.documentElement) document.documentElement.scrollTop = 0;
            if (document.body) document.body.scrollTop = 0;
            setTimeout(() => {
                try {
                    window.scrollTo(0, 0);
                    if (document.documentElement) document.documentElement.scrollTop = 0;
                    if (document.body) document.body.scrollTop = 0;
                } catch (_) {}
            }, 60);
        } catch (_) {}
    }, [pathname]);
    return null;
};

const App = () => {
    React.useEffect(() => {
        initializeLaunch();

        const handleUnhandledRejection = (event) => {
            const reason = event.reason;
            const msg = String(reason?.message || reason || '');
            const name = String(reason?.name || '');
            if (
                name === 'UnexpectedConnectionState' ||
                msg.includes('PC manager is closed') ||
                msg.includes('ensureDataTransportConnected')
            ) {
                event.preventDefault();
            }
        };
        window.addEventListener('unhandledrejection', handleUnhandledRejection);

        let updateStatusBar = null;
        let restoreTimers = [];
        const resetIosWindowScroll = (force = false) => {
            if (typeof window === 'undefined' || !Capacitor.isNativePlatform()) return;
            const isWindowScrollablePage =
                document.documentElement &&
                document.documentElement.scrollHeight > window.innerHeight + 24;
            if (!force && isWindowScrollablePage) return;
            if (window.scrollY !== 0 || window.scrollX !== 0) {
                window.scrollTo(0, 0);
            }
            if (document.documentElement) document.documentElement.scrollTop = 0;
            if (document.body) document.body.scrollTop = 0;
        };

        if (Capacitor.isNativePlatform()) {
            updateStatusBar = async () => {
                const isDark = document.documentElement.classList.contains('dark') || localStorage.getItem('theme') === 'dark';
                try {
                    await StatusBar.setStyle({ style: isDark ? Style.Dark : Style.Light });
                } catch (_) {}
                try {
                    await StatusBar.setBackgroundColor({ color: isDark ? '#0F172A' : '#FFFFFF' });
                } catch (_) {}
                try {
                    const platform = Capacitor.getPlatform ? Capacitor.getPlatform() : 'android';
                    if (platform === 'ios') {
                        // On iOS, WKWebView MUST overlay the status bar to eliminate the native black letterbox/bar
                        await StatusBar.setOverlaysWebView({ overlay: true });
                    } else if (platform === 'android') {
                        // Place webview below status bar ONLY on Android devices/versions that support it
                        await StatusBar.setOverlaysWebView({ overlay: false });
                    }
                } catch (_) {}

                try {
                    const info = await StatusBar.getInfo();
                    if (info && info.overlays) {
                        // When edge-to-edge is enforced (e.g. Android 15+ or iOS), inject native status bar height into CSS
                        const platform = Capacitor.getPlatform ? Capacitor.getPlatform() : 'android';
                        const h = info.height > 0 ? info.height : (platform === 'android' ? 36 : 44);
                        document.documentElement.style.setProperty('--sat-native', `${h}px`);
                    } else {
                        // When overlay is false, the OS pushes the webview down, so top inset is 0px
                        document.documentElement.style.setProperty('--sat-native', '0px');
                    }
                } catch (_) {
                    if (Capacitor.getPlatform && Capacitor.getPlatform() === 'android') {
                        document.documentElement.style.setProperty('--sat-native', '36px');
                    }
                }
                resetIosWindowScroll();
            };
            updateStatusBar();

            const observer = new MutationObserver((mutations) => {
                for (const mutation of mutations) {
                    if (mutation.attributeName === 'class') {
                        updateStatusBar();
                    }
                }
            });
            observer.observe(document.documentElement, { attributes: true });
        }

        const scheduleNativeViewportRestore = (forceScrollReset = false) => {
            if (!Capacitor.isNativePlatform()) return;
            resetIosWindowScroll(forceScrollReset);
            if (!updateStatusBar) return;
            updateStatusBar();
            restoreTimers.forEach(clearTimeout);
            restoreTimers = [
                setTimeout(() => updateStatusBar && updateStatusBar(), 160),
                setTimeout(() => updateStatusBar && updateStatusBar(), 420),
            ];
        };

        const trackScreenTime = () => {
            if (document.visibilityState === 'visible') {
                const d = new Date();
                const todayStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
                try {
                    const dataStr = localStorage.getItem('learnproof_screentime') || '{}';
                    const data = JSON.parse(dataStr);
                    data[todayStr] = (data[todayStr] || 0) + 1;
                    localStorage.setItem('learnproof_screentime', JSON.stringify(data));
                } catch (e) {
                    console.error('Error tracking screen time:', e);
                }
            }
        };

        // Clear or sync app badge on launch (resolves iOS PWA stuck badge count = 1)
        updateAppBadge(0);

        const syncBadge = () => {
            if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
                const totalUnread = useSocialMessageStore.getState().totalUnreadCount || 0;
                const pendingFriends = useSocialFeedStore.getState().pendingFriendCount || 0;
                updateAppBadge(totalUnread + pendingFriends);
            }
        };

        const onReturnToForeground = () => {
            syncBadge();
            scheduleNativeViewportRestore(false);
        };
        const onForceViewportRestore = () => {
            scheduleNativeViewportRestore(true);
        };

        if (typeof document !== 'undefined') {
            document.addEventListener('visibilitychange', syncBadge);
        }
        window.addEventListener('pageshow', syncBadge);
        window.addEventListener('focus', syncBadge);
        window.addEventListener('learnproof:restore-ios-viewport', onForceViewportRestore);

        let appStateListener = null;
        let browserFinishedListener = null;
        if (Capacitor.isNativePlatform()) {
            CapApp.addListener('appStateChange', ({ isActive }) => {
                console.log('[App Lifecycle] App state changed. isActive:', isActive);
                if (isActive) {
                    onReturnToForeground();
                }
            }).then(handle => {
                appStateListener = handle;
            }).catch(() => {});

            CapBrowser.addListener('browserFinished', () => {
                onForceViewportRestore();
            }).then(handle => {
                browserFinishedListener = handle;
            }).catch(() => {});
        }

        const interval = setInterval(trackScreenTime, 1000);
        return () => {
            clearInterval(interval);
            restoreTimers.forEach(clearTimeout);
            window.removeEventListener('unhandledrejection', handleUnhandledRejection);
            if (typeof document !== 'undefined') {
                document.removeEventListener('visibilitychange', syncBadge);
            }
            window.removeEventListener('pageshow', syncBadge);
            window.removeEventListener('focus', syncBadge);
            window.removeEventListener('learnproof:restore-ios-viewport', onForceViewportRestore);
            if (appStateListener) {
                appStateListener.remove();
            }
            if (browserFinishedListener) {
                browserFinishedListener.remove();
            }
        };
    }, []);

    return (
        <AuthProvider>
            <ModalProvider>
                <Router>
                    <ScrollToTop />
                    <NotificationDeepLinkHandler />
                    <GlobalLiveRoomManager>
                        <ColdStartGuard />
                        <OAuthRedirectHandler />
                        <ExamHostRedirect />
                        <Suspense fallback={<PageLoader />}>
                            <Routes>
                                <Route path='/' element={<RootRoute />} />
                                <Route path='/youtube-learning' element={<LandingPage />} />
                                <Route path='/ai-video-notes' element={<LandingPage />} />
                                <Route path='/youtube-certificates' element={<LandingPage />} />
                                <Route path='/track-youtube-progress' element={<LandingPage />} />
                                <Route path='/ai-study-planner' element={<LandingPage />} />
                                <Route path='/verify/:certId' element={<VerifyCertificate />} />
                                <Route path='/privacy-policy' element={<PrivacyPolicy />} />
                                <Route path='/terms' element={<TermsOfService />} />
                                <Route path='/about' element={<AboutPage />} />
                                <Route path='/support' element={<Support />} />
                                <Route path='/contact' element={<ContactCardPage />} />
                                <Route path='/contact-nitin' element={<FounderContactPage slug="nitin" />} />
                                <Route path='/contact-avishkar' element={<FounderContactPage slug="avishkar" />} />
                                <Route path='/contact-us' element={<Navigate to="/contact" replace />} />
                                <Route path='/delete-account' element={<DeleteAccount />} />
                                <Route path='/login' element={<LoginPage />} />
                                <Route path='/auth/linkedin/callback' element={<LinkedInCallback />} />
                                <Route path='/auth/linkedin' element={<LinkedInCallback />} />
                                <Route path='/download' element={<DownloadPage />} />
                                <Route path='/ambassador' element={<AmbassadorLanding />} />
                                <Route path='/referrals' element={<AmbassadorLanding />} />
                                <Route path='/campus-ambassador' element={<AmbassadorLanding />} />
                                <Route path='/referral-program' element={<AmbassadorLanding />} />
                                <Route 
                                    path='/ambassador/portal' 
                                    element={
                                        <ProtectedRoute>
                                            <AmbassadorDashboard />
                                        </ProtectedRoute>
                                    } 
                                />
                                <Route 
                                    path='/ambassador/dashboard' 
                                    element={
                                        <ProtectedRoute>
                                            <AmbassadorDashboard />
                                        </ProtectedRoute>
                                    } 
                                />

                                <Route
                                    path='/dashboard'
                                    element={
                                        <ProtectedRoute>
                                            <DashboardLayout />
                                        </ProtectedRoute>
                                    }
                                >
                                    <Route index element={<DashboardHome />} />
                                    <Route path="library" element={<MyLearnings />} />
                                    <Route path="explore" element={<YouTubeExplorer />} />
                                    <Route path="search" element={<YouTubeExplorer />} />
                                    <Route path="youtube" element={<YouTubeExplorer />} />
                                    <Route path="certificates" element={<MyCertificates />} />
                                    <Route path="playlist/:id" element={<PlaylistProgress />} />
                                    <Route path="video-progress/:vid" element={<VideoPartsProgress />} />
                                    <Route path="roadmap/:pid" element={<RoadmapDetail />} />
                                    <Route path='inbox' element={<Inbox />} />
                                    <Route path='quiz' element={<Quiz />} />
                                    <Route path='goals' element={<DailyGoalsPage />} />
                                    <Route path='ai-benchmark' element={<AIBenchmark />} />
                                    <Route path='ask-my-notes' element={<AskMyNotes />} />
                                    <Route path='ask-my-notes/:subjectId' element={<AskMyNotes />} />
                                    <Route path='ask-my-notes-dev' element={<AskMyNotesOriginal />} />
                                    <Route path='ask-my-notes-dev/:subjectId' element={<AskMyNotesOriginal />} />
                                    <Route path='ask-my-notes-dev/:subjectId/quiz' element={<WorkspaceQuizPage />} />
                                    <Route path='support' element={<Support />} />
                                    <Route path='ambassador' element={<Navigate to="/ambassador/portal" replace />} />
                                    
                                    {/* Social / Social Hub Features */}
                                    <Route path='social/*' element={<SocialDashboard />} />
                                    
                                    {/* Live Rooms Features */}
                                    <Route path='live-rooms' element={<LanguageLearning />} />
                                    <Route path='live-rooms/:roomName' element={<LanguageRoom />} />
                                    
                                    <Route path='*' element={<Navigate to="/dashboard" replace />} />
                                </Route>
                                <Route
                                    path='classroom/:videoId'
                                    element={
                                        <ProtectedRoute>
                                            <Classroom />
                                        </ProtectedRoute>
                                    }
                                />

                                {/* Exam Routes with Standard Main App Shell (Sidebar on desktop, TopBar, BottomNav on mobile) */}
                                <Route
                                    path='/exam'
                                    element={
                                        <ProtectedRoute>
                                            <DashboardLayout />
                                        </ProtectedRoute>
                                    }
                                >
                                    <Route index element={<ExamHome />} />
                                    <Route path="subject/:subjectId" element={<ExamSubjectChapters />} />
                                    <Route path="result/:attemptId" element={<ExamResult />} />
                                    <Route path="progress" element={<ExamProgress />} />
                                    <Route path="mistakes" element={<ExamMistakes />} />
                                    <Route path="bookmarks" element={<ExamBookmarks />} />
                                    <Route path="custom-test" element={<ExamCustomTestBuilder />} />
                                    <Route path="performance" element={<ExamPerformanceAnalyzer />} />
                                    <Route path="*" element={<Navigate to="/exam" replace />} />
                                </Route>

                                {/* Exam Attempt Runner (Dedicated distraction-free full-screen test environment without sidebar or bottom bar) */}
                                <Route
                                    path='/exam/attempt/:attemptId'
                                    element={
                                        <ProtectedRoute>
                                            <ExamRunner />
                                        </ProtectedRoute>
                                    }
                                />

                                <Route path='/exam-admin/*' element={<ExamAdminApp />} />

                                {/* Admin Routes */}
                                <Route
                                    path='/admin/*'
                                    element={
                                        <AdminRoute>
                                            <AdminLayout />
                                        </AdminRoute>
                                    }
                                >
                                     <Route path='dashboard' element={<AdminDashboardHome />} />
                                     <Route path='billing' element={<AdminBillingManagement />} />
                                     <Route path='exams' element={<AdminExamManagement />} />
                                     <Route path='reports' element={<AdminReportsManagement />} />
                                     <Route path='groups' element={<AdminGroupsManagement />} />
                                     <Route path='certificates' element={<AdminCertificates />} />
                                     <Route path='referrals' element={<AdminReferrals />} />
                                     <Route path='users' element={<AdminUsersList />} />
                                     <Route path='users/:id' element={<AdminUserDetails />} />
                                     <Route path='content' element={<AdminContentList />} />
                                     <Route path='support' element={<AdminSupportList />} />
                                     <Route path='inbox' element={<AdminInbox />} />
                                     <Route path='apps' element={<AdminAppsManagement />} />
                                     <Route path='' element={<Navigate to="dashboard" replace />} />
                                </Route>
                                <Route path='*' element={<Navigate to="/" replace />} />
                            </Routes>
                        </Suspense>
                    </GlobalLiveRoomManager>
                </Router>
            </ModalProvider>
        </AuthProvider>
    );
};

export default App;
