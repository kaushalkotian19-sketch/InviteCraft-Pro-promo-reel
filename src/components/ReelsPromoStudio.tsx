import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Play, Repeat, RotateCcw, ShieldCheck, SlidersHorizontal } from 'lucide-react';
import { PromoChoreographyStage } from './PromoChoreographyStage';

const ALL_SCENE_IMAGES = [
  '/scenes/ganesha-courtyard.jpg',
  '/scenes/lotus-mandap.jpg',
  '/scenes/rajwada-1.jpg',
  '/scenes/rajwada-2.jpg',
  '/scenes/rajwada-3.jpg',
  '/scenes/rajwada-4.jpg',
  '/scenes/south-bride.jpg',
  '/scenes/south-groom.jpg',
  '/scenes/utsav-1.jpg',
  '/scenes/utsav-2.jpg',
  '/scenes/utsav-3.jpg',
  '/scenes/utsav-4.jpg',
  '/scenes/vrindavan-1.jpg',
  '/scenes/vrindavan-2.jpg',
  '/scenes/vrindavan-3.jpg',
  '/scenes/vrindavan-4.jpg',
] as const;

const PROMO_DURATION_SEC = 19.0;
const FINAL_HOLD_SEC = 2.0;

type StudioPhase = 'idle' | 'countdown' | 'playing' | 'holding' | 'finished' | 'looping';

