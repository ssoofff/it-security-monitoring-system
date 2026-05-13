const MODES = [
  { id: 'password', label: 'Анализ парольных настроек' },
  { id: 'admin',    label: 'Анализ администраторов' },
  { id: 'backup',   label: 'Проверка резервного копирования' },
]

export default function ModeSelector({ selected, onSelect }) {
  return (
    <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
      {MODES.map(m => (
        <button
          key={m.id}
          className={`btn ${selected === m.id ? 'btn-active' : 'btn-secondary'}`}
          onClick={() => onSelect(m.id)}
        >
          {m.label}
        </button>
      ))}
      {!selected && (
        <span className="text-muted" style={{ alignSelf: 'center', marginLeft: '0.25rem' }}>
          Режим не выбран
        </span>
      )}
    </div>
  )
}

