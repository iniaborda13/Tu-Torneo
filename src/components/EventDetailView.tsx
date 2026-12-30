import { useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowLeft,
  Calendar,
  Check,
  Download,
  Lock,
  MapPin,
  Pencil,
  Share2,
  Trash2,
} from 'lucide-react';
import type {
  EventStatus,
  RegisterTeamDraft,
  SportEvent,
  TeamContact,
  TeamRegistration,
  TeamStatus,
} from '../types';
import {
  SPORTS_META,
  buildTeamsCsv,
  estimateRegistrationTotal,
  formatBillingSuffix,
  formatCurrencyArs,
  formatEventDate,
  getEventStatusLabel,
  getSportDisplayName,
  parseNumericAmount,
  resolveCategoryFee,
  validateTeamDraft,
} from '../utils/sports';
import { SportArt } from './SportArt';

interface EventDetailViewProps {
  event: SportEvent;
  teams: TeamRegistration[];
  contacts: Record<string, TeamContact>;
  loadingTeams: boolean;
  user: User | null;
  submittingTeam: boolean;
  onBack: () => void;
  onSignIn: () => Promise<User | null>;
  onRegisterTeam: (
    event: SportEvent,
    draft: RegisterTeamDraft,
    activeUser: User
  ) => Promise<boolean>;
  onUpdateTeamStatus: (eventId: string, teamId: string, status: TeamStatus) => Promise<void>;
  onWithdrawTeam: (event: SportEvent, team: TeamRegistration) => Promise<void>;
  onChangeEventStatus: (eventId: string, status: EventStatus) => Promise<void>;
  onEditEvent: (event: SportEvent) => void;
  onCopyLink: (eventId: string) => void;
}

const TEAM_STATUS_LABELS: Record<TeamStatus, string> = {
  confirmed: 'Confirmado',
  waitlist: 'Lista de espera',
  pending: 'Pendiente',
  cancelled: 'Cancelado',
};

function draftStorageKey(eventId: string): string {
  return `tornea:team-draft:${eventId}`;
}

function buildInitialDraft(event: SportEvent, user: User | null): RegisterTeamDraft {
  const sportMeta = SPORTS_META[event.sport];
  const fallbackCategory = event.categories[0] ?? sportMeta.defaultCategories[0] ?? 'Libre';
  const base: RegisterTeamDraft = {
    teamName: '',
    category: fallbackCategory,
    captainName: user?.displayName || '',
    city: '',
    playersInput: '',
    playerCount: sportMeta.defaultPlayerCount,
    phone: '',
    email: user?.email || '',
    notes: '',
  };
  try {
    const raw = window.sessionStorage.getItem(draftStorageKey(event.id));
    if (!raw) return base;
    const saved = JSON.parse(raw) as Partial<RegisterTeamDraft>;
    const validCategories =
      event.categories.length > 0 ? event.categories : sportMeta.defaultCategories;
    const category =
      saved.category && validCategories.includes(saved.category)
        ? saved.category
        : fallbackCategory;
    return {
      teamName: String(saved.teamName ?? ''),
      category,
      captainName: String(saved.captainName || user?.displayName || ''),
      city: String(saved.city ?? ''),
      playersInput: String(saved.playersInput ?? ''),
      playerCount:
        typeof saved.playerCount === 'number' && saved.playerCount >= 1
          ? saved.playerCount
          : sportMeta.defaultPlayerCount,
      phone: String(saved.phone ?? ''),
      email: String(saved.email || user?.email || ''),
      notes: String(saved.notes ?? ''),
    };
  } catch {
    return base;
  }
}

