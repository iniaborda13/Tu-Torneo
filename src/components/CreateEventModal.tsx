import { useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { Plus, Trash2, X } from 'lucide-react';
import type { CategoryFee, CreateEventDraft, FeeBillingMode, SportEvent, SportId } from '../types';
import {
  DEFAULT_COVER_FRAMING,
  SPORTS_META,
  SPORTS_ORDER,
  computeEntryFeeSummary,
  formatEventDate,
  getSportDisplayName,
  sanitizeCoverFraming,
  validateEventDraft,
} from '../utils/sports';
import { CoverImagePicker } from './CoverImagePicker';

interface CreateEventModalProps {
  open: boolean;
  initialSport: SportId;
  editingEvent?: SportEvent | null;
  user: User | null;
  submitting: boolean;
  onClose: () => void;
  onSignIn: () => Promise<User | null>;
  onSubmit: (
    draft: CreateEventDraft,
    activeUser: User,
    editingEventId?: string
  ) => Promise<boolean>;
}

const CREATE_DRAFT_KEY = 'tornea:create-event-draft:v1';

function getDefaultDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 14);
  return d.toISOString().slice(0, 10);
}

function defaultBillingForSport(sport: SportId): FeeBillingMode {
  return sport === 'natacion' || sport === 'tenis' ? 'persona' : 'equipo';
}

function buildStarterCategoryFees(sport: SportId): CategoryFee[] {
  const firstCat = SPORTS_META[sport].defaultCategories[0] ?? 'Libre';
  return [
    {
      name: firstCat,
      price: '',
      billing: defaultBillingForSport(sport),
    },
  ];
}

function buildEmptyDraft(sport: SportId, organizerName = ''): CreateEventDraft {
  const billing = defaultBillingForSport(sport);
  return {
    title: '',
    sport,
    customSport: '',
    description: '',
    location: '',
    date: getDefaultDate(),
    time: '09:00',
    categoriesInput: '',
    categoryFees: buildStarterCategoryFees(sport),
    entryFee: '',
    feeMode: billing,
    maxTeams: 16,
    organizerName,
    coverImage: '',
    coverFraming: { ...DEFAULT_COVER_FRAMING },
  };
}

function buildDraftFromEvent(ev: SportEvent): CreateEventDraft {
  const billing: FeeBillingMode = ev.feeMode === 'persona' ? 'persona' : 'equipo';
  const categoryFees: CategoryFee[] =
    ev.categoryFees && ev.categoryFees.length > 0
      ? ev.categoryFees.map((c) => ({
          name: c.name,
          price: c.price,
          billing: c.billing === 'persona' ? 'persona' : 'equipo',
        }))
      : (ev.categories.length > 0 ? ev.categories : SPORTS_META[ev.sport].defaultCategories).map(
          (name) => ({
            name,
            price: ev.entryFee && ev.entryFee !== 'A confirmar' ? ev.entryFee : '',
            billing,
          })
        );
  return {
    title: ev.title,
    sport: ev.sport,
    customSport: ev.customSport,
    description: ev.description,
    location: ev.location,
    date: ev.date,
    time: ev.time || '09:00',
    categoriesInput: '',
    categoryFees,
    entryFee: ev.entryFee,
    feeMode: billing,
    maxTeams: ev.maxTeams,
    organizerName: ev.organizerName,
    coverImage: ev.coverImage ?? '',
    coverFraming: sanitizeCoverFraming(ev.coverFraming),
  };
}

