import type { ClaudeMeetingInsights } from '../types'

// With Vite proxy configured, we call the browser same-origin endpoint.
const DEFAULT_BASE_URL = '/api/anthropic'
const MODEL = 'claude-haiku-4-5'
const ANTHROPIC_VERSION = '2023-06-01'

function truncateTranscript(transcript: string, maxChars: number) {
  if (transcript.length <= maxChars) return { text: transcript, truncated: false }
  return {
    text: transcript.slice(0, maxChars),
    truncated: true,
  }
}

function extractJsonText(text: string) {
  // Claude may wrap JSON in ```json blocks; strip them and attempt to extract the first object.
  const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/i)
  const candidate = fenceMatch ? fenceMatch[1] : text

  const start = candidate.indexOf('{')
  const end = candidate.lastIndexOf('}')
  if (start === -1 || end === -1 || end <= start) return null

  return candidate.slice(start, end + 1)
}

function stringTrim(v: unknown): string {
  if (typeof v === 'string') return v.trim()
  if (v == null) return ''
  return String(v).trim()
}

function asArray(v: unknown): unknown[] {
  return Array.isArray(v) ? v : []
}

function numberOrNaN(v: unknown): number {
  if (typeof v === 'number') return v
  if (typeof v === 'string') return Number(v)
  return NaN
}

function normalizeInsights(raw: unknown): ClaudeMeetingInsights {
  const rawObj = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {}

  const actionItemsRaw = asArray(rawObj.actionItems)
  const speakerAnalysisRaw = asArray(rawObj.speakerAnalysis)
  const topicTagsRaw = asArray(rawObj.topicTags)
  const nextMeetingAgendaRaw = asArray(rawObj.nextMeetingAgendaSuggestions)
  const extractedKeywordsRaw = asArray(rawObj.extractedKeywords)

  const normalizedActionItems: ClaudeMeetingInsights['actionItems'] = actionItemsRaw
    .map((it) => {
      const obj = typeof it === 'object' && it !== null ? (it as Record<string, unknown>) : {}
      const task = stringTrim(obj.task)
      const assigneeRaw = stringTrim(obj.assignee)
      const dueDateRaw = stringTrim(obj.dueDate)
      const evidence = stringTrim(obj.evidence)
      return {
        task,
        assignee: assigneeRaw ? assigneeRaw : null,
        dueDate: dueDateRaw ? dueDateRaw : null,
        evidence,
      }
    })
    .filter((x) => x.task.length > 0)

  const normalizedSpeakerAnalysis: ClaudeMeetingInsights['speakerAnalysis'] = speakerAnalysisRaw.map((it) => {
    const obj = typeof it === 'object' && it !== null ? (it as Record<string, unknown>) : {}
    const speaker = stringTrim(obj.speaker)
    const said = stringTrim(obj.said)

    const rawWordCount = numberOrNaN(obj.wordCount)
    const wordCount = Number.isFinite(rawWordCount)
      ? rawWordCount
      : said
        ? said.split(/\s+/).filter(Boolean).length
        : 0

    let percent = numberOrNaN(obj.percentOfTotal)
    if (Number.isFinite(percent) && percent > 1.0001) percent = percent / 100
    if (!Number.isFinite(percent)) percent = 0

    return { speaker, said, wordCount, percentOfTotal: percent }
  })

  const totalWords = normalizedSpeakerAnalysis.reduce((sum, s) => sum + (Number.isFinite(s.wordCount) ? s.wordCount : 0), 0)
  const speakerAnalysisWithShare: ClaudeMeetingInsights['speakerAnalysis'] =
    totalWords > 0
      ? normalizedSpeakerAnalysis.map((s) => ({
          ...s,
          percentOfTotal: s.wordCount / totalWords,
        }))
      : normalizedSpeakerAnalysis

  const normalizedAgenda: ClaudeMeetingInsights['nextMeetingAgendaSuggestions'] = nextMeetingAgendaRaw.map((a) => {
    const obj = typeof a === 'object' && a !== null ? (a as Record<string, unknown>) : {}
    const agendaItem = stringTrim(obj.agendaItem)
    const linked = stringTrim(obj.linkedActionItemTask)
    return { agendaItem, linkedActionItemTask: linked ? linked : null }
  })

  const topicTags = topicTagsRaw.map((t) => stringTrim(t)).filter(Boolean).slice(0, 10)
  const extractedKeywords = extractedKeywordsRaw.map((k) => stringTrim(k)).filter(Boolean).slice(0, 40)

  return {
    meetingSummary: stringTrim(rawObj.meetingSummary) || '요약을 생성하지 못했습니다.',
    actionItems: normalizedActionItems,
    speakerAnalysis: speakerAnalysisWithShare.filter((x) => x.speaker.length > 0),
    topicTags,
    nextMeetingAgendaSuggestions: normalizedAgenda.filter((a) => a.agendaItem.length > 0).slice(0, 10),
    extractedKeywords,
  }
}

