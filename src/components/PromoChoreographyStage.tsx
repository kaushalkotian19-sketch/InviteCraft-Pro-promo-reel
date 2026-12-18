import React from 'react';
import { FileText, Sparkles, Check, Globe, Music, Eye } from 'lucide-react';
import { GoldDustCanvas } from './GoldDustCanvas';
import { SafeZoneOverlay } from './SafeZoneOverlay';

export interface PromoChoreographyStageProps {
  /** Current timeline position in seconds (0.00 to 19.00) */
  elapsedSec: number;
  /** True before the user starts playing or looping */
  isIdle: boolean;
  /** Countdown value (3, 2, 1) when running 3s pre-roll */
  countdownVal: number | null;
  /** Show Instagram Reels unsafe-area overlay */
  showSafeZone: boolean;
}

/** Clamp helper */
const clamp = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, v));

/** Evaluate progress within [start, end] seconds */
const seg = (t: number, start: number, end: number) =>
  end <= start ? (t >= start ? 1 : 0) : clamp((t - start) / (end - start), 0, 1);

/**
 * Exact cubic-bezier(0.22, 1, 0.36, 1) spring/deceleration curve evaluator
 */
function cubicBezierEase(x: number): number {
  const t = clamp(x, 0, 1);
  // Newton-Raphson for x(u) with P1=(0.22, 1), P2=(0.36, 1)
  const p1x = 0.22;
  const p2x = 0.36;
  const p1y = 1.0;
  const p2y = 1.0;

  let u = t;
  for (let i = 0; i < 6; i++) {
    const inv = 1 - u;
    const xu = 3 * inv * inv * u * p1x + 3 * inv * u * u * p2x + u * u * u;
    const dx =
      3 * inv * inv * p1x +
      6 * inv * u * (p2x - p1x) +
      3 * u * u * (1 - p2x);
    if (Math.abs(dx) < 1e-5) break;
    u = clamp(u - (xu - t) / dx, 0, 1);
  }
  const inv = 1 - u;
  return 3 * inv * inv * u * p1y + 3 * inv * u * u * p2y + u * u * u;
}

const ease = (x: number) => cubicBezierEase(x);

/** Sacred Ganesha SVG emblem matching SplitCurtainPreloader */
const GaneshaSealEmblem: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
    <defs>
      <radialGradient id="promo-seal-gold" cx="35%" cy="30%" r="72%">
        <stop offset="0%" stopColor="#FFF2BF" />
        <stop offset="45%" stopColor="#E5BD59" />
        <stop offset="82%" stopColor="#B88728" />
        <stop offset="100%" stopColor="#7C5410" />
      </radialGradient>
      <radialGradient id="promo-seal-inner" cx="50%" cy="40%" r="65%">
        <stop offset="0%" stopColor="#6D1221" />
        <stop offset="75%" stopColor="#420812" />
        <stop offset="100%" stopColor="#2A040A" />
      </radialGradient>
    </defs>
    <g fill="url(#promo-seal-gold)">
      {Array.from({ length: 16 }).map((_, idx) => (
        <ellipse
          key={idx}
          cx="60"
          cy="11"
          rx="4.6"
          ry="8.5"
          transform={`rotate(${idx * 22.5} 60 60)`}
          opacity={idx % 2 === 0 ? 0.96 : 0.78}
        />
      ))}
    </g>
    <circle cx="60" cy="60" r="46" fill="url(#promo-seal-gold)" />
    <circle cx="60" cy="60" r="41" fill="url(#promo-seal-inner)" stroke="#FFF0B8" strokeWidth="1.2" />
    <circle
      cx="60"
      cy="60"
      r="36"
      fill="none"
      stroke="#E5BD59"
      strokeWidth="0.9"
      strokeDasharray="2.5 3.5"
      opacity="0.85"
    />
    <g fill="none" stroke="#FCE59B" strokeLinecap="round" strokeLinejoin="round">
      <path d="M53 42 Q60 32 67 42" strokeWidth="2.1" fill="#E5BD59" fillOpacity="0.28" />
      <circle cx="60" cy="34.5" r="2" fill="#FFF2BF" stroke="none" />
      <line x1="57" y1="45" x2="63" y2="45" strokeWidth="1.3" />
      <line x1="57.5" y1="47.5" x2="62.5" y2="47.5" strokeWidth="1.1" />
      <path d="M49 48 C41 47 40 59 47 61" strokeWidth="1.8" />
      <path d="M71 48 C79 47 80 59 73 61" strokeWidth="1.8" />
      <path d="M51 47 C51 42 69 42 69 47 C69 55 64 58 61 62 C59 65 59 71 65 73 C69 74 71 71 69 68" strokeWidth="2.4" />
      <path d="M47 72 C51 66 56 66 58 72" strokeWidth="1.8" />
      <path d="M44 79 Q60 85 76 79" strokeWidth="1.8" />
      <path d="M49 82 Q60 88 71 82" strokeWidth="1.2" opacity="0.85" />
    </g>
  </svg>
);

const CURTAIN_BROCADE_STYLE: React.CSSProperties = {
  backgroundImage: `
    repeating-linear-gradient(
      90deg,
      rgba(0, 0, 0, 0.34) 0px,
      rgba(148, 28, 46, 0.16) 24px,
      rgba(245, 208, 118, 0.08) 44px,
      rgba(0, 0, 0, 0.32) 72px,
      rgba(120, 18, 34, 0.14) 98px
    ),
    radial-gradient(ellipse 85% 65% at 50% 35%, #6A1020 0%, #440812 58%, #220308 100%)
  `,
};

const GRID_CARDS = [
  {
    id: 'rajwada',
    title: 'Rajwada Palace & Shehnai',
    sub: 'Royal Heritage',
    img: '/scenes/rajwada-1.jpg',
    couple: 'Ananya & Vikramaditya',
    featured: true,
  },
  {
    id: 'temple',
    title: 'Temple Muhurat & Ganesha',
    sub: 'South Indian Temple',
    img: '/scenes/ganesha-courtyard.jpg',
    couple: 'Vaidehi & Raghav',
    featured: false,
  },
  {
    id: 'vrindavan',
    title: 'Vrindavan Lotus & Flute',
    sub: 'Sacred Floral',
    img: '/scenes/vrindavan-1.jpg',
    couple: 'Meera & Madhava',
    featured: false,
  },
  {
    id: 'utsav',
    title: 'Sangeet & Haldi Utsav',
    sub: 'Festive Haldi',
    img: '/scenes/utsav-1.jpg',
    couple: 'Kavya & Aarav',
    featured: false,
  },
] as const;

