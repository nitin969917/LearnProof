import { useState, useEffect, useRef } from "react";
import { useAuth } from "../../context/AuthContext";
import axios from "axios";
import { Play, ChevronLeft, ChevronRight, Zap } from 'lucide-react';
import { motion } from 'framer-motion';
import toast from "react-hot-toast";
import { useNavigate } from "react-router-dom";
import MediaCardRowSkeleton from "./MediaCardRowSkeleton";

const ContinueWatching = ({ videos: propVideos, loading: propLoading }) => {
    const { token } = useAuth();
    const [loading, setLoading] = useState(true);
    const [videos, setVideos] = useState([]);
    const [error, setError] = useState(null);
    const scrollContainerRef = useRef(null);
    const navigate = useNavigate();

    const scroll = (direction) => {
        if (scrollContainerRef.current) {
            const { scrollLeft, clientWidth } = scrollContainerRef.current;
            const scrollAmount = clientWidth * 0.8;
            scrollContainerRef.current.scrollTo({
                left: direction === 'left' ? scrollLeft - scrollAmount : scrollLeft + scrollAmount,
                behavior: 'smooth'
            });
        }
    };

    useEffect(() => {
        if (propVideos !== undefined) {
            setVideos(propVideos);
            setLoading(propLoading !== undefined ? propLoading : false);
            return;
        }

        const fetchVideos = async () => {
            try {
                const res = await axios.post(`${import.meta.env.VITE_BACKEND_URL}/api/continue-watch/`, {
                    idToken: token,
                });

                if (res.data?.videos) {
                    setVideos(res.data.videos);
                }
            } catch (err) {
                console.error('Error fetching continue watching videos: ', err);
                toast.error("Failed to fetch your history...");
            } finally {
                setLoading(false);
            }
        };

        if (token) {
            fetchVideos();
        }
    }, [token, propVideos, propLoading]);

    if (loading) {
        return <MediaCardRowSkeleton titleWidth="w-40" />;
    }

    if (videos.length === 0) {
        return null;
    }

    return (
        <div className="space-y-3">
            <div className="flex items-center gap-2 sm:gap-2.5">
                <Zap className="w-5 h-5 sm:w-6 sm:h-6 text-[#F97316]" strokeWidth={2.3} />
                <h2 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white tracking-tight">
                    Continue Watching
                </h2>
            </div>
            <div className="relative group">
                <button
                    onClick={() => scroll('left')}
                    className="absolute -left-4 top-1/2 -translate-y-1/2 z-10 p-2 bg-white/90 dark:bg-gray-800/90 rounded-full shadow-lg border border-gray-100 dark:border-gray-700 opacity-0 group-hover:opacity-100 transition-opacity hover:bg-white dark:hover:bg-gray-700 hidden md:flex items-center justify-center text-gray-600 dark:text-gray-300"
                    aria-label="Scroll left"
                >
                    <ChevronLeft size={24} />
                </button>

                <div 
                    ref={scrollContainerRef}
                    className="flex overflow-x-auto gap-4 pb-2 snap-x snap-mandatory hide-scrollbar"
                >
                    {videos.map((video, index) => (
                        <motion.div
                            key={video.vid}
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: index * 0.05 }}
                            className="flex-shrink-0 w-[210px] sm:w-[290px] bg-white dark:bg-gray-800 rounded-2xl shadow-sm hover:shadow-md transition-all cursor-pointer snap-start flex flex-col overflow-hidden group/item"
                            onClick={() => navigate(`/classroom/${video.vid}`, video.partsSummary?.activePartId ? { state: { partId: video.partsSummary.activePartId } } : undefined)}
                        >
                            <div className="w-full aspect-video relative flex items-center justify-center overflow-hidden bg-gray-100 dark:bg-gray-700 shrink-0 shadow-sm">
                                <img 
                                    src={`https://img.youtube.com/vi/${video.vid}/hqdefault.jpg`}
                                    alt={video.name} 
                                    className="w-full h-full object-cover animate-none"
                                />
                                {video.partsSummary ? (
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            navigate(`/dashboard/video-progress/${video.vid}`);
                                        }}
                                        title="View Parts Progress Overview"
                                        className="absolute bottom-1 left-1 bg-orange-600/95 hover:bg-orange-700 text-white text-[9px] font-black px-1.5 py-0.5 rounded-md cursor-pointer"
                                    >
                                        Part {video.partsSummary.activePartIndex}/{video.partsSummary.totalParts} • Overview
                                    </button>
                                ) : null}
                                <div className="absolute bottom-1 right-1 bg-black/75 text-white text-[8px] font-black px-1.5 py-0.5 rounded-md">
                                    Continue
                                </div>
                            </div>
                            <div className="flex-1 flex flex-col justify-between min-w-0 p-3 pb-3.5">
                                <h3 className="font-bold text-gray-855 dark:text-gray-100 text-[13px] leading-tight line-clamp-2 group-hover/item:text-orange-500 transition-colors">
                                    {video.name}
                                </h3>
                                <div className="mt-2.5">
                                    <div className="flex items-center justify-between text-[10px] text-gray-400 dark:text-slate-400 font-bold mb-0.5 gap-1">
                                        <span className="truncate">
                                            {video.partsSummary
                                                ? `${video.partsSummary.completedParts}/${video.partsSummary.totalParts} Done • ${video.partsSummary.remainingParts} left`
                                                : 'Progress'}
                                        </span>
                                        <span className="shrink-0">{Math.round(video.watch_progress || 0)}%</span>
                                    </div>
                                    <div className="w-full bg-gray-105 dark:bg-gray-700 h-1 rounded-full overflow-hidden">
                                        <div
                                            className="bg-orange-500 h-full rounded-full transition-all duration-300"
                                            style={{ width: `${video.watch_progress || 0}%` }}
                                        ></div>
                                    </div>
                                </div>
                            </div>
                        </motion.div>
                    ))}
                </div>

                <button
                    onClick={() => scroll('right')}
                    className="absolute -right-4 top-1/2 -translate-y-1/2 z-10 p-2 bg-white/90 dark:bg-gray-800/90 rounded-full shadow-lg border border-gray-100 dark:border-gray-700 opacity-0 group-hover:opacity-100 transition-opacity hover:bg-white dark:hover:bg-gray-700 hidden md:flex items-center justify-center text-gray-600 dark:text-gray-300"
                    aria-label="Scroll right"
                >
                    <ChevronRight size={24} />
                </button>
            </div>
        </div>
    );
};

export default ContinueWatching;