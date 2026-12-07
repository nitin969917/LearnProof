import { useState, useEffect, useMemo } from "react";
import {
  X,
  Scissors,
  Clock,
  Layers,
  Sparkles,
  ListOrdered,
  Plus,
  Trash2,
  Check,
  AlertCircle,
  Edit3
} from "lucide-react";
import axios from "axios";
import toast from "react-hot-toast";
import { useModal } from "../../context/ModalContext";

export const formatPartTime = (totalSec) => {
  const s = Math.max(0, Math.floor(Number(totalSec) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n) => String(n).padStart(2, "0");
  if (h > 0) return `${h}:${pad(m)}:${pad(sec)}`;
  return `${pad(m)}:${pad(sec)}`;
};

export const formatHumanDuration = (totalSec) => {
  const s = Math.max(0, Math.floor(Number(totalSec) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  if (m > 0) return `${m}m`;
  return `${sec}s`;
};

const parseFlexibleTimeInput = (str) => {
  if (typeof str === "number") return Math.max(0, Math.floor(str));
  if (!str || typeof str !== "string") return null;
  const clean = str.trim();
  if (/^\d+$/.test(clean)) return parseInt(clean, 10);
  const segments = clean.split(":").map((n) => parseInt(n, 10));
  if (segments.some((n) => Number.isNaN(n) || n < 0)) return null;
  if (segments.length === 2) return segments[0] * 60 + segments[1];
  if (segments.length === 3) return segments[0] * 3600 + segments[1] * 60 + segments[2];
  return null;
};

const VideoPartsModal = ({
  isOpen,
  onClose,
  videoId,
  videoTitle,
  durationSeconds,
  playbackSeconds = 0,
  token,
  existingParts = [],
  hasDescriptionChapters = false,
  detectedChapterCount = 0,
  onPartsUpdated
}) => {
  const { confirm } = useModal();
  const [mode, setMode] = useState("duration"); // 'duration' | 'count' | 'chapters' | 'ai' | 'custom'
  const [chunkMinutes, setChunkMinutes] = useState(() => {
    if (durationSeconds >= 36000) return 60; // >=10h -> 1h parts default
    if (durationSeconds >= 7200) return 45; // >=2h -> 45m parts
    if (durationSeconds >= 1800) return 30;
    return 15;
  });
  const [partCount, setPartCount] = useState(5);
  const [customRows, setCustomRows] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (existingParts.length > 0) {
      setCustomRows(
        existingParts.map((p) => ({
          title: p.title,
          startInput: formatPartTime(p.startSeconds),
          endInput: formatPartTime(p.endSeconds),
          startSeconds: p.startSeconds,
          endSeconds: p.endSeconds,
          source: p.source || "custom"
        }))
      );
    } else if (hasDescriptionChapters) {
      setMode("chapters");
    } else {
      setMode("duration");
      if (durationSeconds >= 36000) setChunkMinutes(60);
      else if (durationSeconds >= 7200) setChunkMinutes(45);
      else if (durationSeconds >= 1800) setChunkMinutes(30);
      else setChunkMinutes(15);
    }
  }, [isOpen, existingParts, hasDescriptionChapters, durationSeconds]);

  const effectiveDuration = Math.max(0, Math.floor(Number(durationSeconds) || 0));

  const durationPreview = useMemo(() => {
    if (effectiveDuration <= 0 || chunkMinutes < 1) return [];
    const chunkSec = Math.max(60, Math.min(effectiveDuration, Math.round(chunkMinutes * 60)));
    const list = [];
    let cursor = 0;
    while (cursor < effectiveDuration) {
      const end = Math.min(effectiveDuration, cursor + chunkSec);
      list.push({ startSeconds: cursor, endSeconds: end });
      cursor = end;
    }
    if (list.length >= 2) {
      const last = list[list.length - 1];
      if (last.endSeconds - last.startSeconds < Math.min(300, chunkSec * 0.2)) {
        list[list.length - 2].endSeconds = last.endSeconds;
        list.pop();
      }
    }
    return list;
  }, [effectiveDuration, chunkMinutes]);

  const countPreview = useMemo(() => {
    if (effectiveDuration <= 0 || partCount < 2) return [];
    const maxAllowed = Math.max(2, Math.min(100, Math.floor(effectiveDuration / 30)));
    const count = Math.max(2, Math.min(maxAllowed, Math.floor(partCount)));
    const step = effectiveDuration / count;
    const list = [];
    for (let i = 0; i < count; i++) {
      const startSeconds = i === 0 ? 0 : Math.round(i * step);
      const endSeconds = i === count - 1 ? effectiveDuration : Math.round((i + 1) * step);
      if (endSeconds > startSeconds) {
        list.push({ startSeconds, endSeconds });
      }
    }
    return list;
  }, [effectiveDuration, partCount]);

  if (!isOpen) return null;

  const handleGenerate = async (selectedMode, value) => {
    if (!videoId || !token) return;
    if (existingParts.some((p) => p.isCompleted || p.watchProgress > 0)) {
      const ok = await confirm({
        title: "Replace Existing Parts?",
        message: "This will split the video with the new parts layout. Your overlapping watch progress will be preserved automatically.",
        confirmText: "Apply Split",
        cancelText: "Cancel",
        type: "warning"
      });
      if (!ok) return;
    }

    setSubmitting(true);
    try {
      const res = await axios.post(
        `${import.meta.env.VITE_BACKEND_URL}/api/classroom/video-parts/generate`,
        {
          idToken: token,
          videoId,
          mode: selectedMode,
          value,
          durationSeconds: effectiveDuration
        }
      );
      onPartsUpdated?.(res.data);
      toast.success(`Video divided into ${res.data.parts?.length || 0} parts!`);
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.error || "Could not generate video parts");
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddCustomPart = () => {
    const lastEnd = customRows.length > 0 ? customRows[customRows.length - 1].endSeconds : 0;
    const nextStart = Math.min(lastEnd, Math.max(0, effectiveDuration - 60));
    const nextEnd = effectiveDuration > nextStart ? effectiveDuration : nextStart + 600;
    setCustomRows((prev) => [
      ...prev,
      {
        title: `Part ${prev.length + 1}`,
        startInput: formatPartTime(nextStart),
        endInput: formatPartTime(nextEnd),
        startSeconds: nextStart,
        endSeconds: nextEnd,
        source: "custom"
      }
    ]);
  };

  const handleSplitCustomAtPlayback = () => {
    const splitAt = Math.floor(Number(playbackSeconds) || 0);
    if (splitAt <= 5 || (effectiveDuration > 0 && splitAt >= effectiveDuration - 5)) {
      toast.error("Seek inside the video first to split at the current position.");
      return;
    }

    const base = customRows.length > 0
      ? [...customRows]
      : [{
          title: "Part 1",
          startInput: "00:00",
          endInput: formatPartTime(effectiveDuration || splitAt + 600),
          startSeconds: 0,
          endSeconds: effectiveDuration || splitAt + 600,
          source: "custom"
        }];

    const idx = base.findIndex((r) => splitAt > r.startSeconds + 5 && splitAt < r.endSeconds - 5);
    if (idx === -1) {
      toast("Current position is already right on a part boundary.", { icon: "✂️" });
      return;
    }

    const target = base[idx];
    const firstHalf = {
      ...target,
      endSeconds: splitAt,
      endInput: formatPartTime(splitAt)
    };
    const secondHalf = {
      title: `Part ${base.length + 1}`,
      startSeconds: splitAt,
      endSeconds: target.endSeconds,
      startInput: formatPartTime(splitAt),
      endInput: formatPartTime(target.endSeconds),
      source: "custom"
    };

    const next = [...base.slice(0, idx), firstHalf, secondHalf, ...base.slice(idx + 1)];
    setCustomRows(next);
    toast.success(`Split added at ${formatPartTime(splitAt)}`);
  };

  const handleSaveCustom = async () => {
    if (customRows.length === 0) {
      toast.error("Add at least one part before saving.");
      return;
    }

    const parsedParts = [];
    for (let i = 0; i < customRows.length; i++) {
      const row = customRows[i];
      const startSeconds = parseFlexibleTimeInput(row.startInput);
      const endSeconds = parseFlexibleTimeInput(row.endInput);
      if (startSeconds === null || endSeconds === null || endSeconds <= startSeconds) {
        toast.error(`Check timestamps on "${row.title || `Part ${i + 1}`}" (End must be after Start).`);
        return;
      }
      parsedParts.push({
        title: (row.title || `Part ${i + 1}`).trim(),
        startSeconds,
        endSeconds,
        source: "custom"
      });
    }

    setSubmitting(true);
    try {
      const res = await axios.post(
        `${import.meta.env.VITE_BACKEND_URL}/api/classroom/video-parts/save`,
        {
          idToken: token,
          videoId,
          parts: parsedParts,
          durationSeconds: effectiveDuration,
          preserveProgress: true
        }
      );
      onPartsUpdated?.(res.data);
      toast.success(`Saved ${res.data.parts?.length || 0} custom parts!`);
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.error || "Failed to save custom parts");
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetParts = async () => {
    const ok = await confirm({
      title: "Remove Video Parts?",
      message: "Remove all divided parts and return to a single continuous video timeline? Your overall watch progress stays saved.",
      confirmText: "Remove Parts",
      cancelText: "Keep Parts",
      type: "danger"
    });
    if (!ok) return;

    setSubmitting(true);
    try {
      const res = await axios.post(
        `${import.meta.env.VITE_BACKEND_URL}/api/classroom/video-parts/reset`,
        { idToken: token, videoId }
      );
      onPartsUpdated?.(res.data);
      toast.success("Video parts cleared");
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.error || "Failed to clear parts");
    } finally {
      setSubmitting(false);
    }
  };

  const modes = [
    { id: "duration", label: "By Time", icon: Clock },
    { id: "count", label: "Equal Parts", icon: Layers },
    { id: "chapters", label: "YT Chapters", icon: ListOrdered },
    { id: "ai", label: "AI Topics", icon: Sparkles },
    { id: "custom", label: "Customize", icon: Edit3 }
  ];

  return (
    <div
      className="fixed inset-0 z-[9999] bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-xl bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[90dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-gray-100 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-orange-500 to-amber-500 text-white flex items-center justify-center shadow-md shadow-orange-500/20 shrink-0">
              <Scissors size={18} />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-extrabold text-gray-900 dark:text-white truncate">
                Break One-Shot Video into Parts
              </h3>
              <p className="text-[11px] text-gray-500 dark:text-slate-400 truncate">
                {effectiveDuration > 0 ? `Length: ${formatHumanDuration(effectiveDuration)} • ` : ""}
                {videoTitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-slate-800 transition cursor-pointer shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="px-4 pt-3 pb-2 border-b border-gray-100 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
          {modes.map((m) => {
            const Icon = m.icon;
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                  active
                    ? "bg-orange-500 text-white shadow-sm shadow-orange-500/20"
                    : "bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-slate-300 hover:bg-gray-200 dark:hover:bg-slate-700"
                }`}
              >
                <Icon size={14} />
                <span>{m.label}</span>
                {m.id === "chapters" && hasDescriptionChapters && (
                  <span className={`px-1.5 py-0.2 rounded-full text-[9px] font-black ${active ? "bg-white/25 text-white" : "bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300"}`}>
                    {detectedChapterCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          {mode === "duration" && (
            <div className="space-y-4">
              <div>
                <label className="text-xs font-bold text-gray-700 dark:text-slate-300 block mb-2">
                  Target Duration per Part
                </label>
                <div className="flex flex-wrap gap-2">
                  {[15, 30, 45, 60, 90, 120].map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => setChunkMinutes(mins)}
                      className={`px-3 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                        Number(chunkMinutes) === mins
                          ? "bg-orange-50 dark:bg-orange-950/30 border-orange-500 text-orange-600 dark:text-orange-400"
                          : "bg-white dark:bg-slate-800 border-gray-200 dark:border-slate-700 text-gray-700 dark:text-slate-300 hover:border-orange-300"
                      }`}
                    >
                      {mins >= 60 ? `${mins / 60} hr${mins > 60 ? "s" : ""}` : `${mins} min`}
                    </button>
                  ))}
                  <div className="flex items-center gap-1.5 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl px-2.5">
                    <input
                      type="number"
                      min={1}
                      max={600}
                      value={chunkMinutes}
                      onChange={(e) => setChunkMinutes(Math.max(1, parseInt(e.target.value || "1", 10)))}
                      className="w-14 bg-transparent py-1.5 text-xs font-bold text-gray-900 dark:text-white focus:outline-none"
                    />
                    <span className="text-[11px] font-bold text-gray-400">min</span>
                  </div>
                </div>
              </div>

              {durationPreview.length > 0 && (
                <div className="bg-gray-50 dark:bg-slate-800/60 border border-gray-200/70 dark:border-slate-700/70 rounded-2xl p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-gray-700 dark:text-slate-200">
                      Preview: {durationPreview.length} parts
                    </span>
                    <span className="text-orange-500">{chunkMinutes} min target</span>
                  </div>
                  <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
                    {durationPreview.slice(0, 12).map((p, idx) => (
                      <div key={idx} className="flex items-center justify-between text-[11px] text-gray-600 dark:text-slate-300 bg-white dark:bg-slate-900/70 px-3 py-1.5 rounded-lg border border-gray-100 dark:border-slate-800">
                        <span className="font-bold">Part {idx + 1}</span>
                        <span className="font-mono text-gray-500 dark:text-slate-400">
                          {formatPartTime(p.startSeconds)} → {formatPartTime(p.endSeconds)}
                        </span>
                      </div>
                    ))}
                    {durationPreview.length > 12 && (
                      <p className="text-[11px] text-center text-gray-400 pt-1">
                        +{durationPreview.length - 12} more parts...
                      </p>
                    )}
                  </div>
                </div>
              )}

              <button
                type="button"
                disabled={submitting || effectiveDuration <= 0}
                onClick={() => handleGenerate("duration", chunkMinutes)}
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-extrabold text-sm shadow-lg shadow-orange-500/20 transition active:scale-[0.99] cursor-pointer disabled:opacity-50"
              >
                {submitting ? "Creating Parts..." : `Split into ${durationPreview.length || ""} Parts`}
              </button>
            </div>
          )}

          {mode === "count" && (
            <div className="space-y-4">
              <div>
                <label className="text-xs font-bold text-gray-700 dark:text-slate-300 block mb-2">
                  How many parts do you want?
                </label>
                <div className="flex flex-wrap gap-2">
                  {[3, 4, 5, 8, 10, 15, 20].map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => setPartCount(cnt)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                        Number(partCount) === cnt
                          ? "bg-orange-50 dark:bg-orange-950/30 border-orange-500 text-orange-600 dark:text-orange-400"
                          : "bg-white dark:bg-slate-800 border-gray-200 dark:border-slate-700 text-gray-700 dark:text-slate-300 hover:border-orange-300"
                      }`}
                    >
                      {cnt} Parts
                    </button>
                  ))}
                  <div className="flex items-center gap-1.5 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl px-2.5">
                    <input
                      type="number"
                      min={2}
                      max={100}
                      value={partCount}
                      onChange={(e) => setPartCount(Math.max(2, parseInt(e.target.value || "2", 10)))}
                      className="w-12 bg-transparent py-1.5 text-xs font-bold text-gray-900 dark:text-white focus:outline-none"
                    />
                    <span className="text-[11px] font-bold text-gray-400">parts</span>
                  </div>
                </div>
              </div>

              {countPreview.length > 0 && (
                <div className="bg-gray-50 dark:bg-slate-800/60 border border-gray-200/70 dark:border-slate-700/70 rounded-2xl p-3.5">
                  <p className="text-xs font-bold text-gray-700 dark:text-slate-200 mb-2">
                    Each part will be ~{formatHumanDuration(Math.round(effectiveDuration / countPreview.length))}
                  </p>
                  <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
                    {countPreview.slice(0, 10).map((p, idx) => (
                      <div key={idx} className="flex items-center justify-between text-[11px] text-gray-600 dark:text-slate-300 bg-white dark:bg-slate-900/70 px-3 py-1.5 rounded-lg border border-gray-100 dark:border-slate-800">
                        <span className="font-bold">Part {idx + 1}</span>
                        <span className="font-mono text-gray-500 dark:text-slate-400">
                          {formatPartTime(p.startSeconds)} → {formatPartTime(p.endSeconds)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <button
                type="button"
                disabled={submitting || effectiveDuration <= 0}
                onClick={() => handleGenerate("count", partCount)}
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-extrabold text-sm shadow-lg shadow-orange-500/20 transition cursor-pointer disabled:opacity-50"
              >
                {submitting ? "Creating Parts..." : `Create ${countPreview.length || partCount} Equal Parts`}
              </button>
            </div>
          )}

          {mode === "chapters" && (
            <div className="space-y-4">
              <div className={`p-4 rounded-2xl border ${hasDescriptionChapters ? "bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/50" : "bg-amber-50/70 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/50"}`}>
                <div className="flex items-start gap-3">
                  {hasDescriptionChapters ? (
                    <Check size={18} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle size={18} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <h4 className="text-xs font-extrabold text-gray-900 dark:text-white">
                      {hasDescriptionChapters
                        ? `${detectedChapterCount} Creator Chapters Detected!`
                        : "No Description Timestamps Found"}
                    </h4>
                    <p className="text-xs text-gray-600 dark:text-slate-300 mt-1 leading-relaxed">
                      {hasDescriptionChapters
                        ? "We found chapter timestamps in this video's YouTube description. Import them in one click so every topic becomes a trackable part."
                        : "The creator didn't include chapter timestamps in the description. Try AI Topics, By Time, or Equal Parts instead."}
                    </p>
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={submitting || !hasDescriptionChapters}
                onClick={() => handleGenerate("chapters")}
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white font-extrabold text-sm shadow-lg shadow-emerald-500/20 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {submitting ? "Importing Chapters..." : `Import ${detectedChapterCount} YouTube Chapters`}
              </button>
            </div>
          )}

          {mode === "ai" && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-gradient-to-br from-indigo-50 to-purple-50 dark:from-indigo-950/30 dark:to-purple-950/20 border border-indigo-200/70 dark:border-indigo-900/50">
                <div className="flex items-start gap-3">
                  <Sparkles size={18} className="text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="text-xs font-extrabold text-gray-900 dark:text-white">
                      AI Smart Topic Splitting
                    </h4>
                    <p className="text-xs text-gray-600 dark:text-slate-300 mt-1 leading-relaxed">
                      Analyzes the lecture transcript and divides this one-shot video along natural subject transitions with descriptive topic titles.
                    </p>
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={submitting || effectiveDuration <= 0}
                onClick={() => handleGenerate("ai")}
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-extrabold text-sm shadow-lg shadow-indigo-500/20 transition cursor-pointer disabled:opacity-50"
              >
                {submitting ? "Analyzing Lecture Topics..." : "Auto-Split with AI"}
              </button>
            </div>
          )}

          {mode === "custom" && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] font-semibold text-gray-500 dark:text-slate-400">
                  Edit titles & timestamps (<code className="text-[10px]">MM:SS</code> or <code className="text-[10px]">H:MM:SS</code>)
                </p>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleSplitCustomAtPlayback}
                    className="px-2.5 py-1.5 rounded-lg bg-orange-50 dark:bg-orange-950/30 text-orange-600 dark:text-orange-400 border border-orange-200 dark:border-orange-900/50 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Scissors size={12} />
                    <span>Split at {formatPartTime(playbackSeconds)}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleAddCustomPart}
                    className="px-2.5 py-1.5 rounded-lg bg-gray-100 dark:bg-slate-800 text-gray-700 dark:text-slate-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Plus size={12} />
                    <span>Add</span>
                  </button>
                </div>
              </div>

              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {customRows.length === 0 ? (
                  <p className="text-xs text-center text-gray-400 py-6">
                    No parts yet. Click "Add" or choose a preset tab above.
                  </p>
                ) : (
                  customRows.map((row, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-xl bg-gray-50 dark:bg-slate-800/70 border border-gray-200/70 dark:border-slate-700/70 flex flex-col sm:flex-row sm:items-center gap-2"
                    >
                      <input
                        type="text"
                        value={row.title}
                        onChange={(e) => {
                          const val = e.target.value;
                          setCustomRows((prev) => prev.map((r, i) => (i === idx ? { ...r, title: val } : r)));
                        }}
                        placeholder={`Part ${idx + 1}`}
                        className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 text-xs font-bold text-gray-900 dark:text-white"
                      />
                      <div className="flex items-center gap-1.5 shrink-0">
                        <input
                          type="text"
                          value={row.startInput}
                          onChange={(e) => {
                            const val = e.target.value;
                            const sec = parseFlexibleTimeInput(val);
                            setCustomRows((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, startInput: val, ...(sec !== null ? { startSeconds: sec } : {}) } : r))
                            );
                          }}
                          className="w-20 px-2 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 text-xs font-mono text-center text-gray-800 dark:text-slate-200"
                        />
                        <span className="text-gray-400 text-xs">→</span>
                        <input
                          type="text"
                          value={row.endInput}
                          onChange={(e) => {
                            const val = e.target.value;
                            const sec = parseFlexibleTimeInput(val);
                            setCustomRows((prev) =>
                              prev.map((r, i) => (i === idx ? { ...r, endInput: val, ...(sec !== null ? { endSeconds: sec } : {}) } : r))
                            );
                          }}
                          className="w-20 px-2 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 text-xs font-mono text-center text-gray-800 dark:text-slate-200"
                        />
                        <button
                          type="button"
                          onClick={() => setCustomRows((prev) => prev.filter((_, i) => i !== idx))}
                          className="p-1.5 text-gray-400 hover:text-red-500 cursor-pointer"
                          title="Delete part"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <button
                type="button"
                disabled={submitting || customRows.length === 0}
                onClick={handleSaveCustom}
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-extrabold text-sm shadow-lg shadow-orange-500/20 transition cursor-pointer disabled:opacity-50"
              >
                {submitting ? "Saving Parts..." : "Save Custom Parts"}
              </button>
            </div>
          )}

          {existingParts.length > 0 && (
            <div className="pt-2 border-t border-gray-100 dark:border-slate-800 flex items-center justify-between">
              <span className="text-[11px] text-gray-400 dark:text-slate-500">
                Currently split into {existingParts.length} parts
              </span>
              <button
                type="button"
                disabled={submitting}
                onClick={handleResetParts}
                className="text-xs font-bold text-red-500 hover:text-red-600 cursor-pointer disabled:opacity-50"
              >
                Remove All Splits
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default VideoPartsModal;
