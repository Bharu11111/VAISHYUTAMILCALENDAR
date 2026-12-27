import React from 'react';
import type { BiodataTemplateConfig } from '@mithra/types';

export function DeityEmblem({
  preset,
  customUrl,
  size = 44,
}: {
  preset: BiodataTemplateConfig['deityImagePreset'];
  customUrl?: string;
  size?: number;
}) {
  if (preset === 'custom' && customUrl) {
    return (
      <img
        src={customUrl}
        alt="Header Deity"
        style={{ width: size, height: size }}
        className="rounded-full border-2 border-[#E5C76B] object-cover shadow-xs"
      />
    );
  }

  const symbolMap: Record<string, { glyph: string; label: string }> = {
    ganesha: { glyph: 'ॐ', label: 'உ' },
    murugan: { glyph: 'வேல்', label: 'வேல்' },
    lakshmi: { glyph: 'ஸ்ரீ', label: 'ஸ்ரீ' },
    lamp: { glyph: '✦', label: 'தீபம்' },
    custom: { glyph: 'உ', label: 'உ' },
  };
  const info = symbolMap[preset] ?? symbolMap.ganesha;

  return (
    <div
      style={{ width: size, height: size }}
      className="flex shrink-0 flex-col items-center justify-center rounded-full border-2 border-[#E5C76B] bg-gradient-to-b from-[#C59B27] to-[#8F6A10] text-[#08241B] shadow-inner"
      title={info.label}
    >
      <span className="font-serif text-sm font-extrabold leading-none">{info.glyph}</span>
    </div>
  );
}
