import { useState } from 'react'
import ModeSelector from './ModeSelector'
import PasswordInput from './PasswordInput'
import AdminInput from './AdminInput'
import BackupInput from './BackupInput'
import ResultsTable from './ResultsTable'
import SummaryBlock from './SummaryBlock'
import { analyzePassword, analyzeAdmins, analyzeBackup } from '../api'

const MODES = {
  password: 'Анализ парольных настроек',
  admin: 'Анализ администраторов',
  backup: 'Проверка резервного копирования',
}

export default function MainPage() {
  const [mode, setMode] = useState(null)
  const [analysisData, setAnalysisData] = useState(null)   // data ready to submit
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  function handleModeSelect(m) {
    if (m === mode) return
    setMode(m)
    setAnalysisData(null)
    setResult(null)
    setError(null)
  }

  async function handleAnalyze() {
    if (!analysisData) return
    setLoading(true)
    setError(null)
    setResult(null)
    try {
      let res
      if (mode === 'password') {
        res = await analyzePassword(analysisData.params, analysisData.csvFile)
      } else if (mode === 'admin') {
        res = await analyzeAdmins(analysisData.deptsText, analysisData.deptsFile, analysisData.adminsFile)
      } else if (mode === 'backup') {
        res = await analyzeBackup(analysisData.schedule, analysisData.logsFile)
      }
      setResult(res)
    } catch (err) {
      setError(err.message || 'Произошла ошибка при анализе.')
    } finally {
      setLoading(false)
    }
  }

  const canAnalyze = !!analysisData && !loading

  return (
    <div>
      {/* Step 1 — Mode */}
      <div className="section">
        <div className="section-title-row">
          <span className="step-indicator">1</span>
          <span className="section-title" style={{ marginBottom: 0 }}>Выберите режим</span>
        </div>
        <ModeSelector selected={mode} onSelect={handleModeSelect} />
      </div>

      {/* Step 2 — Data input */}
      <div className={`section ${!mode ? 'section-disabled' : ''}`}>
        <div className="section-title-row">
          <span className="step-indicator">2</span>
          <span className="section-title" style={{ marginBottom: 0 }}>
            Загрузите данные или выполните ручной ввод
          </span>
        </div>
        {!mode && <p className="text-muted">Сначала выберите режим проверки.</p>}
        {mode === 'password' && (
          <PasswordInput key="password" onChange={setAnalysisData} disabled={loading} />
        )}
        {mode === 'admin' && (
          <AdminInput key="admin" onChange={setAnalysisData} disabled={loading} />
        )}
        {mode === 'backup' && (
          <BackupInput key="backup" onChange={setAnalysisData} disabled={loading} />
        )}
      </div>

      {/* Step 3 — Analyze button */}
      <div className={`section ${!mode ? 'section-disabled' : ''}`}>
        <div className="section-title-row">
          <span className="step-indicator">3</span>
          <span className="section-title" style={{ marginBottom: 0 }}>Запуск анализа</span>
        </div>
        <button
          className="btn btn-primary btn-lg"
          onClick={handleAnalyze}
          disabled={!canAnalyze}
        >
          {loading ? (
            <><span className="spinner" /> Анализируем…</>
          ) : 'Проанализировать'}
        </button>
        {error && (
          <div className="error-msg mt-3">
            <span>⚠️</span>
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Results */}
      {result && (
        <>
          <div className="section">
            <div className="section-title-row">
              <span style={{ fontSize: '1rem', fontWeight: 600 }}>
                Таблица результатов
              </span>
              <span className="text-muted text-sm">(фильтры по клику)</span>
            </div>
            <ResultsTable results={result.results} />
          </div>
          <div className="section">
            <SummaryBlock data={result} historyId={result.history_id} />
          </div>
        </>
      )}
    </div>
  )
}

