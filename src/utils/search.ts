import type { SportEvent, SportFilter } from '../types';
import { getSportDisplayName } from './sports';

/**
 * Removes diacritics, lowercases, and collapses punctuation into single spaces
 * so users searching without accents or exact punctuation still find events.
 */
export function normalizeText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j += 1) prev[j] = j;

  for (let i = 1; i <= a.length; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j += 1) prev[j] = curr[j];
  }
  return prev[b.length];
}

function tokenMatchScore(queryToken: string, candidateTokens: string[]): number {
  let best = 0;
  for (const token of candidateTokens) {
    if (token === queryToken) {
      return 1;
    }
    if (token.startsWith(queryToken) && queryToken.length >= 2) {
      best = Math.max(best, 0.9);
      continue;
    }
    if (queryToken.length >= 3 && token.includes(queryToken)) {
      best = Math.max(best, 0.8);
      continue;
    }
    if (queryToken.length >= 3 && token.length >= 3) {
      const dist = levenshteinDistance(queryToken, token);
      const maxLen = Math.max(queryToken.length, token.length);
      const maxAllowed = maxLen <= 4 ? 1 : maxLen <= 7 ? 2 : 3;
      if (dist <= maxAllowed) {
        const similarity = 1 - dist / maxLen;
        best = Math.max(best, similarity * 0.85);
      }
    }
  }
  return best;
}

export function scoreEventMatch(event: SportEvent, rawQuery: string): number {
  const query = normalizeText(rawQuery);
  if (!query) return 1;

  const titleNorm = normalizeText(event.title);
  const sportNorm = normalizeText(getSportDisplayName(event.sport, event.customSport));
  const locationNorm = normalizeText(event.location);
  const organizerNorm = normalizeText(event.organizerName);
  const categoriesNorm = normalizeText(event.categories.join(' '));

  if (titleNorm === query) return 100;

  let score = 0;
  if (titleNorm.includes(query)) {
    score += 65 + (titleNorm.startsWith(query) ? 20 : 0);
  } else if (sportNorm.includes(query)) {
    score += 50;
  } else if (locationNorm.includes(query)) {
    score += 40;
  } else if (organizerNorm.includes(query) || categoriesNorm.includes(query)) {
    score += 30;
  }

  const queryTokens = query.split(' ').filter(Boolean);
  const titleTokens = titleNorm.split(' ').filter(Boolean);
  const allTokens = [
    ...titleTokens,
    ...sportNorm.split(' '),
    ...locationNorm.split(' '),
    ...organizerNorm.split(' '),
    ...categoriesNorm.split(' '),
  ].filter(Boolean);

  if (queryTokens.length > 0) {
    let titleSum = 0;
    let broadSum = 0;
    let matchedCount = 0;

    for (const qTok of queryTokens) {
      const tScore = tokenMatchScore(qTok, titleTokens);
      const bScore = Math.max(tScore, tokenMatchScore(qTok, allTokens) * 0.82);
      titleSum += tScore;
      broadSum += bScore;
      if (bScore >= 0.45) matchedCount += 1;
    }

    const ratioMatched = matchedCount / queryTokens.length;
    if (ratioMatched < 0.5 && score === 0) {
      return 0;
    }

    score += (titleSum / queryTokens.length) * 45;
    score += (broadSum / queryTokens.length) * 25;
  }

  // Whole-phrase fuzzy fallback for short mistyped titles
  if (score === 0 && query.length >= 4) {
    const dist = levenshteinDistance(query, titleNorm.slice(0, Math.max(query.length + 3, titleNorm.length)));
    const maxLen = Math.max(query.length, titleNorm.length);
    if (dist <= Math.floor(maxLen * 0.35)) {
      score = (1 - dist / maxLen) * 40;
    }
  }

  return score >= 18 ? score : 0;
}

export interface SearchResultItem {
  event: SportEvent;
  score: number;
}

export function filterAndRankEvents(
  events: SportEvent[],
  sportFilter: SportFilter,
  rawQuery: string,
  options?: { onlyOpen?: boolean }
): SearchResultItem[] {
  const onlyOpen = options?.onlyOpen ?? false;
  const hasQuery = normalizeText(rawQuery).length > 0;

  const filtered = events.filter((event) => {
    if (sportFilter !== 'todos' && event.sport !== sportFilter) return false;
    if (onlyOpen && event.status !== 'open') return false;
    return true;
  });

  if (!hasQuery) {
    return filtered
      .slice()
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((event) => ({ event, score: 1 }));
  }

  return filtered
    .map((event) => ({ event, score: scoreEventMatch(event, rawQuery) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.event.date.localeCompare(b.event.date));
}
