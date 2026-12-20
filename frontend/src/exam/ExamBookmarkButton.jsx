import { useState, useEffect } from 'react';
import { Bookmark } from 'lucide-react';
import { examApi } from './examApi';

export default function ExamBookmarkButton({
    questionId,
    isBookmarked = false,
    onToggle,
    size = 'sm',
    showLabel = false,
    className = '',
}) {
    const [bookmarked, setBookmarked] = useState(Boolean(isBookmarked));
    const [loading, setLoading] = useState(false);

    // Keep internal state in sync if prop changes externally
    useEffect(() => {
        setBookmarked(Boolean(isBookmarked));
    }, [isBookmarked]);

    async function handleToggle(e) {
        if (e) {
            e.preventDefault();
            e.stopPropagation();
        }
        if (!questionId || loading) return;

        const next = !bookmarked;
        setBookmarked(next);
        setLoading(true);

        try {
            const res = await examApi.toggleBookmark(questionId);
            const resolved = Boolean(res?.bookmarked);
            setBookmarked(resolved);
            if (onToggle) onToggle(resolved, questionId);
        } catch (err) {
            // Revert on error
            setBookmarked(!next);
            console.error('Failed to toggle bookmark:', err);
        } finally {
            setLoading(false);
        }
    }

    const iconSize = size === 'lg' ? 18 : size === 'md' ? 16 : 14;

    return (
        <button
            type="button"
            onClick={handleToggle}
            disabled={loading}
            title={bookmarked ? 'Remove from Bookmarks' : 'Bookmark for revision'}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer active:scale-95 outline-none focus:outline-none ${
                bookmarked
                    ? 'bg-orange-500 text-white hover:bg-orange-600 shadow-sm shadow-orange-500/30 border border-orange-500 ring-2 ring-orange-300 dark:ring-orange-800'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-orange-50 dark:hover:bg-orange-950/40 hover:text-orange-600 dark:hover:text-orange-400 border border-slate-200 dark:border-slate-700'
            } ${className}`}
        >
            <Bookmark
                size={iconSize}
                className={`transition-all duration-150 ${bookmarked ? 'fill-white text-white scale-110' : ''}`}
            />
            {showLabel && (
                <span>{bookmarked ? 'Bookmarked' : 'Bookmark'}</span>
            )}
        </button>
    );
}
