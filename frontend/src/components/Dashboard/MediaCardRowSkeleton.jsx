import React from 'react';

/**
 * Shared horizontal card-row skeleton matching the dashboard playlist & video card layout.
 */
const MediaCardRowSkeleton = ({ count = 4, titleWidth = 'w-36' }) => {
    return (
        <div className="space-y-3 animate-pulse">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 sm:gap-2.5">
                    <div className="w-5 h-5 sm:w-6 sm:h-6 rounded-md bg-gray-200 dark:bg-gray-700 shrink-0" />
                    <div className={`h-5 sm:h-6 ${titleWidth} bg-gray-200 dark:bg-gray-700 rounded-md`} />
                </div>
                <div className="h-4 w-14 bg-gray-200/80 dark:bg-gray-700/80 rounded-md" />
            </div>

            <div className="flex overflow-x-auto gap-4 pb-2 hide-scrollbar">
                {Array.from({ length: count }).map((_, i) => (
                    <div
                        key={i}
                        className="flex-shrink-0 w-[210px] sm:w-[290px] bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700/80 shadow-sm flex flex-col overflow-hidden"
                    >
                        <div className="w-full aspect-video bg-gray-200/90 dark:bg-gray-700 shrink-0" />
                        <div className="flex-1 flex flex-col justify-between p-3 pb-3.5 space-y-3">
                            <div className="space-y-1.5">
                                <div className="h-3.5 bg-gray-200 dark:bg-gray-700 rounded w-5/6" />
                                <div className="h-3 bg-gray-200/80 dark:bg-gray-700/80 rounded w-1/2" />
                            </div>
                            <div className="space-y-1.5">
                                <div className="flex items-center justify-between">
                                    <div className="h-2.5 w-12 bg-gray-200/80 dark:bg-gray-700/80 rounded" />
                                    <div className="h-2.5 w-6 bg-gray-200/80 dark:bg-gray-700/80 rounded" />
                                </div>
                                <div className="w-full bg-gray-100 dark:bg-gray-700 h-1 rounded-full overflow-hidden" />
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default MediaCardRowSkeleton;
