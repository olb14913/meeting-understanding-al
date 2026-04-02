import type { ClaudeMeetingInsights } from '../types'

type Props = {
  insights: ClaudeMeetingInsights
}

export default function ResultsCards({ insights }: Props) {
  return (
    <div className="rightCol">
      <div className="card">
        <div className="cardHeader">
          <h2>Meeting Summary</h2>
        </div>
        <p className="muted" style={{ fontSize: 14, lineHeight: 1.6 }}>
          {insights.meetingSummary}
        </p>
      </div>

      <div className="card">
        <div className="cardHeader">
          <h2>Action Items</h2>
          <span className="cardMeta">{insights.actionItems.length} items</span>
        </div>
        <div className="list">
          {insights.actionItems.map((it, idx) => (
            <div className="item" key={`${it.task}-${idx}`}>
              <p className="itemTitle">{it.task}</p>
              <div className="itemSub">
                Assignee: {it.assignee ? it.assignee : '미지정'} · Due:{' '}
                {it.dueDate ? it.dueDate : '미지정'}
              </div>
              {it.evidence ? (
                <div className="itemSub" style={{ marginTop: 8, opacity: 0.95 }}>
                  Evidence: {it.evidence}
                </div>
              ) : null}
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <div className="cardHeader">
          <h2>Topic Tags</h2>
        </div>
        <div className="tagRow">
          {insights.topicTags.map((t) => (
            <span className="tag" key={t}>
              {t}
            </span>
          ))}
        </div>
      </div>

      <div className="card">
        <div className="cardHeader">
          <h2>Next Meeting Agenda Suggestions</h2>
        </div>
        <div className="list">
          {insights.nextMeetingAgendaSuggestions.map((a, idx) => (
            <div className="item" key={`${a.agendaItem}-${idx}`}>
              <p className="itemTitle">{a.agendaItem}</p>
              {a.linkedActionItemTask ? (
                <div className="itemSub" style={{ marginTop: 6 }}>
                  Linked: {a.linkedActionItemTask}
                </div>
              ) : (
                <div className="itemSub" style={{ marginTop: 6 }}>
                  Linked: 미지정
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

