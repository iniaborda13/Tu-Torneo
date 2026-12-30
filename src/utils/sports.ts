import {
  DATE_PATTERN,
  LIMITS,
  type CategoryFee,
  type CoverFraming,
  type CreateEventDraft,
  type FeeBillingMode,
  type RegisterTeamDraft,
  type SportEvent,
  type SportId,
  type TeamContact,
  type TeamRegistration,
} from '../types';

export interface SportMeta {
  id: SportId;
  label: string;
  shortLabel: string;
  image: string | null;
  tagline: string;
  teamTerm: string;
  teamPlaceholder: string;
  captainTerm: string;
  membersTerm: string;
  defaultCategories: string[];
  defaultPlayerCount: number;
  categoryHint: string;
  notesPlaceholder: string;
}

export const HERO_IMAGE = '/src/assets/images/hero_multisport_1798642963240.jpg';

export interface CoverPreset {
  id: string;
  label: string;
  url: string;
}

export const COVER_PRESETS: CoverPreset[] = [
  { id: 'hero', label: 'Predio general', url: HERO_IMAGE },
  { id: 'basquet', label: 'Básquet', url: '/src/assets/images/sport_basquet_1798644518788.jpg' },
  { id: 'basquet3x3', label: 'Básquet 3x3', url: '/src/assets/images/sport_basquet_3x3_1798644519584.jpg' },
  { id: 'futbol', label: 'Fútbol', url: '/src/assets/images/sport_futbol_1798642963849.jpg' },
  { id: 'voley', label: 'Vóley', url: '/src/assets/images/sport_voley_1798642961699.jpg' },
  { id: 'hockey', label: 'Hockey', url: '/src/assets/images/sport_hockey_1798642962152.jpg' },
  { id: 'pesca', label: 'Pesca', url: '/src/assets/images/sport_pesca_1798642964368.jpg' },
  { id: 'newcom', label: 'Newcom', url: '/src/assets/images/sport_newcom_1798642962744.jpg' },
  { id: 'kayak', label: 'Kayak', url: '/src/assets/images/sport_kayak_1798644623398.jpg' },
  { id: 'tenis', label: 'Tenis', url: '/src/assets/images/sport_tenis_1798644623487.jpg' },
  { id: 'natacion', label: 'Natación', url: '/src/assets/images/sport_natacion_1798644625269.jpg' },
];

const BUILTIN_ASSET_PATTERN = /^\/src\/assets\/images\/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/;
const DATA_IMAGE_PATTERN = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

export function isValidCoverImage(value: string | undefined | null): boolean {
  if (!value) return true;
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (trimmed.length > LIMITS.coverImageMax) return false;
  if (BUILTIN_ASSET_PATTERN.test(trimmed)) return true;
  if (DATA_IMAGE_PATTERN.test(trimmed)) return true;
  if (trimmed.length <= LIMITS.coverImageUrlMax && trimmed.startsWith('https://')) {
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol === 'https:' && parsed.hostname.length > 0;
    } catch {
      return false;
    }
  }
  return false;
}

export const DEFAULT_COVER_FRAMING: CoverFraming = {
  x: 50,
  y: 50,
  zoom: 1,
  fit: 'cover',
};

function clampNumber(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, val));
}

export function sanitizeCoverFraming(raw?: Partial<CoverFraming> | null): CoverFraming {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_COVER_FRAMING };
  const x = Math.round(clampNumber(Number(raw.x ?? 50), 0, 100) * 10) / 10;
  const y = Math.round(clampNumber(Number(raw.y ?? 50), 0, 100) * 10) / 10;
  const zoom = Math.round(clampNumber(Number(raw.zoom ?? 1), 1, 3) * 100) / 100;
  const fit = raw.fit === 'contain' ? 'contain' : 'cover';
  return { x, y, zoom, fit };
}

