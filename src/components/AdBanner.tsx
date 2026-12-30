import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

const ADSTERRA_NATIVE_BANNER_SCRIPT_SRC =
  'https://bicea.org/21/6c417a33d8e4247d0e1c5e90bfeeed31';
const ADSTERRA_NATIVE_BANNER_CONTAINER_ID =
  'container-6c417a33d8e4247d0e1c5e90bfeeed31';

const ADSTERRA_INLINE_DESKTOP = {
  key: '957b94196e1b1d956629c0ebc197427d',
  src: 'https://bicea.org/22/957b94196e1b1d956629c0ebc197427d',
  width: 728,
  height: 90,
} as const;

const ADSTERRA_SMALL_BANNER = {
  key: '1db17eb7b986ebc35225d281748200ce',
  src: 'https://bicea.org/22/1db17eb7b986ebc35225d281748200ce',
  width: 320,
  height: 50,
} as const;

function buildBannerSrcDoc(
  key: string,
  src: string,
  width: number,
  height: number
): string {
  return `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <style>
      html, body { margin: 0; padding: 0; width: ${width}px; height: ${height}px; overflow: hidden; background: transparent; }
    </style>
  </head>
  <body>
    <script>
      atOptions = {
        'key' : '${key}',
        'format' : 'iframe',
        'height' : ${height},
        'width' : ${width},
        'params' : {}
      };
    </script>
    <script data-cfasync="false" src="${src}"></script>
  </body>
</html>`;
}

const INLINE_DESKTOP_SRCDOC = buildBannerSrcDoc(
  ADSTERRA_INLINE_DESKTOP.key,
  ADSTERRA_INLINE_DESKTOP.src,
  ADSTERRA_INLINE_DESKTOP.width,
  ADSTERRA_INLINE_DESKTOP.height
);

const SMALL_BANNER_SRCDOC = buildBannerSrcDoc(
  ADSTERRA_SMALL_BANNER.key,
  ADSTERRA_SMALL_BANNER.src,
  ADSTERRA_SMALL_BANNER.width,
  ADSTERRA_SMALL_BANNER.height
);

function useIsWideScreen(minWidthPx: number): boolean {
  const [matches, setMatches] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return true;
    return window.matchMedia(`(min-width: ${minWidthPx}px)`).matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia(`(min-width: ${minWidthPx}px)`);
    setMatches(mq.matches);
    const onChange = (event: MediaQueryListEvent) => setMatches(event.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [minWidthPx]);

  return matches;
}

interface AdBannerProps {
  variant: 'inline' | 'footer';
  className?: string;
}

export function AdBanner({ variant, className = '' }: AdBannerProps) {
  const isInline = variant === 'inline';
  const isDesktopInline = useIsWideScreen(768);
  const scriptHostRef = useRef<HTMLDivElement | null>(null);
  const [scriptBlocked, setScriptBlocked] = useState(false);

  useEffect(() => {
    if (isInline) return;
    const host = scriptHostRef.current;
    if (!host) return;

    const existing = host.querySelector(
      `script[src="${ADSTERRA_NATIVE_BANNER_SCRIPT_SRC}"]`
    );
    if (existing) return;

    const script = document.createElement('script');
    script.async = true;
    script.setAttribute('fetchpriority', 'high');
    script.setAttribute('data-cfasync', 'false');
    script.src = ADSTERRA_NATIVE_BANNER_SCRIPT_SRC;
    script.onload = () => setScriptBlocked(false);
    script.onerror = () => setScriptBlocked(true);

    host.appendChild(script);

    return () => {
      if (script.parentNode === host) {
        host.removeChild(script);
      }
    };
  }, [isInline]);

  if (!isInline) {
    return (
      <aside
        aria-label="Espacio publicitario"
        data-ad-slot="page-footer"
        className={`w-full rounded-xl border border-slate-200 bg-white px-4 py-4 sm:px-6 sm:py-5 ${className}`}
      >
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400 mb-3">
          Publicidad
        </p>
        <div ref={scriptHostRef} className="w-full min-h-[90px] overflow-hidden">
          <div id={ADSTERRA_NATIVE_BANNER_CONTAINER_ID} className="w-full" />
        </div>
        {scriptBlocked && (
          <p className="mt-2 text-xs text-slate-400">
            Anuncio no disponible en este navegador o bloqueado por extensión.
          </p>
        )}
      </aside>
    );
  }

  return (
    <aside
      aria-label="Espacio publicitario"
      data-ad-slot="after-first-event"
      className={`w-full rounded-xl border border-slate-200 bg-white px-3 py-3 sm:px-5 sm:py-4 flex flex-col items-center justify-center overflow-hidden ${className}`}
    >
      <p className="self-start text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400 mb-2">
        Publicidad
      </p>
      {isDesktopInline ? (
        <iframe
          title="Anuncio destacado"
          srcDoc={INLINE_DESKTOP_SRCDOC}
          width={ADSTERRA_INLINE_DESKTOP.width}
          height={ADSTERRA_INLINE_DESKTOP.height}
          scrolling="no"
          sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox allow-forms"
          referrerPolicy="no-referrer-when-downgrade"
          className="w-[728px] h-[90px] max-w-full border-0 overflow-hidden bg-slate-50/60 rounded"
        />
      ) : (
        <iframe
          title="Anuncio destacado"
          srcDoc={SMALL_BANNER_SRCDOC}
          width={ADSTERRA_SMALL_BANNER.width}
          height={ADSTERRA_SMALL_BANNER.height}
          scrolling="no"
          sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox allow-forms"
          referrerPolicy="no-referrer-when-downgrade"
          className="w-[320px] h-[50px] max-w-full border-0 overflow-hidden bg-slate-50/60 rounded"
        />
      )}
    </aside>
  );
}

interface StickyAdBarProps {
  onDismiss: () => void;
}

export function StickyAdBar({ onDismiss }: StickyAdBarProps) {
  return (
    <aside
      aria-label="Barra fija de anuncios"
      data-ad-slot="sticky-bottom"
      className="fixed bottom-0 inset-x-0 z-40 h-[58px] bg-white/95 backdrop-blur-sm border-t border-slate-200 shadow-[0_-2px_10px_rgba(15,23,42,0.06)]"
    >
      <div className="max-w-[1200px] h-full mx-auto px-2 sm:px-6 relative flex items-center justify-center gap-2">
        <span className="hidden sm:inline-block absolute left-6 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">
          Anuncio
        </span>

        <iframe
          title="Anuncio publicitario"
          srcDoc={SMALL_BANNER_SRCDOC}
          width={ADSTERRA_SMALL_BANNER.width}
          height={ADSTERRA_SMALL_BANNER.height}
          scrolling="no"
          sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox allow-forms"
          referrerPolicy="no-referrer-when-downgrade"
          className="w-[320px] h-[50px] max-w-full border-0 overflow-hidden shrink-0 bg-slate-50/60 rounded"
        />

        <button
          type="button"
          onClick={onDismiss}
          aria-label="Ocultar barra de anuncios"
          className="absolute right-1.5 sm:right-6 p-1 text-slate-400 hover:text-slate-700 bg-white/90 hover:bg-slate-100 rounded transition-colors shrink-0 cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
}
