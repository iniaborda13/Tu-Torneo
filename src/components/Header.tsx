import type { User } from 'firebase/auth';
import { LogOut } from 'lucide-react';

export type ActiveView = 'explore' | 'my' | 'event';

interface HeaderProps {
  activeView: ActiveView;
  user: User | null;
  onNavigateExplore: () => void;
  onNavigateSports: () => void;
  onOpenCreate: () => void;
  onNavigateMy: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
}

export function Header({
  activeView,
  user,
  onNavigateExplore,
  onNavigateSports,
  onOpenCreate,
  onNavigateMy,
  onSignIn,
  onSignOut,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Single wordmark element */}
        <button
          type="button"
          onClick={onNavigateExplore}
          className="font-display text-2xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] rounded-sm"
        >
          Tu Torneo
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="Navegación principal"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
        >
          <button
            type="button"
            onClick={onNavigateExplore}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeView === 'explore' || activeView === 'event'
                ? 'border-[#0F766E] text-slate-900'
                : 'border-transparent hover:text-slate-900 hover:border-slate-300'
            }`}
          >
            Explorar
          </button>
          <button
            type="button"
            onClick={onNavigateSports}
            className="py-1 border-b-2 border-transparent hover:text-slate-900 hover:border-slate-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Deportes
          </button>
          <button
            type="button"
            onClick={onNavigateMy}
            className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeView === 'my'
                ? 'border-[#0F766E] text-slate-900'
                : 'border-transparent hover:text-slate-900 hover:border-slate-300'
            }`}
          >
            Mis inscripciones
          </button>
        </nav>

        {/* Zone 3: 1 primary action (plus compact sign-out when logged in) */}
        <div className="flex items-center gap-3 shrink-0">
          {user ? (
            <button
              type="button"
              onClick={onSignOut}
              aria-label={`Cerrar sesión de ${user.displayName || user.email || 'usuario'}`}
              title={`Sesión: ${user.displayName || user.email || ''}`}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="max-w-[120px] truncate">{user.displayName?.split(' ')[0] || 'Cuenta'}</span>
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="hidden sm:inline-flex items-center px-2.5 py-1.5 text-sm font-medium text-slate-700 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Ingresar
            </button>
          )}
          <button
            type="button"
            onClick={onOpenCreate}
            className="px-4 py-2 text-sm font-semibold text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#0F766E]"
          >
            Publicar evento
          </button>
        </div>
      </div>
    </header>
  );
}
