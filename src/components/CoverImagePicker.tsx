import { useRef, useState } from 'react';
import { ImagePlus, Link2, Maximize2, Move, RotateCcw, Upload } from 'lucide-react';
import type { CoverFraming, SportId } from '../types';
import {
  COVER_PRESETS,
  DEFAULT_COVER_FRAMING,
  SPORTS_META,
  applyCoverDragDelta,
  isValidCoverImage,
  sanitizeCoverFraming,
} from '../utils/sports';
import { SportArt } from './SportArt';

interface CoverImagePickerProps {
  sport: SportId;
  customSport: string;
  value: string;
  framing: CoverFraming;
  error?: string;
  onChange: (nextUrl: string) => void;
  onFramingChange: (nextFraming: CoverFraming) => void;
}

const MAX_COMPRESSED_CHARS = 145000;

async function compressImageToDataUrl(file: File): Promise<string> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Elegí una imagen en formato JPG, PNG o WebP.');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('La imagen pesa demasiado (máximo 15 MB).');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('No pudimos leer esa imagen.'));
      el.src = objectUrl;
    });

    const attempts: { maxSide: number; quality: number }[] = [
      { maxSide: 1080, quality: 0.78 },
      { maxSide: 960, quality: 0.72 },
      { maxSide: 840, quality: 0.65 },
      { maxSide: 720, quality: 0.56 },
      { maxSide: 600, quality: 0.48 },
    ];

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Tu navegador no permite procesar imágenes.');

    for (const attempt of attempts) {
      const longestSide = Math.max(1, img.naturalWidth, img.naturalHeight);
      const scale = Math.min(1, attempt.maxSide / longestSide);
      const targetW = Math.max(1, Math.round(img.naturalWidth * scale));
      const targetH = Math.max(1, Math.round(img.naturalHeight * scale));
      canvas.width = targetW;
      canvas.height = targetH;
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 0, targetW, targetH);
      ctx.drawImage(img, 0, 0, targetW, targetH);

      const dataUrl = canvas.toDataURL('image/jpeg', attempt.quality);
      if (dataUrl.length <= MAX_COMPRESSED_CHARS) {
        return dataUrl;
      }
    }

    throw new Error(
      'No se pudo reducir la imagen lo suficiente. Probá con otra foto o pegá un enlace HTTPS.'
    );
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function CoverImagePicker({
  sport,
  customSport,
  value,
  framing,
  error,
  onChange,
  onFramingChange,
}: CoverImagePickerProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ startX: number; startY: number; startFraming: CoverFraming } | null>(
    null
  );

  const [panel, setPanel] = useState<'none' | 'gallery' | 'url'>('none');
  const [urlInput, setUrlInput] = useState('');
  const [localError, setLocalError] = useState('');
  const [processing, setProcessing] = useState(false);
  const [dragging, setDragging] = useState(false);

  const safeFraming = sanitizeCoverFraming(framing);
  const hasCustom = value.trim().length > 0;
  const hasPreviewImage = hasCustom || Boolean(SPORTS_META[sport].image);
  const shownError = localError || error;
  const isModifiedFraming =
    safeFraming.x !== 50 || safeFraming.y !== 50 || safeFraming.zoom !== 1;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setLocalError('');
    setProcessing(true);
    try {
      const compressed = await compressImageToDataUrl(file);
      onChange(compressed);
      onFramingChange({ ...DEFAULT_COVER_FRAMING });
      setPanel('none');
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'No pudimos cargar la foto.');
    } finally {
      setProcessing(false);
    }
  };

  const handleApplyUrl = () => {
    const trimmed = urlInput.trim();
    if (!trimmed) {
      setLocalError('Pegá un enlace HTTPS válido.');
      return;
    }
    if (!trimmed.startsWith('https://') || !isValidCoverImage(trimmed)) {
      setLocalError('El enlace debe empezar con https:// y ser una URL válida.');
      return;
    }
    setLocalError('');
    onChange(trimmed);
    onFramingChange({ ...DEFAULT_COVER_FRAMING });
    setUrlInput('');
    setPanel('none');
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!hasPreviewImage || safeFraming.fit !== 'cover') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      startFraming: safeFraming,
    };
    setDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current || !previewRef.current) return;
    const rect = previewRef.current.getBoundingClientRect();
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    const next = applyCoverDragDelta(
      dragRef.current.startFraming,
      dx,
      dy,
      rect.width,
      rect.height
    );
    onFramingChange(next);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if already released
    }
    dragRef.current = null;
    setDragging(false);
  };

  return (
    <div className="pt-3 border-t border-slate-200">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2.5">
        <div>
          <span className="block text-sm font-medium text-slate-800">Foto de portada</span>
          <p className="text-xs text-slate-500 mt-0.5">
            Elegí la imagen y ajustá el encuadre arrastrándola o mostrando la foto completa.
          </p>
        </div>
        {hasCustom && (
          <button
            type="button"
            onClick={() => {
              setLocalError('');
              onChange('');
              onFramingChange({ ...DEFAULT_COVER_FRAMING });
            }}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Usar foto del deporte
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-stretch">
        <div
          ref={previewRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          role={hasPreviewImage && safeFraming.fit === 'cover' ? 'application' : undefined}
          aria-label={
            hasPreviewImage && safeFraming.fit === 'cover'
              ? 'Vista previa ajustable: arrastrá la foto para encuadrarla'
              : 'Vista previa de la foto de portada'
          }
          className={`sm:col-span-6 relative aspect-[16/10] rounded-lg overflow-hidden border border-slate-200 bg-slate-100 select-none ${
            hasPreviewImage && safeFraming.fit === 'cover'
              ? dragging
                ? 'cursor-grabbing touch-none ring-2 ring-[#0F766E]/40'
                : 'cursor-grab touch-none'
              : ''
          }`}
        >
          <SportArt
            sport={sport}
            customSport={customSport}
            coverImage={value}
            coverFraming={safeFraming}
          />
          {hasPreviewImage && safeFraming.fit === 'cover' && (
            <div className="pointer-events-none absolute inset-x-2 bottom-2 flex items-center justify-center">
              <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-950/70 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-[2px]">
                <Move className="w-3 h-3" aria-hidden="true" />
                {dragging ? 'Soltá para fijar' : 'Arrastrá para encuadrar'}
              </span>
            </div>
          )}
        </div>

        <div className="sm:col-span-6 flex flex-col justify-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => void handleFileChange(e)}
            className="hidden"
          />

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={processing}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-60 transition-colors cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
              {processing ? 'Optimizando...' : 'Subir foto'}
            </button>

            <button
              type="button"
              onClick={() => {
                setLocalError('');
                setPanel((prev) => (prev === 'gallery' ? 'none' : 'gallery'));
              }}
              aria-expanded={panel === 'gallery'}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                panel === 'gallery'
                  ? 'bg-slate-900 border-slate-900 text-white'
                  : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50'
              }`}
            >
              <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
              Elegir de galería
            </button>

            <button
              type="button"
              onClick={() => {
                setLocalError('');
                setPanel((prev) => (prev === 'url' ? 'none' : 'url'));
              }}
              aria-expanded={panel === 'url'}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                panel === 'url'
                  ? 'bg-slate-900 border-slate-900 text-white'
                  : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50'
              }`}
            >
              <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
              Pegar enlace
            </button>
          </div>

          <p className="text-[11px] text-slate-500">
            JPG, PNG o WebP. Mantenemos la foto entera sin recortar para que elijas qué parte mostrar.
          </p>

          {shownError && <p className="text-xs text-red-700">{shownError}</p>}
        </div>
      </div>

      {/* Framing & Fit controls */}
      {hasPreviewImage && (
        <div className="mt-3 p-3 bg-slate-50 border border-slate-200 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 self-start shrink-0" role="group" aria-label="Modo de ajuste de portada">
            <button
              type="button"
              onClick={() => onFramingChange({ ...safeFraming, fit: 'cover' })}
              aria-pressed={safeFraming.fit === 'cover'}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                safeFraming.fit === 'cover'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Move className="w-3.5 h-3.5" aria-hidden="true" />
              Recortar / encuadrar
            </button>
            <button
              type="button"
              onClick={() => onFramingChange({ ...safeFraming, fit: 'contain', zoom: 1 })}
              aria-pressed={safeFraming.fit === 'contain'}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                safeFraming.fit === 'contain'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
              Ver completa
            </button>
          </div>

          {safeFraming.fit === 'cover' ? (
            <div className="flex-1 flex items-center gap-3 min-w-0">
              <label
                htmlFor="cover-zoom-range"
                className="text-xs font-medium text-slate-600 whitespace-nowrap shrink-0"
              >
                Zoom
              </label>
              <input
                id="cover-zoom-range"
                type="range"
                min={1}
                max={3}
                step={0.05}
                value={safeFraming.zoom}
                onChange={(e) =>
                  onFramingChange({
                    ...safeFraming,
                    zoom: Number(e.target.value),
                  })
                }
                className="flex-1 accent-[#0F766E] cursor-pointer"
              />
              <span className="text-xs font-mono tabular-nums text-slate-700 w-10 text-right shrink-0">
                {Math.round(safeFraming.zoom * 100)}%
              </span>
              {isModifiedFraming && (
                <button
                  type="button"
                  onClick={() => onFramingChange({ ...DEFAULT_COVER_FRAMING, fit: 'cover' })}
                  className="text-xs font-medium text-[#0F766E] hover:text-[#115E59] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Centrar
                </button>
              )}
            </div>
          ) : (
            <p className="text-xs text-slate-600">
              La imagen se muestra entera sin recortar bordes ni texto (ideal para flyers).
            </p>
          )}
        </div>
      )}

      {panel === 'gallery' && (
        <div className="mt-3 p-3 bg-slate-50 border border-slate-200 rounded-lg">
          <p className="text-xs font-medium text-slate-700 mb-2">
            Elegí una portada de la galería
          </p>
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
            {COVER_PRESETS.map((preset) => {
              const selected = value === preset.url;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setLocalError('');
                    onChange(preset.url);
                    onFramingChange({ ...DEFAULT_COVER_FRAMING });
                    setPanel('none');
                  }}
                  className={`group relative aspect-[16/10] rounded-md overflow-hidden border text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] ${
                    selected
                      ? 'border-[#0F766E] ring-2 ring-[#0F766E]/40'
                      : 'border-slate-200 hover:border-slate-400'
                  }`}
                >
                  <img
                    src={preset.url}
                    alt={preset.label}
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/80 to-transparent px-1.5 py-1 text-[10px] font-medium text-white truncate">
                    {preset.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {panel === 'url' && (
        <div className="mt-3 p-3 bg-slate-50 border border-slate-200 rounded-lg flex flex-col sm:flex-row gap-2">
          <label htmlFor="ev-cover-url" className="sr-only">
            Enlace HTTPS de la foto de portada
          </label>
          <input
            id="ev-cover-url"
            type="url"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleApplyUrl();
              }
            }}
            placeholder="https://ejemplo.com/portada-torneo.jpg"
            className="flex-1 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30 focus:border-[#0F766E]"
          />
          <button
            type="button"
            onClick={handleApplyUrl}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Aplicar imagen
          </button>
        </div>
      )}
    </div>
  );
}
