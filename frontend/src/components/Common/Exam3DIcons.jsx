import React from 'react';

/**
 * Premium 3D SVG Icons for Exam Boards & General Learning Stream
 * Scalable and self-contained with unique gradient IDs.
 */

export function Atom3DIcon({ className = 'w-10 h-10' }) {
    return (
        <svg viewBox="0 0 120 120" className={`${className} shrink-0 select-none pointer-events-none drop-shadow-xs`} fill="none">
            <defs>
                <radialGradient id="onbAtomCore" cx="38%" cy="32%" r="65%">
                    <stop offset="0%" stopColor="#ff9c60" />
                    <stop offset="45%" stopColor="#f95721" />
                    <stop offset="100%" stopColor="#c22c00" />
                </radialGradient>
                <radialGradient id="onbAtomElectron" cx="35%" cy="30%" r="65%">
                    <stop offset="0%" stopColor="#ffbe76" />
                    <stop offset="50%" stopColor="#f07222" />
                    <stop offset="100%" stopColor="#bf360c" />
                </radialGradient>
                <linearGradient id="onbOrbit1" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#fba66b" />
                    <stop offset="50%" stopColor="#ea580c" />
                    <stop offset="100%" stopColor="#fb923c" />
                </linearGradient>
                <linearGradient id="onbOrbit2" x1="0%" y1="100%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#fb923c" />
                    <stop offset="50%" stopColor="#e11d48" />
                    <stop offset="100%" stopColor="#fba66b" />
                </linearGradient>
                <radialGradient id="onbAtomGlow" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#ea580c" stopOpacity="0.28" />
                    <stop offset="100%" stopColor="#ea580c" stopOpacity="0" />
                </radialGradient>
            </defs>
            <circle cx="60" cy="60" r="48" fill="url(#onbAtomGlow)" />
            <ellipse cx="60" cy="60" rx="46" ry="16" transform="rotate(-30 60 60)" stroke="url(#onbOrbit1)" strokeWidth="5" strokeLinecap="round" opacity="0.95" />
            <ellipse cx="60" cy="60" rx="46" ry="16" transform="rotate(35 60 60)" stroke="url(#onbOrbit2)" strokeWidth="5" strokeLinecap="round" opacity="0.95" />
            <ellipse cx="60" cy="60" rx="46" ry="16" transform="rotate(95 60 60)" stroke="url(#onbOrbit1)" strokeWidth="4.5" strokeLinecap="round" opacity="0.85" />
            
            <circle cx="60" cy="60" r="14" fill="url(#onbAtomCore)" />
            <circle cx="56" cy="55" r="4.5" fill="#fff" opacity="0.5" />

            <circle cx="26" cy="40" r="5.5" fill="url(#onbAtomElectron)" />
            <circle cx="94" cy="80" r="5" fill="url(#onbAtomElectron)" />
            <circle cx="78" cy="24" r="5" fill="url(#onbAtomElectron)" />
            <circle cx="42" cy="96" r="4.5" fill="url(#onbAtomElectron)" />
        </svg>
    );
}

export function Dna3DIcon({ className = 'w-10 h-10' }) {
    return (
        <svg viewBox="0 0 120 120" className={`${className} shrink-0 select-none pointer-events-none drop-shadow-xs`} fill="none">
            <defs>
                <linearGradient id="onbDnaStrand1" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#2dd4bf" />
                    <stop offset="50%" stopColor="#0d9488" />
                    <stop offset="100%" stopColor="#115e59" />
                </linearGradient>
                <linearGradient id="onbDnaStrand2" x1="0%" y1="100%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#38bdf8" />
                    <stop offset="50%" stopColor="#0284c7" />
                    <stop offset="100%" stopColor="#0f766e" />
                </linearGradient>
                <radialGradient id="onbDnaNode" cx="35%" cy="30%" r="65%">
                    <stop offset="0%" stopColor="#5eead4" />
                    <stop offset="50%" stopColor="#14b8a6" />
                    <stop offset="100%" stopColor="#0f766e" />
                </radialGradient>
                <radialGradient id="onbDnaGlow" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#14b8a6" stopOpacity="0.25" />
                    <stop offset="100%" stopColor="#14b8a6" stopOpacity="0" />
                </radialGradient>
            </defs>
            <circle cx="60" cy="60" r="48" fill="url(#onbDnaGlow)" />
            <line x1="44" y1="28" x2="76" y2="34" stroke="#99f6e4" strokeWidth="4" strokeLinecap="round" />
            <line x1="38" y1="44" x2="82" y2="48" stroke="#5eead4" strokeWidth="4.5" strokeLinecap="round" />
            <line x1="42" y1="60" x2="78" y2="60" stroke="#2dd4bf" strokeWidth="4.5" strokeLinecap="round" />
            <line x1="38" y1="76" x2="82" y2="72" stroke="#5eead4" strokeWidth="4.5" strokeLinecap="round" />
            <line x1="44" y1="92" x2="76" y2="86" stroke="#99f6e4" strokeWidth="4" strokeLinecap="round" />

            <path d="M42 20 C28 38 28 48 42 60 C56 72 58 82 42 100" stroke="url(#onbDnaStrand1)" strokeWidth="6" strokeLinecap="round" />
            <path d="M78 20 C92 38 92 48 78 60 C64 72 62 82 78 100" stroke="url(#onbDnaStrand2)" strokeWidth="6" strokeLinecap="round" />

            <circle cx="42" cy="20" r="5.5" fill="url(#onbDnaNode)" />
            <circle cx="78" cy="20" r="5.5" fill="url(#onbDnaNode)" />
            <circle cx="34" cy="44" r="6" fill="url(#onbDnaNode)" />
            <circle cx="86" cy="48" r="6" fill="url(#onbDnaNode)" />
            <circle cx="42" cy="60" r="5.5" fill="url(#onbDnaNode)" />
            <circle cx="78" cy="60" r="5.5" fill="url(#onbDnaNode)" />
            <circle cx="34" cy="76" r="6" fill="url(#onbDnaNode)" />
            <circle cx="86" cy="72" r="6" fill="url(#onbDnaNode)" />
            <circle cx="42" cy="100" r="5.5" fill="url(#onbDnaNode)" />
            <circle cx="78" cy="100" r="5.5" fill="url(#onbDnaNode)" />
        </svg>
    );
}