export async function analyzeTranscript(transcriptText: string): Promise<ClaudeMeetingInsights> {
  const apiKey = import.meta.env.VITE_ANTHROPIC_API_KEY as string | undefined
  const envBaseUrl = import.meta.env.VITE_ANTHROPIC_API_BASE_URL as string | undefined
  const baseUrl =
    envBaseUrl && envBaseUrl.startsWith('https://api.anthropic.com')
      ? DEFAULT_BASE_URL
      : envBaseUrl ?? DEFAULT_BASE_URL

  if (!apiKey) {
    throw new Error(
      'Anthropic API key is missing. Please set `VITE_ANTHROPIC_API_KEY` in your environment.'
    )
  }

  const { text, truncated } = truncateTranscript(transcriptText, 20000)

  const systemPrompt = `You are an expert meeting analyst.
You MUST return ONLY valid JSON (no markdown, no surrounding text).

Output schema:
{
  "meetingSummary": string,
  "actionItems": Array<{ "task": string, "assignee": string|null, "dueDate": string|null, "evidence": string }>,
  "speakerAnalysis": Array<{ "speaker": string, "said": string, "wordCount": number, "percentOfTotal": number }>,
  "topicTags": string[],
  "nextMeetingAgendaSuggestions": Array<{ "agendaItem": string, "linkedActionItemTask": string|null }>,
  "extractedKeywords": string[]
}

Rules:
- Speakers in speakerAnalysis must match speaker labels in the transcript exactly.
- If an assignee is not explicitly mentioned, use null.
- dueDate can be null if not mentioned.
- percentOfTotal must be a 0..1 ratio (not 0..100).
- extractedKeywords should be concise lowercased phrases/keywords (no punctuation-heavy strings) that reflect the meeting.
- topicTags should include relevant categories like Sales, Customer Service, Strategy (and any others you deem important), but keep them short.`

  const userPrompt = `Analyze the following meeting transcript between a sales manager (Jack Peterson) and a rural customer (Jamie).

Return insights using the JSON schema exactly.

Transcript:
${truncated ? '[TRUNCATED]' : '' }
${text}`

  const controller = new AbortController()
  const timeoutMs = 60000
  const timeout = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const res = await fetch(`${baseUrl}/v1/messages`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': ANTHROPIC_VERSION,
        // Anthropic requires this header for requests originating from browsers.
        // We still call via Vite proxy to bypass CORS; this header satisfies Anthropic's access check.
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 4096,
        temperature: 0.2,
        system: systemPrompt,
        messages: [
          {
            role: 'user',
            content: [{ type: 'text', text: userPrompt }],
          },
        ],
      }),
    })

    const rawText = await res.text()
    if (!res.ok) {
      throw new Error(`Anthropic request failed (${res.status}): ${rawText.slice(0, 500)}`)
    }

    let data: unknown
    try {
      data = JSON.parse(rawText)
    } catch {
      throw new Error('Anthropic response was not valid JSON. Please check the API response format.')
    }
    const contentRaw =
      typeof data === 'object' && data !== null ? (data as Record<string, unknown>).content : undefined
    const contentBlocks = Array.isArray(contentRaw) ? contentRaw : []
    const combined = contentBlocks
      .map((b) => {
        const obj = typeof b === 'object' && b !== null ? (b as Record<string, unknown>) : {}
        return typeof obj.text === 'string' ? obj.text : ''
      })
      .join('')

    if (!combined.trim()) {
      throw new Error('Anthropic response did not contain text content to parse.')
    }

    const jsonText = extractJsonText(combined) ?? extractJsonText(rawText)
    if (!jsonText) {
      throw new Error('Claude 응답에서 JSON을 추출하지 못했어요. 다시 시도해 주세요.')
    }

    try {
      const parsed = JSON.parse(jsonText)
      return normalizeInsights(parsed)
    } catch {
      const snippet = combined.slice(0, 500)
      throw new Error(
        `Claude JSON 파싱 실패예요. 응답 일부를 확인해 주세요: ${snippet}${
          combined.length > 500 ? '...' : ''
        }`
      )
    }
  } catch (e: unknown) {
    if (
      typeof e === 'object' &&
      e !== null &&
      'name' in e &&
      (e as { name?: unknown }).name === 'AbortError'
    ) {
      throw new Error(`Anthropic request timed out after ${Math.round(timeoutMs / 1000)}s.`)
    }
    // Browser-side fetch failures often surface as: TypeError: Failed to fetch (commonly CORS/network).
    if (e instanceof TypeError && String(e.message).toLowerCase().includes('failed to fetch')) {
      throw new Error(
        '브라우저에서 Anthropic API 호출에 실패했어요. (예: CORS 정책 차단 또는 네트워크 차단)\n' +
          '해결 방법: 프론트엔드에서 직접 호출 대신, 아주 작은 프록시(서버리스)로 Claude를 호출하도록 변경해야 할 가능성이 큽니다.'
      )
    }
    throw e
  } finally {
    clearTimeout(timeout)
  }
}

