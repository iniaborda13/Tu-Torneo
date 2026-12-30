import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { Check, Search, X } from 'lucide-react';
import {
  createEvent,
  deleteEventByOwner,
  fetchAuthorizedTeamContacts,
  fetchEventById,
  fetchEventTeams,
  fetchEvents,
  fetchMyRegistrations,
  logoutUser,
  registerTeamAtomic,
  signInWithGoogle,
  subscribeAuth,
  testConnection,
  updateEventByOwner,
  updateEventStatus,
  updateTeamStatusByOwner,
  withdrawTeamAtomic,
} from './firebase';
import { SAMPLE_EVENTS, SAMPLE_TEAMS } from './data/sampleEvents';
import type {
  CreateEventDraft,
  EventStatus,
  RegisterTeamDraft,
  SportEvent,
  SportFilter,
  SportId,
  TeamContact,
  TeamRegistration,
  TeamStatus,
  UserRegistrationIndex,
} from './types';
import { filterAndRankEvents } from './utils/search';
import { HERO_IMAGE, SPORTS_META, SPORTS_ORDER } from './utils/sports';
import { Header, type ActiveView } from './components/Header';
import { EventCard } from './components/EventCard';
import { CreateEventModal } from './components/CreateEventModal';
import { EventDetailView } from './components/EventDetailView';
import { MyRegistrationsView } from './components/MyRegistrationsView';
import { AdBanner, StickyAdBar } from './components/AdBanner';

