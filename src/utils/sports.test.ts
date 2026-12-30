import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyCoverDragDelta,
  buildTeamsCsv,
  computeEntryFeeSummary,
  estimateRegistrationTotal,
  formatEventDate,
  getSportDisplayName,
  isValidCoverImage,
  parseNumericAmount,
  sanitizeCoverFraming,
  sanitizeEventPayload,
  sanitizeTeamPayload,
  validateEventDraft,
  validateTeamDraft,
} from './sports';
import type { SportEvent, TeamRegistration } from '../types';

test('getSportDisplayName uses custom sport name for otros', () => {
  assert.equal(getSportDisplayName('otros', 'Básquet 3x3'), 'Básquet 3x3');
  assert.equal(getSportDisplayName('otros', ''), 'Otros deportes');
  assert.equal(getSportDisplayName('pesca', ''), 'Pesca');
});

test('validateEventDraft requires customSport when sport is otros', () => {
  const result = validateEventDraft({
    title: 'Copa Verano',
    sport: 'otros',
    customSport: '',
    description: '',
    location: 'Club Central',
    date: '2027-02-10',
    time: '10:00',
    categoriesInput: '',
    categoryFees: [{ name: 'Única', price: '$15.000', billing: 'equipo' }],
    entryFee: '',
    feeMode: 'equipo',
    maxTeams: 16,
    organizerName: 'Club Central',
  });
  assert.equal(result.ok, false);
  assert.ok(result.errors.customSport);
});

test('sanitizeEventPayload trims and builds categoryFees summary', () => {
  const payload = sanitizeEventPayload({
    title: '  Torneo de Pesca  ',
    sport: 'pesca',
    customSport: 'ignored',
    description: 'Reglamento básico',
    location: 'Laguna Grande',
    date: '2027-04-05',
    time: '07:00',
    categoriesInput: '',
    categoryFees: [
      { name: 'Costa individual', price: '$10.000', billing: 'persona' },
      { name: 'Pareja variada', price: '$18.000', billing: 'equipo' },
    ],
    entryFee: '',
    feeMode: 'persona',
    maxTeams: 300,
    organizerName: 'Peña Sur',
  });
  assert.equal(payload.title, 'Torneo de Pesca');
  assert.equal(payload.customSport, '');
  assert.equal(payload.maxTeams, 200);
  assert.deepEqual(payload.categories, ['Costa individual', 'Pareja variada']);
  assert.equal(payload.entryFee, 'Desde $10.000');
  assert.equal(payload.categoryFees.length, 2);
});

test('parseNumericAmount handles ARS thousands separators and Gratuito', () => {
  assert.equal(parseNumericAmount('$30.000'), 30000);
  assert.equal(parseNumericAmount('18500'), 18500);
  assert.equal(parseNumericAmount('$12.500,50'), 12500.5);
  assert.equal(parseNumericAmount('Gratuito'), 0);
  assert.equal(parseNumericAmount('A confirmar'), null);
});

test('computeEntryFeeSummary summarizes uniform and varied category prices', () => {
  assert.equal(
    computeEntryFeeSummary([
      { name: 'Primera', price: '$30.000', billing: 'equipo' },
      { name: 'Femenino', price: '$30.000', billing: 'equipo' },
    ]),
    '$30.000 / equipo'
  );
  assert.equal(
    computeEntryFeeSummary([
      { name: 'Primera', price: '$35.000', billing: 'equipo' },
      { name: 'Femenino', price: '$25.000', billing: 'equipo' },
    ]),
    'Desde $25.000 / equipo'
  );
});

test('estimateRegistrationTotal multiplies per persona fees by playerCount', () => {
  const perPerson = estimateRegistrationTotal(
    { name: 'Posta 4x50', price: '$12.000', billing: 'persona' },
    4
  );
  assert.equal(perPerson.unitLabel, '$12.000');
  assert.equal(perPerson.billingLabel, 'por persona');
  assert.equal(perPerson.totalLabel, '$48.000');

  const perTeam = estimateRegistrationTotal(
    { name: 'Primera', price: '$35.000', billing: 'equipo' },
    10
  );
  assert.equal(perTeam.totalLabel, null);
  assert.equal(perTeam.billingLabel, 'por equipo');
});

test('validateTeamDraft flags missing required fields and invalid email', () => {
  const result = validateTeamDraft({
    teamName: 'A',
    category: '',
    captainName: '',
    city: '',
    playersInput: '',
    playerCount: 0,
    phone: '12',
    email: 'no-es-mail',
    notes: '',
  });
  assert.equal(result.ok, false);
  assert.ok(result.errors.teamName);
  assert.ok(result.errors.category);
  assert.ok(result.errors.captainName);
  assert.ok(result.errors.phone);
  assert.ok(result.errors.email);
  assert.ok(result.errors.playerCount);
});

test('sanitizeTeamPayload parses players and expands playerCount if needed', () => {
  const cleaned = sanitizeTeamPayload({
    teamName: '  Los Pinos  ',
    category: 'Libre',
    captainName: 'Ana Gómez',
    city: 'La Plata',
    playersInput: 'Ana Gómez, Luis Pérez\nSofía Ruiz; Marcos Díaz',
    playerCount: 2,
    phone: '221-555-0199',
    email: 'ana@example.com',
    notes: 'Camiseta azul',
  });
  assert.equal(cleaned.teamName, 'Los Pinos');
  assert.equal(cleaned.players.length, 4);
  assert.equal(cleaned.playerCount, 4);
});