function loadSavedCreateDraft(fallbackSport: SportId, organizerName: string): CreateEventDraft {
  try {
    const raw = window.sessionStorage.getItem(CREATE_DRAFT_KEY);
    if (!raw) return buildEmptyDraft(fallbackSport, organizerName);
    const parsed = JSON.parse(raw) as Partial<CreateEventDraft>;
    const sport: SportId =
      parsed.sport && parsed.sport in SPORTS_META ? parsed.sport : fallbackSport;
    const categoryFees =
      Array.isArray(parsed.categoryFees) && parsed.categoryFees.length > 0
        ? parsed.categoryFees.map((c) => ({
            name: String(c?.name ?? ''),
            price: String(c?.price ?? ''),
            billing: (c?.billing === 'persona' ? 'persona' : 'equipo') as FeeBillingMode,
          }))
        : buildStarterCategoryFees(sport);
    return {
      title: String(parsed.title ?? ''),
      sport,
      customSport: String(parsed.customSport ?? ''),
      description: String(parsed.description ?? ''),
      location: String(parsed.location ?? ''),
      date: typeof parsed.date === 'string' && parsed.date ? parsed.date : getDefaultDate(),
      time: typeof parsed.time === 'string' ? parsed.time : '09:00',
      categoriesInput: '',
      categoryFees,
      entryFee: String(parsed.entryFee ?? ''),
      feeMode: parsed.feeMode === 'persona' ? 'persona' : defaultBillingForSport(sport),
      maxTeams: typeof parsed.maxTeams === 'number' && parsed.maxTeams > 0 ? parsed.maxTeams : 16,
      organizerName: String(parsed.organizerName || organizerName || ''),
      coverImage: typeof parsed.coverImage === 'string' ? parsed.coverImage : '',
      coverFraming: sanitizeCoverFraming(parsed.coverFraming),
    };
  } catch {
    return buildEmptyDraft(fallbackSport, organizerName);
  }
}

