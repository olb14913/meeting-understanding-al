import type { MeetingRecord } from '../types'

function uniqueStrings(values: string[]) {
  return Array.from(new Set(values))
}

function toNormalizedTokens(keywords: string[]): string[] {
  const tokens: string[] = []
  for (const kw of keywords) {
    const normalized = String(kw ?? '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
    const parts = normalized.split(/\s+/).map((p) => p.trim())
    for (const p of parts) {
      if (!p) continue
      // Skip very short tokens that tend to be noisy (e.g. "to", "and").
      if (p.length <= 2) continue
      tokens.push(p)
    }
  }
  return uniqueStrings(tokens)
}

/**
 * Jaccard similarity based on normalized keyword tokens.
 * 0..1 where 1 means identical token sets.
 */
export function scoreKeywordOverlap(aKeywords: string[], bKeywords: string[]): number {
  const aTokens = toNormalizedTokens(aKeywords)
  const bTokens = toNormalizedTokens(bKeywords)

  if (aTokens.length === 0 && bTokens.length === 0) return 0
  if (aTokens.length === 0 || bTokens.length === 0) return 0

  const aSet = new Set(aTokens)
  const bSet = new Set(bTokens)

  let intersection = 0
  for (const t of aSet) {
    if (bSet.has(t)) intersection += 1
  }

  const union = aSet.size + bSet.size - intersection
  if (union <= 0) return 0
  return intersection / union
}

export function getTopRelatedMeetings(
  currentKeywords: string[],
  meetings: MeetingRecord[],
  topN: number = 3
): Array<MeetingRecord & { score: number }> {
  if (!currentKeywords || currentKeywords.length === 0) return []

  const scored = meetings
    .map((m) => ({
      meeting: m,
      score: scoreKeywordOverlap(currentKeywords, m.keywords ?? []),
    }))
    .filter((x) => x.score > 0)

  scored.sort((a, b) => {
    // Highest similarity first; break ties by recency.
    if (b.score !== a.score) return b.score - a.score
    return (b.meeting.createdAt ?? 0) - (a.meeting.createdAt ?? 0)
  })

  return scored.slice(0, topN).map((x) => ({ ...x.meeting, score: x.score }))
}

