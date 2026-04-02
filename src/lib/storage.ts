import type { ClaudeMeetingInsights, MeetingRecord } from '../types'

const STORAGE_KEY = 'meetings_v1'
const MAX_MEETINGS = 20

function safeParseJson(value: string) {
  try {
    return JSON.parse(value) as unknown
  } catch {
    return null
  }
}

function stringTrim(v: unknown): string {
  if (typeof v === 'string') return v.trim()
  if (v == null) return ''
  return String(v).trim()
}

function asArray(v: unknown): unknown[] {
  return Array.isArray(v) ? v : []
}

function normalizeInsights(raw: unknown): ClaudeMeetingInsights {
  const rawObj = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {}
  // Storage is trusted after we save it, but we still normalize for safety.
  return {
    meetingSummary: stringTrim(rawObj.meetingSummary) || '',
    actionItems: asArray(rawObj.actionItems) as ClaudeMeetingInsights['actionItems'],
    speakerAnalysis: asArray(rawObj.speakerAnalysis) as ClaudeMeetingInsights['speakerAnalysis'],
    topicTags: asArray(rawObj.topicTags).map((t) => stringTrim(t)).filter(Boolean).slice(0, 10),
    nextMeetingAgendaSuggestions: asArray(rawObj.nextMeetingAgendaSuggestions) as ClaudeMeetingInsights['nextMeetingAgendaSuggestions'],
    extractedKeywords: asArray(rawObj.extractedKeywords).map((k) => stringTrim(k)).filter(Boolean).slice(0, 40),
  }
}

export function loadMeetings(): MeetingRecord[] {
  if (typeof window === 'undefined') return []
  const raw = window.localStorage.getItem(STORAGE_KEY)
  if (!raw) return []

  const parsed = safeParseJson(raw)
  if (!Array.isArray(parsed)) return []

  const normalized: MeetingRecord[] = parsed
    .map((m: unknown) => {
      if (!m || typeof m !== 'object') return null
      const obj = m as Record<string, unknown>
      const createdAt = Number(obj.createdAt)
      if (!Number.isFinite(createdAt)) return null

      const keywords = asArray(obj.keywords).map((k) => String(k))
      const ai = normalizeInsights(obj.ai)

      return {
        id: String(obj.id ?? ''),
        createdAt,
        filename: String(obj.filename ?? ''),
        transcriptText: String(obj.transcriptText ?? ''),
        ai,
        keywords,
      } satisfies MeetingRecord
    })
    .filter(Boolean) as MeetingRecord[]

  // Keep stable ordering: newest first.
  normalized.sort((a, b) => b.createdAt - a.createdAt)
  return normalized.slice(0, MAX_MEETINGS)
}

export function saveMeeting(record: MeetingRecord): MeetingRecord[] {
  const meetings = loadMeetings()
  meetings.push(record)
  meetings.sort((a, b) => b.createdAt - a.createdAt)
  const capped = meetings.slice(0, MAX_MEETINGS)
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(capped))
  return capped
}

export function getMeetingById(id: string): MeetingRecord | null {
  const meetings = loadMeetings()
  return meetings.find((m) => m.id === id) ?? null
}

