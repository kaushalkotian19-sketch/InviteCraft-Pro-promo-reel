import React, { useEffect, useRef } from 'react';

interface GoldParticle {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  phase: number;
  swayAmp: number;
  swayFreq: number;
  alpha: number;
  hue: 'bright' | 'warm' | 'amber';
}

interface GoldDustCanvasProps {
  /** Multiplier for particle brightness & glow (default 1) */
  intensity?: number;
  /** Pause motion cleanly when reduced-motion is preferred */
  active?: boolean;
  className?: string;
}

const PARTICLE_COUNT = 54;

export const GoldDustCanvas: React.FC<GoldDustCanvasProps> = ({
  intensity = 1,
  active = true,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const intensityRef = useRef(intensity);
  intensityRef.current = intensity;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

    let width = 360;
    let height = 640;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        width = rect.width;
        height = rect.height;
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
      }
    };

    resize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(canvas);

    const particles: GoldParticle[] = Array.from({ length: PARTICLE_COUNT }, (_, idx) => {
      const hueRoll = idx % 3;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        r: 1.1 + Math.random() * 2.5,
        vy: 14 + Math.random() * 26,
        vx: (Math.random() - 0.5) * 6,
        phase: Math.random() * Math.PI * 2,
        swayAmp: 8 + Math.random() * 16,
        swayFreq: 0.45 + Math.random() * 0.7,
        alpha: 0.25 + Math.random() * 0.65,
        hue: hueRoll === 0 ? 'bright' : hueRoll === 1 ? 'warm' : 'amber',
      };
    });

    let rafId = 0;
    let lastTs = performance.now();

    const drawFrame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const t = now / 1000;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const mult = Math.max(0.2, Math.min(1.6, intensityRef.current));

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (active && !prefersReducedMotion) {
          p.y -= p.vy * dt;
          p.x += p.vx * dt;
          if (p.y < -16) {
            p.y = height + 16;
            p.x = Math.random() * width;
          }
          if (p.x < -20) p.x = width + 20;
          if (p.x > width + 20) p.x = -20;
        }

        const swayX = p.x + Math.sin(t * p.swayFreq + p.phase) * p.swayAmp;
        const twinkle = 0.58 + 0.42 * Math.sin(t * 2.2 + p.phase * 1.7);
        const alpha = Math.min(1, p.alpha * twinkle * mult);

        const coreColor =
          p.hue === 'bright'
            ? `rgba(255, 245, 204, ${alpha})`
            : p.hue === 'warm'
              ? `rgba(245, 211, 118, ${alpha})`
              : `rgba(212, 175, 55, ${alpha * 0.9})`;

        const haloRadius = p.r * 3.6;
        const grad = ctx.createRadialGradient(swayX, p.y, 0, swayX, p.y, haloRadius);
        grad.addColorStop(0, coreColor);
        grad.addColorStop(0.35, `rgba(243, 208, 107, ${alpha * 0.42})`);
        grad.addColorStop(1, 'rgba(243, 208, 107, 0)');

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(swayX, p.y, haloRadius, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = coreColor;
        ctx.beginPath();
        ctx.arc(swayX, p.y, p.r * 0.65, 0, Math.PI * 2);
        ctx.fill();
      }

      if (active && !prefersReducedMotion) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    rafId = requestAnimationFrame(drawFrame);

    return () => {
      cancelAnimationFrame(rafId);
      ro?.disconnect();
    };
  }, [active]);

  return (
    <canvas
      ref={canvasRef}
      className={`pointer-events-none absolute inset-0 w-full h-full ${className}`}
      aria-hidden="true"
    />
  );
};
