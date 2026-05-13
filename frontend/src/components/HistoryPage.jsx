import { useState, useEffect } from 'react'
import { getHistory, exportCsvUrl, exportPdfUrl } from '../api'

const MODE_LABELS = {
  'Анализ парольных настроек':      'Анализ парольных настроек',
  'Анализ администраторов':          'Анализ администраторов',
  'Проверка резервного копирования': 'Проверка резервного копирования',
}

function formatDate(iso) {
  if (!iso) return '—'
  try {
    const d = new Date(iso)
    return d.toLocaleString('ru-RU', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    })
  } catch {
    return iso
  }
}

function ComplianceBadge({ value }) {
  const color = value >= 80
    ? 'var(--color-compliant)'
    : value >= 50
    ? 'var(--color-review)'
    : 'var(--color-violation)'
  return (
    <span style={{ fontWeight: 700, color }}>{value}%</span>
  )
}

export default function HistoryPage() {
  const [records, setRecords] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    getHistory()
      .then(setRecords)
      .catch(err => setError(err.message || 'Ошибка загрузки журнала'))
      .finally(() => setLoading(false))
  }, [])

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '3rem' }}>
        <span className="spinner spinner-dark" style={{ width: 32, height: 32, borderWidth: 3 }} />
        <p className="text-muted mt-3">Загрузка журнала…</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="error-msg" style={{ maxWidth: 500, margin: '2rem auto' }}>
        <span>⚠️</span>
        <span>{error}</span>
      </div>
    )
  }

  return (
    <div>
      <h1 className="page-title">Журнал проверок</h1>

      {records.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <div className="empty-state__icon">📭</div>
            <div className="empty-state__text">Пока нет выполненных проверок.</div>
          </div>
        </div>
      ) : (
        <div className="table-wrapper" style={{ maxHeight: 'none' }}>
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Дата и время запуска</th>
                <th>Режим проверки</th>
                <th>Проверено строк</th>
                <th>Compliance</th>
                <th>Нарушений</th>
                <th>Экспорт</th>
              </tr>
            </thead>
            <tbody>
              {records.map(r => (
                <tr key={r.id}>
                  <td style={{ color: 'var(--color-text-muted)', textAlign: 'center' }}>{r.id}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>{formatDate(r.created_at)}</td>
                  <td>{MODE_LABELS[r.mode] || r.mode}</td>
                  <td style={{ textAlign: 'center' }}>{r.rows_checked}</td>
                  <td style={{ textAlign: 'center' }}>
                    <ComplianceBadge value={r.compliance_percent} />
                  </td>
                  <td style={{ textAlign: 'center', color: r.violations_count > 0 ? 'var(--color-violation)' : 'var(--color-compliant)', fontWeight: 600 }}>
                    {r.violations_count}
                  </td>
                  <td>
                    <div className="flex gap-2">
                      <a
                        className="btn btn-secondary btn-sm"
                        href={exportCsvUrl(r.id)}
                        download
                      >
                        ⬇️ CSV
                      </a>
                      <a
                        className="btn btn-secondary btn-sm"
                        href={exportPdfUrl(r.id)}
                        download
                      >
                        📄 PDF
                      </a>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

