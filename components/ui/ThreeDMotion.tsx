'use client';

import React, { useRef } from 'react';
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useSpring,
  useTransform,
} from 'framer-motion';
import { useAppPreferences } from '@/components/providers/AppPreferencesProvider';
import { cn } from '@/lib/utils';

export interface Tilt3DCardProps {
  children: React.ReactNode;
  className?: string;
  maxTilt?: number;
  depthZ?: number;
  glowColor?: string;
  delay?: number;
}

/**
 * True X / Y / Z 3D Perspective Card with Dynamic Specular Lighting
 * - X-Axis rotation (`rotateX`) from vertical pointer/touch position
 * - Y-Axis rotation (`rotateY`) from horizontal pointer/touch position
 * - Z-Axis elevation (`translateZ`) with multi-layer depth parallax
 * - Respects user `reducedMotion` accessibility toggle
 */
export function Tilt3DCard({
  children,
  className,
  maxTilt = 11,
  depthZ = 18,
  glowColor = 'rgba(56, 189, 248, 0.24)',
  delay = 0,
}: Tilt3DCardProps) {
  const { reducedMotion } = useAppPreferences();
  const ref = useRef<HTMLDivElement | null>(null);

  const normX = useMotionValue(0);
  const normY = useMotionValue(0);
  const spotX = useMotionValue(50);
  const spotY = useMotionValue(50);

  const springConfig = { stiffness: 260, damping: 22, mass: 0.6 };
  const smoothX = useSpring(normX, springConfig);
  const smoothY = useSpring(normY, springConfig);

  const rotateX = useTransform(smoothY, [-0.5, 0.5], [maxTilt, -maxTilt]);
  const rotateY = useTransform(smoothX, [-0.5, 0.5], [-maxTilt, maxTilt]);

  const glareBg = useMotionTemplate`radial-gradient(360px circle at ${spotX}% ${spotY}%, ${glowColor}, transparent 72%)`;

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (reducedMotion || !ref.current) return;
    // Avoid tilting while typing or tapping interactive form controls so mobile button clicks never miss!
    const target = e.target as HTMLElement | null;
    if (target?.closest('input, button, select, textarea, a, label')) return;
    const rect = ref.current.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    normX.set(px - 0.5);
    normY.set(py - 0.5);
    spotX.set(Math.round(px * 100));
    spotY.set(Math.round(py * 100));
  }

  function handlePointerLeave() {
    normX.set(0);
    normY.set(0);
    spotX.set(50);
    spotY.set(50);
  }

  if (reducedMotion) {
    return <div className={cn('card-3d-surface', className)}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{
        duration: 0.45,
        delay,
        ease: [0.22, 1, 0.36, 1],
      }}
      style={{ perspective: 1100 }}
      className="relative"
    >
      <motion.div
        ref={ref}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        style={{
          rotateX,
          rotateY,
          transformStyle: 'preserve-3d',
        }}
        className={cn('card-3d-surface relative overflow-hidden group', className)}
      >
        {/* Specular 3D Light Glare Layer */}
        <motion.div
          aria-hidden="true"
          style={{ background: glareBg }}
          className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 group-active:opacity-100 transition-opacity duration-300 z-0"
        />

        {/* Z-Axis Foreground Content (flat hit-plane when depthZ === 0 for forms) */}
        <div
          style={
            depthZ > 0
              ? { transform: `translateZ(${depthZ}px)`, transformStyle: 'preserve-3d' }
              : undefined
          }
          className="relative z-10"
        >
          {children}
        </div>
      </motion.div>
    </motion.div>
  );
}

/**
 * Ambient 3D Floating Orbs & Perspective Grid Backdrop (X, Y, Z animated scene)
 */
export function Ambient3DBackdrop() {
  const { reducedMotion } = useAppPreferences();

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden -z-10 select-none"
      style={{ perspective: '900px' }}
    >
      {/* 3D Tilted Floor Perspective Grid */}
      <div
        className="absolute inset-x-[-30%] bottom-[-25%] h-[65vh] opacity-25"
        style={{
          transform: 'rotateX(68deg) translateZ(-60px)',
          backgroundImage:
            'linear-gradient(to right, rgba(56,189,248,0.18) 1px, transparent 1px), linear-gradient(to bottom, rgba(99,102,241,0.18) 1px, transparent 1px)',
          backgroundSize: '44px 44px',
          maskImage: 'radial-gradient(ellipse at center, black 25%, transparent 75%)',
          WebkitMaskImage: 'radial-gradient(ellipse at center, black 25%, transparent 75%)',
        }}
      />

      {!reducedMotion && (
        <>
          <motion.div
            animate={{
              x: [0, 36, -18, 0],
              y: [0, -28, 22, 0],
              scale: [1, 1.12, 0.95, 1],
            }}
            transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute -top-20 -left-20 w-80 h-80 rounded-full bg-sky-500/20 blur-[95px]"
          />
          <motion.div
            animate={{
              x: [0, -40, 24, 0],
              y: [0, 32, -20, 0],
              scale: [1, 0.92, 1.14, 1],
            }}
            transition={{ duration: 17, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute top-1/4 -right-24 w-96 h-96 rounded-full bg-indigo-500/20 blur-[110px]"
          />
          <motion.div
            animate={{
              x: [0, 25, -25, 0],
              y: [0, -24, 16, 0],
              scale: [1, 1.08, 0.96, 1],
            }}
            transition={{ duration: 15, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute bottom-8 left-1/4 w-80 h-80 rounded-full bg-emerald-500/16 blur-[100px]"
          />
        </>
      )}
    </div>
  );
}
