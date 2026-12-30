import { ArrowUpRight } from 'lucide-react';
import type { SportEvent } from '../types';
import { formatEventDate, getEventStatusLabel, getSportDisplayName } from '../utils/sports';
import { SportArt } from './SportArt';

interface EventCardProps {
  event: SportEvent;
  onSelect: (event: SportEvent) => void;
  featured?: boolean;
}

export function EventCard({ event, onSelect, featured = false }: EventCardProps) {
  const sportLabel = getSportDisplayName(event.sport, event.customSport);
  const statusInfo = getEventStatusLabel(event);
  const fillPct = Math.min(100, Math.round((event.registeredCount / Math.max(1, event.maxTeams)) * 100));

  const statusTextClass =
    statusInfo.tone === 'open'
      ? 'text-[#0F766E]'
      : statusInfo.tone === 'full'
        ? 'text-amber-700'
        : 'text-slate-500';

  return (
    <article
      className={`group bg-white border border-slate-200 rounded-xl overflow-hidden transition-colors duration-150 hover:border-slate-300 ${
        featured ? 'grid grid-cols-1 md:grid-cols-12 items-stretch' : 'flex flex-col'
      }`}
    >
      <div
        className={`w-full overflow-hidden bg-slate-100 ${
          featured ? 'md:col-span-5 aspect-[4/3] md:aspect-auto md:min-h-[240px]' : 'aspect-[4/3]'
        }`}
      >
        <div className="w-full h-full transition-transform duration-300 group-hover:scale-[1.03]">
          <SportArt
            sport={event.sport}
            customSport={event.customSport}
            coverImage={event.coverImage}
            coverFraming={event.coverFraming}
          />
        </div>
      </div>

      <div className={`flex-1 flex flex-col ${featured ? 'md:col-span-7 p-6 sm:p-7' : 'p-5'}`}>
        {/* Quiet unboxed metadata line */}
        <p className="text-xs font-medium text-slate-500 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
          <span className="text-slate-800">{sportLabel}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{formatEventDate(event.date)}</span>
          {event.isDemo && (
            <>
              <span aria-hidden="true">·</span>
              <span>Ejemplo</span>
            </>
          )}
        </p>

        <h3 className="mt-2 text-lg font-semibold leading-snug text-slate-900 line-clamp-2">
          <button
            type="button"
            onClick={() => onSelect(event)}
            className="text-left hover:text-[#0F766E] transition-colors cursor-pointer focus-visible:outline-none focus-visible:underline"
          >
            {event.title}
          </button>
        </h3>

        <p className="mt-1.5 text-sm text-slate-600 line-clamp-1">{event.location}</p>

        <div className="mt-auto pt-5">
          <div className="flex items-baseline justify-between gap-2 text-xs">
            <span className={`font-medium ${statusTextClass}`}>{statusInfo.label}</span>
            <span className="font-mono tabular-nums text-slate-600">
              {event.registeredCount}/{event.maxTeams} cupos
            </span>
          </div>
          <div
            className="mt-2 h-1 w-full bg-slate-100 rounded-full overflow-hidden"
            aria-hidden="true"
          >
            <div
              className={`h-full transition-all duration-300 ${
                statusInfo.tone === 'full' ? 'bg-amber-600' : 'bg-[#0F766E]'
              }`}
              style={{ width: `${fillPct}%` }}
            />
          </div>

          <div className="mt-4 pt-3.5 border-t border-slate-100 flex items-center justify-between gap-2">
            <span className="text-xs text-slate-600 truncate tabular-nums font-medium">
              {event.entryFee}
            </span>
            <button
              type="button"
              onClick={() => onSelect(event)}
              aria-label={`Ver y anotar equipo en ${event.title}`}
              className="inline-flex items-center gap-1 text-sm font-semibold text-[#0F766E] hover:text-[#115E59] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Ver y anotar
              <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
