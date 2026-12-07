import { useEffect, useState } from "react";
import { Check, Play, Scissors, Clock, Sparkles, SlidersHorizontal, BarChart2, ArrowLeft, ChevronRight } from "lucide-react";
import { formatPartTime, formatHumanDuration } from "./VideoPartsModal";

const PARTS_PER_PAGE = 20;

const VideoPartsPanel = ({
  parts = [],
  activePartId,
  playbackSeconds = 0,
  videoDuration = 0,
  hasDescriptionChapters = false,
  detectedChapterCount = 0,
  onSelectPart,
  onTogglePartCompleted,
  onOpenSplitModal,
  onQuickSplitHere,
  onQuickSplitPreset,
  onOpenOverview
}) => {
  const [currentPage, setCurrentPage] = useState(1);

  const totalPages = Math.max(1, Math.ceil(parts.length / PARTS_PER_PAGE));

  useEffect(() => {
    if (!activePartId || parts.length === 0) return;
    const idx = parts.findIndex((p) => p.id === activePartId);
    if (idx !== -1) {
      setCurrentPage(Math.floor(idx / PARTS_PER_PAGE) + 1);
    }
  }, [activePartId, parts.length]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const paginatedParts = parts.slice((currentPage - 1) * PARTS_PER_PAGE, currentPage * PARTS_PER_PAGE);

  const completedCount = parts.filter((p) => p.isCompleted).length;
  const remainingCount = Math.max(0, parts.length - completedCount);

  let totalSec = 0;
  let watchedSec = 0;
  for (const p of parts) {
    const span = Math.max(1, (p.endSeconds || 0) - (p.startSeconds || 0));
    totalSec += span;
    const pct = p.isCompleted ? 100 : Math.max(0, Math.min(100, Number(p.watchProgress) || 0));
    watchedSec += span * (pct / 100);
  }
  const remainingSec = Math.max(0, totalSec - Math.round(watchedSec));
  const overallPct = totalSec > 0 ? Math.min(100, Math.round((watchedSec / totalSec) * 100)) : 0;

  if (!parts || parts.length === 0) {
    const isLongVideo = videoDuration >= 2700; // 45+ min
    return (
      <div className="bg-gradient-to-br from-orange-50/80 via-amber-50/40 to-white dark:from-slate-800/70 dark:via-slate-800/40 dark:to-slate-900 border border-orange-200/70 dark:border-slate-700 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-orange-500 to-amber-500 text-white flex items-center justify-center shadow-md shadow-orange-500/20 shrink-0">
            <Scissors size={20} />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm sm:text-base font-extrabold text-gray-900 dark:text-white">
                Break One-Shot Lecture into Manageable Parts
              </h3>
              {isLongVideo && (
                <span className="px-2 py-0.5 rounded-full bg-orange-500 text-white text-[10px] font-black uppercase tracking-wider">
                  Recommended for {formatHumanDuration(videoDuration)} video
                </span>
              )}
            </div>
            <p className="text-xs text-gray-600 dark:text-slate-300 mt-1 leading-relaxed">
              Watching a multi-hour video at once is tough. Divide it into smaller parts so you get a focused scrub bar, per-part completion checkmarks, and automatic resume.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {hasDescriptionChapters && (
            <button
              type="button"
              onClick={() => onQuickSplitPreset?.("chapters")}
              className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer transition active:scale-95"
            >
              <Check size={14} />
              <span>Import {detectedChapterCount} YouTube Chapters</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onQuickSplitPreset?.("duration", 30)}
            className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 hover:bg-orange-50 dark:hover:bg-slate-700 text-gray-800 dark:text-slate-200 border border-gray-200 dark:border-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition"
          >
            <Clock size={13} className="text-orange-500" />
            <span>Split into 30m parts</span>
          </button>
          <button
            type="button"
            onClick={() => onQuickSplitPreset?.("duration", 60)}
            className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 hover:bg-orange-50 dark:hover:bg-slate-700 text-gray-800 dark:text-slate-200 border border-gray-200 dark:border-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition"
          >
            <Clock size={13} className="text-orange-500" />
            <span>Split into 1h parts</span>
          </button>
          <button
            type="button"
            onClick={() => onQuickSplitPreset?.("ai")}
            className="px-3.5 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 hover:bg-indigo-100 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/60 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition"
          >
            <Sparkles size={13} />
            <span>AI Topic Split</span>
          </button>
          <button
            type="button"
            onClick={onOpenSplitModal}
            className="px-3.5 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer transition"
          >
            <SlidersHorizontal size={13} />
            <span>Custom Split</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Summary & Action Header */}
      <div className="bg-gray-50 dark:bg-slate-800/60 border border-gray-200/70 dark:border-slate-700/70 rounded-2xl p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs sm:text-sm font-extrabold text-gray-900 dark:text-white">
              Parts Progress ({completedCount}/{parts.length} Completed • {overallPct}%)
            </h3>
            <p className="text-[11px] text-gray-500 dark:text-slate-400">
              {remainingCount} {remainingCount === 1 ? "part" : "parts"} remaining
              {remainingSec > 0 ? ` • ${formatHumanDuration(remainingSec)} left` : " • All completed!"}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {onOpenOverview && (
              <button
                type="button"
                onClick={onOpenOverview}
                className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-gray-100 dark:hover:bg-slate-700 text-gray-700 dark:text-slate-200 border border-gray-200 dark:border-slate-700 text-[11px] font-bold flex items-center gap-1 cursor-pointer transition"
                title="Open full Parts Progress Overview"
              >
                <BarChart2 size={12} className="text-orange-500" />
                <span>Overview</span>
              </button>
            )}
            {playbackSeconds > 5 && (
              <button
                type="button"
                onClick={onQuickSplitHere}
                className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-orange-50 dark:hover:bg-slate-700 text-orange-600 dark:text-orange-400 border border-orange-200 dark:border-orange-800/50 text-[11px] font-bold flex items-center gap-1 cursor-pointer transition"
                title="Insert a part split at current playback timestamp"
              >
                <Scissors size={12} />
                <span>Split @ {formatPartTime(playbackSeconds)}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onOpenSplitModal}
              className="px-3 py-1.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-[11px] font-bold flex items-center gap-1 shadow-xs cursor-pointer transition"
            >
              <SlidersHorizontal size={12} />
              <span>Edit Parts</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="bg-white dark:bg-slate-900/70 rounded-xl px-2 py-1.5 border border-emerald-200/60 dark:border-emerald-900/40">
            <div className="text-xs font-black text-emerald-600 dark:text-emerald-400">{completedCount}</div>
            <div className="text-[9px] font-bold uppercase tracking-wider text-gray-400">Completed</div>
          </div>
          <div className="bg-white dark:bg-slate-900/70 rounded-xl px-2 py-1.5 border border-amber-200/60 dark:border-amber-900/40">
            <div className="text-xs font-black text-amber-600 dark:text-amber-400">{remainingCount}</div>
            <div className="text-[9px] font-bold uppercase tracking-wider text-gray-400">Remaining</div>
          </div>
          <div className="bg-white dark:bg-slate-900/70 rounded-xl px-2 py-1.5 border border-orange-200/60 dark:border-orange-900/40">
            <div className="text-xs font-black text-orange-600 dark:text-orange-400">{formatHumanDuration(remainingSec)}</div>
            <div className="text-[9px] font-bold uppercase tracking-wider text-gray-400">Time Left</div>
          </div>
        </div>
      </div>

      {/* Parts List */}
      <div className="space-y-2">
        {paginatedParts.map((part) => {
          const isActive = part.id === activePartId;
          const partDur = Math.max(1, (part.endSeconds || 0) - (part.startSeconds || 0));
          const progressPct = part.isCompleted
            ? 100
            : Math.round(
                isActive && playbackSeconds >= part.startSeconds && playbackSeconds <= part.endSeconds
                  ? Math.max(part.watchProgress || 0, ((playbackSeconds - part.startSeconds) / partDur) * 100)
                  : (part.watchProgress || 0)
              );

          return (
            <div
              key={part.id}
              onClick={() => onSelectPart?.(part)}
              className={`group flex items-center gap-3 p-3 rounded-2xl border cursor-pointer transition-all ${
                isActive
                  ? "bg-orange-50/90 dark:bg-orange-950/25 border-orange-400 dark:border-orange-700 shadow-xs"
                  : "bg-white dark:bg-slate-800/50 border-gray-100 dark:border-slate-800 hover:border-orange-200 dark:hover:border-slate-700"
              }`}
            >
              {/* Index / Play Badge */}
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 font-black text-xs transition ${
                  part.isCompleted
                    ? "bg-emerald-500 text-white"
                    : isActive
                    ? "bg-orange-500 text-white shadow-sm shadow-orange-500/30"
                    : "bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-slate-300 group-hover:bg-orange-100 group-hover:text-orange-600"
                }`}
              >
                {part.isCompleted ? (
                  <Check size={15} strokeWidth={3} />
                ) : isActive ? (
                  <Play size={14} className="fill-white ml-0.5" />
                ) : (
                  part.partIndex
                )}
              </div>

              {/* Title + Timestamp + Part Bar */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <h4
                    className={`text-xs sm:text-sm font-bold truncate ${
                      isActive ? "text-orange-600 dark:text-orange-400" : "text-gray-800 dark:text-slate-200"
                    }`}
                  >
                    {part.title}
                  </h4>
                  <span className="text-[10px] font-mono font-bold text-gray-400 dark:text-slate-500 shrink-0">
                    {formatHumanDuration(partDur)}
                  </span>
                </div>

                <div className="flex items-center gap-2 mt-1">
                  <span className="text-[10px] font-mono text-gray-400 dark:text-slate-500 shrink-0">
                    {formatPartTime(part.startSeconds)} – {formatPartTime(part.endSeconds)}
                  </span>
                  <div className="flex-1 bg-gray-100 dark:bg-slate-700/70 rounded-full h-1.5 overflow-hidden">
                    <div
                      className={`h-1.5 rounded-full transition-all duration-300 ${
                        part.isCompleted ? "bg-emerald-500" : "bg-orange-500"
                      }`}
                      style={{ width: `${Math.min(100, Math.max(0, progressPct))}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-bold text-gray-500 dark:text-slate-400 w-8 text-right shrink-0">
                    {Math.min(100, progressPct)}%
                  </span>
                </div>
                {(part.hasNotes || part.quizAttempts > 0) && (
                  <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                    {part.hasNotes && (
                      <span className="px-1.5 py-0.5 rounded bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 text-[9px] font-bold border border-sky-200/70 dark:border-sky-900/50">
                        Notes Saved
                      </span>
                    )}
                    {part.quizAttempts > 0 && (
                      <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${
                        part.quizPassed
                          ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200/70 dark:border-emerald-900/50"
                          : "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200/70 dark:border-amber-900/50"
                      }`}>
                        {part.quizPassed ? `Quiz Passed${part.bestQuizScore != null ? ` (${part.bestQuizScore}%)` : ""}` : `Quiz ${part.bestQuizScore ?? 0}%`}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Manual Complete Toggle */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onTogglePartCompleted?.(part);
                }}
                title={part.isCompleted ? "Mark part incomplete" : "Mark part completed"}
                className={`px-2.5 py-1.5 rounded-xl text-[10px] font-extrabold uppercase tracking-wider shrink-0 transition cursor-pointer border ${
                  part.isCompleted
                    ? "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/60"
                    : "bg-gray-50 dark:bg-slate-800 text-gray-500 dark:text-slate-400 border-gray-200 dark:border-slate-700 hover:bg-emerald-50 hover:text-emerald-600 hover:border-emerald-200"
                }`}
              >
                {part.isCompleted ? "Done" : "Mark Done"}
              </button>
            </div>
          );
        })}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-3 border-t border-gray-100 dark:border-slate-800">
          <button
            type="button"
            disabled={currentPage === 1}
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-black uppercase tracking-widest text-gray-500 dark:text-slate-400 disabled:opacity-30 disabled:cursor-not-allowed hover:text-orange-500 transition-colors cursor-pointer"
          >
            <ArrowLeft size={14} /> Previous
          </button>
          <span className="text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-slate-500">
            Page {currentPage} of {totalPages}
          </span>
          <button
            type="button"
            disabled={currentPage === totalPages}
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-black uppercase tracking-widest text-gray-500 dark:text-slate-400 disabled:opacity-30 disabled:cursor-not-allowed hover:text-orange-500 transition-colors cursor-pointer"
          >
            Next <ChevronRight size={14} />
          </button>
        </div>
      )}
    </div>
  );
};

export default VideoPartsPanel;
