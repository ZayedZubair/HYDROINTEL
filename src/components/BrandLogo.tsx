import React from 'react';

interface BrandLogoProps {
  size?: number;
  showWordmark?: boolean;
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 32,
  showWordmark = true,
  className = '',
}) => {
  return (
    <span className={`inline-flex items-center gap-2.5 shrink-0 whitespace-nowrap ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <defs>
          <linearGradient id="hydrointel-bg" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0B2240" />
            <stop offset="100%" stopColor="#061529" />
          </linearGradient>
          <linearGradient id="hydrointel-wave-top" x1="5" y1="22" x2="35" y2="28" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0284C7" />
            <stop offset="100%" stopColor="#22D3EE" />
          </linearGradient>
          <linearGradient id="hydrointel-wave-bot" x1="7" y1="30" x2="33" y2="29" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1D4ED8" />
            <stop offset="100%" stopColor="#38BDF8" />
          </linearGradient>
        </defs>
        <rect
          x="1"
          y="1"
          width="38"
          height="38"
          rx="9"
          fill="url(#hydrointel-bg)"
          stroke="#0EA5E9"
          strokeOpacity="0.38"
          strokeWidth="1.4"
        />
        {/* Subtle geometric environmental data bars */}
        <rect x="11" y="15" width="3.2" height="7" rx="1.6" fill="#0EA5E9" fillOpacity="0.5" />
        <rect x="18.4" y="10.5" width="3.2" height="11.5" rx="1.6" fill="#38BDF8" fillOpacity="0.72" />
        <rect x="25.8" y="7.5" width="3.2" height="14.5" rx="1.6" fill="#22D3EE" fillOpacity="0.92" />
        {/* Layered abstract water waves */}
        <path
          d="M5.5 23.5C9.5 18.8 14 18.8 18 23.2C22 27.6 27 27.6 34.5 21.6"
          stroke="url(#hydrointel-wave-top)"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <path
          d="M7.5 29.8C11.5 26 15.8 26 19.6 29.6C23.4 33.2 27.8 33 32.5 28.6"
          stroke="url(#hydrointel-wave-bot)"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeOpacity="0.9"
        />
      </svg>
      {showWordmark && (
        <span className="font-display font-extrabold tracking-[0.06em] text-[16px] leading-none uppercase">
          HYDRO<span className="text-[#0284C7] dark:text-[#22D3EE]">INTEL</span>
        </span>
      )}
    </span>
  );
};