export function applyCoverDragDelta(
  current: CoverFraming,
  deltaX: number,
  deltaY: number,
  containerWidth: number,
  containerHeight: number
): CoverFraming {
  const safeW = Math.max(1, containerWidth);
  const safeH = Math.max(1, containerHeight);
  const safeZoom = clampNumber(current.zoom, 1, 3);
  const nextX = current.x - (deltaX / safeW) * (100 / safeZoom);
  const nextY = current.y - (deltaY / safeH) * (100 / safeZoom);
  return sanitizeCoverFraming({ ...current, x: nextX, y: nextY });
}

export const SPORTS_ORDER: SportId[] = [
  'basquet',
  'basquet3x3',
  'futbol',
  'voley',
  'hockey',
  'pesca',
  'newcom',
  'kayak',
  'tenis',
  'natacion',
  'otros',
];

export const SPORTS_META: Record<SportId, SportMeta> = {
  basquet: {
    id: 'basquet',
    label: 'Básquet',
    shortLabel: 'Básquet',
    image: '/src/assets/images/sport_basquet_1798644518788.jpg',
    tagline: '5x5, primera, formativas y maxibásquet',
    teamTerm: 'Equipo',
    teamPlaceholder: 'Ej. Deportivo Centro',
    captainTerm: 'Capitán o delegado',
    membersTerm: 'Jugadores',
    defaultCategories: ['Primera masculino', 'Femenino', 'Maxibásquet +35'],
    defaultPlayerCount: 10,
    categoryHint: 'Ej. Primera, U19, Femenino, Maxi +35',
    notesPlaceholder: 'Ej. Color de camiseta alternativa o preferencia horaria',
  },
  basquet3x3: {
    id: 'basquet3x3',
    label: 'Básquet 3x3',
    shortLabel: 'Básquet 3x3',
    image: '/src/assets/images/sport_basquet_3x3_1798644519584.jpg',
    tagline: 'Media cancha, relámpago y urbano',
    teamTerm: 'Equipo',
    teamPlaceholder: 'Ej. Triple Esquina',
    captainTerm: 'Capitán o referente',
    membersTerm: 'Jugadores',
    defaultCategories: ['Libre masculino', 'Femenino', 'Mixto'],
    defaultPlayerCount: 4,
    categoryHint: 'Ej. Libre, Mixto, U18, Nocturno',
    notesPlaceholder: 'Ej. Color de pechera o disponibilidad de turno',
  },
  futbol: {
    id: 'futbol',
    label: 'Fútbol',
    shortLabel: 'Fútbol',
    image: '/src/assets/images/sport_futbol_1798642963849.jpg',
    tagline: 'Fútbol 5, 7, 11 y futsal',
    teamTerm: 'Equipo',
    teamPlaceholder: 'Ej. Los Halcones FC',
    captainTerm: 'Capitán o delegado',
    membersTerm: 'Jugadores',
    defaultCategories: ['Libre masculino', 'Femenino', 'Veteranos +35'],
    defaultPlayerCount: 8,
    categoryHint: 'Ej. Fútbol 5 Libre, Femenino, Sub-20',
    notesPlaceholder: 'Ej. Color de camiseta o preferencia de horario',
  },
  voley: {
    id: 'voley',
    label: 'Vóley',
    shortLabel: 'Vóley',
    image: '/src/assets/images/sport_voley_1798642961699.jpg',
    tagline: 'Indoor, beach y mixto',
    teamTerm: 'Equipo',
    teamPlaceholder: 'Ej. Saque Alto',
    captainTerm: 'Capitán o referente',
    membersTerm: 'Jugadores',
    defaultCategories: ['Mixto', 'Femenino', 'Masculino'],
    defaultPlayerCount: 6,
    categoryHint: 'Ej. Indoor Mixto, Beach duplas, Primera',
    notesPlaceholder: 'Ej. Color de camiseta o disponibilidad horaria',
  },
  hockey: {
    id: 'hockey',
    label: 'Hockey',
    shortLabel: 'Hockey',
    image: '/src/assets/images/sport_hockey_1798642962152.jpg',
    tagline: 'Césped, 7, indoor y mamis',
    teamTerm: 'Equipo',
    teamPlaceholder: 'Ej. Club Norte Hockey',
    captainTerm: 'Capitana o delegado',
    membersTerm: 'Jugadores',
    defaultCategories: ['Primera damas', 'Mamis hockey', 'Caballeros'],
    defaultPlayerCount: 11,
    categoryHint: 'Ej. Seven Damas, Mamis, Sub-19',
    notesPlaceholder: 'Ej. Juego de camisetas alternativo o arquería',
  },
  pesca: {
    id: 'pesca',
    label: 'Pesca',
    shortLabel: 'Pesca',
    image: '/src/assets/images/sport_pesca_1798642964368.jpg',
    tagline: 'Costa, embarcado y tríos',
    teamTerm: 'Equipo o pareja',
    teamPlaceholder: 'Ej. Barra del Río',
    captainTerm: 'Titular o responsable',
    membersTerm: 'Pescadores',
    defaultCategories: ['Costa individual', 'Trío embarcado', 'Pareja variada'],
    defaultPlayerCount: 2,
    categoryHint: 'Ej. Costa, Embarcado, Pejerrey, Variada',
    notesPlaceholder: 'Ej. Embarcación propia, sector o consulta',
  },
  newcom: {
    id: 'newcom',
    label: 'Newcom',
    shortLabel: 'Newcom',
    image: '/src/assets/images/sport_newcom_1798642962744.jpg',
    tagline: 'Mixto +40, +50, +60 y +70',
    teamTerm: 'Equipo',
    teamPlaceholder: 'Ej. Renacer Newcom',
    captainTerm: 'Delegado o capitán',
    membersTerm: 'Integrantes',
    defaultCategories: ['+50 Mixto', '+60 Mixto', '+70 Recreativo'],
    defaultPlayerCount: 8,
    categoryHint: 'Ej. +50 Competitivo, +60 Mixto, +70',
    notesPlaceholder: 'Ej. Viajamos desde otra localidad o consulta',
  },
  kayak: {
    id: 'kayak',
    label: 'Kayak',
    shortLabel: 'Kayak',
    image: '/src/assets/images/sport_kayak_1798644623398.jpg',
    tagline: 'Travesía, velocidad y maratón',
    teamTerm: 'Bote o equipo',
    teamPlaceholder: 'Ej. Remeros del Delta',
    captainTerm: 'Timonel o responsable',
    membersTerm: 'Palistas',
    defaultCategories: ['K1 individual', 'K2 doble', 'Travesía libre'],
    defaultPlayerCount: 1,
    categoryHint: 'Ej. K1, K2 Mixto, Travesía 10km, Master',
    notesPlaceholder: 'Ej. Embarcación propia, alquiler o chaleco',
  },
  tenis: {
    id: 'tenis',
    label: 'Tenis',
    shortLabel: 'Tenis',
    image: '/src/assets/images/sport_tenis_1798644623487.jpg',
    tagline: 'Singles, dobles y polvo de ladrillo',
    teamTerm: 'Jugador o pareja',
    teamPlaceholder: 'Ej. Dupla Lawn Club',
    captainTerm: 'Titular o referente',
    membersTerm: 'Jugadores',
    defaultCategories: ['Singles libre', 'Dobles caballeros', 'Dobles mixto'],
    defaultPlayerCount: 1,
    categoryHint: 'Ej. 3ra Singles, 4ta Dobles, Damas, +40',
    notesPlaceholder: 'Ej. Disponibilidad horaria o preferencia de cancha',
  },
  natacion: {
    id: 'natacion',
    label: 'Natación',
    shortLabel: 'Natación',
    image: '/src/assets/images/sport_natacion_1798644625269.jpg',
    tagline: 'Pileta, postas y aguas abiertas',
    teamTerm: 'Club o nadador',
    teamPlaceholder: 'Ej. Náutico Sur',
    captainTerm: 'Entrenador o responsable',
    membersTerm: 'Nadadores',
    defaultCategories: ['Posta 4x50 libre', 'Master individual', 'Juveniles'],
    defaultPlayerCount: 4,
    categoryHint: 'Ej. 50m Libre, Posta 4x50, Aguas abiertas 3km',
    notesPlaceholder: 'Ej. Tiempo estimado de inscripción o pruebas',
  },
  otros: {
    id: 'otros',
    label: 'Otros deportes',
    shortLabel: 'Otros',
    image: null,
    tagline: 'Básquet, pádel, rugby y más',
    teamTerm: 'Equipo o participante',
    teamPlaceholder: 'Ej. Dupla Sur',
    captainTerm: 'Responsable o capitán',
    membersTerm: 'Integrantes',
    defaultCategories: ['Única', 'Mixto', 'Libre'],
    defaultPlayerCount: 4,
    categoryHint: 'Ej. Pádel 6ta, Básquet 3x3, Atletismo',
    notesPlaceholder: 'Ej. Nivel de juego, horario o consulta',
  },
};