export function Geometry3DIcon({ className = 'w-10 h-10' }) {
    return (
        <svg viewBox="0 0 120 120" className={`${className} shrink-0 select-none pointer-events-none drop-shadow-xs`} fill="none">
            <defs>
                <linearGradient id="onbRulerGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#60a5fa" />
                    <stop offset="50%" stopColor="#2563eb" />
                    <stop offset="100%" stopColor="#1d4ed8" />
                </linearGradient>
                <linearGradient id="onbPencilBody" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#38bdf8" />
                    <stop offset="100%" stopColor="#0284c7" />
                </linearGradient>
                <radialGradient id="onbGeoGlow" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.25" />
                    <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
                </radialGradient>
            </defs>
            <circle cx="60" cy="60" r="48" fill="url(#onbGeoGlow)" />
            <path d="M28 92 L28 28 L92 92 Z" fill="url(#onbRulerGrad)" />
            <path d="M38 82 L38 48 L72 82 Z" fill="#eff6ff" opacity="0.95" />
            <line x1="28" y1="40" x2="33" y2="40" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
            <line x1="28" y1="52" x2="35" y2="52" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
            <line x1="28" y1="64" x2="33" y2="64" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
            <line x1="28" y1="76" x2="35" y2="76" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
            <line x1="48" y1="92" x2="48" y2="87" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
            <line x1="60" y1="92" x2="60" y2="85" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
            <line x1="72" y1="92" x2="72" y2="87" stroke="#fff" strokeWidth="2" strokeLinecap="round" />

            <g transform="rotate(45 74 46)">
                <rect x="66" y="24" width="16" height="42" rx="3" fill="url(#onbPencilBody)" />
                <path d="M66 66 L74 80 L82 66 Z" fill="#fde047" />
                <path d="M71 75 L74 80 L77 75 Z" fill="#1e293b" />
                <rect x="66" y="20" width="16" height="6" rx="2" fill="#fda4af" />
            </g>
        </svg>
    );
}

export function Cubes3DIcon({ className = 'w-10 h-10' }) {
    return (
        <svg viewBox="0 0 120 120" className={`${className} shrink-0 select-none pointer-events-none drop-shadow-xs`} fill="none">
            <defs>
                <radialGradient id="onbCubeGlow" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#8b5cf6" stopOpacity="0.25" />
                    <stop offset="100%" stopColor="#8b5cf6" stopOpacity="0" />
                </radialGradient>
            </defs>
            <circle cx="60" cy="60" r="48" fill="url(#onbCubeGlow)" />
            <g transform="translate(42, 38)">
                <path d="M18 0 L34 9 L18 18 L2 9 Z" fill="#c4b5fd" />
                <path d="M2 9 L18 18 L18 36 L2 27 Z" fill="#8b5cf6" />
                <path d="M18 18 L34 9 L34 27 L18 36 Z" fill="#6d28d9" />
            </g>
            <g transform="translate(62, 26)">
                <path d="M16 0 L30 8 L16 16 L2 8 Z" fill="#ddd6fe" />
                <path d="M2 8 L16 16 L16 32 L2 24 Z" fill="#a78bfa" />
                <path d="M16 16 L30 8 L30 24 L16 32 Z" fill="#7c3aed" />
            </g>
            <g transform="translate(24, 52)">
                <path d="M16 0 L30 8 L16 16 L2 8 Z" fill="#a78bfa" />
                <path d="M2 8 L16 16 L16 32 L2 24 Z" fill="#7c3aed" />
                <path d="M16 16 L30 8 L30 24 L16 32 Z" fill="#5b21b6" />
            </g>
            <g transform="translate(56, 60)">
                <path d="M18 0 L34 9 L18 18 L2 9 Z" fill="#c4b5fd" />
                <path d="M2 9 L18 18 L18 36 L2 27 Z" fill="#8b5cf6" />
                <path d="M18 18 L34 9 L34 27 L18 36 Z" fill="#6d28d9" />
            </g>
        </svg>
    );
}