export const ReelsPromoStudio: React.FC = () => {
  const [loadedScenesCount, setLoadedScenesCount] = useState(0);
  const [showSafeZone, setShowSafeZone] = useState(false);
  const [phase, setPhase] = useState<StudioPhase>('idle');
  const [countdownVal, setCountdownVal] = useState<number | null>(null);
  const [elapsedSec, setElapsedSec] = useState<number>(0);

  const rafRef = useRef<number>(0);
  const startTimeRef = useRef<number>(0);
  const holdTimerRef = useRef<number>(0);
  const countdownTimerRef = useRef<number>(0);

  const allScenesReady = loadedScenesCount >= ALL_SCENE_IMAGES.length;

  // Preload EVERY /scenes/*.jpg image upfront before turning status dot emerald
  useEffect(() => {
    let cancelled = false;
    const seen = new Set<string>();

    const markDone = (src: string) => {
      if (cancelled || seen.has(src)) return;
      seen.add(src);
      setLoadedScenesCount(seen.size);
    };

    ALL_SCENE_IMAGES.forEach((src) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => markDone(src);
      img.onerror = () => markDone(src);
      img.src = src;
      if (img.complete) {
        markDone(src);
      }
    });

    return () => {
      cancelled = true;
    };
  }, []);

  const clearTimers = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    window.clearTimeout(holdTimerRef.current);
    window.clearInterval(countdownTimerRef.current);
  }, []);

  useEffect(() => {
    return () => clearTimers();
  }, [clearTimers]);

  // Master 60fps requestAnimationFrame timeline driver for 'playing' and 'looping'
  useEffect(() => {
    if (phase !== 'playing' && phase !== 'looping') return;

    startTimeRef.current = performance.now() - elapsedSec * 1000;

    const tick = (now: number) => {
      const rawSec = (now - startTimeRef.current) / 1000;

      if (phase === 'looping') {
        const looped = rawSec % PROMO_DURATION_SEC;
        setElapsedSec(looped);
        rafRef.current = requestAnimationFrame(tick);
        return;
      }

      if (rawSec >= PROMO_DURATION_SEC) {
        setElapsedSec(PROMO_DURATION_SEC);
        setPhase('holding');
        holdTimerRef.current = window.setTimeout(() => {
          setPhase('finished');
        }, FINAL_HOLD_SEC * 1000);
        return;
      }

      setElapsedSec(rawSec);
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [phase]);

  // Start Promo (3s Countdown) -> auto-hides Safe Zone & all controls, runs 3-2-1, plays 19s, holds 2s
  const handleStartPromo = useCallback(() => {
    clearTimers();
    setShowSafeZone(false);
    setElapsedSec(0);
    setPhase('countdown');
    setCountdownVal(3);

    let remaining = 3;
    countdownTimerRef.current = window.setInterval(() => {
      remaining -= 1;
      if (remaining > 0) {
        setCountdownVal(remaining);
      } else {
        window.clearInterval(countdownTimerRef.current);
        setCountdownVal(null);
        setElapsedSec(0);
        setPhase('playing');
      }
    }, 1000);
  }, [clearTimers]);

  // Toggle Loop Preview for checking transitions
  const handleToggleLoop = useCallback(() => {
    clearTimers();
    setCountdownVal(null);
    if (phase === 'looping') {
      setPhase('idle');
      setElapsedSec(0);
    } else {
      setElapsedSec(0);
      setPhase('looping');
    }
  }, [clearTimers, phase]);

  // Replay directly (or return to controls)
  const handleReplay = useCallback(() => {
    handleStartPromo();
  }, [handleStartPromo]);

  const handleReturnToControls = useCallback(() => {
    clearTimers();
    setCountdownVal(null);
    setElapsedSec(0);
    setPhase('idle');
  }, [clearTimers]);

  const handleScrub = useCallback((nextSec: number) => {
    startTimeRef.current = performance.now() - nextSec * 1000;
    setElapsedSec(nextSec);
  }, []);

  const controlsHidden =
    phase === 'countdown' ||
    phase === 'playing' ||
    phase === 'holding' ||
    phase === 'finished';

  return (
    <main
      className="relative min-h-dvh w-full flex flex-col items-center justify-center overflow-hidden bg-[#0b0706] text-[#FAF4E8]"
      style={{
        backgroundImage:
          'radial-gradient(ellipse 65% 55% at 50% 44%, rgba(212, 175, 55, 0.08), transparent 72%)',
      }}
    >
      {/* Centered 9:16 Vertical Stage */}
      <div
        className={`relative flex items-center justify-center w-full transition-all duration-300 ${
          controlsHidden
            ? 'h-dvh p-0 sm:p-3'
            : 'h-[calc(100dvh-96px)] sm:h-[calc(100dvh-104px)] pt-2 pb-1 px-2'
        }`}
      >
        <div
          className={`relative aspect-[9/16] h-full max-w-full overflow-hidden shadow-[0_24px_80px_rgba(0,0,0,0.85)] ${
            controlsHidden
              ? 'rounded-none sm:rounded-[26px] ring-0 sm:ring-1 sm:ring-[#F5D376]/25'
              : 'rounded-[22px] sm:rounded-[26px] ring-1 ring-[#F5D376]/30'
          }`}
        >
          <PromoChoreographyStage
            elapsedSec={elapsedSec}
            isIdle={phase === 'idle'}
            countdownVal={countdownVal}
            showSafeZone={showSafeZone && !controlsHidden}
          />
        </div>
      </div>

      {/* Minimal Floating Control Bar OUTSIDE the 9:16 Frame (Hidden during countdown/playback/hold) */}
      {!controlsHidden && (
        <div className="w-full max-w-[680px] px-3 pb-3 pt-1 z-50 shrink-0">
          {/* Optional Loop Scrubber Bar when Loop Preview is active */}
          {phase === 'looping' && (
            <div className="mb-1.5 px-3 py-1.5 rounded-xl bg-[#1A0E0C]/90 border border-[#F5D376]/25 backdrop-blur-md flex items-center gap-3">
              <span className="font-mono text-[11px] tabular-nums text-[#F8DF95] whitespace-nowrap shrink-0">
                {elapsedSec.toFixed(1)}s / {PROMO_DURATION_SEC.toFixed(1)}s
              </span>
              <input
                type="range"
                min={0}
                max={PROMO_DURATION_SEC}
                step={0.05}
                value={elapsedSec}
                onChange={(e) => handleScrub(parseFloat(e.target.value))}
                aria-label="Scrub 19-second promo timeline"
                className="w-full accent-[#E5BD59] h-1.5 cursor-pointer"
              />
            </div>
          )}

          <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-[#160B0A]/92 border border-[#F5D376]/28 backdrop-blur-xl shadow-[0_14px_40px_rgba(0,0,0,0.65)]">
            {/* 1) Ready to Record Status Indicator (Amber while preloading -> Emerald when all 16 scenes ready) */}
            <div
              className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-black/35 border border-white/10 shrink-0"
              aria-live="polite"
            >
              <span
                className={`w-2.5 h-2.5 rounded-full shrink-0 transition-colors ${
                  allScenesReady
                    ? 'bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.8)]'
                    : 'bg-amber-400 animate-pulse shadow-[0_0_10px_rgba(251,191,36,0.8)]'
                }`}
              />
              <span className="text-xs font-medium whitespace-nowrap text-[#F5EAD8] tabular-nums">
                {allScenesReady
                  ? 'Ready to Record'
                  : `Loading scenes... (${loadedScenesCount}/${ALL_SCENE_IMAGES.length})`}
              </span>
            </div>

            {/* 2) Safe Zone Toggle Switch */}
            <button
              type="button"
              role="switch"
              aria-checked={showSafeZone}
              onClick={() => setShowSafeZone((v) => !v)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[36px] ${
                showSafeZone
                  ? 'bg-red-950/70 border-red-400/60 text-red-100'
                  : 'bg-white/5 border-white/12 text-[#E5D7C3] hover:bg-white/10'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>Safe Zone</span>
              <span
                className={`inline-flex items-center w-7 h-4 rounded-full p-0.5 transition-colors ${
                  showSafeZone ? 'bg-red-500' : 'bg-white/20'
                }`}
              >
                <span
                  className={`w-3 h-3 rounded-full bg-white transition-transform ${
                    showSafeZone ? 'translate-x-3' : 'translate-x-0'
                  }`}
                />
              </span>
            </button>

            {/* 4) Loop Preview Button */}
            <button
              type="button"
              onClick={handleToggleLoop}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[36px] ${
                phase === 'looping'
                  ? 'bg-[#4A121C] border-[#F5D376]/70 text-[#FFF2BF]'
                  : 'bg-white/5 border-white/12 text-[#E5D7C3] hover:bg-white/10'
              }`}
            >
              <Repeat className="w-3.5 h-3.5 shrink-0" />
              <span>{phase === 'looping' ? 'Stop Loop' : 'Loop Preview'}</span>
            </button>

            {/* 3) Start Promo (3s Countdown) Primary Button */}
            <button
              type="button"
              onClick={handleStartPromo}
              disabled={!allScenesReady}
              className={`flex items-center justify-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap shrink-0 min-h-[36px] ${
                allScenesReady
                  ? 'bg-gradient-to-r from-[#D4AF37] via-[#F5D376] to-[#C89B2B] text-[#28060A] shadow-[0_6px_22px_rgba(212,175,55,0.38)] hover:brightness-105 active:scale-[0.98] cursor-pointer'
                  : 'bg-white/10 text-white/40 cursor-not-allowed'
              }`}
            >
              <Play className="w-3.5 h-3.5 fill-current shrink-0" />
              <span>Start Promo (3s Countdown)</span>
            </button>
          </div>
        </div>
      )}

      {/* Tiny Corner "Replay" Button Revealed Only After 19s Promo + 2s Hold */}
      {phase === 'finished' && (
        <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2">
          <button
            type="button"
            onClick={handleReturnToControls}
            aria-label="Show studio controls"
            title="Show studio controls"
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-black/70 hover:bg-black/90 border border-white/20 text-[#E5D7C3] text-[11px] font-medium backdrop-blur-md transition-colors cursor-pointer"
          >
            <SlidersHorizontal className="w-3 h-3" />
            <span>Controls</span>
          </button>
          <button
            type="button"
            onClick={handleReplay}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/75 hover:bg-black/95 border border-[#F5D376]/60 text-[#F8DF95] text-[11px] font-semibold backdrop-blur-md shadow-lg transition-all cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Replay</span>
          </button>
        </div>
      )}
    </main>
  );
};
