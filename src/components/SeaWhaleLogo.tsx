import React from 'react';

interface Props {
  size?: number;
  showWordmark?: boolean;
  light?: boolean;
}

export const SeaWhaleLogo: React.FC<Props> = ({ size = 28, showWordmark = false, light = false }) => {
  return (
    <span className="inline-flex items-center gap-2 shrink-0 select-none">
      <svg
        width={size}
        height={size}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="swGrad" x1="2" y1="4" x2="34" y2="34" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#3F9299" />
            <stop offset="100%" stopColor="#FF6B4A" />
          </linearGradient>
        </defs>
        <rect width="36" height="36" rx="9" fill="#0B1821" stroke="url(#swGrad)" strokeWidth="1.5" />
        <path
          d="M7 22.5C9.2 16 14.5 12 20.5 12C24.4 12 27.6 13.8 29.2 16.4C26.5 16 24.7 17 23.6 18.6C25.9 19.2 27.6 21 28.4 23.5C24.8 23.8 21.8 22.3 19.6 20.4C17.4 23.1 13.4 24.4 7 22.5Z"
          fill="url(#swGrad)"
        />
        <circle cx="15.5" cy="17.2" r="1.3" fill="#071016" />
      </svg>
      {showWordmark && (
        <span
          className={`font-headline font-bold tracking-tight text-base ${
            light ? 'text-slate-900' : 'text-on-surface'
          }`}
        >
          SeaWhale
        </span>
      )}
    </span>
  );
};
