export type ActionItem = {
  task: string
  assignee: string | null
  dueDate: string | null
  evidence: string
}

export type SpeakerAnalysis = {
  speaker: string
  said: string
  wordCount: number
  /**
   * Share of total speaking time/wordCount.
   * Represented as a 0..1 ratio.
   */
  percentOfTotal: number
}

export type AgendaSuggestion = {
  agendaItem: string
  linkedActionItemTask: string | null
}

export type ClaudeMeetingInsights = {
  meetingSummary: string
  actionItems: ActionItem[]
  speakerAnalysis: SpeakerAnalysis[]
  topicTags: string[]
  nextMeetingAgendaSuggestions: AgendaSuggestion[]
  /**
   * Keywords used for similarity matching (keyword-overlap).
   */
  extractedKeywords: string[]
}

export type MeetingRecord = {
  id: string
  createdAt: number
  filename: string
  /**
   * Stored transcript text for local replay and debugging.
   * (May be truncated.)
   */
  transcriptText: string
  ai: ClaudeMeetingInsights
  /**
   * Normalized keyword bag for similarity matching.
   */
  keywords: string[]
}

