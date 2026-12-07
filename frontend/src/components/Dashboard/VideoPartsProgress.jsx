import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../../context/AuthContext';
import {
  Play,
  CheckCircle,
  ArrowLeft,
  Sparkles,
  BookOpen,
  BarChart2,
  Hourglass,
  Video,
  Check,
  Layers,
  Clock,
  Scissors,
  SlidersHorizontal
} from 'lucide-react';
import toast from 'react-hot-toast';
import { motion } from 'framer-motion';
import VideoPartsModal, { formatPartTime, formatHumanDuration } from '../Classroom/VideoPartsModal';

const VideoPartsProgress = () => {
  const { vid } = useParams();
  const { token } = useAuth();
  const navigate = useNavigate();

  const [video, setVideo] = useState(null);
  const [parts, setParts] = useState([]);
  const [summary, setSummary] = useState(null);
  const [hasDescriptionChapters, setHasDescriptionChapters] = useState(false);
  const [detectedChapterCount, setDetectedChapterCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [showSplitModal, setShowSplitModal] = useState(false);
  const [partFilter, setPartFilter] = useState('all'); // 'all' | 'remaining' | 'completed'
  const [updatingPartId, setUpdatingPartId] = useState(null);
  const [themeStyle, setThemeStyle] = useState({
    background: 'linear-gradient(135deg, rgba(243, 244, 246, 0.9) 0%, rgba(255, 255, 255, 0.95) 100%)',
    borderColor: 'rgba(229, 231, 235, 0.8)',
    glowColor: 'rgba(0, 0, 0, 0.04)'
  });

  const thumbnailUrl = `https://img.youtube.com/vi/${vid}/hqdefault.jpg`;

  useEffect(() => {
    if (!vid) return;
    const img = new Image();
    img.crossOrigin = 'Anonymous';
    img.src = thumbnailUrl;
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        canvas.width = 32;
        canvas.height = 32;
        ctx.drawImage(img, 0, 0, 32, 32);
        const imgData = ctx.getImageData(0, 0, 32, 32).data;

        let rTotal = 0;
        let gTotal = 0;
        let bTotal = 0;
        let count = 0;
        for (let i = 0; i < imgData.length; i += 4) {
          const r = imgData[i];
          const g = imgData[i + 1];
          const b = imgData[i + 2];
          const brightness = (r * 299 + g * 587 + b * 114) / 1000;
          if (brightness > 30 && brightness < 220) {
            rTotal += r;
            gTotal += g;
            bTotal += b;
            count++;
          }
        }

        if (count > 0) {
          const r = Math.round(rTotal / count);
          const g = Math.round(gTotal / count);
          const b = Math.round(bTotal / count);
          setThemeStyle({
            background: `linear-gradient(140deg, rgba(${r}, ${g}, ${b}, 0.14) 0%, rgba(${r}, ${g}, ${b}, 0.04) 55%, #ffffff 100%)`,
            borderColor: `rgba(${r}, ${g}, ${b}, 0.25)`,
            glowColor: `rgba(${r}, ${g}, ${b}, 0.12)`
          });
        }
      } catch (_) {
        // Fallback theme on CORS
      }
    };
  }, [vid, thumbnailUrl]);

  const fetchDetails = async () => {
    if (!token || !vid) return;
    try {
      const res = await axios.post(
        `${import.meta.env.VITE_BACKEND_URL}/api/classroom/video-parts/`,
        { idToken: token, videoId: vid }
      );
      if (res.data?.video) setVideo(res.data.video);
      setParts(Array.isArray(res.data?.parts) ? res.data.parts : []);
      setSummary(res.data?.summary || null);
      setHasDescriptionChapters(Boolean(res.data?.hasDescriptionChapters));
      setDetectedChapterCount(res.data?.detectedChapterCount || 0);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not load video parts overview');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDetails();
  }, [token, vid]);

  const handlePartsUpdated = (payload) => {
    if (Array.isArray(payload?.parts)) setParts(payload.parts);
    if (payload?.summary !== undefined) setSummary(payload.summary);
    if (typeof payload?.watch_progress === 'number') {
      setVideo((prev) =>
        prev
          ? {
              ...prev,
              watch_progress: payload.watch_progress,
              is_completed: Boolean(payload.is_completed),
              ...(payload.duration_seconds ? { duration_seconds: payload.duration_seconds } : {})
            }
          : prev
      );
    }
  };

  const handleTogglePart = async (part, e) => {
    e?.stopPropagation();
    if (!token || !part || updatingPartId === part.id) return;
    setUpdatingPartId(part.id);
    try {
      const res = await axios.post(
        `${import.meta.env.VITE_BACKEND_URL}/api/classroom/video-parts/progress`,
        {
          idToken: token,
          partId: part.id,
          isCompleted: !part.isCompleted
        }
      );
      handlePartsUpdated(res.data);
    } catch (err) {
      toast.error('Failed to update part progress');
    } finally {
      setUpdatingPartId(null);
    }
  };

  const handleQuickPreset = async (mode, value) => {
    if (!token || !vid) return;
    const toastId = toast.loading(mode === 'ai' ? 'AI is analyzing video topics...' : 'Splitting video into parts...');
    try {
      const res = await axios.post(
        `${import.meta.env.VITE_BACKEND_URL}/api/classroom/video-parts/generate`,
        {
          idToken: token,
          videoId: vid,
          mode,
          value,
          durationSeconds: video?.duration_seconds || 0
        }
      );
      handlePartsUpdated(res.data);
      toast.success(`Divided into ${res.data.parts?.length || 0} parts!`, { id: toastId });
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not split video', { id: toastId });
    }
  };

  const computedStats = useMemo(() => {
    const totalParts = parts.length;
    const completedParts = parts.filter((p) => p.isCompleted).length;
    const remainingParts = Math.max(0, totalParts - completedParts);

    let totalSeconds = 0;
    let watchedSeconds = 0;
    for (const p of parts) {
      const span = Math.max(1, (p.endSeconds || 0) - (p.startSeconds || 0));
      totalSeconds += span;
      const pct = p.isCompleted ? 100 : Math.max(0, Math.min(100, Number(p.watchProgress) || 0));
      watchedSeconds += span * (pct / 100);
    }
    const roundedWatched = Math.min(totalSeconds, Math.round(watchedSeconds));
    const remainingSeconds = Math.max(0, totalSeconds - roundedWatched);
    const overallProgress = totalParts > 0
      ? Math.round(totalSeconds > 0 ? (watchedSeconds / totalSeconds) * 100 : (completedParts / totalParts) * 100)
      : Math.round(video?.watch_progress || 0);

    const activePart =
      parts.find((p) => !p.isCompleted && (p.watchProgress > 0 || p.lastPositionSeconds > p.startSeconds)) ||
      parts.find((p) => !p.isCompleted) ||
      parts[0] ||
      null;

    return {
      totalParts,
      completedParts,
      remainingParts,
      totalSeconds: totalSeconds || video?.duration_seconds || 0,
      watchedSeconds: roundedWatched,
      remainingSeconds,
      overallProgress: Math.min(100, Math.max(0, overallProgress)),
      activePart,
      isFullyCompleted: totalParts > 0 ? remainingParts === 0 : Boolean(video?.is_completed),
      isNotStarted: overallProgress === 0 && completedParts === 0
    };
  }, [parts, video]);

  const filteredParts = useMemo(() => {
    if (partFilter === 'remaining') return parts.filter((p) => !p.isCompleted);
    if (partFilter === 'completed') return parts.filter((p) => p.isCompleted);
    return parts;
  }, [parts, partFilter]);

  if (loading) {
    return (
      <div className="max-w-[1400px] mx-auto pb-8 animate-pulse">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6">
          <div className="lg:col-span-5 xl:col-span-4 space-y-4">
            <div className="h-[420px] rounded-3xl bg-gray-200 dark:bg-gray-800" />
            <div className="h-36 rounded-2xl bg-gray-200 dark:bg-gray-800" />
          </div>
          <div className="lg:col-span-7 xl:col-span-8 h-[560px] rounded-3xl bg-gray-200 dark:bg-gray-800" />
        </div>
      </div>
    );
  }

  if (!video) {
    return (
      <div className="max-w-lg mx-auto py-16 text-center space-y-4">
        <p className="text-sm font-bold text-gray-600 dark:text-gray-300">Video not found in your library.</p>
        <button
          onClick={() => navigate('/dashboard/library')}
          className="px-5 py-2.5 rounded-xl bg-orange-500 text-white text-xs font-bold cursor-pointer"
        >
          Back to My Learnings
        </button>
      </div>
    );
  }

  const openPartInClassroom = (part) => {
    navigate(
      `/classroom/${vid}`,
      part?.id ? { state: { partId: part.id } } : undefined
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: 'easeOut' }}
      className="max-w-[1400px] mx-auto pb-6 transform-gpu"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
        {/* ══════════════════════════════════════════════
            LEFT COLUMN: Video Parts Hero Overview Card
           ══════════════════════════════════════════════ */}
        <div className="lg:col-span-5 xl:col-span-4 space-y-3.5 sm:space-y-4">
          <div
            style={{
              background: themeStyle.background,
              borderColor: themeStyle.borderColor,
              boxShadow: `0 12px 32px -8px ${themeStyle.glowColor}`
            }}
            className="relative overflow-hidden rounded-3xl border shadow-md dark:bg-gray-800 dark:border-gray-700/60 transform-gpu"
          >
            {/* Dynamic Ambient Thumbnail Glow */}
            <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
              <img
                src={thumbnailUrl}
                alt=""
                className="w-full h-full object-cover scale-150 blur-3xl opacity-20 dark:opacity-15 saturate-150"
              />
              <div className="absolute inset-0 bg-gradient-to-b from-white/70 via-white/85 to-white/95 dark:from-slate-900/70 dark:via-slate-900/85 dark:to-slate-900/95" />
            </div>

            <div className="relative z-10">
              {/* Thumbnail Hero */}
              <div
                onClick={() => openPartInClassroom(computedStats.activePart)}
                className="relative group cursor-pointer w-full aspect-video overflow-hidden border-b border-black/5 dark:border-white/10"
              >
                <img
                  src={thumbnailUrl}
                  alt={video.name}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate('/dashboard/library');
                  }}
                  title="Back to My Learnings"
                  className="absolute top-2.5 sm:top-3 left-2.5 sm:left-3 z-20 w-8 h-8 rounded-full bg-black/60 hover:bg-black/85 backdrop-blur-md text-white flex items-center justify-center border border-white/20 shadow-md hover:scale-110 active:scale-95 transition-all cursor-pointer"
                >
                  <ArrowLeft size={15} strokeWidth={2.5} />
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowSplitModal(true);
                  }}
                  title="Edit Video Splits"
                  className="absolute top-2.5 sm:top-3 right-2.5 sm:right-3 z-20 w-8 h-8 rounded-full bg-orange-500 hover:bg-orange-600 active:scale-95 text-white flex items-center justify-center border border-white/25 shadow-lg hover:scale-110 transition-all cursor-pointer"
                >
                  <Scissors size={14} strokeWidth={2.4} />
                </button>

                <div className="absolute inset-0 bg-black/20 group-hover:bg-black/35 transition-colors flex items-center justify-center">
                  <div className="w-11 h-11 sm:w-14 sm:h-14 rounded-full bg-white/95 text-gray-900 flex items-center justify-center shadow-xl group-hover:scale-110 transition-transform">
                    <Play size={20} className="fill-gray-900 text-gray-900 ml-0.5 sm:size-6" />
                  </div>
                </div>

                <div className="absolute bottom-2.5 right-2.5 px-2 py-0.5 bg-black/75 backdrop-blur-sm rounded-md text-[10px] font-black text-white flex items-center gap-1 border border-white/20">
                  <Layers size={11} />
                  <span>
                    {computedStats.totalParts > 0
                      ? `${computedStats.totalParts} Parts`
                      : formatHumanDuration(computedStats.totalSeconds) || 'Video'}
                  </span>
                </div>
              </div>

              {/* Card Body */}
              <div className="p-4 sm:p-5 space-y-3.5 sm:space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="inline-flex items-center px-2.5 py-0.5 bg-white/90 dark:bg-gray-800 text-gray-800 dark:text-gray-200 border border-gray-200/80 dark:border-gray-700 font-black text-[10px] uppercase tracking-wider rounded-lg shadow-xs">
                      {computedStats.isFullyCompleted
                        ? 'COMPLETED'
                        : computedStats.isNotStarted
                        ? 'NOT STARTED'
                        : 'IN PROGRESS'}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-orange-50 dark:bg-orange-950/40 rounded-lg text-[10px] font-bold text-orange-600 dark:text-orange-400 border border-orange-200/70 dark:border-orange-900/50">
                      <Video size={11} />
                      ONE-SHOT PARTS
                    </span>
                  </div>

                  <h1 className="text-base sm:text-xl font-black text-gray-900 dark:text-white leading-snug tracking-tight line-clamp-2">
                    {video.name}
                  </h1>
                </div>

                {/* Overall Progress Bar + Time Completed/Remaining */}
                <div className="space-y-1.5 pt-0.5">
                  <div className="flex justify-between items-center text-xs font-bold text-gray-700 dark:text-gray-300">
                    <span>Video Progress</span>
                    <span className="text-sm sm:text-base font-black text-gray-900 dark:text-white">
                      {computedStats.overallProgress}%
                    </span>
                  </div>
                  <div className="w-full bg-gray-200/80 dark:bg-gray-700/80 rounded-full h-2 sm:h-2.5 overflow-hidden p-0.5 border border-gray-200/50 dark:border-gray-700">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${computedStats.overallProgress}%` }}
                      transition={{ duration: 0.8, ease: 'easeOut' }}
                      className="h-full bg-gradient-to-r from-orange-500 to-amber-500 rounded-full shadow-xs"
                    />
                  </div>
                  <div className="flex justify-between text-[10px] sm:text-[11px] font-semibold text-gray-500 dark:text-gray-400 pt-0.5">
                    <span>
                      {computedStats.completedParts} completed
                      {computedStats.totalSeconds > 0 ? ` (${formatHumanDuration(computedStats.watchedSeconds)})` : ''}
                    </span>
                    <span>
                      {computedStats.remainingParts} remaining
                      {computedStats.totalSeconds > 0 ? ` (${formatHumanDuration(computedStats.remainingSeconds)} left)` : ''}
                    </span>
                  </div>
                </div>

                {/* Primary Actions */}
                <div className="space-y-2 pt-1">
                  <button
                    type="button"
                    onClick={() => openPartInClassroom(computedStats.activePart)}
                    className="w-full h-10 sm:h-11 px-4 sm:px-5 bg-gray-900 hover:bg-black text-white dark:bg-white dark:text-gray-900 dark:hover:bg-gray-100 active:scale-[0.98] shadow-md hover:shadow-lg rounded-xl font-black text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
                  >
                    <Play size={15} className="fill-white text-white dark:fill-gray-900 dark:text-gray-900 shrink-0" />
                    <span className="truncate">
                      {computedStats.activePart
                        ? computedStats.isFullyCompleted
                          ? 'Review Again'
                          : `Continue Part ${computedStats.activePart.partIndex}: ${computedStats.activePart.title}`
                        : 'Open in Classroom'}
                    </span>
                  </button>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setShowSplitModal(true)}
                      className="h-9 sm:h-10 px-3 bg-white/90 hover:bg-white dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-800 dark:text-gray-200 border border-gray-200/80 dark:border-gray-700 active:scale-95 rounded-xl font-bold text-xs inline-flex items-center justify-center gap-1.5 shadow-xs transition-all cursor-pointer truncate"
                    >
                      <SlidersHorizontal size={13} className="text-orange-500 shrink-0" />
                      <span className="truncate">{parts.length > 0 ? 'Edit Splits' : 'Split Video'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => navigate(`/classroom/${vid}`)}
                      className="h-9 sm:h-10 px-3 bg-white/90 hover:bg-white dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-800 dark:text-gray-200 border border-gray-200/80 dark:border-gray-700 active:scale-95 rounded-xl font-bold text-xs inline-flex items-center justify-center gap-1.5 shadow-xs transition-all cursor-pointer truncate"
                    >
                      <Clock size={13} className="text-gray-500 dark:text-gray-400 shrink-0" />
                      <span className="truncate">Classroom</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 4 Quick Stat Metric Tiles */}
          <div className="bg-white dark:bg-gray-800 rounded-2xl p-3 sm:p-4 shadow-sm border border-gray-100 dark:border-gray-700/60 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-2.5 sm:gap-3">
            <div className="p-2.5 sm:p-3 rounded-xl bg-blue-50/60 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-900/30 flex items-center gap-2.5">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-blue-500 text-white flex items-center justify-center shrink-0">
                <BookOpen size={15} />
              </div>
              <div className="min-w-0">
                <div className="text-base sm:text-lg font-black text-gray-900 dark:text-white leading-tight">
                  {computedStats.totalParts}
                </div>
                <div className="text-[9px] sm:text-[10px] font-bold text-gray-400 uppercase tracking-wider truncate">
                  Total Parts
                </div>
              </div>
            </div>

            <div className="p-2.5 sm:p-3 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/30 flex items-center gap-2.5">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-emerald-500 text-white flex items-center justify-center shrink-0">
                <CheckCircle size={15} />
              </div>
              <div className="min-w-0">
                <div className="text-base sm:text-lg font-black text-gray-900 dark:text-white leading-tight">
                  {computedStats.completedParts}
                </div>
                <div className="text-[9px] sm:text-[10px] font-bold text-gray-400 uppercase tracking-wider truncate">
                  Completed
                </div>
              </div>
            </div>

            <div className="p-2.5 sm:p-3 rounded-xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-100 dark:border-amber-900/30 flex items-center gap-2.5">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0">
                <Hourglass size={15} />
              </div>
              <div className="min-w-0">
                <div className="text-base sm:text-lg font-black text-gray-900 dark:text-white leading-tight">
                  {computedStats.remainingParts}
                </div>
                <div className="text-[9px] sm:text-[10px] font-bold text-gray-400 uppercase tracking-wider truncate">
                  {computedStats.remainingSeconds > 0
                    ? `${formatHumanDuration(computedStats.remainingSeconds)} Left`
                    : 'Remaining'}
                </div>
              </div>
            </div>

            <div className="p-2.5 sm:p-3 rounded-xl bg-orange-50/60 dark:bg-orange-950/20 border border-orange-100 dark:border-orange-900/30 flex items-center gap-2.5">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-orange-500 text-white flex items-center justify-center shrink-0">
                <BarChart2 size={15} />
              </div>
              <div className="min-w-0">
                <div className="text-base sm:text-lg font-black text-orange-600 dark:text-orange-400 leading-tight">
                  {computedStats.overallProgress}%
                </div>
                <div className="text-[9px] sm:text-[10px] font-bold text-gray-400 uppercase tracking-wider truncate">
                  Completed
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ══════════════════════════════════════════════
            RIGHT COLUMN: Divided Parts & Tracking List
           ══════════════════════════════════════════════ */}
        <div className="lg:col-span-7 xl:col-span-8">
          <div className="bg-white dark:bg-gray-800 rounded-3xl border border-gray-100 dark:border-gray-700/60 shadow-sm p-3.5 sm:p-5 flex flex-col lg:h-[calc(100vh-100px)] space-y-3">
            {/* Section Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 sm:gap-3">
                <div className="w-8 h-8 sm:w-10 sm:h-10 bg-orange-50 dark:bg-orange-950/40 text-orange-500 rounded-xl flex items-center justify-center shrink-0">
                  <Scissors size={16} className="sm:size-[18px] stroke-[2.5]" />
                </div>
                <div>
                  <h2 className="text-xs sm:text-lg font-black text-gray-900 dark:text-white leading-tight">
                    Video Parts & Study Progress
                  </h2>
                  <p className="hidden sm:block text-[11px] sm:text-xs text-gray-500 dark:text-gray-400">
                    Track completed sections, remaining duration, or jump straight to any part.
                  </p>
                </div>
              </div>

              {/* Filter Tabs */}
              {parts.length > 0 && (
                <div className="flex items-center gap-1 bg-gray-100 dark:bg-gray-900/60 p-1 rounded-xl">
                  {[
                    { id: 'all', label: `All (${parts.length})` },
                    { id: 'remaining', label: `Remaining (${computedStats.remainingParts})` },
                    { id: 'completed', label: `Done (${computedStats.completedParts})` }
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setPartFilter(tab.id)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] sm:text-xs font-bold transition cursor-pointer ${
                        partFilter === tab.id
                          ? 'bg-white dark:bg-gray-800 text-orange-600 dark:text-orange-400 shadow-xs'
                          : 'text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Top Progress Summary Bar */}
            <div className="space-y-1 sm:space-y-1.5 pb-2 sm:pb-3 border-b border-gray-100 dark:border-gray-700/60 shrink-0">
              <div className="flex justify-between items-center text-[11px] sm:text-xs font-bold text-gray-600 dark:text-gray-300">
                <span>
                  {computedStats.totalSeconds > 0
                    ? `${formatHumanDuration(computedStats.watchedSeconds)} watched • ${formatHumanDuration(computedStats.remainingSeconds)} remaining`
                    : 'Progress'}
                </span>
                <span className="text-orange-600 dark:text-orange-400 font-black">
                  {computedStats.completedParts} of {computedStats.totalParts} parts ({computedStats.overallProgress}%)
                </span>
              </div>
              <div className="w-full bg-gray-100 dark:bg-gray-700 rounded-full h-1.5 sm:h-2 overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${computedStats.overallProgress}%` }}
                  transition={{ duration: 0.8, ease: 'easeOut' }}
                  className="h-full bg-gradient-to-r from-orange-500 to-[#FF5100] rounded-full"
                />
              </div>
            </div>

            {/* Parts List OR Empty Split Prompt */}
            {parts.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-6 space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-orange-50 dark:bg-orange-950/30 text-orange-500 flex items-center justify-center">
                  <Scissors size={26} />
                </div>
                <div className="max-w-md space-y-1">
                  <h3 className="text-base font-extrabold text-gray-900 dark:text-white">
                    No Parts Created Yet
                  </h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">
                    Divide this video into parts to unlock part-by-part progress cards, time remaining tracking, and focused scrubbing.
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-2">
                  {hasDescriptionChapters && (
                    <button
                      type="button"
                      onClick={() => handleQuickPreset('chapters')}
                      className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Check size={14} />
                      <span>Import {detectedChapterCount} YT Chapters</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleQuickPreset('duration', 60)}
                    className="px-3.5 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Clock size={14} />
                    <span>Split into 1h Parts</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickPreset('ai')}
                    className="px-3.5 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-900/50 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles size={14} />
                    <span>AI Topic Split</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowSplitModal(true)}
                    className="px-3.5 py-2 rounded-xl bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-white text-xs font-bold cursor-pointer"
                  >
                    Custom Split
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex-1 lg:overflow-y-auto space-y-2 pr-0 lg:pr-1 min-h-0">
                {filteredParts.length === 0 ? (
                  <p className="text-center text-xs font-semibold text-gray-400 py-12">
                    No parts match "{partFilter}".
                  </p>
                ) : (
                  filteredParts.map((part) => {
                    const isCompleted = part.isCompleted;
                    const isCurrent = !isCompleted && computedStats.activePart?.id === part.id;
                    const partDuration = Math.max(1, (part.endSeconds || 0) - (part.startSeconds || 0));
                    const pct = isCompleted ? 100 : Math.round(part.watchProgress || 0);

                    return (
                      <motion.div
                        key={part.id}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        whileHover={{ x: 2 }}
                        whileTap={{ scale: 0.99 }}
                        onClick={() => openPartInClassroom(part)}
                        className={`group flex items-center justify-between gap-2.5 sm:gap-4 p-2 sm:p-3 rounded-xl sm:rounded-2xl border transition-[border-color,background-color] duration-150 cursor-pointer select-none ${
                          isCompleted
                            ? 'bg-[#F4FAF6] dark:bg-emerald-950/20 border-emerald-100 dark:border-emerald-900/30 hover:border-emerald-300'
                            : isCurrent
                            ? 'bg-[#FFF9F5] dark:bg-orange-950/25 border-2 border-orange-400 dark:border-orange-500/50 shadow-md shadow-orange-500/10'
                            : 'bg-gray-50/70 dark:bg-gray-900/40 border-gray-100 dark:border-gray-800 hover:border-gray-200 dark:hover:border-gray-700'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0 flex-1">
                          {/* Part Thumbnail + Part # Badge */}
                          <div className="relative w-20 xs:w-24 sm:w-32 aspect-video rounded-lg sm:rounded-xl overflow-hidden bg-gray-200 dark:bg-gray-700 shrink-0 shadow-xs border border-black/5 dark:border-white/5">
                            <img
                              src={`https://i.ytimg.com/vi/${vid}/mqdefault.jpg`}
                              alt={part.title}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              loading="lazy"
                            />
                            {isCompleted ? (
                              <div className="absolute inset-0 bg-emerald-950/35 backdrop-blur-[0.5px] flex items-center justify-center">
                                <div className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-md">
                                  <Check size={11} className="sm:size-[13px] stroke-[3]" />
                                </div>
                              </div>
                            ) : isCurrent ? (
                              <div className="absolute inset-0 bg-black/35 flex items-center justify-center">
                                <div className="w-5 h-5 sm:w-7 sm:h-7 rounded-full bg-orange-500 text-white flex items-center justify-center shadow-md animate-pulse">
                                  <Play size={9} className="sm:size-[11px] fill-white ml-0.5" />
                                </div>
                              </div>
                            ) : null}

                            <div className="absolute top-1 left-1 px-1.5 py-0.5 bg-black/75 text-white text-[8px] sm:text-[9px] font-bold rounded leading-none z-10">
                              Part {part.partIndex}
                            </div>
                            <div className="absolute bottom-1 right-1 px-1.5 py-0.5 bg-black/85 text-white text-[8px] sm:text-[9px] font-black rounded leading-none z-10">
                              {formatHumanDuration(partDuration)}
                            </div>

                            <div className="absolute bottom-0 left-0 right-0 h-0.5 sm:h-1 bg-black/40 overflow-hidden z-10">
                              <div
                                className={`h-full ${isCompleted ? 'bg-emerald-500' : 'bg-orange-500'}`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>

                          {/* Part Title & Progress Metadata */}
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <h3
                                className={`text-xs sm:text-sm font-bold line-clamp-1 leading-snug ${
                                  isCompleted
                                    ? 'text-gray-800 dark:text-gray-200'
                                    : isCurrent
                                    ? 'text-orange-600 dark:text-orange-400 font-black'
                                    : 'text-gray-800 dark:text-gray-200'
                                }`}
                              >
                                {part.title}
                              </h3>
                              {isCurrent && (
                                <span className="px-1.5 py-0.5 rounded bg-orange-100 dark:bg-orange-950/60 text-orange-600 dark:text-orange-300 text-[9px] font-black uppercase">
                                  Up Next
                                </span>
                              )}
                              {part.hasNotes && (
                                <span className="px-1.5 py-0.5 rounded bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 text-[9px] font-bold border border-sky-200/70 dark:border-sky-900/50">
                                  Notes
                                </span>
                              )}
                              {part.quizAttempts > 0 && (
                                <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${
                                  part.quizPassed
                                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200/70 dark:border-emerald-900/50'
                                    : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200/70 dark:border-amber-900/50'
                                }`}>
                                  {part.quizPassed ? `Quiz Passed${part.bestQuizScore != null ? ` (${part.bestQuizScore}%)` : ''}` : `Quiz ${part.bestQuizScore ?? 0}%`}
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-2 text-[10px] sm:text-[11px] font-mono text-gray-500 dark:text-gray-400">
                              <span>
                                {formatPartTime(part.startSeconds)} → {formatPartTime(part.endSeconds)}
                              </span>
                              <span>•</span>
                              <span className={isCompleted ? 'text-emerald-600 dark:text-emerald-400 font-bold' : 'text-orange-600 dark:text-orange-400 font-bold'}>
                                {pct}%
                              </span>
                            </div>

                            <div className="w-full max-w-xs bg-gray-200/70 dark:bg-gray-700 rounded-full h-1.5 overflow-hidden">
                              <div
                                className={`h-1.5 rounded-full transition-all duration-300 ${
                                  isCompleted ? 'bg-emerald-500' : 'bg-orange-500'
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        </div>

                        {/* Quick Mark Done Button */}
                        <button
                          type="button"
                          disabled={updatingPartId === part.id}
                          onClick={(e) => handleTogglePart(part, e)}
                          className={`px-2.5 sm:px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider shrink-0 transition cursor-pointer border ${
                            isCompleted
                              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/60'
                              : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:bg-emerald-50 hover:text-emerald-600 hover:border-emerald-200'
                          }`}
                        >
                          {updatingPartId === part.id ? '...' : isCompleted ? 'Done' : 'Mark Done'}
                        </button>
                      </motion.div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <VideoPartsModal
        isOpen={showSplitModal}
        onClose={() => setShowSplitModal(false)}
        videoId={vid}
        videoTitle={video?.name}
        durationSeconds={video?.duration_seconds || computedStats.totalSeconds || 0}
        playbackSeconds={summary?.activePartResumeSeconds || 0}
        token={token}
        existingParts={parts}
        hasDescriptionChapters={hasDescriptionChapters}
        detectedChapterCount={detectedChapterCount}
        onPartsUpdated={handlePartsUpdated}
      />
    </motion.div>
  );
};

export default VideoPartsProgress;
