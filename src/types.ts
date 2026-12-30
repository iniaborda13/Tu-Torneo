export type SportId =
  | 'basquet'
  | 'basquet3x3'
  | 'futbol'
  | 'voley'
  | 'hockey'
  | 'pesca'
  | 'newcom'
  | 'kayak'
  | 'tenis'
  | 'natacion'
  | 'otros';

export type SportFilter = 'todos' | SportId;

export type EventStatus = 'open' | 'closed' | 'cancelled';

export type TeamStatus = 'confirmed' | 'waitlist' | 'pending' | 'cancelled';

export type FeeBillingMode = 'equipo' | 'persona';

export interface CategoryFee {
  name: string;
  price: string;
  billing: FeeBillingMode;
}

export type CoverFitMode = 'cover' | 'contain';

export interface CoverFraming {
  x: number; // 0..100 horizontal focal percentage
  y: number; // 0..100 vertical focal percentage
  zoom: number; // 1..3 scale factor
  fit: CoverFitMode;
}

export const LIMITS = {
  titleMin: 3,
  titleMax: 100,
  customSportMax: 40,
  descriptionMax: 1200,
  locationMin: 2,
  locationMax: 120,
  timeMax: 10,
  categoriesMaxCount: 8,
  categoryMax: 40,
  entryFeeMax: 60,
  categoryPriceMax: 30,
  coverImageMax: 160000,
  coverImageUrlMax: 500,
  maxTeamsMin: 2,
  maxTeamsMax: 200,
  organizerNameMin: 2,
  organizerNameMax: 80,
  teamNameMin: 2,
  teamNameMax: 80,
  teamCategoryMax: 50,
  captainNameMin: 2,
  captainNameMax: 80,
  cityMax: 60,
  playersMaxCount: 25,
  playerNameMax: 80,
  playerCountMin: 1,
  playerCountMax: 30,
  phoneMin: 5,
  phoneMax: 30,
  emailMax: 120,
  notesMax: 400,
} as const;

export const DATE_PATTERN = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
export const VALID_ID_PATTERN = /^[a-zA-Z0-9_-]+$/;

export interface SportEvent {
  id: string;
  title: string;
  sport: SportId;
  customSport: string;
  description: string;
  location: string;
  date: string; // YYYY-MM-DD
  time: string;
  categories: string[];
  entryFee: string;
  feeMode?: FeeBillingMode;
  categoryFees?: CategoryFee[];
  maxTeams: number;
  registeredCount: number;
  status: EventStatus;
  organizerName: string;
  ownerId: string;
  coverImage?: string;
  coverFraming?: CoverFraming;
  isDemo?: boolean;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface TeamRegistration {
  id: string;
  eventId: string;
  teamName: string;
  category: string;
  captainName: string;
  city: string;
  players: string[];
  playerCount: number;
  status: TeamStatus;
  registeredByUid: string;
  createdAtMs?: number;
}

export interface TeamContact {
  eventId: string;
  teamId: string;
  eventOwnerId: string;
  registeredByUid: string;
  phone: string;
  email: string;
  notes: string;
}

export interface UserRegistrationIndex {
  id: string;
  userId: string;
  eventId: string;
  eventTitle: string;
  sport: SportId;
  customSport: string;
  eventDate: string;
  teamName: string;
  category: string;
  status: TeamStatus;
  createdAtMs?: number;
}

export interface CreateEventDraft {
  title: string;
  sport: SportId;
  customSport: string;
  description: string;
  location: string;
  date: string;
  time: string;
  categoriesInput: string;
  categoryFees: CategoryFee[];
  entryFee: string;
  feeMode: FeeBillingMode;
  maxTeams: number;
  organizerName: string;
  coverImage?: string;
  coverFraming?: CoverFraming;
}

export interface RegisterTeamDraft {
  teamName: string;
  category: string;
  captainName: string;
  city: string;
  playersInput: string;
  playerCount: number;
  phone: string;
  email: string;
  notes: string;
}
