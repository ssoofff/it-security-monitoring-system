import { useState, useEffect } from 'react'
import FileUpload from './FileUpload'

const BACKUP_TYPES = ['Полное', 'Инкрементальное', 'Дифференциальное', 'Другое']

const PERIODICITY_OPTIONS = [
  { value: 'every_hour',  label: 'Каждый час' },
  { value: 'every_2h',    label: 'Каждые 2 часа' },
  { value: 'every_3h',    label: 'Каждые 3 часа' },
  { value: 'every_4h',    label: 'Каждые 4 часа' },
  { value: 'daily',       label: 'Ежедневно' },
  { value: 'weekly',      label: 'Еженедельно' },
  { value: 'monthly',     label: 'Ежемесячно' },
  { value: 'weekdays',    label: 'По дням недели' },
]

const DEFAULT_SCHEDULE = {
  backup_type: 'Полное',
  periodicity: 'daily',
  time_mode: 'window',     // 'window' | 'exact'
  window_start: '',
  window_end: '',
  exact_time: '',
  tolerance_minutes: '',
}

export default function BackupInput({ onChange, disabled }) {
  const [schedule, setSchedule] = useState(DEFAULT_SCHEDULE)
  const [logsFile, setLogsFile] = useState(null)

  function update(key, value) {
    setSchedule(prev => ({ ...prev, [key]: value }))
  }

  // Validate schedule completeness
  const timeOk = schedule.time_mode === 'window'
    ? (schedule.window_start && schedule.window_end)
    : !!schedule.exact_time

  const scheduleReady = !!(schedule.backup_type && schedule.periodicity && timeOk)
  const ready = scheduleReady && !!logsFile

  useEffect(() => {
    if (ready) {
      const s = {
        backup_type: schedule.backup_type,
        periodicity: schedule.periodicity,
        window_start: schedule.time_mode === 'window' ? schedule.window_start : null,
        window_end:   schedule.time_mode === 'window' ? schedule.window_end   : null,
        exact_time:   schedule.time_mode === 'exact'  ? schedule.exact_time   : null,
        tolerance_minutes: parseInt(schedule.tolerance_minutes, 10) || 0,
      }
      onChange({ schedule: s, logsFile })
    } else {
      onChange(null)
    }
  }, [schedule, logsFile, ready])

  return (
    <div style={{ opacity: disabled ? 0.6 : 1, pointerEvents: disabled ? 'none' : 'auto' }}>
      {/* Step 1 — Schedule */}
      <div style={{ marginBottom: '1.5rem' }}>
        <p className="text-sm font-bold" style={{ marginBottom: '0.75rem' }}>
          Шаг 1. Настроенное расписание резервного копирования
        </p>

        <div className="form-row" style={{ marginBottom: '1rem' }}>
          <div className="form-group">
            <label>Вид резервного копирования *</label>
            <select value={schedule.backup_type} onChange={e => update('backup_type', e.target.value)}>
              {BACKUP_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label>Периодичность *</label>
            <select value={schedule.periodicity} onChange={e => update('periodicity', e.target.value)}>
              {PERIODICITY_OPTIONS.map(o => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Time mode toggle */}
        <div style={{ marginBottom: '0.75rem' }}>
          <label>Способ задания времени *</label>
          <div className="input-toggle" style={{ marginTop: '0.3rem' }}>
            <button
              className={`btn btn-sm ${schedule.time_mode === 'window' ? 'btn-active' : 'btn-secondary'}`}
              onClick={() => update('time_mode', 'window')}
            >
              Временное окно
            </button>
            <button
              className={`btn btn-sm ${schedule.time_mode === 'exact' ? 'btn-active' : 'btn-secondary'}`}
              onClick={() => update('time_mode', 'exact')}
            >
              Точное время
            </button>
          </div>
        </div>

        {schedule.time_mode === 'window' && (
          <div className="form-row" style={{ marginBottom: '1rem' }}>
            <div className="form-group">
              <label>Начало окна (ЧЧ:ММ) *</label>
              <input
                type="time"
                value={schedule.window_start}
                onChange={e => update('window_start', e.target.value)}
              />
            </div>
            <div className="form-group">
              <label>Окончание окна (ЧЧ:ММ) *</label>
              <input
                type="time"
                value={schedule.window_end}
                onChange={e => update('window_end', e.target.value)}
              />
            </div>
          </div>
        )}

        {schedule.time_mode === 'exact' && (
          <div className="form-row" style={{ marginBottom: '1rem' }}>
            <div className="form-group" style={{ maxWidth: 200 }}>
              <label>Точное время (ЧЧ:ММ) *</label>
              <input
                type="time"
                value={schedule.exact_time}
                onChange={e => update('exact_time', e.target.value)}
              />
            </div>
          </div>
        )}

        <div className="form-row">
          <div className="form-group" style={{ maxWidth: 260 }}>
            <label>Допустимое отклонение (минут, необязательно)</label>
            <input
              type="number"
              min="0"
              step="1"
              placeholder="0"
              value={schedule.tolerance_minutes}
              onChange={e => update('tolerance_minutes', e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Step 2 — Logs CSV */}
      <div style={{ opacity: scheduleReady ? 1 : 0.5, pointerEvents: scheduleReady ? 'auto' : 'none' }}>
        <p className="text-sm font-bold" style={{ marginBottom: '0.75rem' }}>
          Шаг 2. Загрузите CSV логов резервного копирования
        </p>
        <p className="text-muted text-sm mb-4">
          Обязательные колонки: <strong>«Дата начала выполнения»</strong>,{' '}
          <strong>«Время начала»</strong>,{' '}
          <strong>«Вид резервного копирования»</strong>,{' '}
          <strong>«Статус выполнения»</strong> (успешно / ошибка).
          Дополнительные колонки игнорируются.
        </p>
        <FileUpload
          accept=".csv"
          label="Перетащите CSV файл с логами резервного копирования"
          onFile={f => setLogsFile(f)}
        />
      </div>
    </div>
  )
}