export function CreateEventModal({
  open,
  initialSport,
  editingEvent = null,
  user,
  submitting,
  onClose,
  onSignIn,
  onSubmit,
}: CreateEventModalProps) {
  const isEditing = Boolean(editingEvent);
  const [draft, setDraft] = useState<CreateEventDraft>(() =>
    editingEvent ? buildDraftFromEvent(editingEvent) : buildEmptyDraft(initialSport, user?.displayName || '')
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [authNote, setAuthNote] = useState<string>('');
  const wasOpenRef = useRef(false);
  const prevEditIdRef = useRef<string | null>(null);

  // Hydrate when modal opens or switches between create and editing a different event
  useEffect(() => {
    const currentEditId = editingEvent?.id ?? null;
    if (open && (!wasOpenRef.current || prevEditIdRef.current !== currentEditId)) {
      if (editingEvent) {
        setDraft(buildDraftFromEvent(editingEvent));
      } else {
        const saved = loadSavedCreateDraft(initialSport, user?.displayName || '');
        const isBlank = !saved.title.trim() && !saved.location.trim() && !saved.coverImage;
        setDraft(
          isBlank
            ? buildEmptyDraft(initialSport, saved.organizerName || user?.displayName || '')
            : saved
        );
      }
      setErrors({});
      setAuthNote('');
    }
    wasOpenRef.current = open;
    prevEditIdRef.current = currentEditId;
  }, [open, editingEvent, initialSport, user?.displayName]);

  // Gently prefill organizer name once if empty in create mode
  useEffect(() => {
    if (open && !isEditing && user?.displayName) {
      setDraft((prev) =>
        prev.organizerName.trim() ? prev : { ...prev, organizerName: user.displayName || '' }
      );
    }
  }, [open, isEditing, user?.displayName]);

  // Persist create draft in sessionStorage while open (never overwrite create draft when editing)
  useEffect(() => {
    if (!open || isEditing) return;
    try {
      window.sessionStorage.setItem(CREATE_DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // Ignore storage quota errors
    }
  }, [open, isEditing, draft]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const meta = SPORTS_META[draft.sport];
  const displaySport = getSportDisplayName(draft.sport, draft.customSport);
  const feeSummary = computeEntryFeeSummary(draft.categoryFees, draft.entryFee, draft.feeMode);

  const handleUpdateFeeRow = (idx: number, patch: Partial<CategoryFee>) => {
    setDraft((prev) => ({
      ...prev,
      categoryFees: prev.categoryFees.map((row, i) => (i === idx ? { ...row, ...patch } : row)),
    }));
  };

  const handleAddFeeRow = () => {
    setDraft((prev) => {
      if (prev.categoryFees.length >= 8) return prev;
      const used = new Set(prev.categoryFees.map((c) => c.name.trim().toLowerCase()));
      const suggested =
        SPORTS_META[prev.sport].defaultCategories.find((c) => !used.has(c.toLowerCase())) ?? '';
      return {
        ...prev,
        categoryFees: [
          ...prev.categoryFees,
          {
            name: suggested,
            price: prev.categoryFees[prev.categoryFees.length - 1]?.price ?? '',
            billing: prev.categoryFees[prev.categoryFees.length - 1]?.billing ?? prev.feeMode,
          },
        ],
      };
    });
  };

  const handleRemoveFeeRow = (idx: number) => {
    setDraft((prev) => {
      if (prev.categoryFees.length <= 1) return prev;
      return {
        ...prev,
        categoryFees: prev.categoryFees.filter((_, i) => i !== idx),
      };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateEventDraft(draft);
    if (!check.ok) {
      setErrors(check.errors);
      return;
    }
    setErrors({});

    let activeUser = user;
    if (!activeUser) {
      setAuthNote('Iniciá sesión con tu cuenta de Google para publicar y administrar este evento.');
      activeUser = await onSignIn();
      if (!activeUser) return;
      setAuthNote('');
    }

    const ok = await onSubmit(draft, activeUser, editingEvent?.id);
    if (ok && !isEditing) {
      try {
        window.sessionStorage.removeItem(CREATE_DRAFT_KEY);
      } catch {
        // Ignore
      }
      setDraft(buildEmptyDraft(initialSport, activeUser.displayName || ''));
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/50 backdrop-blur-[2px] p-4 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-event-title"
    >
      <div className="bg-white w-full max-w-2xl rounded-xl border border-slate-200 my-auto overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-200 flex items-start justify-between gap-4">
          <div>
            <h2
              id="create-event-title"
              className="font-display text-3xl font-bold text-slate-900 tracking-tight"
            >
              {isEditing ? 'Editar evento' : 'Publicar evento deportivo'}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {isEditing
                ? 'Actualizá los datos, la foto de portada o los aranceles por categoría.'
                : 'Elegí el deporte, poné un título claro, elegí tu foto de portada y definí el precio por categoría.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEditing ? 'Cerrar edición del evento' : 'Cerrar formulario de creación'}
            className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-6 space-y-5">
          {/* Sport selector tabs */}
          <div>
            <span className="block text-sm font-medium text-slate-800 mb-2">
              Deporte
            </span>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Seleccionar deporte">
              {SPORTS_ORDER.map((id) => {
                const selected = draft.sport === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() =>
                      setDraft((prev) => {
                        const nextBilling = defaultBillingForSport(id);
                        return {
                          ...prev,
                          sport: id,
                          customSport: id === 'otros' ? prev.customSport : '',
                          feeMode: nextBilling,
                          categoryFees:
                            prev.categoryFees.length === 1 && !prev.categoryFees[0].price.trim()
                              ? buildStarterCategoryFees(id)
                              : prev.categoryFees,
                        };
                      })
                    }
                    className={`px-3 py-1.5 text-sm font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      selected
                        ? 'bg-[#0F766E] border-[#0F766E] text-white'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:text-slate-900'
                    }`}
                  >
                    {SPORTS_META[id].label}
                  </button>
                );
              })}
            </div>
          </div>

          {draft.sport === 'otros' && (
            <div>
              <label htmlFor="ev-custom-sport" className="block text-sm font-medium text-slate-800">
                ¿Qué deporte es? *
              </label>
              <input
                id="ev-custom-sport"
                type="text"
                maxLength={40}
                value={draft.customSport}
                onChange={(e) => setDraft((prev) => ({ ...prev, customSport: e.target.value }))}
                placeholder="Ej. Pádel, Handball, Rugby, Atletismo"
                className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30 focus:border-[#0F766E]"
              />
              {errors.customSport && (
                <p className="mt-1 text-xs text-red-700">{errors.customSport}</p>
              )}
            </div>
          )}

          {/* Event Title */}
          <div>
            <label htmlFor="ev-title" className="block text-sm font-medium text-slate-800">
              Título del evento (buscable por nombre) *
            </label>
            <input
              id="ev-title"
              type="text"
              maxLength={100}
              value={draft.title}
              onChange={(e) => setDraft((prev) => ({ ...prev, title: e.target.value }))}
              placeholder={`Ej. Copa Verano ${displaySport} 2027`}
              className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30 focus:border-[#0F766E]"
            />
            {errors.title && <p className="mt-1 text-xs text-red-700">{errors.title}</p>}
          </div>

          {/* Search preview */}
          {draft.title.trim().length >= 3 && (
            <div className="bg-slate-50 border border-slate-200 rounded-lg px-4 py-3">
              <p className="text-xs text-slate-500">Así aparecerá en el buscador</p>
              <p className="mt-1 text-sm font-semibold text-slate-900">{draft.title.trim()}</p>
              <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                {displaySport} · {formatEventDate(draft.date)}
                {draft.location.trim() ? ` · ${draft.location.trim()}` : ''} · {feeSummary}
              </p>
            </div>
          )}

          {/* Cover photo picker */}
          <CoverImagePicker
            sport={draft.sport}
            customSport={draft.customSport}
            value={draft.coverImage ?? ''}
            framing={draft.coverFraming ?? DEFAULT_COVER_FRAMING}
            error={errors.coverImage}
            onChange={(nextUrl) => setDraft((prev) => ({ ...prev, coverImage: nextUrl }))}
            onFramingChange={(nextFraming) =>
              setDraft((prev) => ({ ...prev, coverFraming: nextFraming }))
            }
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="ev-location" className="block text-sm font-medium text-slate-800">
                Sede, club o ciudad *
              </label>
              <input
                id="ev-location"
                type="text"
                maxLength={120}
                value={draft.location}
                onChange={(e) => setDraft((prev) => ({ ...prev, location: e.target.value }))}
                placeholder="Ej. Polideportivo Municipal, Rosario"
                className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30 focus:border-[#0F766E]"
              />
              {errors.location && <p className="mt-1 text-xs text-red-700">{errors.location}</p>}
            </div>

            <div>
              <label htmlFor="ev-organizer" className="block text-sm font-medium text-slate-800">
                Organizador o institución *
              </label>
              <input
                id="ev-organizer"
                type="text"
                maxLength={80}
                value={draft.organizerName}
                onChange={(e) => setDraft((prev) => ({ ...prev, organizerName: e.target.value }))}
                placeholder="Ej. Club Atlético Norte"
                className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30 focus:border-[#0F766E]"
              />
              {errors.organizerName && (
                <p className="mt-1 text-xs text-red-700">{errors.organizerName}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="ev-date" className="block text-sm font-medium text-slate-800">
                Fecha *
              </label>
              <input
                id="ev-date"
                type="date"
                value={draft.date}
                onChange={(e) => setDraft((prev) => ({ ...prev, date: e.target.value }))}
                className="mt-1.5 w-full px-3 py-2.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30 focus:border-[#0F766E]"
              />
              {errors.date && <p className="mt-1 text-xs text-red-700">{errors.date}</p>}
            </div>

            <div>
              <label htmlFor="ev-time" className="block text-sm font-medium text-slate-800">
                Horario
              </label>
              <input
                id="ev-time"
                type="time"
                value={draft.time}
                onChange={(e) => setDraft((prev) => ({ ...prev, time: e.target.value }))}
                className="mt-1.5 w-full px-3 py-2.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30 focus:border-[#0F766E]"
              />
            </div>

            <div className="col-span-2 sm:col-span-1">
              <label htmlFor="ev-max" className="block text-sm font-medium text-slate-800">
                Cupo equipos *
              </label>
              <input
                id="ev-max"
                type="number"
                min={2}
                max={200}
                value={draft.maxTeams}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, maxTeams: Number(e.target.value) || 0 }))
                }
                className="mt-1.5 w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30 focus:border-[#0F766E]"
              />
              {errors.maxTeams && <p className="mt-1 text-xs text-red-700">{errors.maxTeams}</p>}
            </div>
          </div>

          {/* Categorías y precios diferenciados */}
          <div className="pt-3 border-t border-slate-200">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div>
                <span className="block text-sm font-medium text-slate-800">
                  Categorías y aranceles de inscripción
                </span>
                <p className="text-xs text-slate-500 mt-0.5">
                  Podés asignar un precio distinto a cada categoría y elegir si se cobra por equipo o por persona.
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddFeeRow}
                disabled={draft.categoryFees.length >= 8}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#0F766E] border border-[#0F766E]/30 rounded-lg hover:bg-[#0F766E]/5 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Agregar categoría
              </button>
            </div>

            <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
              <div className="hidden sm:grid sm:grid-cols-12 gap-2.5 px-3 py-2 bg-slate-50 text-[11px] font-medium uppercase tracking-wider text-slate-500">
                <div className="sm:col-span-5">Categoría</div>
                <div className="sm:col-span-3">Arancel</div>
                <div className="sm:col-span-3">Modalidad</div>
                <div className="sm:col-span-1" />
              </div>
              {draft.categoryFees.map((row, idx) => (
                <div
                  key={idx}
                  className="p-3 bg-white grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center"
                >
                  <div className="sm:col-span-5">
                    <label htmlFor={`cat-name-${idx}`} className="sr-only">
                      Nombre de categoría {idx + 1}
                    </label>
                    <input
                      id={`cat-name-${idx}`}
                      type="text"
                      maxLength={40}
                      value={row.name}
                      onChange={(e) => handleUpdateFeeRow(idx, { name: e.target.value })}
                      placeholder={meta.defaultCategories[idx] ?? 'Nombre de la categoría'}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30 focus:border-[#0F766E]"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label htmlFor={`cat-price-${idx}`} className="sr-only">
                      Precio de categoría {idx + 1}
                    </label>
                    <input
                      id={`cat-price-${idx}`}
                      type="text"
                      maxLength={30}
                      value={row.price}
                      onChange={(e) => handleUpdateFeeRow(idx, { price: e.target.value })}
                      placeholder="Ej. $25.000"
                      className="w-full px-3 py-2 text-sm tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30 focus:border-[#0F766E]"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label htmlFor={`cat-billing-${idx}`} className="sr-only">
                      Modalidad de cobro categoría {idx + 1}
                    </label>
                    <select
                      id={`cat-billing-${idx}`}
                      value={row.billing}
                      onChange={(e) =>
                        handleUpdateFeeRow(idx, {
                          billing: e.target.value as FeeBillingMode,
                        })
                      }
                      className="w-full px-2.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30 focus:border-[#0F766E] cursor-pointer"
                    >
                      <option value="equipo">Por equipo</option>
                      <option value="persona">Por persona</option>
                    </select>
                  </div>
                  <div className="sm:col-span-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleRemoveFeeRow(idx)}
                      disabled={draft.categoryFees.length <= 1}
                      aria-label={`Quitar categoría ${idx + 1}`}
                      className="p-2 text-slate-400 hover:text-red-700 disabled:opacity-30 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            {errors.categoryFees && (
              <p className="mt-1 text-xs text-red-700">{errors.categoryFees}</p>
            )}
            <p className="mt-2 text-xs text-slate-600 tabular-nums">
              Resumen visible en el catálogo: <span className="font-semibold text-slate-900">{feeSummary}</span>
            </p>
          </div>

          <div>
            <label htmlFor="ev-desc" className="block text-sm font-medium text-slate-800">
              Detalles, modalidad y reglamento
            </label>
            <textarea
              id="ev-desc"
              rows={3}
              maxLength={1200}
              value={draft.description}
              onChange={(e) => setDraft((prev) => ({ ...prev, description: e.target.value }))}
              placeholder="Contá la modalidad de juego, premios, cantidad mínima y máxima de integrantes o requisitos."
              className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30 focus:border-[#0F766E]"
            />
          </div>

          {authNote && (
            <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-4 py-2.5">
              {authNote}
            </p>
          )}

          <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-sm font-medium text-slate-700 hover:text-slate-900 transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {submitting
                ? isEditing
                  ? 'Guardando...'
                  : 'Publicando...'
                : isEditing
                  ? 'Guardar cambios'
                  : user
                    ? 'Publicar evento'
                    : 'Ingresar y publicar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