export const PromoChoreographyStage: React.FC<PromoChoreographyStageProps> = ({
  elapsedSec,
  isIdle,
  countdownVal,
  showSafeZone,
}) => {
  const t = clamp(elapsedSec, 0, 19);

  // Determine which act is active
  const act1 = !isIdle && countdownVal === null && t < 2.2;
  const act2 = !isIdle && countdownVal === null && t >= 2.2 && t < 5.8;
  const act3 = !isIdle && countdownVal === null && t >= 5.8 && t < 9.5;
  const act4 = !isIdle && countdownVal === null && t >= 9.5 && t < 13.5;
  const act5 = !isIdle && countdownVal === null && t >= 13.5 && t < 16.5;
  const act6 = !isIdle && countdownVal === null && t >= 16.5;

  // Dynamic particle intensity
  const particleIntensity = countdownVal !== null
    ? 0.8
    : act1
      ? 0.3 + ease(seg(t, 0.55, 1.1)) * 0.9
      : act4
        ? 1.25
        : act6
          ? 0.72
          : 0.95;

  // Act 1 curves
  const bladeProgress = ease(seg(t, 0.42, 1.14)); // Diagonal gold blade wipe within ~0.8s
  const act1KbScale = 1.0 + 0.08 * seg(t, 0.42, 2.2);
  const act1Snap = seg(t, 0.92, 1.16);
  const snapPop = act1Snap > 0 ? 1 + (1 - ease(act1Snap)) * 0.14 : 1;

  // Act 2 curves
  const act2PhoneIn = ease(seg(t, 2.2, 2.65));
  const flipPhase = ease(seg(t, 3.5, 4.0)); // 0 -> 1 flips card 0 -> 180deg
  const isFlippedToSouth = flipPhase >= 0.5;
  const phoneToGrid = ease(seg(t, 4.65, 5.15)); // 0 -> 1 transitions from phone to 2x2 grid
  const act2KbScale = 1.0 + 0.08 * seg(t, 2.2, 5.8);

  // Act 3 curves
  const inGridTapPhase = t < 6.48;
  const tapProgress = ease(seg(t, 5.82, 6.18)); // Cursor moves to "Personalise" button
  const tapImpact = seg(t, 6.12, 6.48);
  const customizerZoom = ease(seg(t, 6.42, 6.82));
  const coupleFull = 'Ananya & Vikramaditya';
  const dateFull = '18 JAN 2027';
  const coupleChars = Math.floor(seg(t, 6.62, 7.78) * coupleFull.length);
  const dateChars = Math.floor(seg(t, 7.82, 8.48) * dateFull.length);
  const typingCouple = t >= 6.55 && t < 7.82;
  const typingDate = t >= 7.82;
  const cursorBlink = Math.floor((t - 6.5) * 3.2) % 2 === 0;

  const pill1Prog = ease(seg(t, 7.35, 7.68));
  const pill2Prog = ease(seg(t, 7.95, 8.28));
  const pill3Prog = ease(seg(t, 8.55, 8.88));

  // Act 4 curves (Split-Curtain Reveal)
  const curtainPart = ease(seg(t, 10.0, 11.12)); // 0 = closed, 1 = parted
  const act4KbScale = 1.0 + 0.08 * seg(t, 9.5, 13.5);
  const act4TextReveal = ease(seg(t, 10.35, 11.2));
  const rajwadaSceneCrossfade = ease(seg(t, 11.35, 12.15));

  // Act 5 curves (Price Drop Flip)
  const priceFlip = ease(seg(t, 13.5, 14.12)); // 0 -> 1 rotates in from 90deg to 0deg
  const priceSheen = seg(t, 14.15, 15.25); // diagonal sheen sweep
  const savePillPop = ease(seg(t, 14.35, 14.75));
  const act5KbScale = 1.0 + 0.08 * seg(t, 13.5, 16.5);

  // Act 6 curves (Final CTA — completely steady from 16.95s to 19.0s+)
  const ctaFade = ease(seg(t, 16.5, 16.92));

  return (
    <div
      className="relative w-full h-full overflow-hidden select-none bg-[#160306]"
      style={{ containerType: 'size' }}
    >
      {/* =====================================================================
          FULL-BLEED 100% EDGE-TO-EDGE BACKGROUND SCENES & AMBIENT ATMOSPHERE
          ===================================================================== */}

      {/* IDLE BACKDROP */}
      {isIdle && countdownVal === null && (
        <div className="absolute inset-0">
          <img
            src="/scenes/rajwada-1.jpg"
            alt="Rajwada Palace & Shehnai preview"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover scale-[1.04]"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 85% 75% at 50% 42%, rgba(28, 5, 9, 0.35) 0%, rgba(16, 3, 6, 0.85) 100%)',
            }}
          />
        </div>
      )}

      {/* COUNTDOWN BACKDROP */}
      {countdownVal !== null && (
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 85% 75% at 50% 42%, #4A0D18 0%, #24050A 60%, #100204 100%)',
          }}
        />
      )}

      {/* ACT 1 BACKDROP: Dull PDF -> Diagonal Gold Blade Wipe -> Rajwada Palace */}
      {act1 && (
        <div className="absolute inset-0">
          {/* Base dull flat grey layer */}
          <div
            className="absolute inset-0"
            style={{
              background: 'linear-gradient(180deg, #2D2D30 0%, #232326 60%, #19191B 100%)',
            }}
          />

          {/* Revealed Rajwada Palace & Shehnai clipped diagonally by gold blade */}
          <div
            className="absolute inset-0 overflow-hidden"
            style={{
              clipPath: `polygon(0% 0%, ${clamp(bladeProgress * 220, 0, 220)}% 0%, 0% ${clamp(
                bladeProgress * 220,
                0,
                220
              )}%)`,
            }}
          >
            <img
              src="/scenes/rajwada-1.jpg"
              alt="Rajwada Palace & Shehnai"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover"
              style={{
                transform: `scale(${act1KbScale.toFixed(4)}) translate3d(0, ${(-1.5 * seg(t, 0.42, 2.2)).toFixed(2)}%, 0)`,
              }}
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse 88% 72% at 50% 42%, rgba(26,5,8,0.28) 0%, rgba(16,3,5,0.8) 100%)',
              }}
            />
          </div>

          {/* Glowing Diagonal Gold Curtain Blade */}
          {bladeProgress > 0.01 && bladeProgress < 0.99 && (
            <div
              className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
              aria-hidden="true"
            >
              <div
                className="absolute -left-[40%] -top-[20%] w-[180%] h-[28px]"
                style={{
                  transform: `translate3d(${(bladeProgress * 125 - 35).toFixed(2)}%, ${(
                    bladeProgress * 125 -
                    20
                  ).toFixed(2)}%, 0) rotate(-31deg)`,
                  background:
                    'linear-gradient(180deg, rgba(245,211,118,0) 0%, rgba(245,211,118,0.75) 35%, #FFF8D6 50%, rgba(212,175,55,0.85) 65%, rgba(109,18,33,0) 100%)',
                  boxShadow: '0 0 38px 12px rgba(245, 211, 118, 0.65)',
                }}
              />
            </div>
          )}
        </div>
      )}

      {/* ACT 2 BACKDROP: Deep Burgundy + Subtle Crossfading Heritage Scene Glow */}
      {act2 && (
        <div className="absolute inset-0 bg-[#1B0408]">
          <img
            src={isFlippedToSouth ? '/scenes/ganesha-courtyard.jpg' : '/scenes/rajwada-1.jpg'}
            alt="Luxury wedding backdrop"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-35 blur-[2px]"
            style={{ transform: `scale(${act2KbScale.toFixed(4)})` }}
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 85% 65% at 50% 42%, rgba(92, 16, 28, 0.55) 0%, rgba(22, 4, 8, 0.94) 100%)',
            }}
          />
        </div>
      )}

      {/* ACT 3 BACKDROP: Ambient Rajwada Courtyard behind Customizer */}
      {act3 && (
        <div className="absolute inset-0 bg-[#1B0408]">
          <img
            src="/scenes/rajwada-2.jpg"
            alt="Rajwada customizer backdrop"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-40 blur-[2px]"
            style={{ transform: `scale(${(1 + 0.06 * seg(t, 5.8, 9.5)).toFixed(4)})` }}
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 85% 70% at 50% 42%, rgba(74, 12, 22, 0.62) 0%, rgba(20, 3, 7, 0.92) 100%)',
            }}
          />
        </div>
      )}

      {/* ACT 4 BACKDROP: Full-Bleed Rajwada Palace Scenes + Split-Curtain Reveal */}
      {act4 && (
        <div className="absolute inset-0 bg-[#180306]">
          <img
            src="/scenes/rajwada-1.jpg"
            alt="Rajwada Palace archway"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
            style={{
              opacity: 1 - rajwadaSceneCrossfade,
              transform: `scale(${act4KbScale.toFixed(4)})`,
            }}
          />
          <img
            src="/scenes/rajwada-4.jpg"
            alt="Rambagh Heritage Courtyard candlelit mandap"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
            style={{
              opacity: rajwadaSceneCrossfade,
              transform: `scale(${(act4KbScale + 0.02).toFixed(4)})`,
            }}
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 88% 72% at 50% 40%, rgba(20,4,7,0.34) 0%, rgba(15,3,5,0.82) 100%)',
            }}
          />

          {/* Edge-to-Edge Gold Hairline Inner Frame */}
          <div
            className="pointer-events-none absolute inset-[2.5%] rounded-[18px] border border-[#F5D376]/45"
            aria-hidden="true"
          />

          {/* FULL-BLEED SPLIT-CURTAIN REVEAL DRAPES */}
          {curtainPart < 0.99 && (
            <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden" aria-hidden="true">
              {/* Left Crimson Brocade Curtain */}
              <div
                style={{
                  ...CURTAIN_BROCADE_STYLE,
                  transform: `translate3d(${(-curtainPart * 104).toFixed(2)}%, 0, 0)`,
                }}
                className="absolute inset-y-0 left-0 w-1/2 shadow-[10px_0_32px_rgba(0,0,0,0.7)]"
              >
                <div className="absolute inset-y-0 right-0 w-[8px] bg-gradient-to-l from-[#D4AF37] via-[#F7DF94] to-[#9E731E]" />
                <div className="absolute inset-y-0 right-[12px] w-[1.5px] bg-[#F5D376]/55" />
              </div>

              {/* Right Crimson Brocade Curtain */}
              <div
                style={{
                  ...CURTAIN_BROCADE_STYLE,
                  transform: `translate3d(${(curtainPart * 104).toFixed(2)}%, 0, 0)`,
                }}
                className="absolute inset-y-0 right-0 w-1/2 shadow-[-10px_0_32px_rgba(0,0,0,0.7)]"
              >
                <div className="absolute inset-y-0 left-0 w-[8px] bg-gradient-to-r from-[#D4AF37] via-[#F7DF94] to-[#9E731E]" />
                <div className="absolute inset-y-0 left-[12px] w-[1.5px] bg-[#F5D376]/55" />
              </div>
            </div>
          )}
        </div>
      )}

      {/* ACT 5 BACKDROP: Lotus Mandap softly darkened for Pricing Drop */}
      {act5 && (
        <div className="absolute inset-0 bg-[#1B0408]">
          <img
            src="/scenes/lotus-mandap.jpg"
            alt="Lotus mandap wedding backdrop"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-42"
            style={{ transform: `scale(${act5KbScale.toFixed(4)})` }}
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 84% 70% at 50% 42%, rgba(78, 12, 24, 0.58) 0%, rgba(18, 3, 6, 0.94) 100%)',
            }}
          />
        </div>
      )}

      {/* ACT 6 BACKDROP: Minimal Deep Burgundy Luxury End Card */}
      {act6 && (
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 85% 65% at 50% 38%, #58101C 0%, #2C060D 55%, #120205 100%)',
          }}
        />
      )}

      {/* Ambient Edge Vignette */}
      <div
        className="pointer-events-none absolute inset-0 z-10"
        style={{
          background:
            'radial-gradient(ellipse 92% 84% at 50% 46%, transparent 45%, rgba(10, 2, 4, 0.62) 100%)',
        }}
        aria-hidden="true"
      />

      {/* Continuous 60fps Gold-Dust Canvas Particles */}
      <GoldDustCanvas intensity={particleIntensity} className="z-20" />

      {/* =====================================================================
          STRICT CENTRAL SAFE AREA CONTAINER
          top >= 15%, bottom >= 36%, left >= 7%, right >= 12%
          ALL text overlays, badges, phone frames, pricing cards & CTAs live here!
          ===================================================================== */}
      <div
        className="absolute z-40 flex flex-col items-center justify-center"
        style={{
          top: '15%',
          bottom: '36%',
          left: '7%',
          right: '12%',
        }}
      >
        {/* IDLE STATE INSIDE SAFE ZONE */}
        {isIdle && countdownVal === null && (
          <div className="w-full h-full flex flex-col items-center justify-center text-center px-[3cqw] gap-[3.5cqw]">
            <span className="px-[3.2cqw] py-[1cqw] rounded-full border border-[#E5BD59]/55 bg-[#2A050B]/80 text-[#F8DF95] text-[2.7cqw] font-medium tracking-[0.18em] uppercase">
              9:16 Reels Promo Preview
            </span>
            <h2
              className="font-serif font-semibold text-[#FFF8E8] leading-[1.08] tracking-tight"
              style={{ fontSize: '9.5cqw', textWrap: 'balance' }}
            >
              InviteCraft Pro
            </h2>
            <p className="text-[#EAD8BC] text-[3.4cqw] leading-relaxed max-w-[92%]">
              19-second high-converting vertical showcase built with real scenes &amp; luxury typography.
            </p>
            <div className="mt-[1cqw] px-[4.5cqw] py-[2cqw] rounded-full bg-gradient-to-r from-[#D4AF37] via-[#F5D376] to-[#C89B2B] text-[#28060A] font-semibold text-[3.2cqw] shadow-[0_10px_28px_rgba(212,175,55,0.35)]">
              Ready Below to Record
            </div>
          </div>
        )}

        {/* 3-2-1 PULSE COUNTDOWN */}
        {countdownVal !== null && (
          <div className="flex flex-col items-center justify-center text-center gap-[3cqw]">
            <div className="relative flex items-center justify-center w-[28cqw] h-[28cqw]">
              <span className="tap-pulse-ring absolute inset-0 rounded-full border-2 border-[#F5D376]/70" />
              <div className="w-full h-full rounded-full border border-[#F5D376]/60 bg-[#3B0812]/80 backdrop-blur-md flex items-center justify-center shadow-[0_0_40px_rgba(245,211,118,0.28)]">
                <span
                  key={countdownVal}
                  className="font-serif font-bold text-[#FFF2BF] tabular-nums"
                  style={{ fontSize: '15cqw', lineHeight: 1 }}
                >
                  {countdownVal}
                </span>
              </div>
            </div>
            <span className="text-[#F8DF95] text-[3cqw] font-medium tracking-[0.22em] uppercase">
              Recording Starts
            </span>
          </div>
        )}

        {/* ACT 1 [0.0s–2.2s]: MID-ACTION CONTRAST HOOK */}
        {act1 && (
          <div className="w-full h-full flex flex-col items-center justify-center text-center relative">
            {/* Dull Grey Old PDF Card (visible while before blade passes center) */}
            {bladeProgress < 0.72 && (
              <div
                className="flex flex-col items-center justify-center gap-[2.8cqw]"
                style={{
                  opacity: 1 - ease(seg(t, 0.55, 0.88)),
                  transform: `scale(${(1 - 0.06 * ease(seg(t, 0.55, 0.88))).toFixed(3)})`,
                }}
              >
                <div className="w-[54cqw] rounded-[3cqw] bg-[#3A3A3E] border border-[#52525B] px-[4cqw] py-[5cqw] flex flex-col items-center gap-[2.5cqw] shadow-lg">
                  <div className="w-[11cqw] h-[11cqw] rounded-[2.2cqw] bg-[#52525B]/60 flex items-center justify-center">
                    <FileText className="w-[6cqw] h-[6cqw] text-[#A1A1AA]" />
                  </div>
                  <div className="space-y-[1cqw]">
                    <p className="text-[#D4D4D8] font-medium text-[3.3cqw] tracking-tight">
                      Old Wedding PDF (14 KB)
                    </p>
                    <p className="text-[#71717A] text-[2.5cqw]">
                      Static page · No music · Pinch to zoom
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Contrast Hook Headline */}
            <div className="mt-[4cqw] px-[2cqw]">
              {t < 0.92 ? (
                <h1
                  className="font-serif font-semibold text-[#E4E4E7] leading-[1.08]"
                  style={{ fontSize: '8.2cqw', textWrap: 'balance' }}
                >
                  Still sending boring PDFs?
                </h1>
              ) : (
                <div
                  className="px-[4.5cqw] py-[2.8cqw] rounded-[3.5cqw] bg-[#24050A]/70 backdrop-blur-md border border-[#F5D376]/45 shadow-[0_14px_40px_rgba(0,0,0,0.6)]"
                  style={{
                    transform: `scale(${snapPop.toFixed(3)})`,
                  }}
                >
                  <p className="text-[#F5D376] text-[2.6cqw] uppercase tracking-[0.22em] font-semibold mb-[1cqw]">
                    Rajwada Palace &amp; Shehnai
                  </p>
                  <h1
                    className="font-serif italic font-bold text-[#FFF8E8] leading-[1.04]"
                    style={{ fontSize: '9.4cqw', textWrap: 'balance' }}
                  >
                    Send <span className="text-[#F5D376] not-italic">THIS</span> instead.
                  </h1>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ACT 2 [2.2s–5.8s]: NORTH + SOUTH TEMPLATE FLEX */}
        {act2 && (
          <div className="w-full h-full flex flex-col items-center justify-between py-[1cqw]">
            {/* Clean Pill Tag Above Frame */}
            <div
              className="px-[3.6cqw] py-[1.2cqw] rounded-full border border-[#F5D376]/55 bg-[#2A050C]/85 backdrop-blur-md shadow-[0_6px_20px_rgba(0,0,0,0.45)] shrink-0"
              style={{
                opacity: act2PhoneIn,
                transform: `translate3d(0, ${((1 - act2PhoneIn) * 8).toFixed(2)}px, 0)`,
              }}
            >
              <span className="text-[#F8DF95] font-semibold text-[2.9cqw] tracking-[0.06em]">
                4 Luxury Styles • North &amp; South
              </span>
            </div>

            {/* Tilted 3D Phone Frame (2.2s–4.75s) -> Morphs to 2x2 Grid (4.75s–5.8s) */}
            <div className="relative flex-1 w-full flex items-center justify-center">
              {phoneToGrid < 0.85 && (
                <div
                  className="relative flex items-center justify-center"
                  style={{
                    width: '41cqw',
                    height: '72cqw',
                    perspective: '900px',
                    opacity: 1 - ease(seg(t, 4.65, 5.0)),
                    transform: `scale(${(0.88 + act2PhoneIn * 0.12 - phoneToGrid * 0.15).toFixed(3)})`,
                  }}
                >
                  {/* 3D Tilted Phone Chassis */}
                  <div
                    className="relative w-full h-full rounded-[6cqw] p-[1.8cqw] border-[1.5px] border-[#F5D376]/65 bg-gradient-to-b from-[#2A080E] to-[#120305] shadow-[0_22px_50px_rgba(0,0,0,0.75)]"
                    style={{
                      transformStyle: 'preserve-3d',
                      transform: `rotateY(${(-11 + flipPhase * 180).toFixed(2)}deg) rotateX(4deg)`,
                    }}
                  >
                    {/* Glossy Metallic Sheen Flash during Flip */}
                    {flipPhase > 0.05 && flipPhase < 0.95 && (
                      <div
                        className="pointer-events-none absolute inset-0 z-30 rounded-[5cqw]"
                        style={{
                          background:
                            'linear-gradient(115deg, transparent 25%, rgba(255,245,204,0.45) 50%, transparent 75%)',
                        }}
                      />
                    )}

                    {/* FRONT FACE: Rajwada Palace & Shehnai */}
                    <div
                      className="relative w-full h-full rounded-[4.5cqw] overflow-hidden"
                      style={{
                        backfaceVisibility: 'hidden',
                        opacity: isFlippedToSouth ? 0 : 1,
                      }}
                    >
                      <img
                        src="/scenes/rajwada-2.jpg"
                        alt="Rajwada Palace & Shehnai"
                        referrerPolicy="no-referrer"
                        className="absolute inset-0 w-full h-full object-cover"
                        style={{ transform: `scale(${(1.0 + 0.06 * seg(t, 2.2, 3.6)).toFixed(3)})` }}
                      />
                      <div
                        className="absolute inset-0"
                        style={{
                          background:
                            'linear-gradient(to bottom, rgba(16,3,5,0.45) 0%, transparent 45%, rgba(16,3,5,0.92) 100%)',
                        }}
                      />
                      <div className="relative z-10 h-full flex flex-col justify-between p-[3.2cqw] text-center">
                        <span className="self-center px-[2.4cqw] py-[0.7cqw] rounded-full bg-[#2A050B]/80 border border-[#F5D376]/55 text-[#F8DF95] text-[2.1cqw] tracking-[0.14em] uppercase">
                          Royal Heritage
                        </span>
                        <div className="space-y-[0.8cqw]">
                          <p className="text-[#F5D376] text-[2.2cqw] tracking-[0.15em] uppercase font-medium">
                            Rajwada Palace
                          </p>
                          <p className="font-serif italic text-[#FFF8E8] text-[4.8cqw] font-semibold leading-tight">
                            Ananya &amp; Vikramaditya
                          </p>
                          <p className="text-[#EAD8BC] text-[2.2cqw] font-mono">
                            18 JAN 2027 · JAIPUR
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* BACK FACE (Rotated 180deg): Temple Muhurat & Ganesha */}
                    <div
                      className="absolute inset-[1.8cqw] rounded-[4.5cqw] overflow-hidden"
                      style={{
                        backfaceVisibility: 'hidden',
                        transform: 'rotateY(180deg)',
                        opacity: isFlippedToSouth ? 1 : 0,
                      }}
                    >
                      <img
                        src="/scenes/south-bride.jpg"
                        alt="Temple Muhurat & Ganesha"
                        referrerPolicy="no-referrer"
                        className="absolute inset-0 w-full h-full object-cover"
                        style={{ transform: `scale(${(1.0 + 0.06 * seg(t, 3.6, 4.8)).toFixed(3)})` }}
                      />
                      <div
                        className="absolute inset-0"
                        style={{
                          background:
                            'linear-gradient(to bottom, rgba(16,3,5,0.45) 0%, transparent 45%, rgba(16,3,5,0.92) 100%)',
                        }}
                      />
                      <div className="relative z-10 h-full flex flex-col justify-between p-[3.2cqw] text-center">
                        <span className="self-center px-[2.4cqw] py-[0.7cqw] rounded-full bg-[#2A050B]/80 border border-[#F5D376]/55 text-[#F8DF95] text-[2.1cqw] tracking-[0.14em] uppercase">
                          South Indian Temple
                        </span>
                        <div className="space-y-[0.8cqw]">
                          <p className="text-[#F5D376] text-[2.2cqw] tracking-[0.15em] uppercase font-medium">
                            Temple Muhurat
                          </p>
                          <p className="font-serif italic text-[#FFF8E8] text-[4.8cqw] font-semibold leading-tight">
                            Vaidehi &amp; Raghav
                          </p>
                          <p className="text-[#EAD8BC] text-[2.2cqw] font-mono">
                            25 DEC 2026 · MANGALURU
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* 2x2 InviteCraft Pro Grid (4.75s–5.8s) */}
              {phoneToGrid > 0.15 && (
                <div
                  className="grid grid-cols-2 gap-[2.4cqw] w-full"
                  style={{
                    opacity: ease(seg(t, 4.78, 5.15)),
                    transform: `scale(${(0.92 + 0.08 * ease(seg(t, 4.78, 5.18))).toFixed(3)})`,
                  }}
                >
                  {GRID_CARDS.map((card) => (
                    <div
                      key={card.id}
                      className={`relative rounded-[3cqw] overflow-hidden border bg-[#26060C]/90 shadow-lg ${
                        card.featured
                          ? 'border-[#F5D376] shadow-[0_0_24px_rgba(245,211,118,0.28)]'
                          : 'border-[#F5D376]/35'
                      }`}
                    >
                      <div className="relative h-[22cqw] overflow-hidden">
                        <img
                          src={card.img}
                          alt={card.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#1E0409] via-transparent to-black/25" />
                      </div>
                      <div className="p-[2cqw] space-y-[0.8cqw]">
                        <p className="font-serif font-semibold text-[#FFF8E8] text-[3cqw] leading-tight truncate">
                          {card.title}
                        </p>
                        <div className="flex items-center justify-between gap-[1cqw]">
                          <span className="text-[#E3CFAF] text-[2cqw] truncate">{card.sub}</span>
                          {card.featured && (
                            <span className="px-[1.8cqw] py-[0.5cqw] rounded-full bg-gradient-to-r from-[#D4AF37] to-[#F5D376] text-[#28060A] font-bold text-[1.9cqw] shrink-0">
                              Personalise
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ACT 3 [5.8s–9.5s]: LIVE 2-MINUTE MAGIC */}
        {act3 && (
          <div className="w-full h-full flex flex-col items-center justify-center relative">
            {/* Phase 3A (5.8s–6.48s): Golden Tap Ripple pressing "Personalise" on Rajwada Palace */}
            {inGridTapPhase && (
              <div
                className="w-full relative flex flex-col items-center gap-[2.2cqw]"
                style={{
                  transform: `scale(${(1 + customizerZoom * 0.14).toFixed(3)})`,
                  opacity: 1 - customizerZoom,
                }}
              >
                <div className="px-[3.6cqw] py-[1cqw] rounded-full border border-[#F5D376]/55 bg-[#2A050C]/85">
                  <span className="text-[#F8DF95] font-semibold text-[2.8cqw]">
                    4 Luxury Styles • North &amp; South
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-[2.4cqw] w-full relative">
                  {GRID_CARDS.map((card) => {
                    const isPressed = card.featured && tapImpact > 0.05 && tapImpact < 0.7;
                    return (
                      <div
                        key={card.id}
                        className={`relative rounded-[3cqw] overflow-hidden border bg-[#26060C]/90 ${
                          card.featured
                            ? 'border-[#F5D376] shadow-[0_0_26px_rgba(245,211,118,0.38)]'
                            : 'border-[#F5D376]/30 opacity-85'
                        }`}
                      >
                        <div className="relative h-[22cqw] overflow-hidden">
                          <img
                            src={card.img}
                            alt={card.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-[#1E0409] via-transparent to-black/25" />
                        </div>
                        <div className="p-[2cqw] space-y-[0.8cqw]">
                          <p className="font-serif font-semibold text-[#FFF8E8] text-[3cqw] leading-tight truncate">
                            {card.title}
                          </p>
                          <div className="flex items-center justify-between gap-[1cqw]">
                            <span className="text-[#E3CFAF] text-[2cqw] truncate">{card.sub}</span>
                            {card.featured && (
                              <span
                                className="px-[1.8cqw] py-[0.5cqw] rounded-full bg-gradient-to-r from-[#D4AF37] to-[#F5D376] text-[#28060A] font-bold text-[1.9cqw] shrink-0 transition-transform"
                                style={{
                                  transform: isPressed ? 'scale(0.9)' : 'scale(1)',
                                }}
                              >
                                Personalise
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {/* Glowing Golden Tap-Ripple Dot gliding to "Personalise" button */}
                  <div
                    className="pointer-events-none absolute z-30"
                    style={{
                      left: `${(24 + tapProgress * 16.5).toFixed(2)}%`,
                      top: `${(60 - tapProgress * 17.5).toFixed(2)}%`,
                      transform: 'translate(-50%, -50%)',
                    }}
                  >
                    {tapImpact > 0 && (
                      <>
                        <span
                          className="absolute inset-0 -m-[4cqw] rounded-full border-2 border-[#FFF2BF]"
                          style={{
                            transform: `scale(${(0.5 + tapImpact * 2.2).toFixed(2)})`,
                            opacity: 1 - tapImpact,
                          }}
                        />
                        <span
                          className="absolute inset-0 -m-[2.5cqw] rounded-full border border-[#F5D376]"
                          style={{
                            transform: `scale(${(0.5 + tapImpact * 1.6).toFixed(2)})`,
                            opacity: 1 - tapImpact,
                          }}
                        />
                      </>
                    )}
                    <span
                      className="block w-[5.5cqw] h-[5.5cqw] rounded-full bg-gradient-to-br from-[#FFF8D6] via-[#F5D376] to-[#D4AF37] shadow-[0_0_20px_rgba(245,211,118,0.95)] border border-white/80"
                      style={{
                        transform: `scale(${tapImpact > 0 && tapImpact < 0.45 ? 0.82 : 1})`,
                      }}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Phase 3B (6.45s–9.5s): Live Customizer Auto-Typing + 3 Pop-In Feature Pills */}
            {!inGridTapPhase && (
              <div
                className="w-full flex flex-col gap-[2.8cqw]"
                style={{
                  opacity: ease(seg(t, 6.45, 6.75)),
                  transform: `scale(${(0.92 + 0.08 * ease(seg(t, 6.45, 6.8))).toFixed(3)})`,
                }}
              >
                {/* Glassmorphic Burgundy & Gold Customizer Panel */}
                <div className="w-full rounded-[4cqw] border border-[#F5D376]/55 bg-[#2A050B]/88 backdrop-blur-xl p-[4cqw] shadow-[0_20px_50px_rgba(0,0,0,0.65)] space-y-[3cqw]">
                  <div className="flex items-center justify-between border-b border-[#F5D376]/25 pb-[2cqw]">
                    <div>
                      <p className="text-[#F5D376] text-[2.3cqw] uppercase tracking-[0.18em] font-semibold">
                        Personalise Template
                      </p>
                      <h3 className="font-serif font-semibold text-[#FFF8E8] text-[4.5cqw] leading-tight">
                        Rajwada Palace &amp; Shehnai
                      </h3>
                    </div>
                    <Sparkles className="w-[4.5cqw] h-[4.5cqw] text-[#F5D376]" />
                  </div>

                  {/* Field 1: Couple Names Auto-Typing */}
                  <div className="space-y-[1cqw]">
                    <label className="block text-[#E3CFAF] text-[2.3cqw] uppercase tracking-[0.14em] font-medium">
                      Couple Names
                    </label>
                    <div className="w-full rounded-[2.2cqw] border border-[#F5D376]/60 bg-[#180306]/90 px-[3cqw] py-[2.2cqw] flex items-center min-h-[9.5cqw]">
                      <span className="font-serif font-semibold text-[#FFF8E8] text-[4.4cqw]">
                        {coupleFull.slice(0, coupleChars)}
                      </span>
                      {typingCouple && (
                        <span
                          className="inline-block w-[0.55cqw] h-[4.6cqw] bg-[#F5D376] ml-[0.6cqw]"
                          style={{ opacity: cursorBlink ? 1 : 0 }}
                        />
                      )}
                    </div>
                  </div>

                  {/* Field 2: Muhurat Date Auto-Typing */}
                  <div className="space-y-[1cqw]">
                    <label className="block text-[#E3CFAF] text-[2.3cqw] uppercase tracking-[0.14em] font-medium">
                      Muhurat Date
                    </label>
                    <div className="w-full rounded-[2.2cqw] border border-[#F5D376]/50 bg-[#180306]/90 px-[3cqw] py-[2.2cqw] flex items-center min-h-[9cqw]">
                      <span className="font-mono font-semibold text-[#F8DF95] text-[3.8cqw] tracking-wider">
                        {dateFull.slice(0, dateChars)}
                      </span>
                      {typingDate && (
                        <span
                          className="inline-block w-[0.55cqw] h-[4cqw] bg-[#F5D376] ml-[0.6cqw]"
                          style={{ opacity: cursorBlink ? 1 : 0 }}
                        />
                      )}
                    </div>
                  </div>
                </div>

                {/* 3 Glossy Floating Gold-Bordered Feature Pills */}
                <div className="flex flex-wrap items-center justify-center gap-[2cqw]">
                  <div
                    className="inline-flex items-center gap-[1.4cqw] px-[3.2cqw] py-[1.4cqw] rounded-full border border-[#F5D376]/70 bg-[#3B0812]/90 backdrop-blur-md shadow-[0_8px_20px_rgba(0,0,0,0.45)]"
                    style={{
                      opacity: pill1Prog,
                      transform: `translate3d(0, ${((1 - pill1Prog) * 14).toFixed(1)}px, 0) scale(${(
                        0.85 +
                        pill1Prog * 0.15
                      ).toFixed(3)})`,
                    }}
                  >
                    <Globe className="w-[3.2cqw] h-[3.2cqw] text-[#F5D376]" />
                    <span className="text-[#FFF8E8] font-semibold text-[2.8cqw]">6 Languages</span>
                  </div>

                  <div
                    className="inline-flex items-center gap-[1.4cqw] px-[3.2cqw] py-[1.4cqw] rounded-full border border-[#F5D376]/70 bg-[#3B0812]/90 backdrop-blur-md shadow-[0_8px_20px_rgba(0,0,0,0.45)]"
                    style={{
                      opacity: pill2Prog,
                      transform: `translate3d(0, ${((1 - pill2Prog) * 14).toFixed(1)}px, 0) scale(${(
                        0.85 +
                        pill2Prog * 0.15
                      ).toFixed(3)})`,
                    }}
                  >
                    <Music className="w-[3.2cqw] h-[3.2cqw] text-[#F5D376]" />
                    <span className="text-[#FFF8E8] font-semibold text-[2.8cqw]">7 Music Tracks</span>
                  </div>

                  <div
                    className="inline-flex items-center gap-[1.4cqw] px-[3.5cqw] py-[1.4cqw] rounded-full border border-[#F5D376]/75 bg-gradient-to-r from-[#4A0D18]/95 to-[#2D060D]/95 backdrop-blur-md shadow-[0_8px_24px_rgba(212,175,55,0.25)]"
                    style={{
                      opacity: pill3Prog,
                      transform: `translate3d(0, ${((1 - pill3Prog) * 14).toFixed(1)}px, 0) scale(${(
                        0.85 +
                        pill3Prog * 0.15
                      ).toFixed(3)})`,
                    }}
                  >
                    <Eye className="w-[3.2cqw] h-[3.2cqw] text-[#F5D376]" />
                    <span className="text-[#F8DF95] font-semibold text-[2.8cqw]">
                      Live Preview Before You Pay
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ACT 4 [9.5s–13.5s]: THE GOOSEBUMPS REVEAL */}
        {act4 && (
          <div className="w-full h-full flex flex-col justify-between py-[1cqw] relative">
            {/* Subtle Top-Left Safe Badge */}
            <div
              className="self-start px-[3cqw] py-[1cqw] rounded-full bg-[#1C0408]/85 border border-[#F5D376]/60 backdrop-blur-md shadow-md"
              style={{ opacity: act4TextReveal }}
            >
              <span className="text-[#F8DF95] font-mono font-semibold text-[2.6cqw] tracking-wider">
                0:30 Full HD MP4
              </span>
            </div>

            {/* Revealed Center Ganesha Motif + Couple Names + Heritage Courtyard */}
            <div
              className="flex flex-col items-center text-center px-[3cqw] py-[3.5cqw] rounded-[4cqw] bg-[#1D0408]/68 backdrop-blur-sm border border-[#F5D376]/35 shadow-[0_18px_48px_rgba(0,0,0,0.65)] space-y-[1.8cqw]"
              style={{
                opacity: act4TextReveal,
                transform: `translate3d(0, ${((1 - act4TextReveal) * 16).toFixed(1)}px, 0) scale(${(
                  0.94 +
                  act4TextReveal * 0.06
                ).toFixed(3)})`,
              }}
            >
              <span className="text-[2.6cqw] font-semibold tracking-[0.2em] text-[#F5D376]">
                ॥ श्री गणेशाय नमः ॥
              </span>

              <GaneshaSealEmblem className="w-[15cqw] h-[15cqw] drop-shadow-[0_6px_18px_rgba(0,0,0,0.55)]" />

              <div className="w-[24cqw] h-[1px] bg-gradient-to-r from-transparent via-[#F5D376] to-transparent" />

              <h2
                className="font-serif italic font-bold text-[#FFF8E8] leading-[1.06] drop-shadow-[0_4px_14px_rgba(0,0,0,0.8)]"
                style={{ fontSize: '8.2cqw', textWrap: 'balance' }}
              >
                Ananya &amp; Vikramaditya
              </h2>

              <p className="font-serif italic text-[#F8DF95] text-[3.9cqw] leading-snug">
                Rambagh Heritage Courtyard, Jaipur
              </p>

              <p className="font-mono text-[#EAD8BC] text-[2.6cqw] tracking-[0.18em] uppercase">
                18 JAN 2027 · Shubh Vivah
              </p>
            </div>

            <div className="h-[2cqw]" />

            {/* Center Ganesha Wax Seal sitting on top of the parting curtains before open */}
            {curtainPart < 0.72 && (
              <div
                className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-[2cqw] z-30"
                style={{
                  opacity: 1 - ease(seg(t, 10.0, 10.55)),
                  transform: `scale(${(1 + curtainPart * 0.16).toFixed(3)})`,
                }}
              >
                <span className="text-[2.8cqw] font-semibold tracking-[0.2em] text-[#F5D376] drop-shadow">
                  ॥ श्री गणेशाय नमः ॥
                </span>
                <GaneshaSealEmblem className="w-[23cqw] h-[23cqw] drop-shadow-[0_10px_28px_rgba(0,0,0,0.7)]" />
                <span className="px-[3.5cqw] py-[1.2cqw] rounded-full bg-[#24050A]/90 border border-[#E5BD59]/70 text-[#F9E3A0] text-[2.5cqw] uppercase tracking-[0.18em] font-semibold">
                  Tap to Open Invitation
                </span>
              </div>
            )}
          </div>
        )}

        {/* ACT 5 [13.5s–16.5s]: NO-BRAINER PRICE DROP */}
        {act5 && (
          <div
            className="w-full flex items-center justify-center"
            style={{ perspective: '1000px' }}
          >
            <div
              className="relative w-full rounded-[4.5cqw] border border-[#F5D376]/65 bg-gradient-to-b from-[#4B0E19]/92 via-[#330810]/94 to-[#1F0409]/96 backdrop-blur-xl px-[5cqw] py-[6cqw] text-center shadow-[0_24px_60px_rgba(0,0,0,0.75)] overflow-hidden space-y-[3cqw]"
              style={{
                transform: `rotateY(${((1 - priceFlip) * 86).toFixed(2)}deg) scale(${(
                  0.92 +
                  priceFlip * 0.08
                ).toFixed(3)})`,
                opacity: clamp(priceFlip * 2, 0, 1),
              }}
            >
              {/* Subtle Gold Diagonal Sheen Sweep */}
              {priceSheen > 0 && priceSheen < 1 && (
                <div
                  className="pointer-events-none absolute inset-y-0 w-[40%] -skew-x-[22deg]"
                  style={{
                    left: `${(-45 + priceSheen * 190).toFixed(1)}%`,
                    background:
                      'linear-gradient(90deg, transparent 0%, rgba(255,245,204,0.28) 50%, transparent 100%)',
                  }}
                  aria-hidden="true"
                />
              )}

              {/* Small Cream Label */}
              <p className="text-[#FAF0DE] text-[3.4cqw] font-medium tracking-wide">
                Digital Cards from <span className="font-mono font-semibold text-[#F8DF95]">₹99</span>
              </p>

              <div className="mx-auto w-[28cqw] h-[1px] bg-gradient-to-r from-transparent via-[#F5D376]/60 to-transparent" />

              {/* Hero Bold Gold Price */}
              <div className="space-y-[2cqw]">
                <h2
                  className="font-serif font-bold text-[#FFF8E8] leading-[1.08]"
                  style={{ fontSize: '7.6cqw', textWrap: 'balance' }}
                >
                  3D Video Invite:{' '}
                  <span className="text-[#F5D376] tabular-nums">₹399</span>
                </h2>

                <div className="flex items-center justify-center gap-[2.8cqw]">
                  <span className="font-mono text-[#D6C2AA]/75 line-through text-[4.2cqw] tabular-nums">
                    ₹699
                  </span>
                  <span
                    className="px-[3.2cqw] py-[1cqw] rounded-full bg-gradient-to-r from-[#D4AF37] via-[#F7DC8C] to-[#C89B2B] text-[#28060A] font-bold text-[3.1cqw] tracking-wide shadow-[0_6px_18px_rgba(212,175,55,0.4)] tabular-nums"
                    style={{
                      transform: `scale(${(0.75 + savePillPop * 0.25).toFixed(3)})`,
                      opacity: savePillPop,
                    }}
                  >
                    SAVE ₹300
                  </span>
                </div>
              </div>

              {/* Compact Trust Row */}
              <div className="pt-[1.5cqw] border-t border-[#F5D376]/25 flex items-center justify-center gap-[1.8cqw] text-[#EAD8BC] text-[3cqw] font-medium">
                <Check className="w-[3.4cqw] h-[3.4cqw] text-[#F5D376] shrink-0" />
                <span>No Designer Wait • Ready in Minutes</span>
              </div>
            </div>
          </div>
        )}

        {/* ACT 6 [16.5s–19.0s]: CLEAN BUYER CTA (HOLD COMPLETELY STEADY FOR FINAL 2s) */}
        {act6 && (
          <div
            className="w-full flex flex-col items-center justify-center text-center space-y-[3.2cqw] px-[2cqw]"
            style={{
              opacity: ctaFade,
              transform: `translate3d(0, ${((1 - ctaFade) * 10).toFixed(2)}px, 0)`,
            }}
          >
            {/* Gold Crest Line + Brand Mark */}
            <div className="space-y-[1.4cqw]">
              <svg
                viewBox="0 0 220 34"
                fill="none"
                className="w-[36cqw] h-auto mx-auto"
                aria-hidden="true"
              >
                <path d="M12 17H82M138 17H208" stroke="#E5BD59" strokeOpacity="0.6" strokeWidth="1.2" />
                <polygon
                  points="110,4 122,17 110,30 98,17"
                  stroke="#F5D376"
                  strokeWidth="1.2"
                  fill="#F5D376"
                  fillOpacity="0.16"
                />
                <circle cx="110" cy="17" r="2.8" fill="#FFF2BF" />
              </svg>
              <p className="font-serif font-semibold text-[#F5D376] text-[4.8cqw] tracking-[0.14em] uppercase">
                InviteCraft Pro
              </p>
            </div>

            {/* Bold Cream Headline */}
            <h2
              className="font-serif font-bold text-[#FFF8E8] leading-[1.06]"
              style={{ fontSize: '9.2cqw', textWrap: 'balance' }}
            >
              Create Yours in 2 Minutes
            </h2>

            {/* Shimmering Solid Gold CTA Pill */}
            <div className="pt-[1cqw]">
              <div className="inline-flex items-center justify-center px-[7cqw] py-[3cqw] rounded-full bg-gradient-to-r from-[#D4AF37] via-[#F9E3A0] to-[#C89B2B] text-[#28060A] font-bold text-[4.2cqw] tracking-wide shadow-[0_12px_36px_rgba(212,175,55,0.45)] border border-[#FFF5CC]/60">
                Tap Link in Bio →
              </div>
            </div>

            {/* Website & Comment Prompt */}
            <div className="space-y-[1cqw] pt-[1cqw]">
              <p className="font-mono text-[#E7CFA6]/85 text-[3cqw] tracking-wide">
                custom-digital-wedding.vercel.app
              </p>
              <p className="text-[#D8C1A0]/75 text-[2.9cqw]">
                or comment <span className="font-semibold text-[#F8DF95]">&ldquo;INVITE&rdquo;</span> for the link
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Safe Zone Overlay (Auto-hides instantly when countdown starts) */}
      <SafeZoneOverlay visible={showSafeZone} />
    </div>
  );
};
