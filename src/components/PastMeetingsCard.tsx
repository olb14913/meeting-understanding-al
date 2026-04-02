import type { MeetingRecord } from '../types'

type Props = {
  meetings: MeetingRecord[]
  relatedMeetings: Array<MeetingRecord & { score: number }>
  selectedMeetingId: string | null
  onSelectMeeting: (id: string) => void
}

function formatDate(ts: number) {
  try {
    return new Date(ts).toLocaleString()
  } catch {
    return ''
  }
}

export default function PastMeetingsCard({ meetings, relatedMeetings, selectedMeetingId, onSelectMeeting }: Props) {
  const hasAny = meetings.length > 0

  return (
    <div className="card">
      <div className="cardHeader">
        <h2>Related past meetings</h2>
        <span className="cardMeta">{hasAny ? `${meetings.length} stored` : 'none'}</span>
      </div>

      {!hasAny ? (
        <div className="muted">아직 저장된 회의가 없어요. 첫 회의를 업로드해 보세요.</div>
      ) : (
        <div className="list">
          {relatedMeetings.length > 0 ? (
            <>
              <div className="muted" style={{ fontSize: 13, marginBottom: 4 }}>
                Similar matches
              </div>
              {relatedMeetings.map((m) => (
                <button
                  key={m.id}
                  className="button"
                  style={{
                    textAlign: 'left',
                    borderColor: m.id === selectedMeetingId ? 'var(--accent-border)' : 'var(--border)',
                    background: m.id === selectedMeetingId ? 'var(--accent-bg)' : 'transparent',
                  }}
                  onClick={() => onSelectMeeting(m.id)}
                >
                  <div style={{ fontWeight: 650, color: 'var(--text-h)' }}>{m.filename}</div>
                  <div className="muted" style={{ marginTop: 4 }}>
                    {formatDate(m.createdAt)} · score {(m.score ?? 0).toFixed(3)}
                  </div>
                </button>
              ))}
              <div className="divider" />
              <div className="muted" style={{ fontSize: 13, marginBottom: 4 }}>
                All meetings
              </div>
            </>
          ) : (
            <div className="muted">관련 회의를 계산할 키워드가 아직 없어요.</div>
          )}

          {meetings
            .slice()
            .sort((a, b) => b.createdAt - a.createdAt)
            .map((m) => (
              <button
                key={m.id}
                className="button"
                style={{
                  textAlign: 'left',
                  borderColor: m.id === selectedMeetingId ? 'var(--accent-border)' : 'var(--border)',
                  background: m.id === selectedMeetingId ? 'var(--accent-bg)' : 'transparent',
                }}
                onClick={() => onSelectMeeting(m.id)}
              >
                <div style={{ fontWeight: 650, color: 'var(--text-h)' }}>{m.filename}</div>
                <div className="muted" style={{ marginTop: 4 }}>
                  {formatDate(m.createdAt)}
                </div>
              </button>
            ))}
        </div>
      )}
    </div>
  )
}

