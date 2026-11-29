import React from 'react';

/**
 * Unified AutoMechanix Brand Logo System
 * Hexagonal Titanium & Electric Cobalt Shield Emblem (steering wheel + precision torque ratchet)
 * paired with our geometric Outfit display wordmark so every screen, modal, header, and invoice
 * shares one unmistakable automotive brand identity.
 */
export function BrandMark({ size = 'md', className = '' }) {
  const dims = {
    xs: 'w-7 h-7',
    sm: 'w-8 h-8',
    md: 'w-10 h-10',
    lg: 'w-12 h-12',
  }[size] || 'w-10 h-10';

  return (
    <div
      className={`${dims} relative shrink-0 select-none drop-shadow-[0_4px_12px_rgba(37,99,235,0.32)] ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full"
      >
        <defs>
          <linearGradient
            id="amxHexOuter"
            x1="10"
            y1="4"
            x2="54"
            y2="60"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#60A5FA" />
            <stop offset="48%" stopColor="#2563EB" />
            <stop offset="100%" stopColor="#1E3A8A" />
          </linearGradient>
          <linearGradient
            id="amxHexInner"
            x1="14"
            y1="8"
            x2="50"
            y2="56"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#111C33" />
            <stop offset="100%" stopColor="#090D16" />
          </linearGradient>
          <linearGradient
            id="amxSteel"
            x1="20"
            y1="16"
            x2="44"
            y2="48"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="55%" stopColor="#CBD5E1" />
            <stop offset="100%" stopColor="#94A3B8" />
          </linearGradient>
        </defs>

        {/* Hexagonal Shield Outer Bevel */}
        <path
          d="M32 3L57 17.4V46.6L32 61L7 46.6V17.4L32 3Z"
          fill="url(#amxHexOuter)"
        />
        {/* Deep Obsidian Shield Core */}
        <path
          d="M32 7.5L53 19.6V44.4L32 56.5L11 44.4V19.6L32 7.5Z"
          fill="url(#amxHexInner)"
        />
        {/* Mobility Steering Ring */}
        <circle cx="32" cy="32" r="14.5" stroke="#3B82F6" strokeWidth="3.4" />
        {/* Brushed Titanium Spoke */}
        <path
          d="M18.5 31.5H45.5L38.5 36H25.5L18.5 31.5Z"
          fill="url(#amxSteel)"
        />
        {/* Precision Ratchet Wrench Center */}
        <circle cx="32" cy="31.5" r="4.6" fill="url(#amxSteel)" />
        <circle cx="32" cy="31.5" r="2" fill="#2563EB" />
        <rect
          x="29.4"
          y="34.5"
          width="5.2"
          height="14.5"
          rx="2.4"
          fill="url(#amxSteel)"
        />
        <rect
          x="30.8"
          y="38.5"
          width="2.4"
          height="7"
          rx="1.2"
          fill="#2563EB"
        />
      </svg>
    </div>
  );
}

export default function BrandLogo({
  variant = 'full', // 'full' | 'compact' | 'mark'
  theme = 'light', // 'light' (dark text on white) | 'dark' (white text on obsidian)
  size = 'md', // 'sm' | 'md' | 'lg'
  subtitle = 'Rental & Repair OS',
  showBadge = true,
  className = '',
}) {
  if (variant === 'mark') {
    return <BrandMark size={size} className={className} />;
  }

  const isDark = theme === 'dark';
  const titleSize = {
    sm: 'text-sm',
    md: 'text-base',
    lg: 'text-xl',
  }[size] || 'text-base';

  const markSize = {
    sm: 'sm',
    md: 'md',
    lg: 'lg',
  }[size] || 'md';

  return (
    <div
      className={`inline-flex items-center gap-2.5 select-none min-w-0 ${className}`}
    >
      <BrandMark size={markSize} />
      <div className="leading-tight min-w-0">
        <div className="flex items-center gap-1.5">
          <span
            className={`font-display font-bold tracking-tight ${titleSize} ${
              isDark ? 'text-white' : 'text-slate-950'
            }`}
          >
            Auto
            <span className={isDark ? 'text-blue-400' : 'text-brand-600'}>
              Mechanix
            </span>
          </span>
          {showBadge && (
            <span
              className={`px-1.5 py-0.5 rounded-md text-[9px] font-mono font-bold uppercase tracking-wider ${
                isDark
                  ? 'bg-brand-500/20 text-brand-300 border border-brand-400/30'
                  : 'bg-brand-50 text-brand-700 border border-brand-200'
              }`}
            >
              OS
            </span>
          )}
        </div>
        {variant === 'full' && subtitle && (
          <span
            className={`text-[10.5px] font-medium tracking-wide block truncate mt-0.5 ${
              isDark ? 'text-slate-400' : 'text-slate-500'
            }`}
          >
            {subtitle}
          </span>
        )}
      </div>
    </div>
  );
}