test('buildTeamsCsv escapes commas and quotes correctly', () => {
  const ev: SportEvent = {
    id: 'e1',
    title: 'Copa "Norte", 2027',
    sport: 'futbol',
    customSport: '',
    description: '',
    location: 'Rosario',
    date: '2027-02-01',
    time: '',
    categories: ['Libre'],
    entryFee: '$10.000',
    maxTeams: 16,
    registeredCount: 1,
    status: 'open',
    organizerName: 'Club Norte',
    ownerId: 'u1',
  };
  const teams: TeamRegistration[] = [
    {
      id: 't1',
      eventId: 'e1',
      teamName: 'Los Tigres',
      category: 'Libre',
      captainName: 'Juan, Pérez',
      city: 'Rosario',
      players: ['Juan', 'Pedro'],
      playerCount: 2,
      status: 'confirmed',
      registeredByUid: 'u2',
    },
  ];
  const csv = buildTeamsCsv(ev, teams, {
    t1: {
      eventId: 'e1',
      teamId: 't1',
      eventOwnerId: 'u1',
      registeredByUid: 'u2',
      phone: '341-555-0101',
      email: 'juan@test.com',
      notes: '',
    },
  });
  assert.ok(csv.includes('"Copa ""Norte"", 2027"'));
  assert.ok(csv.includes('"Juan, Pérez"'));
  assert.ok(csv.includes('341-555-0101'));
});

test('formatEventDate formats ISO date to Spanish short format', () => {
  assert.equal(formatEventDate('2027-02-14'), '14 feb 2027');
});

test('isValidCoverImage accepts safe presets, https, and jpeg/png/webp data URLs only', () => {
  assert.equal(isValidCoverImage(''), true);
  assert.equal(isValidCoverImage('/src/assets/images/sport_futbol_1798642963849.jpg'), true);
  assert.equal(isValidCoverImage('https://example.com/portada.jpg'), true);
  assert.equal(isValidCoverImage('data:image/jpeg;base64,/9j/4AAQSkZJRg=='), true);
  assert.equal(isValidCoverImage('http://example.com/portada.jpg'), false);
  assert.equal(isValidCoverImage('javascript:alert(1)'), false);
  assert.equal(isValidCoverImage('data:image/svg+xml;base64,PHN2Zz4='), false);
});

test('sanitizeEventPayload preserves valid coverImage and clears unsafe coverImage', () => {
  const safe = sanitizeEventPayload({
    title: 'Copa Portada',
    sport: 'basquet',
    customSport: '',
    description: '',
    location: 'Club Unión',
    date: '2027-03-10',
    time: '19:00',
    categoriesInput: '',
    categoryFees: [{ name: 'Primera', price: '$25.000', billing: 'equipo' }],
    entryFee: '',
    feeMode: 'equipo',
    maxTeams: 12,
    organizerName: 'Club Unión',
    coverImage: 'https://example.com/banner.jpg',
  });
  assert.equal(safe.coverImage, 'https://example.com/banner.jpg');

  const unsafe = sanitizeEventPayload({
    title: 'Copa Portada',
    sport: 'basquet',
    customSport: '',
    description: '',
    location: 'Club Unión',
    date: '2027-03-10',
    time: '19:00',
    categoriesInput: '',
    categoryFees: [{ name: 'Primera', price: '$25.000', billing: 'equipo' }],
    entryFee: '',
    feeMode: 'equipo',
    maxTeams: 12,
    organizerName: 'Club Unión',
    coverImage: 'data:image/svg+xml;base64,PHN2Zz4=',
  });
  assert.equal(unsafe.coverImage, '');
});

test('sanitizeCoverFraming clamps coordinates, zoom, and fit mode', () => {
  assert.deepEqual(sanitizeCoverFraming(undefined), { x: 50, y: 50, zoom: 1, fit: 'cover' });
  assert.deepEqual(
    sanitizeCoverFraming({ x: -20, y: 180, zoom: 5, fit: 'contain' }),
    { x: 0, y: 100, zoom: 3, fit: 'contain' }
  );
  assert.deepEqual(
    sanitizeCoverFraming({ x: 35.44, y: 72.86, zoom: 1.556, fit: 'cover' }),
    { x: 35.4, y: 72.9, zoom: 1.56, fit: 'cover' }
  );
});

test('applyCoverDragDelta moves focal point opposite to pointer drag direction', () => {
  const start = { x: 50, y: 50, zoom: 1, fit: 'cover' as const };
  // Dragging photo DOWN (+50px on 200px tall box) reveals top -> y decreases to 25%
  const movedDown = applyCoverDragDelta(start, 0, 50, 320, 200);
  assert.equal(movedDown.y, 25);
  assert.equal(movedDown.x, 50);

  // At 2x zoom, dragging right by half width shifts x more precisely (-25%)
  const zoomed = applyCoverDragDelta({ x: 50, y: 50, zoom: 2, fit: 'cover' }, 160, 0, 320, 200);
  assert.equal(zoomed.x, 25);
  assert.equal(zoomed.y, 50);
});
