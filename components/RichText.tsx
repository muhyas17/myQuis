'use client';

import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';

interface RichTextProps {
  content: string;
  className?: string;
  inline?: boolean;
}

/**
 * Renders Markdown and LaTeX/STEM formulas ($...$, $$...$$) safely via React AST.
 * Raw HTML tags are skipped automatically by react-markdown.
 */
export function RichText({ content, className = '', inline = false }: RichTextProps) {
  if (!content) return null;

  return (
    <span className={`rich-text ${inline ? 'inline' : 'block'} ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkMath]}
        rehypePlugins={[[rehypeKatex, { throwOnError: false, strict: false, trust: false }]]}
        skipHtml
        components={{
          p: ({ children }) =>
            inline ? (
              <span>{children}</span>
            ) : (
              <p className="mb-2 last:mb-0 leading-relaxed">{children}</p>
            ),
          ul: ({ children }) => (
            <ul className="my-1.5 list-disc pl-5 space-y-1">{children}</ul>
          ),
          ol: ({ children }) => (
            <ol className="my-1.5 list-decimal pl-5 space-y-1">{children}</ol>
          ),
          li: ({ children }) => <li>{children}</li>,
          strong: ({ children }) => (
            <strong className="font-semibold text-slate-900">{children}</strong>
          ),
          em: ({ children }) => <em className="italic">{children}</em>,
          code: ({ children }) => (
            <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[0.88em] text-slate-800">
              {children}
            </code>
          ),
          a: ({ href, children }) => {
            const safeHref =
              typeof href === 'string' && /^https?:\/\//i.test(href) ? href : undefined;
            if (!safeHref) return <span>{children}</span>;
            return (
              <a
                href={safeHref}
                target="_blank"
                rel="noopener noreferrer"
                className="text-emerald-700 underline underline-offset-2 hover:text-emerald-900"
              >
                {children}
              </a>
            );
          },
        }}
      />
    </span>
  );
}