export function Stethoscope3DIcon({ className = 'w-10 h-10' }) {
    return (
        <svg viewBox="0 0 120 120" className={`${className} shrink-0 select-none pointer-events-none drop-shadow-xs`} fill="none">
            <defs>
                <linearGradient id="onbStethTube" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#fb7185" />
                    <stop offset="50%" stopColor="#e11d48" />
                    <stop offset="100%" stopColor="#be123c" />
                </linearGradient>
                <radialGradient id="onbStethGlow" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#f43f5e" stopOpacity="0.25" />
                    <stop offset="100%" stopColor="#f43f5e" stopOpacity="0" />
                </radialGradient>
                <linearGradient id="onbBadgeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#f43f5e" />
                    <stop offset="100%" stopColor="#be123c" />
                </linearGradient>
            </defs>
            <circle cx="60" cy="60" r="48" fill="url(#onbStethGlow)" />
            <path d="M38 32 C38 60 44 80 62 82 C80 84 86 64 74 52 C64 42 54 50 54 62 C54 78 72 90 84 84" stroke="url(#onbStethTube)" strokeWidth="6.5" strokeLinecap="round" />
            <path d="M38 34 L38 22 C38 18 48 18 48 24" stroke="#94a3b8" strokeWidth="4" strokeLinecap="round" />
            <circle cx="48" cy="24" r="3.5" fill="#475569" />
            <path d="M32 34 L32 22 C32 18 22 18 22 24" stroke="#94a3b8" strokeWidth="4" strokeLinecap="round" />
            <circle cx="22" cy="24" r="3.5" fill="#475569" />
            <circle cx="86" cy="84" r="10" fill="#cbd5e1" stroke="#64748b" strokeWidth="2" />
            <circle cx="86" cy="84" r="6" fill="#e11d48" />

            <g transform="translate(76, 50)">
                <circle cx="16" cy="16" r="15" fill="url(#onbBadgeGrad)" />
                <rect x="13.5" y="7" width="5" height="18" rx="2.5" fill="#fff" />
                <rect x="7" y="13.5" width="18" height="5" rx="2.5" fill="#fff" />
            </g>
        </svg>
    );
}

export function Skills3DIcon({ className = 'w-10 h-10' }) {
    return (
        <svg viewBox="0 0 120 120" className={`${className} shrink-0 select-none pointer-events-none drop-shadow-xs`} fill="none">
            <defs>
                <radialGradient id="onbSkillsGlow" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.25" />
                    <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
                </radialGradient>
                <linearGradient id="onbCapTop" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#fbbf24" />
                    <stop offset="45%" stopColor="#f59e0b" />
                    <stop offset="100%" stopColor="#d97706" />
                </linearGradient>
                <linearGradient id="onbCapBase" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#d97706" />
                    <stop offset="100%" stopColor="#b45309" />
                </linearGradient>
            </defs>
            <circle cx="60" cy="60" r="48" fill="url(#onbSkillsGlow)" />
            {/* 3D Mortarboard / Graduation Cap */}
            <path d="M38 68 C38 80 50 88 60 88 C70 88 82 80 82 68 L82 58 L38 58 Z" fill="url(#onbCapBase)" />
            <polygon points="60,26 102,46 60,66 18,46" fill="url(#onbCapTop)" />
            <polygon points="60,30 96,46 60,62 24,46" fill="#fef3c7" opacity="0.3" />
            {/* Tassel */}
            <circle cx="60" cy="46" r="4" fill="#78350f" />
            <path d="M60 46 Q76 52 80 68" stroke="#fef08a" strokeWidth="3" strokeLinecap="round" fill="none" />
            <rect x="77" y="68" width="6" height="12" rx="2" fill="#f59e0b" />
            {/* Sparkles */}
            <path d="M26 28 L28 22 L34 20 L28 18 L26 12 L24 18 L18 20 L24 22 Z" fill="#f59e0b" />
            <path d="M96 78 L97 74 L101 73 L97 72 L96 68 L95 72 L91 73 L95 74 Z" fill="#fbbf24" />
        </svg>
    );
}
