import React from 'react';
import { Heart, MessageCircle, Send, MoreHorizontal } from 'lucide-react';

interface SafeZoneOverlayProps {
  visible: boolean;
}

/**
 * Instagram Reels Safe-Zone Overlay Guide.
 * Marks unsafe UI zones (top 14%, bottom 35%, left 6%, right 6%) in subtle translucent red,
 * adds a dotted hint along the lower-right side for Like/Comment/Share buttons,
 * and outlines the strict central safe area (top >= 15%, bottom >= 36%, left >= 7%, right >= 12%).
 */
export const SafeZoneOverlay: React.FC<SafeZoneOverlayProps> = ({ visible }) => {
  if (!visible) return null;

  return (
    <div
      className="pointer-events-none absolute inset-0 z-50 select-none"
      aria-hidden="true"
    >
      {/* Top Unsafe Band (14%) */}
      <div
        className="absolute top-0 left-0 right-0 flex items-end justify-center pb-1.5 border-b border-red-400/50"
        style={{
          height: '14%',
          backgroundColor: 'rgba(220, 38, 38, 0.22)',
        }}
      >
        <span className="text-[9px] font-mono tracking-wider text-red-100/90 uppercase">
          Reels Top UI (14%)
        </span>
      </div>

      {/* Bottom Unsafe Band (35%) */}
      <div
        className="absolute bottom-0 left-0 right-0 flex items-start justify-center pt-2 border-t border-red-400/50"
        style={{
          height: '35%',
          backgroundColor: 'rgba(220, 38, 38, 0.22)',
        }}
      >
        <span className="text-[9px] font-mono tracking-wider text-red-100/90 uppercase">
          Reels Caption &amp; Audio Bar (35%)
        </span>
      </div>

      {/* Left Unsafe Band (6%) */}
      <div
        className="absolute left-0 border-r border-red-400/40"
        style={{
          top: '14%',
          bottom: '35%',
          width: '6%',
          backgroundColor: 'rgba(220, 38, 38, 0.18)',
        }}
      />

      {/* Right Unsafe Band (6%) */}
      <div
        className="absolute right-0 border-l border-red-400/40"
        style={{
          top: '14%',
          bottom: '35%',
          width: '6%',
          backgroundColor: 'rgba(220, 38, 38, 0.18)',
        }}
      />

      {/* Dotted Lower-Right Hint for Reels Action Stack (Like / Comment / Share) */}
      <div
        className="absolute flex flex-col items-center justify-end gap-2.5 py-2 px-1 rounded-xl border border-dashed border-red-300/65 bg-red-950/25"
        style={{
          right: '2.5%',
          bottom: '36.5%',
          width: '9%',
        }}
      >
        <Heart className="w-3.5 h-3.5 text-red-200/80" />
        <MessageCircle className="w-3.5 h-3.5 text-red-200/80" />
        <Send className="w-3.5 h-3.5 text-red-200/80" />
        <MoreHorizontal className="w-3.5 h-3.5 text-red-200/80" />
      </div>

      {/* Strict Central Safe Area Box (top 15%, bottom 36%, left 7%, right 12%) */}
      <div
        className="absolute border border-dashed border-emerald-300/70 rounded-lg"
        style={{
          top: '15%',
          bottom: '36%',
          left: '7%',
          right: '12%',
        }}
      >
        <span className="absolute -top-4 left-1.5 text-[8.5px] font-mono tracking-wide text-emerald-200/95 bg-black/55 px-1.5 py-0.5 rounded">
          SAFE AREA
        </span>
      </div>
    </div>
  );
};