const ALL_TABS: { id: SportFilter; label: string }[] = [
  { id: 'todos', label: 'Todos' },
  ...SPORTS_ORDER.map((id) => ({ id, label: SPORTS_META[id].shortLabel })),
];

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [cloudEvents, setCloudEvents] = useState<SportEvent[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(true);
  const [eventsError, setEventsError] = useState<string | null>(null);

  const [activeView, setActiveView] = useState<ActiveView>('explore');
  const [sportFilter, setSportFilter] = useState<SportFilter>('todos');
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyOpen, setOnlyOpen] = useState(false);

  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [teams, setTeams] = useState<TeamRegistration[]>([]);
  const [contacts, setContacts] = useState<Record<string, TeamContact>>({});
  const [loadingTeams, setLoadingTeams] = useState(false);

  const [myRegistrations, setMyRegistrations] = useState<UserRegistrationIndex[]>([]);
  const [loadingMyRegs, setLoadingMyRegs] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<SportEvent | null>(null);
  const [submittingEvent, setSubmittingEvent] = useState(false);
  const [submittingTeam, setSubmittingTeam] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const [eventToDelete, setEventToDelete] = useState<SportEvent | null>(null);
  const [stickyAdVisible, setStickyAdVisible] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3200);
  }, []);

  const resolvedInitialLinkRef = useRef(false);
  const loadedTeamsEventIdRef = useRef<string | null>(null);

  const syncUrlEvent = useCallback((eventId: string | null) => {
    try {
      const url = new URL(window.location.href);
      if (eventId) {
        url.searchParams.set('evento', eventId);
      } else {
        url.searchParams.delete('evento');
      }
      window.history.replaceState({}, '', url.toString());
    } catch {
      // Ignore sandboxed iframe history restrictions
    }
  }, []);

  // Boot connection check & auth listener
  useEffect(() => {
    void testConnection();
    const unsub = subscribeAuth((u) => {
      setUser(u);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Load public events from Firestore
  const loadEvents = useCallback(async () => {
    setLoadingEvents(true);
    setEventsError(null);
    try {
      const list = await fetchEvents();
      setCloudEvents(list);
    } catch {
      setEventsError('No pudimos cargar los eventos publicados en la nube. Podés seguir explorando los ejemplos.');
    } finally {
      setLoadingEvents(false);
    }
  }, []);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  // Combined catalog: live cloud events first + example catalog
  const allEvents = useMemo(() => {
    const cloudIds = new Set(cloudEvents.map((e) => e.id));
    const demos = SAMPLE_EVENTS.filter((d) => !cloudIds.has(d.id));
    return [...cloudEvents, ...demos];
  }, [cloudEvents]);

  // Resolve direct link ?evento=<id> strictly once on initial load
  useEffect(() => {
    if (resolvedInitialLinkRef.current) return;
    const params = new URLSearchParams(window.location.search);
    const linkedId = params.get('evento');
    if (!linkedId) {
      resolvedInitialLinkRef.current = true;
      return;
    }

    const existingSample = SAMPLE_EVENTS.find((e) => e.id === linkedId);
    if (existingSample) {
      resolvedInitialLinkRef.current = true;
      setSelectedEventId(existingSample.id);
      setActiveView('event');
      return;
    }

    const existingCloud = cloudEvents.find((e) => e.id === linkedId);
    if (existingCloud) {
      resolvedInitialLinkRef.current = true;
      setSelectedEventId(existingCloud.id);
      setActiveView('event');
      return;
    }

    if (!loadingEvents) {
      resolvedInitialLinkRef.current = true;
      void fetchEventById(linkedId)
        .then((ev) => {
          if (ev) {
            setCloudEvents((prev) =>
              prev.some((p) => p.id === ev.id) ? prev : [ev, ...prev]
            );
            setSelectedEventId(ev.id);
            setActiveView('event');
          } else {
            syncUrlEvent(null);
          }
        })
        .catch(() => {
          syncUrlEvent(null);
        });
    }
  }, [cloudEvents, loadingEvents, syncUrlEvent]);

  const selectedEvent = useMemo(
    () => allEvents.find((e) => e.id === selectedEventId) ?? null,
    [allEvents, selectedEventId]
  );

  // Load teams & authorized contacts for selected event without collapsing table on auth changes
  useEffect(() => {
    if (!selectedEvent) {
      loadedTeamsEventIdRef.current = null;
      setTeams([]);
      setContacts({});
      return;
    }

    if (selectedEvent.isDemo) {
      loadedTeamsEventIdRef.current = selectedEvent.id;
      setTeams(SAMPLE_TEAMS[selectedEvent.id] ?? []);
      setContacts({});
      setLoadingTeams(false);
      return;
    }

    let cancelled = false;
    const isSameEvent = loadedTeamsEventIdRef.current === selectedEvent.id;
    if (!isSameEvent) {
      setLoadingTeams(true);
    }

    void (async () => {
      if (!isSameEvent) {
        try {
          const list = await fetchEventTeams(selectedEvent.id);
          if (!cancelled) {
            setTeams(list);
            loadedTeamsEventIdRef.current = selectedEvent.id;
          }
        } catch {
          if (!cancelled) setTeams([]);
        } finally {
          if (!cancelled) setLoadingTeams(false);
        }
      }

      if (authReady && user) {
        try {
          const isOwner = selectedEvent.ownerId === user.uid;
          const map = await fetchAuthorizedTeamContacts(selectedEvent.id, user.uid, isOwner);
          if (!cancelled) setContacts(map);
        } catch {
          if (!cancelled) setContacts({});
        }
      } else if (!cancelled) {
        setContacts({});
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [selectedEvent?.id, selectedEvent?.isDemo, selectedEvent?.ownerId, authReady, user]);

  // Load "Mis inscripciones" when visiting that view
  useEffect(() => {
    if (activeView !== 'my' || !authReady || !user) {
      if (!user) setMyRegistrations([]);
      return;
    }

    let cancelled = false;
    setLoadingMyRegs(true);
    void fetchMyRegistrations(user.uid)
      .then((list) => {
        if (!cancelled) setMyRegistrations(list);
      })
      .catch(() => {
        if (!cancelled) setMyRegistrations([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingMyRegs(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeView, authReady, user]);

  const rankedResults = useMemo(
    () => filterAndRankEvents(allEvents, sportFilter, searchQuery, { onlyOpen }),
    [allEvents, sportFilter, searchQuery, onlyOpen]
  );

  const myEvents = useMemo(
    () => (user ? cloudEvents.filter((ev) => ev.ownerId === user.uid) : []),
    [cloudEvents, user]
  );

  const handleSignIn = useCallback(async (): Promise<User | null> => {
    try {
      const signed = await signInWithGoogle();
      showToast(`Sesión iniciada como ${signed.displayName || signed.email}.`);
      return signed;
    } catch {
      showToast('No se pudo iniciar sesión con Google.');
      return null;
    }
  }, [showToast]);

  const handleSignOut = useCallback(async () => {
    await logoutUser();
    setContacts({});
    setMyRegistrations([]);
    showToast('Cerraste sesión.');
  }, [showToast]);

  const handleOpenEvent = useCallback(
    (eventId: string) => {
      setSelectedEventId(eventId);
      setActiveView('event');
      syncUrlEvent(eventId);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [syncUrlEvent]
  );

  const handleNavigateExplore = useCallback(() => {
    setActiveView('explore');
    setSelectedEventId(null);
    syncUrlEvent(null);
  }, [syncUrlEvent]);

  const handleCopyLink = useCallback(
    (eventId: string) => {
      const url = new URL(window.location.href);
      url.searchParams.set('evento', eventId);
      const link = url.toString();
      if (navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(link).catch(() => {});
      }
      showToast('Enlace directo copiado para compartir.');
    },
    [showToast]
  );

  const handleCreateOrEditEventSubmit = useCallback(
    async (
      draft: CreateEventDraft,
      activeUser: User,
      editingEventId?: string
    ): Promise<boolean> => {
      setSubmittingEvent(true);
      try {
        if (editingEventId) {
          const updated = await updateEventByOwner(editingEventId, draft);
          setCloudEvents((prev) =>
            prev.map((ev) =>
              ev.id === editingEventId ? { ...ev, ...updated, updatedAtMs: Date.now() } : ev
            )
          );
          setCreateOpen(false);
          setEditingEvent(null);
          showToast('Cambios del evento guardados.');
          return true;
        }
        const created = await createEvent(draft, activeUser);
        setCloudEvents((prev) => [created, ...prev]);
        setCreateOpen(false);
        setEditingEvent(null);
        setSelectedEventId(created.id);
        setActiveView('event');
        syncUrlEvent(created.id);
        showToast('Evento publicado. Ya podés buscarlo y compartir el enlace.');
        return true;
      } catch {
        showToast(
          editingEventId
            ? 'No se pudieron guardar los cambios. Revisá los datos e intentá de nuevo.'
            : 'No se pudo publicar el evento. Revisá los datos e intentá nuevamente.'
        );
        return false;
      } finally {
        setSubmittingEvent(false);
      }
    },
    [showToast, syncUrlEvent]
  );

  const handleOpenCreateModal = useCallback(() => {
    setEditingEvent(null);
    setCreateOpen(true);
  }, []);

  const handleOpenEditModal = useCallback((ev: SportEvent) => {
    setEditingEvent(ev);
    setCreateOpen(true);
  }, []);

  const handleRegisterTeam = useCallback(
    async (event: SportEvent, draft: RegisterTeamDraft, activeUser: User): Promise<boolean> => {
      setSubmittingTeam(true);
      try {
        const { team, contact, newRegisteredCount } = await registerTeamAtomic(
          event,
          draft,
          activeUser
        );
        setTeams((prev) => [...prev, team]);
        setContacts((prev) => ({ ...prev, [team.id]: contact }));
        setCloudEvents((prev) =>
          prev.map((ev) =>
            ev.id === event.id ? { ...ev, registeredCount: newRegisteredCount } : ev
          )
        );
        showToast(
          team.status === 'waitlist'
            ? 'Tu equipo quedó anotado en lista de espera.'
            : 'Inscripción confirmada.'
        );
        return true;
      } catch {
        showToast('No pudimos completar la inscripción. Verificá tu conexión e intentá de nuevo.');
        return false;
      } finally {
        setSubmittingTeam(false);
      }
    },
    [showToast]
  );

  const handleUpdateTeamStatus = useCallback(
    async (eventId: string, teamId: string, status: TeamStatus) => {
      try {
        await updateTeamStatusByOwner(eventId, teamId, status);
        setTeams((prev) => prev.map((t) => (t.id === teamId ? { ...t, status } : t)));
        showToast('Estado del equipo actualizado.');
      } catch {
        showToast('No se pudo actualizar el estado del equipo.');
      }
    },
    [showToast]
  );

  const handleWithdrawTeam = useCallback(
    async (event: SportEvent, team: TeamRegistration) => {
      if (!user) return;
      try {
        await withdrawTeamAtomic(
          event.id,
          team.id,
          team.registeredByUid,
          user.uid,
          event.registeredCount
        );
        setTeams((prev) => prev.filter((t) => t.id !== team.id));
        setContacts((prev) => {
          const next = { ...prev };
          delete next[team.id];
          return next;
        });
        setCloudEvents((prev) =>
          prev.map((ev) =>
            ev.id === event.id
              ? { ...ev, registeredCount: Math.max(0, ev.registeredCount - 1) }
              : ev
          )
        );
        setMyRegistrations((prev) => prev.filter((r) => r.id !== team.id));
        showToast('Equipo dado de baja.');
      } catch {
        showToast('No se pudo dar de baja al equipo.');
      }
    },
    [showToast, user]
  );

  const handleChangeEventStatus = useCallback(
    async (eventId: string, status: EventStatus) => {
      try {
        await updateEventStatus(eventId, status);
        setCloudEvents((prev) =>
          prev.map((ev) => (ev.id === eventId ? { ...ev, status } : ev))
        );
        showToast(status === 'open' ? 'Inscripción reabierta.' : 'Inscripción cerrada.');
      } catch {
        showToast('No se pudo cambiar el estado del evento.');
      }
    },
    [showToast]
  );

  const handleConfirmDeleteEvent = useCallback(async () => {
    if (!eventToDelete) return;
    try {
      await deleteEventByOwner(eventToDelete.id);
      setCloudEvents((prev) => prev.filter((ev) => ev.id !== eventToDelete.id));
      if (selectedEventId === eventToDelete.id) {
        setSelectedEventId(null);
        setActiveView('my');
        syncUrlEvent(null);
      }
      showToast('Evento eliminado.');
    } catch {
      showToast('No se pudo eliminar el evento.');
    } finally {
      setEventToDelete(null);
    }
  }, [eventToDelete, selectedEventId, showToast, syncUrlEvent]);

  const defaultCreateSport: SportId =
    activeView === 'event' && selectedEvent
      ? selectedEvent.sport
      : sportFilter === 'todos'
        ? 'basquet'
        : sportFilter;

  const handleNavigateSports = useCallback(() => {
    setActiveView('explore');
    setSelectedEventId(null);
    syncUrlEvent(null);
    window.setTimeout(() => {
      document.getElementById('deportes-tabs')?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  }, [syncUrlEvent]);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      <Header
        activeView={activeView}
        user={user}
        onNavigateExplore={handleNavigateExplore}
        onNavigateSports={handleNavigateSports}
        onOpenCreate={handleOpenCreateModal}
        onNavigateMy={() => {
          setActiveView('my');
          syncUrlEvent(null);
        }}
        onSignIn={() => void handleSignIn()}
        onSignOut={() => void handleSignOut()}
      />

      <main className="flex-1">
        {activeView === 'event' && selectedEvent ? (
          <EventDetailView
            event={selectedEvent}
            teams={teams}
            contacts={contacts}
            loadingTeams={loadingTeams}
            user={user}
            submittingTeam={submittingTeam}
            onBack={handleNavigateExplore}
            onSignIn={handleSignIn}
            onRegisterTeam={handleRegisterTeam}
            onUpdateTeamStatus={handleUpdateTeamStatus}
            onWithdrawTeam={handleWithdrawTeam}
            onChangeEventStatus={handleChangeEventStatus}
            onEditEvent={handleOpenEditModal}
            onCopyLink={handleCopyLink}
          />
        ) : activeView === 'my' ? (
          <MyRegistrationsView
            user={user}
            myEvents={myEvents}
            myRegistrations={myRegistrations}
            loading={loadingMyRegs}
            onSignIn={() => void handleSignIn()}
            onOpenEvent={handleOpenEvent}
            onOpenCreate={handleOpenCreateModal}
            onEditEvent={handleOpenEditModal}
            onCopyLink={handleCopyLink}
            onDeleteEvent={(ev) => setEventToDelete(ev)}
          />
        ) : (
          <>
            {/* Hero with fuzzy search */}
            <section className="relative bg-slate-900 overflow-hidden">
              {!heroImgFailed ? (
                <img
                  src={HERO_IMAGE}
                  alt="Predio deportivo al atardecer con partidos en juego"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="absolute inset-0 w-full h-full object-cover object-center"
                />
              ) : (
                <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-slate-800 to-[#0F766E]" />
              )}
              <div
                className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/65 to-slate-950/45"
                aria-hidden="true"
              />

              <div className="relative max-w-[1200px] mx-auto px-4 sm:px-6 py-14 sm:py-20">
                <div className="max-w-2xl">
                  <h1 className="font-display text-4xl sm:text-6xl font-bold text-white tracking-tight leading-[1.02] text-balance">
                    Encontrá tu torneo y anotá a tu equipo
                  </h1>
                  <p className="mt-4 text-base sm:text-lg text-slate-200 leading-relaxed max-w-xl">
                    Elegí un deporte o buscá por nombre aproximado del evento aunque no tengas el enlace directo.
                  </p>
                </div>

                {/* Primary fuzzy search bar */}
                <form
                  onSubmit={(e) => e.preventDefault()}
                  role="search"
                  aria-label="Buscar eventos por nombre aproximado"
                  className="mt-7 max-w-2xl"
                >
                  <label htmlFor="event-search" className="sr-only">
                    Buscar evento por nombre aproximado, deporte o ciudad
                  </label>
                  <div className="relative flex items-center bg-white rounded-xl border border-slate-200 shadow-lg shadow-slate-950/20">
                    <Search
                      className="w-5 h-5 text-slate-400 ml-4 shrink-0"
                      aria-hidden="true"
                    />
                    <input
                      id="event-search"
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Nombre del evento, deporte o ciudad..."
                      className="w-full py-3.5 px-3 text-sm sm:text-base text-slate-900 placeholder:text-slate-400 bg-transparent focus:outline-none"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="Limpiar búsqueda"
                        className="p-2 mr-2 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
                      >
                        <X className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </form>

                {/* Mobile quick nav links */}
                <div className="mt-5 flex md:hidden items-center gap-5 text-sm font-medium text-slate-200">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveView('my');
                      syncUrlEvent(null);
                    }}
                    className="underline underline-offset-4 cursor-pointer"
                  >
                    Mis inscripciones
                  </button>
                  {!user && (
                    <button
                      type="button"
                      onClick={() => void handleSignIn()}
                      className="underline underline-offset-4 cursor-pointer"
                    >
                      Ingresar con Google
                    </button>
                  )}
                </div>
              </div>
            </section>

            {/* Sport Selector Tabs Bar (Core requested starting control) */}
            <section id="deportes-tabs" className="bg-white border-b border-slate-200 scroll-mt-16">
              <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div
                  role="tablist"
                  aria-label="Filtrar eventos por deporte"
                  className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-1 sm:pb-0"
                >
                  {ALL_TABS.map((tab) => {
                    const active = sportFilter === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setSportFilter(tab.id)}
                        className={`px-3 py-1.5 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] ${
                          active
                            ? 'bg-slate-900 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80 hover:text-slate-900'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4 text-xs text-slate-600 shrink-0">
                  <label className="inline-flex items-center gap-2 cursor-pointer select-none whitespace-nowrap">
                    <input
                      type="checkbox"
                      checked={onlyOpen}
                      onChange={(e) => setOnlyOpen(e.target.checked)}
                      className="rounded border-slate-300 text-[#0F766E] focus:ring-[#0F766E]"
                    />
                    Solo abiertos
                  </label>
                  <span className="font-mono tabular-nums whitespace-nowrap">
                    {rankedResults.length}{' '}
                    {rankedResults.length === 1 ? 'evento' : 'eventos'}
                  </span>
                </div>
              </div>
            </section>

            {/* Directory Grid */}
            <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-7">
                <div>
                  <h2 className="font-display text-3xl font-bold text-slate-900 tracking-tight">
                    {sportFilter === 'todos'
                      ? 'Próximos eventos deportivos'
                      : `Eventos de ${SPORTS_META[sportFilter].label}`}
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    {searchQuery.trim()
                      ? `Mostrando coincidencias aproximadas para «${searchQuery.trim()}».`
                      : sportFilter === 'todos'
                        ? 'Elegí un deporte arriba o buscá el título del torneo para anotar a tu equipo.'
                        : SPORTS_META[sportFilter].tagline}
                  </p>
                </div>
                {(sportFilter !== 'todos' || searchQuery || onlyOpen) && (
                  <button
                    type="button"
                    onClick={() => {
                      setSportFilter('todos');
                      setSearchQuery('');
                      setOnlyOpen(false);
                    }}
                    className="text-sm font-medium text-[#0F766E] hover:text-[#115E59] whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
                  >
                    Ver todos los deportes
                  </button>
                )}
              </div>

              {eventsError && (
                <p className="mb-6 text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3">
                  {eventsError}
                </p>
              )}

              {loadingEvents && cloudEvents.length === 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {[0, 1, 2].map((idx) => (
                    <div
                      key={idx}
                      className="bg-white border border-slate-200 rounded-xl overflow-hidden animate-pulse"
                    >
                      <div className="aspect-[4/3] bg-slate-100" />
                      <div className="p-5 space-y-3">
                        <div className="h-3 w-28 bg-slate-100 rounded" />
                        <div className="h-5 w-3/4 bg-slate-100 rounded" />
                        <div className="h-3 w-1/2 bg-slate-100 rounded" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : rankedResults.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl px-6 py-16 text-center">
                  <h3 className="font-display text-3xl font-bold text-slate-900 tracking-tight">
                    No encontramos ese evento
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 max-w-md mx-auto">
                    Probá escribir menos palabras, revisar el deporte seleccionado o publicar vos mismo un nuevo evento con ese nombre.
                  </p>
                  <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setSportFilter('todos');
                        setSearchQuery('');
                        setOnlyOpen(false);
                      }}
                      className="px-4 py-2.5 text-sm font-medium text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      Limpiar búsqueda
                    </button>
                    <button
                      type="button"
                      onClick={handleOpenCreateModal}
                      className="px-4 py-2.5 text-sm font-semibold text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59] transition-colors cursor-pointer"
                    >
                      Publicar este evento
                    </button>
                  </div>
                </div>
              ) : (
                <div data-testid="events-grid" className="space-y-6">
                  {/* First event featured full-width with inline ad banner directly beneath */}
                  <EventCard
                    event={rankedResults[0].event}
                    featured
                    onSelect={(ev) => handleOpenEvent(ev.id)}
                  />

                  <AdBanner variant="inline" />

                  {rankedResults.length > 1 && (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {rankedResults.slice(1).map(({ event }) => (
                        <EventCard
                          key={event.id}
                          event={event}
                          onSelect={(ev) => handleOpenEvent(ev.id)}
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}
            </section>
          </>
        )}

        {/* End-of-page ad banner visible on every view */}
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-4 pb-8">
          <AdBanner variant="footer" />
        </div>
      </main>

      <footer
        className={`bg-white border-t border-slate-200 ${stickyAdVisible ? 'pb-16' : ''}`}
      >
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-sm text-slate-500">
          <div className="flex items-center gap-3">
            <span className="font-display text-lg font-bold text-slate-900">Tu Torneo</span>
            <span aria-hidden="true">·</span>
            <span>Inscripción abierta para básquet, 3x3, fútbol, vóley, hockey, pesca, newcom, kayak, tenis, natación y más.</span>
          </div>
          <button
            type="button"
            onClick={handleOpenCreateModal}
            className="font-medium text-slate-700 hover:text-[#0F766E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Organizar un evento
          </button>
        </div>
      </footer>

      {/* Create / Edit Event Modal */}
      <CreateEventModal
        open={createOpen}
        initialSport={defaultCreateSport}
        editingEvent={editingEvent}
        user={user}
        submitting={submittingEvent}
        onClose={() => {
          setCreateOpen(false);
          setEditingEvent(null);
        }}
        onSignIn={handleSignIn}
        onSubmit={handleCreateOrEditEventSubmit}
      />

      {/* Delete Event Confirmation Modal (replaces window.confirm) */}
      {eventToDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6">
            <h2
              id="delete-modal-title"
              className="font-display text-2xl font-bold text-slate-900"
            >
              Eliminar evento
            </h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              ¿Querés eliminar «{eventToDelete.title}»? Esta acción quitará el evento del buscador público.
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setEventToDelete(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 hover:text-slate-900 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDeleteEvent()}
                className="px-4 py-2 text-sm font-semibold text-white bg-red-700 rounded-lg hover:bg-red-800 cursor-pointer"
              >
                Eliminar evento
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Subtle Toast Feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed right-5 z-50 flex items-center gap-2 bg-slate-900 text-white text-sm font-medium px-4 py-3 rounded-lg shadow-lg transition-all ${
            stickyAdVisible ? 'bottom-20' : 'bottom-5'
          }`}
        >
          <Check className="w-4 h-4 text-teal-400 shrink-0" aria-hidden="true" />
          <span>{toast}</span>
        </div>
      )}

      {/* Fixed slim bottom ad bar */}
      {stickyAdVisible && <StickyAdBar onDismiss={() => setStickyAdVisible(false)} />}
    </div>
  );
}
