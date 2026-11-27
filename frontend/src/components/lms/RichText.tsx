import React from 'react';

const URL_SPLIT = /(https?:\/\/[^\s<]+)/;

/** Plain-text renderer: preserves paragraphs/line breaks and links bare URLs. No HTML is ever injected. */
export const RichText: React.FC<{ text: string; className?: string }> = ({ text, className = '' }) => (
  <div className={`space-y-3 text-sm leading-relaxed text-fg ${className}`}>
    {text.split(/\n{2,}/).map((para, i) => (
      <p key={i} className="whitespace-pre-line break-words">
        {para.split(URL_SPLIT).map((part, j) =>
          j % 2 === 1 ? (
            <a
              key={j}
              href={part}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-brand underline-offset-2 hover:underline"
            >
              {part}
            </a>
          ) : (
            <React.Fragment key={j}>{part}</React.Fragment>
          ),
        )}
      </p>
    ))}
  </div>
);