export function getSportDisplayName(sport: SportId, customSport?: string): string {
  if (sport === 'otros' && customSport && customSport.trim().length > 0) {
    return customSport.trim();
  }
  return SPORTS_META[sport].label;
}

export function formatEventDate(isoDate: string): string {
  if (!DATE_PATTERN.test(isoDate)) return isoDate;
  const [year, month, day] = isoDate.split('-').map(Number);
  const months = [
    'ene',
    'feb',
    'mar',
    'abr',
    'may',
    'jun',
    'jul',
    'ago',
    'sep',
    'oct',
    'nov',
    'dic',
  ];
  const monthLabel = months[month - 1] ?? '';
  return `${day} ${monthLabel} ${year}`;
}

export function parseListInput(raw: string, maxItems: number, maxItemLen: number): string[] {
  return raw
    .split(/[\n,;]+/)
    .map((item) => item.trim().slice(0, maxItemLen))
    .filter((item) => item.length > 0)
    .slice(0, maxItems);
}

export interface ValidationResult {
  ok: boolean;
  errors: Record<string, string>;
}

export function parseNumericAmount(priceText: string): number | null {
  const cleaned = priceText.trim().toLowerCase();
  if (!cleaned) return null;
  if (cleaned === 'gratuito' || cleaned === 'gratis' || cleaned === 'free') return 0;
  const digitsOnly = cleaned.replace(/[^0-9,.]/g, '');
  if (!digitsOnly) return null;
  // Support Argentine/Spanish thousands dot format ("$30.000", "$18.500,50")
  let normalized = digitsOnly;
  if (digitsOnly.includes('.') && digitsOnly.includes(',')) {
    normalized = digitsOnly.replace(/\./g, '').replace(',', '.');
  } else if (/^\d{1,3}(\.\d{3})+$/.test(digitsOnly)) {
    normalized = digitsOnly.replace(/\./g, '');
  } else {
    normalized = digitsOnly.replace(',', '.');
  }
  const num = Number(normalized);
  return Number.isFinite(num) && num >= 0 ? num : null;
}