export function EventDetailView({
  event,
  teams,
  contacts,
  loadingTeams,
  user,
  submittingTeam,
  onBack,
  onSignIn,
  onRegisterTeam,
  onUpdateTeamStatus,
  onWithdrawTeam,
  onChangeEventStatus,
  onEditEvent,
  onCopyLink,
}: EventDetailViewProps) {
  const sportMeta = SPORTS_META[event.sport];
  const sportDisplay = getSportDisplayName(event.sport, event.customSport);
  const statusInfo = getEventStatusLabel(event);
  const isOwner = Boolean(user && !event.isDemo && event.ownerId === user.uid);
  const isClosed = event.status !== 'open';
  const isFull = event.registeredCount >= event.maxTeams;

  const [draft, setDraft] = useState<RegisterTeamDraft>(() => buildInitialDraft(event, user));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState(false);
  const [demoNotice, setDemoNotice] = useState('');
  const [authNotice, setAuthNotice] = useState('');
  const prevEventIdRef = useRef<string>(event.id);

  // Only reset form when navigating to a DIFFERENT event (never when auth updates!)
  useEffect(() => {
    if (prevEventIdRef.current !== event.id) {
      prevEventIdRef.current = event.id;
      setDraft(buildInitialDraft(event, user));
      setErrors({});
      setDemoNotice('');
      setAuthNotice('');
    }
  }, [event.id, event, user]);

  // Gently prefill captainName / email if still empty when user signs in
  useEffect(() => {
    if (!user) return;
    setDraft((prev) => {
      const nextCaptain = prev.captainName.trim() ? prev.captainName : user.displayName || '';
      const nextEmail = prev.email.trim() ? prev.email : user.email || '';
      if (nextCaptain === prev.captainName && nextEmail === prev.email) return prev;
      return { ...prev, captainName: nextCaptain, email: nextEmail };
    });
  }, [user]);

  // Persist in-progress team draft so nothing typed is ever lost
  useEffect(() => {
    try {
      window.sessionStorage.setItem(draftStorageKey(event.id), JSON.stringify(draft));
    } catch {
      // Ignore storage quota errors
    }
  }, [event.id, draft]);

  const selectedFee = resolveCategoryFee(event, draft.category);
  const feeEstimate = estimateRegistrationTotal(selectedFee, draft.playerCount);

  const handleShare = () => {
    onCopyLink(event.id);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadCsv = () => {
    const csv = buildTeamsCsv(event, teams, contacts);
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `inscriptos-${event.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateTeamDraft(draft);
    if (!check.ok) {
      setErrors(check.errors);
      return;
    }
    setErrors({});

    if (event.isDemo) {
      setDemoNotice(
        'Este es un evento de ejemplo. Publicá tu propio evento con "Publicar evento" para recibir inscripciones reales en la nube.'
      );
      return;
    }

    let activeUser = user;
    if (!activeUser) {
      setAuthNotice(
        'Iniciá sesión con Google para confirmar la inscripción y poder gestionarla luego.'
      );
      activeUser = await onSignIn();
      if (!activeUser) return;
      setAuthNotice('');
    }

    const ok = await onRegisterTeam(event, draft, activeUser);
    if (ok) {
      try {
        window.sessionStorage.removeItem(draftStorageKey(event.id));
      } catch {
        // Ignore
      }
      setDraft({
        teamName: '',
        category: event.categories[0] ?? sportMeta.defaultCategories[0] ?? 'Libre',
        captainName: activeUser.displayName || '',
        city: '',
        playersInput: '',
        playerCount: sportMeta.defaultPlayerCount,
        phone: '',
        email: activeUser.email || '',
        notes: '',
      });
    }
  };

  const pricingRows =
    event.categoryFees && event.categoryFees.length > 0
      ? event.categoryFees
      : event.categories.map((cat) => ({
          name: cat,
          price: event.entryFee,
          billing: event.feeMode ?? ('equipo' as const),
        }));

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        Volver al buscador
      </button>

      {/* Event header split */}
      <div className="mt-6 bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-5 aspect-[16/10] lg:aspect-auto min-h-[240px] bg-slate-100 overflow-hidden">
          <SportArt
            sport={event.sport}
            customSport={event.customSport}
            coverImage={event.coverImage}
            coverFraming={event.coverFraming}
          />
        </div>
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="text-slate-900 font-semibold">{sportDisplay}</span>
              <span aria-hidden="true">·</span>
              <span
                className={
                  statusInfo.tone === 'open'
                    ? 'text-[#0F766E]'
                    : statusInfo.tone === 'full'
                      ? 'text-amber-700'
                      : 'text-slate-500'
                }
              >
                {statusInfo.label}
              </span>
              {event.isDemo && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Evento de ejemplo</span>
                </>
              )}
            </p>
            <h1 className="mt-2 font-display text-4xl sm:text-5xl font-bold text-slate-900 tracking-tight leading-[1.02] text-balance">
              {event.title}
            </h1>
            <p className="mt-3 text-sm text-slate-600 leading-relaxed max-w-2xl">
              {event.description || 'Sin descripción adicional.'}
            </p>

            {/* Per-category pricing table */}
            {pricingRows.length > 0 && (
              <div className="mt-5 pt-4 border-t border-slate-100">
                <p className="text-xs font-semibold text-slate-700 mb-2">
                  Aranceles por categoría
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-xs">
                  {pricingRows.map((row) => {
                    const num = parseNumericAmount(row.price);
                    const formattedPrice = row.price.trim()
                      ? num !== null
                        ? formatCurrencyArs(num)
                        : row.price
                      : 'A confirmar';
                    const showBilling =
                      formattedPrice !== 'Gratuito' &&
                      formattedPrice !== 'A confirmar' &&
                      !/por\s+(persona|equipo)/i.test(formattedPrice);
                    return (
                      <div
                        key={row.name}
                        className="flex items-baseline justify-between gap-2 py-0.5"
                      >
                        <span className="text-slate-700 truncate">{row.name}</span>
                        <span className="font-medium tabular-nums text-slate-900 whitespace-nowrap shrink-0">
                          {formattedPrice}
                          {showBilling && (
                            <span className="font-normal text-slate-500">
                              {' '}
                              {formatBillingSuffix(row.billing)}
                            </span>
                          )}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="mt-6 pt-5 border-t border-slate-200 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5 text-sm text-slate-700">
              <p className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                <span className="font-mono tabular-nums">
                  {formatEventDate(event.date)}
                  {event.time ? ` · ${event.time} hs` : ''}
                </span>
              </p>
              <p className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                <span>{event.location}</span>
              </p>
              <p className="text-xs text-slate-500 leading-relaxed">
                Organiza: <span className="text-slate-700 font-medium">{event.organizerName}</span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleShare}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-white border border-slate-300 text-slate-800 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
                    Enlace copiado
                  </>
                ) : (
                  <>
                    <Share2 className="w-4 h-4" aria-hidden="true" />
                    Copiar enlace directo
                  </>
                )}
              </button>
              {isOwner && event.status !== 'cancelled' && (
                <>
                  <button
                    type="button"
                    onClick={() => onEditEvent(event)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium bg-white border border-slate-300 text-slate-800 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    Editar evento
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeEventStatus(event.id, event.status === 'open' ? 'closed' : 'open')
                    }
                    className="px-4 py-2 text-sm font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {event.status === 'open' ? 'Cerrar inscripción' : 'Reabrir inscripción'}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Main 2-column workspace: Roster + Registration Form */}
      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Registered teams table */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
                {sportMeta.teamTerm === 'Equipo' ? 'Equipos inscriptos' : 'Inscriptos'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                {event.registeredCount} de {event.maxTeams} cupos ocupados · Categorías:{' '}
                {event.categories.join(', ')}
              </p>
            </div>
            {isOwner && teams.length > 0 && (
              <button
                type="button"
                onClick={handleDownloadCsv}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Exportar CSV
              </button>
            )}
          </div>

          {loadingTeams ? (
            <div className="p-6 space-y-3" aria-busy="true">
              <div className="h-10 bg-slate-100 rounded animate-pulse" />
              <div className="h-10 bg-slate-100 rounded animate-pulse" />
              <div className="h-10 bg-slate-100 rounded animate-pulse" />
            </div>
          ) : teams.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm font-medium text-slate-800">
                Todavía no hay equipos inscriptos en este evento.
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Completá el formulario para reservar el primer cupo.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                    <th className="py-3 pl-6 pr-3">#</th>
                    <th className="py-3 px-3">{sportMeta.teamTerm}</th>
                    <th className="py-3 px-3">Categoría</th>
                    <th className="py-3 px-3">Responsable</th>
                    <th className="py-3 px-3 text-right">Cant.</th>
                    <th className="py-3 pl-3 pr-6 text-right">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {teams.map((team, idx) => {
                    const contact = contacts[team.id];
                    const canWithdraw =
                      Boolean(user) &&
                      !event.isDemo &&
                      (user?.uid === team.registeredByUid || isOwner);

                    return (
                      <tr key={team.id} className="hover:bg-slate-50/70 transition-colors align-top">
                        <td className="py-3.5 pl-6 pr-3 font-mono tabular-nums text-xs text-slate-400">
                          {idx + 1}
                        </td>
                        <td className="py-3.5 px-3">
                          <div className="font-semibold text-slate-900">{team.teamName}</div>
                          {team.city && (
                            <div className="text-xs text-slate-500">{team.city}</div>
                          )}
                          {team.players.length > 0 && (
                            <div className="text-xs text-slate-500 mt-1 line-clamp-2">
                              {team.players.join(', ')}
                            </div>
                          )}
                          {contact && (
                            <div className="mt-1.5 text-xs text-slate-600 font-mono tabular-nums flex items-center gap-1.5">
                              <Lock className="w-3 h-3 text-slate-400 shrink-0" aria-hidden="true" />
                              <span>
                                {contact.phone}
                                {contact.email ? ` · ${contact.email}` : ''}
                              </span>
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-3 text-slate-700 whitespace-nowrap">
                          {team.category}
                        </td>
                        <td className="py-3.5 px-3 text-slate-700">{team.captainName}</td>
                        <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-700">
                          {team.playerCount}
                        </td>
                        <td className="py-3.5 pl-3 pr-6 text-right">
                          <div className="flex flex-col items-end gap-1.5">
                            {isOwner ? (
                              <select
                                aria-label={`Estado de ${team.teamName}`}
                                value={team.status}
                                onChange={(e) =>
                                  onUpdateTeamStatus(event.id, team.id, e.target.value as TeamStatus)
                                }
                                className="text-xs font-medium bg-white border border-slate-200 rounded px-2 py-1 text-slate-800 cursor-pointer"
                              >
                                <option value="confirmed">Confirmado</option>
                                <option value="waitlist">Lista de espera</option>
                                <option value="pending">Pendiente</option>
                                <option value="cancelled">Cancelado</option>
                              </select>
                            ) : (
                              <span
                                className={`text-xs font-medium whitespace-nowrap ${
                                  team.status === 'confirmed'
                                    ? 'text-[#0F766E]'
                                    : team.status === 'waitlist'
                                      ? 'text-amber-700'
                                      : 'text-slate-500'
                                }`}
                              >
                                {TEAM_STATUS_LABELS[team.status]}
                              </span>
                            )}
                            {canWithdraw && (
                              <button
                                type="button"
                                onClick={() => onWithdrawTeam(event, team)}
                                aria-label={`Dar de baja a ${team.teamName}`}
                                className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-red-700 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" aria-hidden="true" />
                                Dar de baja
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {!isOwner && !event.isDemo && (
            <div className="px-6 py-3.5 border-t border-slate-100 bg-slate-50 text-xs text-slate-500 flex items-center gap-2">
              <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              Los teléfonos y correos de contacto son privados: solo los ve el organizador y cada equipo.
            </div>
          )}
        </section>

        {/* Right: Adaptive Registration Form */}
        <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
            Anotar {sportMeta.teamTerm.toLowerCase()}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {isClosed
              ? 'Las inscripciones para este evento están cerradas.'
              : isFull
                ? 'Se alcanzó el cupo máximo. Tu equipo ingresará en lista de espera.'
                : `Completá los datos para reservar un lugar en ${sportDisplay}.`}
          </p>

          {!isClosed && (
            <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
              <div>
                <label htmlFor="tm-name" className="block text-sm font-medium text-slate-800">
                  Nombre del {sportMeta.teamTerm.toLowerCase()} *
                </label>
                <input
                  id="tm-name"
                  type="text"
                  maxLength={80}
                  value={draft.teamName}
                  onChange={(e) => setDraft((prev) => ({ ...prev, teamName: e.target.value }))}
                  placeholder={sportMeta.teamPlaceholder}
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30 focus:border-[#0F766E]"
                />
                {errors.teamName && (
                  <p className="mt-1 text-xs text-red-700">{errors.teamName}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="tm-category" className="block text-sm font-medium text-slate-800">
                    Categoría *
                  </label>
                  <select
                    id="tm-category"
                    value={draft.category}
                    onChange={(e) => setDraft((prev) => ({ ...prev, category: e.target.value }))}
                    className="mt-1.5 w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30 focus:border-[#0F766E] cursor-pointer"
                  >
                    {(event.categories.length > 0
                      ? event.categories
                      : sportMeta.defaultCategories
                    ).map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                  {errors.category && (
                    <p className="mt-1 text-xs text-red-700">{errors.category}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="tm-count" className="block text-sm font-medium text-slate-800">
                    Cant. {sportMeta.membersTerm.toLowerCase()} *
                  </label>
                  <input
                    id="tm-count"
                    type="number"
                    min={1}
                    max={30}
                    value={draft.playerCount}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, playerCount: Number(e.target.value) || 0 }))
                    }
                    className="mt-1.5 w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30 focus:border-[#0F766E]"
                  />
                  {errors.playerCount && (
                    <p className="mt-1 text-xs text-red-700">{errors.playerCount}</p>
                  )}
                </div>
              </div>

              {/* Dynamic fee preview for selected category */}
              <div className="bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5 text-xs text-slate-700 tabular-nums">
                <div className="flex items-baseline justify-between gap-2">
                  <span>Arancel · {draft.category}</span>
                  <span className="font-semibold text-slate-900">
                    {feeEstimate.unitLabel}
                    {feeEstimate.unitLabel !== 'Gratuito' &&
                      feeEstimate.unitLabel !== 'A confirmar' &&
                      !/por\s+(persona|equipo)/i.test(feeEstimate.unitLabel) &&
                      ` ${feeEstimate.billingLabel}`}
                  </span>
                </div>
                {feeEstimate.totalLabel && (
                  <div className="mt-1 pt-1 border-t border-slate-200 flex items-baseline justify-between gap-2 text-[#0F766E] font-semibold">
                    <span>
                      Total estimado ({draft.playerCount}{' '}
                      {draft.playerCount === 1 ? 'persona' : 'personas'})
                    </span>
                    <span>{feeEstimate.totalLabel}</span>
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="tm-captain" className="block text-sm font-medium text-slate-800">
                  {sportMeta.captainTerm} *
                </label>
                <input
                  id="tm-captain"
                  type="text"
                  maxLength={80}
                  value={draft.captainName}
                  onChange={(e) => setDraft((prev) => ({ ...prev, captainName: e.target.value }))}
                  placeholder="Nombre y apellido"
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30 focus:border-[#0F766E]"
                />
                {errors.captainName && (
                  <p className="mt-1 text-xs text-red-700">{errors.captainName}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="tm-phone" className="block text-sm font-medium text-slate-800">
                    WhatsApp / Teléfono *
                  </label>
                  <input
                    id="tm-phone"
                    type="tel"
                    maxLength={30}
                    value={draft.phone}
                    onChange={(e) => setDraft((prev) => ({ ...prev, phone: e.target.value }))}
                    placeholder="Ej. 11 5555-0199"
                    className="mt-1.5 w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30 focus:border-[#0F766E]"
                  />
                  {errors.phone && <p className="mt-1 text-xs text-red-700">{errors.phone}</p>}
                </div>

                <div>
                  <label htmlFor="tm-city" className="block text-sm font-medium text-slate-800">
                    Ciudad o barrio
                  </label>
                  <input
                    id="tm-city"
                    type="text"
                    maxLength={60}
                    value={draft.city}
                    onChange={(e) => setDraft((prev) => ({ ...prev, city: e.target.value }))}
                    placeholder="Ej. Rosario"
                    className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30 focus:border-[#0F766E]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="tm-email" className="block text-sm font-medium text-slate-800">
                  Correo electrónico (privado)
                </label>
                <input
                  id="tm-email"
                  type="email"
                  maxLength={120}
                  value={draft.email}
                  onChange={(e) => setDraft((prev) => ({ ...prev, email: e.target.value }))}
                  placeholder="contacto@ejemplo.com"
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30 focus:border-[#0F766E]"
                />
                {errors.email && <p className="mt-1 text-xs text-red-700">{errors.email}</p>}
              </div>

              <div>
                <label htmlFor="tm-players" className="block text-sm font-medium text-slate-800">
                  Lista de {sportMeta.membersTerm.toLowerCase()} (opcional)
                </label>
                <textarea
                  id="tm-players"
                  rows={2}
                  value={draft.playersInput}
                  onChange={(e) => setDraft((prev) => ({ ...prev, playersInput: e.target.value }))}
                  placeholder="Nombres separados por coma o salto de línea"
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30 focus:border-[#0F766E]"
                />
              </div>

              <div>
                <label htmlFor="tm-notes" className="block text-sm font-medium text-slate-800">
                  Notas para el organizador (privado)
                </label>
                <input
                  id="tm-notes"
                  type="text"
                  maxLength={400}
                  value={draft.notes}
                  onChange={(e) => setDraft((prev) => ({ ...prev, notes: e.target.value }))}
                  placeholder={sportMeta.notesPlaceholder}
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30 focus:border-[#0F766E]"
                />
              </div>

              {demoNotice && (
                <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3.5 py-2.5 leading-relaxed">
                  {demoNotice}
                </p>
              )}
              {authNotice && (
                <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5 leading-relaxed">
                  {authNotice}
                </p>
              )}

              <button
                type="submit"
                disabled={submittingTeam}
                className="w-full py-3 px-4 text-sm font-semibold text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {submittingTeam
                  ? 'Registrando...'
                  : isFull
                    ? 'Anotar en lista de espera'
                    : event.isDemo
                      ? 'Confirmar inscripción (ejemplo)'
                      : user
                        ? 'Confirmar inscripción'
                        : 'Ingresar y confirmar'}
              </button>
            </form>
          )}
        </aside>
      </div>
    </div>
  );
}
