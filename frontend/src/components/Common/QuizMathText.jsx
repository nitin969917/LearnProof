import React, { useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
import { formatQuizMath } from '../../utils/mathPreprocessor';
import { formatQuestionStem } from '../../utils/formatQuestionStem';

/**
 * QuizMathText
 * Textbook-grade mathematical formula and text renderer for quizzes.
 * Renders LaTeX formulas, equations, and mathematical questions using KaTeX.
 */
const QuizMathText = React.memo(({ text, className = '', structured = false }) => {
  const isInlineMode = /\binline\b/.test(className);

  const formatted = useMemo(() => {
    if (!text || typeof text !== 'string') return '';
    try {
      const prepared = structured ? formatQuestionStem(text) : text;
      return formatQuizMath(prepared);
    } catch (err) {
      console.warn('QuizMathText format error:', err);
      return text;
    }
  }, [text, structured]);

  if (!text) return null;

  const wrapperClass = structured
    ? `quiz-math-text block w-full max-w-full overflow-x-auto custom-scrollbar-thin ${className}`
    : `quiz-math-text inline-block max-w-full overflow-x-auto align-middle custom-scrollbar-thin ${className}`;

  return (
    <span className={wrapperClass}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[[rehypeKatex, { throwOnError: false, strict: false, errorColor: 'currentColor' }]]}
        components={{
          p: ({ node, ...props }) =>
            isInlineMode ? (
              <span className="inline leading-relaxed break-words" {...props} />
            ) : (
              <p
                className={`${structured ? 'mb-2.5' : 'mb-1.5'} last:mb-0 leading-relaxed break-words`}
                {...props}
              />
            ),
          div: ({ node, ...props }) => <span className={isInlineMode ? 'inline' : 'block'} {...props} />,
          span: ({ node, ...props }) => <span className="inline" {...props} />,
          ul: ({ node, ...props }) => <ul className="my-2 pl-5 space-y-1.5 list-disc" {...props} />,
          ol: ({ node, ...props }) => <ol className="my-2 pl-5 space-y-1.5 list-decimal" {...props} />,
          li: ({ node, ...props }) => <li className="leading-relaxed break-words" {...props} />,
          strong: ({ node, ...props }) => <strong className="font-bold text-slate-900 dark:text-white" {...props} />,
          table: ({ node, ...props }) => (
            <div className="my-2.5 w-full overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
              <table className="w-full text-left border-collapse text-xs sm:text-sm" {...props} />
            </div>
          ),
          thead: ({ node, ...props }) => (
            <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 font-bold text-slate-800 dark:text-slate-100" {...props} />
          ),
          th: ({ node, ...props }) => (
            <th className="px-3 py-2 font-bold border-r last:border-r-0 border-slate-200 dark:border-slate-700" {...props} />
          ),
          td: ({ node, ...props }) => (
            <td className="px-3 py-2 border-t border-r last:border-r-0 border-slate-200 dark:border-slate-700 align-top" {...props} />
          ),
          img: ({ node, src, alt, ...props }) => {
            const cleanSrc = src?.startsWith('/') || src?.startsWith('http')
              ? src
              : `/media/exam_images/${src?.split('/').pop()}`;
            return (
              <img
                src={cleanSrc}
                alt={alt || 'Question Diagram'}
                className="lp-exam-stem-img max-w-full max-h-[350px] h-auto my-3 rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm block mx-auto bg-white p-2 object-contain"
                loading="lazy"
                {...props}
              />
            );
          },
          code: ({ node, inline, className: codeClass, children, ...props }) => (
            <code 
              className={`px-1.5 py-0.5 mx-0.5 rounded-md font-mono text-xs sm:text-sm font-semibold bg-slate-100 dark:bg-slate-800 text-indigo-700 dark:text-indigo-300 border border-slate-200 dark:border-slate-700 inline-block align-baseline ${codeClass || ''}`} 
              {...props}
            >
              {children}
            </code>
          )
        }}
      >
        {formatted}
      </ReactMarkdown>
    </span>
  );
});

export default QuizMathText;