export function formatCurrencyArs(amount: number): string {
  const rounded = Math.round(amount);
  if (rounded === 0) return 'Gratuito';
  return `$${rounded.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
}

export function formatBillingSuffix(billing: FeeBillingMode): string {
  return billing === 'persona' ? 'por persona' : 'por equipo';
}

export function computeEntryFeeSummary(
  categoryFees: CategoryFee[],
  fallbackFee = 'A confirmar',
  fallbackMode: FeeBillingMode = 'equipo'
): string {
  const valid = categoryFees.filter((c) => c.name.trim().length > 0);
  if (valid.length === 0) {
    const cleanFallback = fallbackFee.trim();
    if (!cleanFallback) return 'A confirmar';
    if (/por\s+(persona|equipo)/i.test(cleanFallback)) return cleanFallback;
    if (/^gratuito|gratis$/i.test(cleanFallback)) return 'Gratuito';
    return `${cleanFallback} ${formatBillingSuffix(fallbackMode)}`;
  }

  const normalized = valid.map((c) => {
    const rawPrice = c.price.trim();
    const num = parseNumericAmount(rawPrice);
    const labelPrice = rawPrice
      ? num !== null
        ? formatCurrencyArs(num)
        : rawPrice
      : 'A confirmar';
    return { ...c, num, labelPrice };
  });

  if (normalized.length === 1) {
    const single = normalized[0];
    if (single.labelPrice === 'Gratuito' || single.labelPrice === 'A confirmar') {
      return single.labelPrice;
    }
    return `${single.labelPrice} / ${single.billing}`;
  }

  const uniqueKeys = new Set(normalized.map((item) => `${item.labelPrice}|${item.billing}`));
  if (uniqueKeys.size === 1) {
    const first = normalized[0];
    if (first.labelPrice === 'Gratuito' || first.labelPrice === 'A confirmar') {
      return first.labelPrice;
    }
    return `${first.labelPrice} / ${first.billing}`;
  }

  const allNumeric = normalized.every((item) => item.num !== null);
  if (allNumeric) {
    const sorted = [...normalized].sort((a, b) => (a.num ?? 0) - (b.num ?? 0));
    const lowest = sorted[0];
    const billings = new Set(normalized.map((i) => i.billing));
    if (lowest.num === 0) {
      return billings.size === 1 ? `Desde gratis / ${lowest.billing}` : 'Según categoría';
    }
    return billings.size === 1
      ? `Desde ${formatCurrencyArs(lowest.num ?? 0)} / ${lowest.billing}`
      : `Desde ${formatCurrencyArs(lowest.num ?? 0)}`;
  }

  return 'Según categoría';
}

export function resolveCategoryFee(event: SportEvent, categoryName: string): CategoryFee {
  const match = event.categoryFees?.find(
    (item) => item.name.trim().toLowerCase() === categoryName.trim().toLowerCase()
  );
  if (match) return match;
  return {
    name: categoryName,
    price: event.entryFee || 'A confirmar',
    billing: event.feeMode ?? 'equipo',
  };
}

export function estimateRegistrationTotal(
  fee: CategoryFee,
  playerCount: number
): { unitLabel: string; billingLabel: string; totalLabel: string | null } {
  const rawPrice = fee.price.trim();
  const num = parseNumericAmount(rawPrice);
  const unitLabel = rawPrice
    ? num !== null
      ? formatCurrencyArs(num)
      : rawPrice
    : 'A confirmar';
  const billingLabel = formatBillingSuffix(fee.billing);

  if (fee.billing === 'persona' && num !== null && num > 0 && playerCount > 0) {
    const safeCount = Math.min(LIMITS.playerCountMax, Math.max(1, Math.round(playerCount)));
    return {
      unitLabel,
      billingLabel,
      totalLabel: formatCurrencyArs(num * safeCount),
    };
  }

  return { unitLabel, billingLabel, totalLabel: null };
}

export function validateEventDraft(draft: CreateEventDraft): ValidationResult {
  const errors: Record<string, string> = {};
  const title = draft.title.trim();
  if (title.length < LIMITS.titleMin) {
    errors.title = `Ingresá un título de al menos ${LIMITS.titleMin} caracteres.`;
  } else if (title.length > LIMITS.titleMax) {
    errors.title = `El título no puede superar los ${LIMITS.titleMax} caracteres.`;
  }

  if (draft.sport === 'otros' && draft.customSport.trim().length < 2) {
    errors.customSport = 'Indicá el nombre del deporte (ej. Pádel, Handball).';
  }

  const location = draft.location.trim();
  if (location.length < LIMITS.locationMin) {
    errors.location = 'Indicá el club, predio o ciudad del evento.';
  }

  if (!DATE_PATTERN.test(draft.date)) {
    errors.date = 'Elegí una fecha válida.';
  }

  const organizerName = draft.organizerName.trim();
  if (organizerName.length < LIMITS.organizerNameMin) {
    errors.organizerName = 'Indicá el nombre del organizador o club.';
  }

  if (!Number.isInteger(draft.maxTeams) || draft.maxTeams < LIMITS.maxTeamsMin || draft.maxTeams > LIMITS.maxTeamsMax) {
    errors.maxTeams = `El cupo debe estar entre ${LIMITS.maxTeamsMin} y ${LIMITS.maxTeamsMax} equipos.`;
  }

  const namedCategoryFees = draft.categoryFees.filter((c) => c.name.trim().length > 0);
  if (draft.categoryFees.length > 0 && namedCategoryFees.length === 0 && !draft.categoriesInput.trim()) {
    errors.categoryFees = 'Agregá al menos una categoría con su precio.';
  }

  if (draft.coverImage && !isValidCoverImage(draft.coverImage)) {
    errors.coverImage =
      'La foto de portada debe ser un enlace HTTPS válido o una imagen JPG, PNG o WebP menor a 150 KB.';
  }

  return { ok: Object.keys(errors).length === 0, errors };
}

export function validateTeamDraft(draft: RegisterTeamDraft): ValidationResult {
  const errors: Record<string, string> = {};

  if (draft.teamName.trim().length < LIMITS.teamNameMin) {
    errors.teamName = 'Ingresá el nombre de tu equipo.';
  }
  if (draft.category.trim().length < 1) {
    errors.category = 'Elegí o escribí una categoría.';
  }
  if (draft.captainName.trim().length < LIMITS.captainNameMin) {
    errors.captainName = 'Ingresá el nombre del responsable.';
  }
  if (draft.phone.trim().length < LIMITS.phoneMin) {
    errors.phone = 'Ingresá un teléfono o WhatsApp válido.';
  }
  if (draft.email.trim().length > 0 && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim())) {
    errors.email = 'El correo no tiene un formato válido.';
  }
  if (
    !Number.isInteger(draft.playerCount) ||
    draft.playerCount < LIMITS.playerCountMin ||
    draft.playerCount > LIMITS.playerCountMax
  ) {
    errors.playerCount = `Indicá entre ${LIMITS.playerCountMin} y ${LIMITS.playerCountMax} integrantes.`;
  }

  return { ok: Object.keys(errors).length === 0, errors };
}

export function sanitizeEventPayload(draft: CreateEventDraft) {
  const cleanCategoryFees: CategoryFee[] = draft.categoryFees
    .map((item) => ({
      name: item.name.trim().slice(0, LIMITS.categoryMax),
      price: item.price.trim().slice(0, LIMITS.categoryPriceMax),
      billing: (item.billing === 'persona' ? 'persona' : 'equipo') as FeeBillingMode,
    }))
    .filter((item) => item.name.length > 0)
    .slice(0, LIMITS.categoriesMaxCount);

  const parsedFallbackCategories = parseListInput(
    draft.categoriesInput,
    LIMITS.categoriesMaxCount,
    LIMITS.categoryMax
  );

  const finalCategoryFees: CategoryFee[] =
    cleanCategoryFees.length > 0
      ? cleanCategoryFees
      : (parsedFallbackCategories.length > 0
          ? parsedFallbackCategories
          : SPORTS_META[draft.sport].defaultCategories.slice(0, LIMITS.categoriesMaxCount)
        ).map((name) => ({
          name,
          price: draft.entryFee.trim().slice(0, LIMITS.categoryPriceMax),
          billing: draft.feeMode === 'persona' ? 'persona' : 'equipo',
        }));

  const categories = finalCategoryFees.map((c) => c.name);
  const entryFee = computeEntryFeeSummary(
    finalCategoryFees,
    draft.entryFee,
    draft.feeMode
  ).slice(0, LIMITS.entryFeeMax);

  const rawCover = (draft.coverImage ?? '').trim();
  const coverImage = rawCover && isValidCoverImage(rawCover) ? rawCover : '';
  const coverFraming = sanitizeCoverFraming(draft.coverFraming);

  return {
    title: draft.title.trim().slice(0, LIMITS.titleMax),
    sport: draft.sport,
    customSport:
      draft.sport === 'otros' ? draft.customSport.trim().slice(0, LIMITS.customSportMax) : '',
    description: draft.description.trim().slice(0, LIMITS.descriptionMax),
    location: draft.location.trim().slice(0, LIMITS.locationMax),
    date: draft.date.trim(),
    time: draft.time.trim().slice(0, LIMITS.timeMax),
    categories,
    entryFee,
    feeMode: finalCategoryFees[0]?.billing ?? draft.feeMode ?? 'equipo',
    categoryFees: finalCategoryFees,
    maxTeams: Math.min(LIMITS.maxTeamsMax, Math.max(LIMITS.maxTeamsMin, Math.round(draft.maxTeams))),
    organizerName: draft.organizerName.trim().slice(0, LIMITS.organizerNameMax),
    coverImage,
    coverFraming,
  };
}

export function sanitizeTeamPayload(draft: RegisterTeamDraft) {
  const players = parseListInput(draft.playersInput, LIMITS.playersMaxCount, LIMITS.playerNameMax);
  const clampedCount = Math.min(
    LIMITS.playerCountMax,
    Math.max(LIMITS.playerCountMin, Math.round(draft.playerCount))
  );
  return {
    teamName: draft.teamName.trim().slice(0, LIMITS.teamNameMax),
    category: draft.category.trim().slice(0, LIMITS.teamCategoryMax),
    captainName: draft.captainName.trim().slice(0, LIMITS.captainNameMax),
    city: draft.city.trim().slice(0, LIMITS.cityMax),
    players,
    playerCount: Math.max(clampedCount, players.length || clampedCount),
    phone: draft.phone.trim().slice(0, LIMITS.phoneMax),
    email: draft.email.trim().slice(0, LIMITS.emailMax),
    notes: draft.notes.trim().slice(0, LIMITS.notesMax),
  };
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildTeamsCsv(
  event: SportEvent,
  teams: TeamRegistration[],
  contactsByTeamId: Record<string, TeamContact>
): string {
  const headers = [
    'Evento',
    'Deporte',
    'Equipo',
    'Categoría',
    'Estado',
    'Responsable',
    'Ciudad',
    'Cantidad',
    'Integrantes',
    'Teléfono',
    'Correo',
    'Notas',
  ];
  const statusLabel: Record<string, string> = {
    confirmed: 'Confirmado',
    waitlist: 'Lista de espera',
    pending: 'Pendiente',
    cancelled: 'Cancelado',
  };
  const rows = teams.map((team) => {
    const contact = contactsByTeamId[team.id];
    return [
      event.title,
      getSportDisplayName(event.sport, event.customSport),
      team.teamName,
      team.category,
      statusLabel[team.status] ?? team.status,
      team.captainName,
      team.city,
      team.playerCount,
      team.players.join(' / '),
      contact?.phone ?? '',
      contact?.email ?? '',
      contact?.notes ?? '',
    ]
      .map(escapeCsvCell)
      .join(',');
  });
  return [headers.map(escapeCsvCell).join(','), ...rows].join('\n');
}

export function getEventStatusLabel(event: SportEvent): {
  label: string;
  tone: 'open' | 'full' | 'closed' | 'cancelled';
} {
  if (event.status === 'cancelled') return { label: 'Cancelado', tone: 'cancelled' };
  if (event.status === 'closed') return { label: 'Inscripción cerrada', tone: 'closed' };
  if (event.registeredCount >= event.maxTeams) return { label: 'Cupo completo · Espera', tone: 'full' };
  return { label: 'Inscripción abierta', tone: 'open' };
}
