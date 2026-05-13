import { exportCsvUrl, exportPdfUrl } from '../api'

function PieChart({ compliant, violations, review }) {
  const total = compliant + violations + review
  if (total === 0) return null

  const size = 160
  const cx = size / 2
  const cy = size / 2
  const r = 60

  // Build slices: compliant (green), violations (red), review (orange)
  const slices = [
    { value: compliant, color: '#16a34a', label: 'Соответствует' },
    { value: violations, color: '#dc2626', label: 'Нарушения' },
    { value: review,    color: '#d97706', label: 'Требует проверки' },
  ].filter(s => s.value > 0)

  function polarToCartesian(angle, radius) {
    const rad = (angle - 90) * (Math.PI / 180)
    return {
      x: cx + radius * Math.cos(rad),
      y: cy + radius * Math.sin(rad),
    }
  }

  function describeArc(startAngle, endAngle, radius) {
    const start = polarToCartesian(startAngle, radius)
    const end = polarToCartesian(endAngle, radius)
    const largeArc = endAngle - startAngle > 180 ? 1 : 0
    return `M ${cx} ${cy} L ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArc} 1 ${end.x} ${end.y} Z`
  }

  let currentAngle = 0
  const paths = slices.map(slice => {
    const angle = (slice.value / total) * 360
    const path = describeArc(currentAngle, currentAngle + angle, r)
    currentAngle += angle
    return { ...slice, path }
  })

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem' }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {paths.map((p, i) => (
          <path key={i} d={p.path} fill={p.color} stroke="#fff" strokeWidth={2} />
        ))}
        {/* center hole */}
        <circle cx={cx} cy={cy} r={r * 0.5} fill="#fff" />
        <text x={cx} y={cy - 6} textAnchor="middle" fontSize="13" fontWeight="bold" fill="#1e293b">
          {Math.round(compliant / (total - review || 1) * 100)}%
        </text>
        <text x={cx} y={cy + 10} textAnchor="middle" fontSize="9" fill="#64748b">compliance</text>
      </svg>
      {/* Legend */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
        {paths.map((p, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.8rem' }}>
            <span style={{ width: 12, height: 12, borderRadius: 2, background: p.color, flexShrink: 0 }} />
            <span>{p.label}: {p.value}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

export default function SummaryBlock({ data, historyId }) {
  const {
    rows_checked,
    total_checks,
    compliant_count,
    violations_count,
    requires_review_count,
    compliance_percent,
  } = data

  return (
    <div>
      <div className="flex justify-between items-center mb-4">
        <span className="section-title" style={{ marginBottom: 0 }}>Сводка</span>
        <div className="flex gap-2">
          <a
            className="btn btn-secondary btn-sm"
            href={exportCsvUrl(historyId)}
            download
          >
            ⬇️ Скачать CSV
          </a>
          <a
            className="btn btn-secondary btn-sm"
            href={exportPdfUrl(historyId)}
            download
          >
            📄 Скачать PDF
          </a>
        </div>
      </div>

      <div className="summary-grid">
        {/* Stats card */}
        <div className="card" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <div className="summary-stat">
            <span className="summary-stat__label">Проанализировано строк</span>
            <span className="summary-stat__value">{rows_checked}</span>
          </div>
          <div className="summary-stat">
            <span className="summary-stat__label">Проверок всего</span>
            <span className="summary-stat__value">{total_checks}</span>
          </div>
          <div className="summary-stat">
            <span className="summary-stat__label">Соответствует</span>
            <span className="summary-stat__value" style={{ color: 'var(--color-compliant)' }}>
              {compliant_count}
            </span>
          </div>
          <div className="summary-stat">
            <span className="summary-stat__label">Нарушений</span>
            <span className="summary-stat__value" style={{ color: 'var(--color-violation)' }}>
              {violations_count}
            </span>
          </div>
          {requires_review_count > 0 && (
            <div className="summary-stat">
              <span className="summary-stat__label">Требует проверки</span>
              <span className="summary-stat__value" style={{ color: 'var(--color-review)' }}>
                {requires_review_count}
              </span>
            </div>
          )}
          <div className="summary-stat">
            <span className="summary-stat__label">Compliance</span>
            <span className="summary-stat__value" style={{ color: 'var(--color-primary)' }}>
              {compliance_percent}%
            </span>
          </div>
        </div>

        {/* Chart card */}
        <div className="card" style={{ padding: '1.25rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <PieChart
            compliant={compliant_count}
            violations={violations_count}
            review={requires_review_count}
          />
        </div>
      </div>
    </div>
  )
}

