import React from 'react';
import { Sparkles } from 'lucide-react';
import { useLanguage } from '../services/i18n';
import type { ReciterStyleVariant } from '../services/reciterStylesService';

interface ReciterStyleSelectorProps {
  variants: ReciterStyleVariant[];
  selectedVariantId: string | null;
  onSelectVariant: (variant: ReciterStyleVariant) => void;
  isLoading?: boolean;
}

export const ReciterStyleSelector: React.FC<ReciterStyleSelectorProps> = ({
  variants,
  selectedVariantId,
  onSelectVariant,
  isLoading = false
}) => {
  const { language } = useLanguage();

  if (variants.length <= 1 && !isLoading) {
    return null;
  }

  return (
    <div className="flex flex-col gap-1.5" id="reciter-style-selector">
      <label className="text-[10px] font-mono text-theme-muted uppercase tracking-wider flex items-center justify-between select-none">
        <span className="flex items-center gap-1.5">
          <Sparkles className="w-3 h-3 text-[var(--accent-secondary)]" />
          {language === 'ar'
            ? 'نوع التلاوة (ترتيل / تجويد / تعليم)'
            : 'Recitation Style (Tarteel / Tajweed / Taaleem)'}
        </span>
        {isLoading && (
          <span className="text-[9px] text-[var(--accent-secondary)] animate-pulse">
            {language === 'ar' ? 'جاري التحقق...' : 'Checking...'}
          </span>
        )}
      </label>

      <div className="flex flex-wrap gap-1.5">
        {variants.map((variant) => {
          const isSelected = variant.id === selectedVariantId;
          const label = language === 'ar' ? variant.labelArabic : variant.labelEnglish;

          return (
            <button
              key={variant.id}
              type="button"
              onClick={() => onSelectVariant(variant)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer border flex items-center gap-1.5 ${
                isSelected
                  ? 'btn-active border-[var(--accent-primary)] shadow-sm'
                  : 'bg-[var(--bg-input)] border-[var(--border-color)] text-theme-muted hover:text-theme-primary hover:border-[var(--accent-secondary)]'
              }`}
              title={variant.moshafName || label}
            >
              <span>{label}</span>
              <span className="text-[10px] opacity-75 font-mono">
                ({variant.surahTotal})
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
