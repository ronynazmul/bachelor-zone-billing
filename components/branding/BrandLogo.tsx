import React from 'react';
import Image from 'next/image';

export interface BrandLogoProps {
  variant?: 'icon' | 'header-dark' | 'header-light' | 'splash';
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_MAP = {
  sm: { icon: 36, headerW: 168, headerH: 40 },
  md: { icon: 48, headerW: 220, headerH: 52 },
  lg: { icon: 72, headerW: 280, headerH: 66 },
  xl: { icon: 112, headerW: 360, headerH: 86 },
};

export function BrandLogo({
  variant = 'header-dark',
  size = 'md',
  className = '',
}: BrandLogoProps) {
  const dimensions = SIZE_MAP[size];

  if (variant === 'icon') {
    return (
      <div
        className={`relative inline-flex items-center justify-center rounded-2xl shadow-lg shadow-cyan-500/20 ${className}`}
      >
        <Image
          src="/branding/logo-main.svg"
          alt="Bachelor Zone Billing Logo"
          width={dimensions.icon}
          height={dimensions.icon}
          priority
          className="select-none drop-shadow-md"
        />
      </div>
    );
  }

  if (variant === 'splash') {
    return (
      <div className={`flex flex-col items-center justify-center gap-4 ${className}`}>
        <div className="relative rounded-3xl p-1.5 bg-gradient-to-br from-sky-400/30 via-indigo-500/30 to-emerald-400/30 shadow-2xl shadow-cyan-500/25 backdrop-blur-xl">
          <Image
            src="/branding/logo-main.svg"
            alt="Bachelor Zone Billing"
            width={116}
            height={116}
            priority
            className="select-none"
          />
        </div>
        <div className="text-center">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            Bachelor Zone <span className="text-sky-400">Billing</span>
          </h1>
          <p className="text-xs sm:text-sm font-medium text-slate-300 mt-1">
            Smart Mess Management &amp; Billing System • স্মার্ট মেস বিলিং
          </p>
        </div>
      </div>
    );
  }

  const src =
    variant === 'header-light'
      ? '/branding/logo-light.svg'
      : '/branding/logo-dark.svg';

  return (
    <div className={`inline-flex items-center ${className}`}>
      <Image
        src={src}
        alt="Bachelor Zone Billing"
        width={dimensions.headerW}
        height={dimensions.headerH}
        priority
        className="select-none h-auto"
      />
    </div>
  );
}
