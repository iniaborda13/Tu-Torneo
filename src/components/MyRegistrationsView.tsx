import type { User } from 'firebase/auth';
import { ArrowUpRight, Pencil, Share2, Trash2 } from 'lucide-react';
import type { SportEvent, UserRegistrationIndex } from '../types';
import { formatEventDate, getEventStatusLabel, getSportDisplayName } from '../utils/sports';

interface MyRegistrationsViewProps {
  user: User | null;
  myEvents: SportEvent[];
  myRegistrations: UserRegistrationIndex[];
  loading: boolean;
  onSignIn: () => void;
  onOpenEvent: (eventId: string) => void;
  onOpenCreate: () => void;
  onEditEvent: (event: SportEvent) => void;
  onCopyLink: (eventId: string) => void;
  onDeleteEvent: (event: SportEvent) => void;
}

const REG_STATUS_LABEL: Record<string, string> = {
  confirmed: 'Confirmado',
  waitlist: 'Lista de espera',
  pending: 'Pendiente',
  cancelled: 'Cancelado',
};

export function MyRegistrationsView({
  user,
  myEvents,
  myRegistrations,
  loading,
  onSignIn,
  onOpenEvent,
  onOpenCreate,
  onEditEvent,
  onCopyLink,
  onDeleteEvent,
}: MyRegistrationsViewProps) {
  if (!user) {
    return (
      <div className="max-w-[720px] mx-auto px-4 sm:px-6 py-16 text-center">
        <h1 className="font-display text-4xl font-bold text-slate-900 tracking-tight">
          Mis eventos e inscripciones
        </h1>
        <p className="mt-3 text-base text-slate-600 leading-relaxed">
          Ingresá con tu cuenta de Google para administrar los torneos que creaste, copiar sus enlaces directos y revisar en qué eventos anotaste a tus equipos.
        </p>
        <button
          type="button"
          onClick={onSignIn}
          className="mt-6 px-6 py-3 text-sm font-semibold text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59] transition-colors cursor-pointer"
        >
          Ingresar con Google
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-[1000px] mx-auto px-4 sm:px-6 py-10 space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="font-display text-4xl font-bold text-slate-900 tracking-tight">
            Mis eventos e inscripciones
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Sesión iniciada como {user.displayName || user.email}
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenCreate}
          className="px-4 py-2.5 text-sm font-semibold text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Publicar evento
        </button>
      </div>

      {/* Created Events */}
      <section>
        <h2 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
          Eventos que organizás ({myEvents.length})
        </h2>
        {myEvents.length === 0 ? (
          <div className="mt-4 bg-white border border-slate-200 rounded-xl p-8 text-center">
            <p className="text-sm text-slate-600">
              Todavía no publicaste ningún evento deportivo.
            </p>
            <button
              type="button"
              onClick={onOpenCreate}
              className="mt-4 px-4 py-2 text-sm font-semibold text-[#0F766E] border border-[#0F766E]/30 rounded-lg hover:bg-[#0F766E]/5 transition-colors cursor-pointer"
            >
              Crear mi primer evento
            </button>
          </div>
        ) : (
          <div className="mt-4 bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
            {myEvents.map((ev) => {
              const status = getEventStatusLabel(ev);
              return (
                <div
                  key={ev.id}
                  className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <p className="text-xs text-slate-500 flex flex-wrap items-center gap-x-1.5">
                      <span className="font-medium text-slate-800">
                        {getSportDisplayName(ev.sport, ev.customSport)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{formatEventDate(ev.date)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {ev.registeredCount}/{ev.maxTeams} cupos
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className={status.tone === 'open' ? 'text-[#0F766E]' : 'text-slate-600'}>
                        {status.label}
                      </span>
                    </p>
                    <h3 className="mt-1 text-base font-semibold text-slate-900">{ev.title}</h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onCopyLink(ev.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Enlace
                    </button>
                    {ev.status !== 'cancelled' && (
                      <button
                        type="button"
                        onClick={() => onEditEvent(ev)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        Editar
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onOpenEvent(ev.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      Administrar
                      <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteEvent(ev)}
                      aria-label={`Eliminar evento ${ev.title}`}
                      className="p-1.5 text-slate-400 hover:text-red-700 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Registered Teams */}
      <section>
        <h2 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
          Equipos que anotaste ({myRegistrations.length})
        </h2>
        {loading ? (
          <div className="mt-4 h-20 bg-slate-100 rounded-xl animate-pulse" />
        ) : myRegistrations.length === 0 ? (
          <div className="mt-4 bg-white border border-slate-200 rounded-xl p-8 text-center">
            <p className="text-sm text-slate-600">
              Aún no registraste ningún equipo en eventos activos.
            </p>
          </div>
        ) : (
          <div className="mt-4 bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
            {myRegistrations.map((item) => (
              <div
                key={item.id}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div>
                  <p className="text-xs text-slate-500 flex flex-wrap items-center gap-x-1.5">
                    <span className="font-medium text-slate-800">
                      {getSportDisplayName(item.sport, item.customSport)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{formatEventDate(item.eventDate)}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        item.status === 'confirmed' ? 'text-[#0F766E] font-medium' : 'text-amber-700 font-medium'
                      }
                    >
                      {REG_STATUS_LABEL[item.status] ?? item.status}
                    </span>
                  </p>
                  <h3 className="mt-1 text-base font-semibold text-slate-900">
                    {item.teamName} — {item.eventTitle}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">Categoría: {item.category}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenEvent(item.eventId)}
                  className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-semibold text-[#0F766E] border border-[#0F766E]/30 rounded-lg hover:bg-[#0F766E]/5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Ver evento
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
