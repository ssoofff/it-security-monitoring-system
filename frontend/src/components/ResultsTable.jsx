import { useState, useMemo } from 'react'

const FILTERS = [
  { key: 'all',        label: 'Все' },
  { key: 'violation',  label: 'Только нарушения' },
  { key: 'compliant',  label: 'Только соответствия' },
]

const STATUS_MAP = {
  'Соответствует':    { cls: 'badge-compliant', icon: '✅' },
  'Нарушение':        { cls: 'badge-violation', icon: '❌' },
  'Требует проверки': { cls: 'badge-review',    icon: '⚠️' },
}

// Render at most this many rows at once for performance; rest behind "show more"
const PAGE_SIZE = 100

function StatusBadge({ status }) {
  const { cls, icon } = STATUS_MAP[status] || { cls: '', icon: '' }
  return <span className={`badge ${cls}`}>{icon} {status}</span>
}

export default function ResultsTable({ results }) {
  const [filter, setFilter] = useState('all')
  const [page, setPage] = useState(1)

  const filtered = useMemo(() => {
    if (filter === 'violation') return results.filter(r => r.status === 'Нарушение')
    if (filter === 'compliant') return results.filter(r => r.status === 'Соответствует')
    return results
  }, [results, filter])

  const visible = filtered.slice(0, page * PAGE_SIZE)
  const hasMore = filtered.length > visible.length

  function handleFilterChange(key) {
    setFilter(key)
    setPage(1)
  }

  if (!results || results.length === 0) {
    return (
      <div className="empty-state">
        <div className="empty-state__icon">📭</div>
        <div className="empty-state__text">Нет данных для отображения.</div>
      </div>
    )
  }

  return (
    <div>
      <div className="filter-tabs">
        {FILTERS.map(f => (
          <button
            key={f.key}
            className={`filter-tab ${filter === f.key ? 'active' : ''}`}
            onClick={() => handleFilterChange(f.key)}
          >
            {f.label}
            <span style={{ marginLeft: '0.35rem', opacity: 0.7, fontSize: '0.78rem' }}>
              ({f.key === 'all' ? results.length
                : f.key === 'violation' ? results.filter(r => r.status === 'Нарушение').length
                : results.filter(r => r.status === 'Соответствует').length})
            </span>
          </button>
        ))}
      </div>

      <div className="table-wrapper">
        <table>
          <thead>
            <tr>
              <th style={{ width: 48 }}>Row</th>
              <th>Параметр / Объект проверки</th>
              <th>Требование / Ожидаемое значение</th>
              <th>Фактическое значение</th>
              <th style={{ width: 160 }}>Соответствует?</th>
              <th>Комментарий</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((r, idx) => (
              <tr key={idx}>
                <td style={{ color: 'var(--color-text-muted)', textAlign: 'center' }}>{r.row}</td>
                <td style={{ fontWeight: 500 }}>{r.object}</td>
                <td style={{ color: 'var(--color-text-muted)' }}>{r.requirement}</td>
                <td>{r.actual}</td>
                <td><StatusBadge status={r.status} /></td>
                <td style={{ fontSize: '0.82rem', color: 'var(--color-text-muted)' }}>{r.comment}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {hasMore && (
        <div style={{ textAlign: 'center', marginTop: '0.75rem' }}>
          <button className="btn btn-secondary btn-sm" onClick={() => setPage(p => p + 1)}>
            Показать ещё ({filtered.length - visible.length} строк)
          </button>
        </div>
      )}

      {filtered.length === 0 && (
        <div className="empty-state" style={{ padding: '1.5rem' }}>
          <div className="empty-state__text">Нет строк для выбранного фильтра.</div>
        </div>
      )}
    </div>
  )
}

