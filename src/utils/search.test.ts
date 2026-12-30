import test from 'node:test';
import assert from 'node:assert/strict';
import { filterAndRankEvents, levenshteinDistance, normalizeText } from './search';
import type { SportEvent } from '../types';

const sampleEvents: SportEvent[] = [
  {
    id: 'ev-1',
    title: 'Copa Primavera Fútbol 5 Nocturno',
    sport: 'futbol',
    customSport: '',
    description: 'Torneo relámpago en canchas sintéticas.',
    location: 'Predio Los Álamos, Córdoba',
    date: '2027-02-14',
    time: '19:00',
    categories: ['Libre', 'Femenino'],
    entryFee: '$30.000',
    maxTeams: 16,
    registeredCount: 10,
    status: 'open',
    organizerName: 'Liga Los Álamos',
    ownerId: 'u1',
  },
  {
    id: 'ev-2',
    title: 'Abierto de Pesca Variada Laguna Azul',
    sport: 'pesca',
    customSport: '',
    description: 'Competencia de costa y embarcado.',
    location: 'Laguna Azul, Entre Ríos',
    date: '2027-01-22',
    time: '06:30',
    categories: ['Costa', 'Trío embarcado'],
    entryFee: '$18.000',
    maxTeams: 40,
    registeredCount: 24,
    status: 'open',
    organizerName: 'Peña El Dorado',
    ownerId: 'u2',
  },
  {
    id: 'ev-3',
    title: 'Encuentro Regional Newcom +50 y +60',
    sport: 'newcom',
    customSport: '',
    description: 'Jornada mixta en dos canchas techadas.',
    location: 'Polideportivo Municipal, Tandil',
    date: '2027-03-08',
    time: '09:00',
    categories: ['+50 Mixto', '+60 Mixto'],
    entryFee: '$15.000',
    maxTeams: 12,
    registeredCount: 12,
    status: 'open',
    organizerName: 'Tandil Newcom',
    ownerId: 'u3',
  },
  {
    id: 'ev-4',
    title: 'Torneo Americano de Pádel Nocturno',
    sport: 'otros',
    customSport: 'Pádel',
    description: 'Cruces por zonas y eliminación directa.',
    location: 'Complejo Central, Rosario',
    date: '2027-01-30',
    time: '18:00',
    categories: ['6ta', '7ma'],
    entryFee: '$22.000',
    maxTeams: 16,
    registeredCount: 6,
    status: 'closed',
    organizerName: 'Central Pádel',
    ownerId: 'u4',
  },
];

test('normalizeText strips accents and punctuation', () => {
  assert.equal(normalizeText('Fútbol 5 — Córdoba!'), 'futbol 5 cordoba');
  assert.equal(normalizeText('  Pádel   Nocturno '), 'padel nocturno');
});

test('levenshteinDistance calculates edit distance accurately', () => {
  assert.equal(levenshteinDistance('primavera', 'primabera'), 1);
  assert.equal(levenshteinDistance('hockey', 'hockey'), 0);
  assert.equal(levenshteinDistance('pesca', 'peska'), 1);
});

test('fuzzy search finds events with typos and missing accents', () => {
  const results = filterAndRankEvents(sampleEvents, 'todos', 'cop primabera futbol');
  assert.equal(results.length > 0, true);
  assert.equal(results[0].event.id, 'ev-1');
});

test('fuzzy search finds custom sport events by approximate sport name', () => {
  const results = filterAndRankEvents(sampleEvents, 'otros', 'padel');
  assert.equal(results.length, 1);
  assert.equal(results[0].event.id, 'ev-4');
});

test('sport filter restricts results strictly', () => {
  const pescaOnly = filterAndRankEvents(sampleEvents, 'pesca', '');
  assert.equal(pescaOnly.length, 1);
  assert.equal(pescaOnly[0].event.id, 'ev-2');
});

test('partial prefix matches Newcom event', () => {
  const results = filterAndRankEvents(sampleEvents, 'todos', 'newc tandil');
  assert.equal(results.length, 1);
  assert.equal(results[0].event.id, 'ev-3');
});

