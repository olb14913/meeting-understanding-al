import type { SpeakerAnalysis } from '../types'

type Props = {
  speakerAnalysis: SpeakerAnalysis[]
}

export default function SpeakerAnalysisCard({ speakerAnalysis }: Props) {
  const speakers = [...speakerAnalysis].sort((a, b) => b.wordCount - a.wordCount)

  return (
    <div className="card">
      <div className="cardHeader">
        <h2>Speaker Analysis</h2>
        <span className="cardMeta">{speakers.length} speakers</span>
      </div>

      {speakers.length === 0 ? (
        <div className="muted">스피커 정보가 없어요.</div>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th style={{ width: '30%' }}>Speaker</th>
              <th style={{ width: '20%' }}>Words</th>
              <th style={{ width: '20%' }}>Share</th>
              <th>What they said</th>
            </tr>
          </thead>
          <tbody>
            {speakers.map((s) => (
              <tr key={s.speaker}>
                <td>{s.speaker}</td>
                <td>{Number.isFinite(s.wordCount) ? s.wordCount.toLocaleString() : '-'}</td>
                <td>{Number.isFinite(s.percentOfTotal) ? `${(s.percentOfTotal * 100).toFixed(1)}%` : '-'}</td>
                <td>{s.said}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}

