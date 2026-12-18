import React from 'react';
import { CheckCircle2, Crown } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

interface WeddingComboBannerProps {
  onBookCombo: () => void;
}

/**
 * Highlighted gold-bordered "Best Value Combo" banner visible across both
 * 3D Interactive Websites and 3D Video Invites tabs.
 */
export const WeddingComboBanner: React.FC<WeddingComboBannerProps> = ({ onBookCombo }) => {
  const { t } = useLanguage();

  return (
    <section
      aria-label="Complete Hindu Wedding Combo offer"
      className="relative overflow-hidden rounded-2xl border border-[#D4AF37]/75 bg-gradient-to-br from-[#24090E] via-[#340C14] to-[#170508] text-[#FAF5EB] p-4 sm:p-6 shadow-[0_18px_42px_-16px_rgba(44,10,16,0.55)]"
    >
      {/* Subtle Inner Gold Hairline Frame */}
      <div
        className="pointer-events-none absolute inset-1.5 rounded-[12px] border border-[#D4AF37]/20"
        aria-hidden="true"
      />

      {/* Soft Warm Gold Top-Right Ambient Sheen */}
      <div
        className="pointer-events-none absolute -top-14 -right-14 w-52 h-52 rounded-full opacity-25 blur-3xl"
        style={{ background: 'radial-gradient(circle, #F3D06B 0%, transparent 70%)' }}
        aria-hidden="true"
      />

      <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-6">
        <div className="space-y-2.5 max-w-3xl">
          {/* Clean Unboxed Kicker + Savings Metadata */}
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-semibold tracking-[0.16em] uppercase text-[#F3D06B]">
            <span className="inline-flex items-center gap-1.5">
              <Crown className="w-3.5 h-3.5 text-[#F3D06B]" />
              {t.combo.kicker}
            </span>
            <span className="text-[#D4AF37]/50" aria-hidden="true">
              ·
            </span>
            <span className="text-[#FFE9A8]">{t.combo.saveTag}</span>
          </div>

          <h2 className="font-serif text-xl sm:text-2xl lg:text-[27px] font-medium text-[#FFF9EE] leading-snug">
            {t.combo.title}
          </h2>

          <ul className="space-y-1.5 text-xs sm:text-[13px] text-[#EBDCC7]">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#F3D06B] shrink-0 mt-0.5" />
              <span>{t.combo.includesWebsite}</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#F3D06B] shrink-0 mt-0.5" />
              <span>{t.combo.includesVideo}</span>
            </li>
          </ul>
        </div>

        {/* Right Price & Primary Gold CTA */}
        <div className="flex flex-row lg:flex-col items-center lg:items-end justify-between gap-3 pt-3 lg:pt-0 border-t lg:border-t-0 border-[#D4AF37]/25 shrink-0">
          <div className="text-left lg:text-right">
            <div className="flex items-baseline gap-2 lg:justify-end">
              <span className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-[#F9DF92]">
                ₹1,199
              </span>
              <span className="font-mono tabular-nums text-xs sm:text-sm text-[#C4AD92] line-through">
                ₹1,398
              </span>
            </div>
            <p className="text-[11px] text-[#E6C775] font-medium mt-0.5">
              {t.combo.saveTag} • {t.combo.instantUnlockTag}
            </p>
          </div>

          <button
            type="button"
            onClick={onBookCombo}
            className="min-h-[44px] px-5 sm:px-6 rounded-full bg-gradient-to-r from-[#F3D06B] via-[#E5BE52] to-[#D4AF37] hover:brightness-105 text-[#24070B] text-xs sm:text-sm font-bold tracking-wide transition-all cursor-pointer whitespace-nowrap shadow-[0_8px_24px_-6px_rgba(243,208,107,0.5)]"
          >
            {t.combo.cta}
          </button>
        </div>
      </div>
    </section>
  );
};