test('gibberish query returns empty results', () => {
  const results = filterAndRankEvents(sampleEvents, 'todos', 'zzzzqqqxxx');
  assert.equal(results.length, 0);
});

test('onlyOpen option excludes closed events', () => {
  const results = filterAndRankEvents(sampleEvents, 'todos', '', { onlyOpen: true });
  assert.equal(results.some((r) => r.event.id === 'ev-4'), false);
  assert.equal(results.length, 3);
});

test('fuzzy search finds basquet and basquet 3x3 without accents', () => {
  const basketEvents: SportEvent[] = [
    ...sampleEvents,
    {
      id: 'ev-b1',
      title: 'Copa Verano Básquet 5x5',
      sport: 'basquet',
      customSport: '',
      description: 'Torneo 5x5.',
      location: 'Bahía Blanca',
      date: '2027-01-24',
      time: '17:00',
      categories: ['Primera'],
      entryFee: '$35.000',
      maxTeams: 12,
      registeredCount: 3,
      status: 'open',
      organizerName: 'Club Unión',
      ownerId: 'u5',
    },
    {
      id: 'ev-b2',
      title: 'Torneo Nocturno Básquet 3x3 Urbano',
      sport: 'basquet3x3',
      customSport: '',
      description: 'Torneo media cancha.',
      location: 'Santa Fe',
      date: '2027-01-27',
      time: '19:30',
      categories: ['Libre'],
      entryFee: '$16.000',
      maxTeams: 24,
      registeredCount: 2,
      status: 'open',
      organizerName: 'Liga Urbana',
      ownerId: 'u6',
    },
  ];
  const r3x3 = filterAndRankEvents(basketEvents, 'basquet3x3', 'basquet 3x3');
  assert.equal(r3x3.length, 1);
  assert.equal(r3x3[0].event.id, 'ev-b2');

  const r5x5 = filterAndRankEvents(basketEvents, 'basquet', 'baskt verano');
  assert.equal(r5x5.length, 1);
  assert.equal(r5x5[0].event.id, 'ev-b1');
});

test('fuzzy search finds kayak, tenis, and natacion without accents', () => {
  const moreEvents: SportEvent[] = [
    ...sampleEvents,
    {
      id: 'ev-k1',
      title: 'Regata de Kayak Travesía 10K Río Manso',
      sport: 'kayak',
      customSport: '',
      description: 'Travesía.',
      location: 'Tigre',
      date: '2027-02-28',
      time: '08:00',
      categories: ['K1'],
      entryFee: '$19.000',
      maxTeams: 35,
      registeredCount: 2,
      status: 'open',
      organizerName: 'Club de Remo',
      ownerId: 'u7',
    },
    {
      id: 'ev-t1',
      title: 'Abierto de Tenis Polvo de Ladrillo Copa Sur',
      sport: 'tenis',
      customSport: '',
      description: 'Singles.',
      location: 'Mar del Plata',
      date: '2027-03-01',
      time: '09:00',
      categories: ['Singles'],
      entryFee: '$24.000',
      maxTeams: 32,
      registeredCount: 2,
      status: 'open',
      organizerName: 'Lawn Tennis',
      ownerId: 'u8',
    },
    {
      id: 'ev-n1',
      title: 'Torneo de Natación Postas y Master 25m',
      sport: 'natacion',
      customSport: '',
      description: 'Pileta.',
      location: 'Neuquén',
      date: '2027-03-21',
      time: '08:30',
      categories: ['Posta 4x50'],
      entryFee: '$14.000',
      maxTeams: 24,
      registeredCount: 2,
      status: 'open',
      organizerName: 'Escuela Municipal',
      ownerId: 'u9',
    },
  ];
  assert.equal(filterAndRankEvents(moreEvents, 'kayak', 'kayak tigre')[0]?.event.id, 'ev-k1');
  assert.equal(filterAndRankEvents(moreEvents, 'tenis', 'polvo ladrillo')[0]?.event.id, 'ev-t1');
  assert.equal(filterAndRankEvents(moreEvents, 'natacion', 'natacion master')[0]?.event.id, 'ev-n1');
});


