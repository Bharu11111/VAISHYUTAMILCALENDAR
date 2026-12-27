import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';
import type { Language } from '@mithra/types';

const A4_DESIGN_WIDTH = 794;

/**
 * Renders the fixed 794px A4 1-Page Royal Biodata Sheet identically on Mobile & Desktop.
 * On narrow phone screens (< 794px), smoothly scales the entire A4 sheet to fit the viewport width
 * so users see the exact 1-page printed PDF layout live (never a collapsed mobile stack!),
 * with an optional 100% zoom/scroll mode for inspecting fine text.
 */
export function A4PreviewStage({
  lang,
  children,
}: {
  lang: Language;
  children: React.ReactNode;
}) {
  const outerRef = useRef<HTMLDivElement | null>(null);
  const innerRef = useRef<HTMLDivElement | null>(null);
  const [containerWidth, setContainerWidth] = useState<number>(A4_DESIGN_WIDTH);
  const [naturalHeight, setNaturalHeight] = useState<number>(1123);
  const [zoomFull, setZoomFull] = useState<boolean>(false);

  useEffect(() => {
    const el = outerRef.current;
    if (!el) return;
    const update = () => {
      const w = el.clientWidth;
      if (w > 0) setContainerWidth(w);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    window.addEventListener('resize', update);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', update);
    };
  }, []);

  useLayoutEffect(() => {
    const inner = innerRef.current;
    if (!inner) return;
    const measure = () => {
      const h = inner.scrollHeight || inner.offsetHeight;
      if (h > 200) setNaturalHeight(h);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(inner);
    return () => ro.disconnect();
  }, [children]);

  const isCompactViewport = containerWidth < A4_DESIGN_WIDTH - 4;
  const scale = zoomFull ? 1 : Math.min(1, containerWidth / A4_DESIGN_WIDTH);
  const scaledHeight = Math.ceil(naturalHeight * scale);
  const scaledWidth = Math.ceil(A4_DESIGN_WIDTH * scale);

  return (
    <div ref={outerRef} className="w-full space-y-2">
      {isCompactViewport && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-[#DFC06B] bg-[#FFFDF5] px-3 py-1.5 text-[11px] font-semibold text-[#0F3D2E] print:hidden">
          <span>
            {lang === 'ta'
              ? '1-பக்க A4 PDF வடிவம் (அச்சுக்குத் தயார்)'
              : 'Exact 1-Page A4 PDF Layout (Print-Ready)'}
          </span>
          <button
            type="button"
            onClick={() => setZoomFull((z) => !z)}
            className="inline-flex items-center gap-1 rounded-full border border-[#C59B27] bg-[#073623] px-2.5 py-1 text-[10.5px] font-bold text-[#F6DC84] active:scale-95"
          >
            {zoomFull ? (
              <>
                <Minimize2 className="h-3 w-3" />
                {lang === 'ta' ? 'திரைக்குப் பொருத்து' : 'Fit Screen'}
              </>
            ) : (
              <>
                <Maximize2 className="h-3 w-3" />
                {lang === 'ta' ? '100% பெரிதாக்கு' : 'Zoom 100%'}
              </>
            )}
          </button>
        </div>
      )}

      <div
        className={
          zoomFull
            ? 'w-full overflow-x-auto rounded-2xl border border-[#E6DEC8] bg-[#EAE3D2]/40 p-1'
            : 'flex w-full justify-center'
        }
      >
        <div
          style={
            zoomFull
              ? { width: `${A4_DESIGN_WIDTH}px`, minHeight: `${naturalHeight}px` }
              : {
                  width: `${scaledWidth}px`,
                  height: `${scaledHeight}px`,
                  position: 'relative',
                  overflow: 'hidden',
                }
          }
          className="print:!h-auto print:!w-full print:!overflow-visible"
        >
          <div
            ref={innerRef}
            data-a4-scale-wrapper="true"
            style={
              zoomFull
                ? { width: `${A4_DESIGN_WIDTH}px` }
                : {
                    width: `${A4_DESIGN_WIDTH}px`,
                    transform: `scale(${scale})`,
                    transformOrigin: 'top left',
                  }
            }
            className="print:!w-full print:!transform-none"
          >
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
