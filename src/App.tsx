import { useEffect, useMemo, useState } from 'react'
import UploadCard from './components/UploadCard'
import ResultsCards from './components/ResultsCards'
import SpeakerAnalysisCard from './components/SpeakerAnalysisCard'
import PastMeetingsCard from './components/PastMeetingsCard'
import './styles.css'

import { analyzeTranscript } from './lib/anthropic'
import { getTopRelatedMeetings } from './lib/similarity'
import { getMeetingById, loadMeetings, saveMeeting } from './lib/storage'
import type { ClaudeMeetingInsights, MeetingRecord } from './types'

const MAX_STORED_TRANSCRIPT_CHARS = 20000

function deriveKeywordsFromInsights(insights: ClaudeMeetingInsights): string[] {
  const rawKeywords: Array<string | null | undefined> = [
    ...insights.extractedKeywords,
    ...insights.topicTags,
    ...insights.actionItems.flatMap((a) => [a.task, a.assignee]),
    ...insights.nextMeetingAgendaSuggestions.flatMap((ag) => [ag.agendaItem, ag.linkedActionItemTask]),
  ]

  const normalized = rawKeywords
    .map((k) => (k == null ? '' : String(k)).trim().toLowerCase())
    .filter(Boolean)

  return Array.from(new Set(normalized))
}

export default function App() {
  const [transcriptText, setTranscriptText] = useState('')
  const [filename, setFilename] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [insights, setInsights] = useState<ClaudeMeetingInsights | null>(null)

  const [allMeetings, setAllMeetings] = useState<MeetingRecord[]>([])
  const [selectedMeetingId, setSelectedMeetingId] = useState<string | null>(null)

  useEffect(() => {
    setAllMeetings(loadMeetings())
  }, [])

  const currentKeywords = useMemo(
    () => (insights ? deriveKeywordsFromInsights(insights) : []),
    [insights]
  )

  const relatedMeetings = useMemo(() => {
    if (!insights) return []
    const list = selectedMeetingId ? allMeetings.filter((m) => m.id !== selectedMeetingId) : allMeetings
    return getTopRelatedMeetings(currentKeywords, list, 3)
  }, [insights, allMeetings, selectedMeetingId, currentKeywords])

  function handleTranscriptLoaded(args: { transcriptText: string; filename: string }) {
    setTranscriptText(args.transcriptText)
    setFilename(args.filename)
    setInsights(null)
    setSelectedMeetingId(null)
    setError(null)
  }

  function handleClear() {
    setTranscriptText('')
    setFilename(null)
    setInsights(null)
    setSelectedMeetingId(null)
    setError(null)
  }

  function handleSelectMeeting(id: string) {
    const meeting = allMeetings.find((m) => m.id === id) ?? getMeetingById(id)
    if (!meeting) return

    setSelectedMeetingId(id)
    setInsights(meeting.ai)
    setFilename(meeting.filename)
    setTranscriptText(meeting.transcriptText)
    setError(null)
  }

  async function handleAnalyze() {
    setLoading(true)
    setError(null)

    try {
      if (!transcriptText.trim()) {
        throw new Error('분석할 텍스트가 비어 있어요. `.txt` 파일을 업로드해 주세요.')
      }

      const aiInsights = await analyzeTranscript(transcriptText)
      const createdAt = Date.now()
      const id = `${createdAt}_${Math.random().toString(16).slice(2)}`
      const storedTranscriptText =
        transcriptText.length > MAX_STORED_TRANSCRIPT_CHARS ? transcriptText.slice(0, MAX_STORED_TRANSCRIPT_CHARS) : transcriptText

      const keywords = deriveKeywordsFromInsights(aiInsights)

      const record: MeetingRecord = {
        id,
        createdAt,
        filename: filename ?? 'meeting.txt',
        transcriptText: storedTranscriptText,
        ai: aiInsights,
        keywords,
      }

      const updated = saveMeeting(record)
      setAllMeetings(updated)
      setInsights(aiInsights)
      setSelectedMeetingId(id)
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : String(e)
      setError(message || '분석 중 오류가 발생했어요.')
    } finally {
      setLoading(false)
    }
  }

  const transcriptLength = transcriptText ? transcriptText.length : 0

  return (
    <div className="appRoot">
      <header className="appHeader">
        <div className="appTitle">
          <h1>Meeting Understanding AI</h1>
          <p className="appSubtitle">업로드한 통화 녹취를 Claude로 분석하고, 후속 액션/의제를 자동 정리합니다.</p>
        </div>
        <div className="muted" style={{ maxWidth: 520 }}>
          팁: 스피커 라벨이 포함된(.txt) 고객 불만 통화 로그가 가장 정확합니다.
        </div>
      </header>

      <main className="layoutGrid">
        <section className="leftCol" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <UploadCard
            loading={loading}
            filename={filename}
            transcriptLength={transcriptLength}
            onTranscriptLoaded={handleTranscriptLoaded}
            onAnalyze={handleAnalyze}
            onClear={handleClear}
          />

          <PastMeetingsCard
            meetings={allMeetings}
            relatedMeetings={relatedMeetings}
            selectedMeetingId={selectedMeetingId}
            onSelectMeeting={handleSelectMeeting}
          />
        </section>

        <section>
          {loading ? (
            <div className="card">
              <div className="cardHeader">
                <h2>Analyzing...</h2>
                <span className="cardMeta">Claude로 구조화된 JSON을 생성 중</span>
              </div>
              <div className="muted">잠시만 기다려 주세요.</div>
            </div>
          ) : insights ? (
            <>
              <ResultsCards insights={insights} />
              <SpeakerAnalysisCard speakerAnalysis={insights.speakerAnalysis} />
            </>
          ) : (
            <div className="card">
              <div className="cardHeader">
                <h2>분석 결과</h2>
                <span className="cardMeta">업로드 후 “Analyze”를 눌러주세요</span>
              </div>
              <div className="muted">
                왼쪽에서 `.txt` 회의 녹취를 업로드하고 분석을 실행하면, 요약/액션 아이템/스피커 분석/태그/다음 미팅 의제가 카드로 표시됩니다.
              </div>
            </div>
          )}

          {error ? <div className="errorBox">{error}</div> : null}
        </section>
      </main>
    </div>
  )
}

