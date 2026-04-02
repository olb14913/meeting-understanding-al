import { useId, useState } from 'react'

type Props = {
  loading: boolean
  filename: string | null
  transcriptLength: number
  onTranscriptLoaded: (args: { transcriptText: string; filename: string }) => void
  onAnalyze: () => void
  onClear: () => void
}

export default function UploadCard({
  loading,
  filename,
  transcriptLength,
  onTranscriptLoaded,
  onAnalyze,
  onClear,
}: Props) {
  const inputId = useId()
  const [localError, setLocalError] = useState<string | null>(null)

  async function handleFileChange(file: File | null) {
    setLocalError(null)
    if (!file) return
    if (!file.name.toLowerCase().endsWith('.txt')) {
      setLocalError('`.txt` 파일만 업로드할 수 있어요.')
      return
    }
    try {
      const transcriptText = await file.text()
      if (!transcriptText.trim()) {
        setLocalError('파일 내용이 비어 있어요.')
        return
      }
      onTranscriptLoaded({ transcriptText, filename: file.name })
    } catch {
      setLocalError('파일을 읽는 데 실패했어요. 다시 시도해 주세요.')
    }
  }

  return (
    <div className="card">
      <div className="cardHeader">
        <h2>Transcript 업로드</h2>
        <span className="cardMeta">{filename ? filename : '아직 선택되지 않음'}</span>
      </div>

      <div>
        <div className="fieldLabel" style={{ marginBottom: 8 }}>
          회의 녹취(.txt)
        </div>
        <input
          id={inputId}
          className="fileInput"
          type="file"
          accept=".txt,text/plain"
          disabled={loading}
          onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
        />

        {typeof transcriptLength === 'number' && transcriptLength > 0 ? (
          <div className="muted" style={{ marginTop: 10 }}>
            {transcriptLength.toLocaleString()} characters
          </div>
        ) : (
          <div className="muted" style={{ marginTop: 10 }}>
            스피커 라벨이 포함되어 있으면 분석 품질이 좋아져요.
          </div>
        )}

        {localError ? <div className="errorBox">{localError}</div> : null}
      </div>

      <div className="divider" />

      <div className="buttonRow">
        <button
          className="button buttonPrimary"
          disabled={loading || !filename}
          onClick={onAnalyze}
        >
          {loading ? 'Analyzing...' : 'Analyze'}
        </button>
        <button className="button buttonSecondary" disabled={loading || !filename} onClick={onClear}>
          Clear
        </button>
      </div>
    </div>
  )
}

