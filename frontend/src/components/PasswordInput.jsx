import { useState, useEffect } from 'react'
import FileUpload from './FileUpload'

const PARAMS = [
  { key: 'min_length',         label: 'Минимальная длина пароля' },
  { key: 'max_age_days',       label: 'Максимальный срок действия пароля (дней)' },
  { key: 'lockout_threshold',  label: 'Порог блокировки (неудачных попыток)' },
  { key: 'password_history',   label: 'История паролей (количество)' },
  { key: 'min_lowercase',      label: 'Минимум строчных букв' },
  { key: 'min_uppercase',      label: 'Минимум заглавных букв' },
  { key: 'min_digits',         label: 'Минимум цифр' },
  { key: 'min_special',        label: 'Минимум специальных символов' },
]

const DEFAULT_VALUES = {
  min_length: '',
  max_age_days: '',
  lockout_threshold: '',
  password_history: '',
  min_lowercase: '',
  min_uppercase: '',
  min_digits: '',
  min_special: '',
}

export default function PasswordInput({ onChange, disabled }) {
  const [inputMode, setInputMode] = useState('manual')  // 'manual' | 'csv'
  const [values, setValues] = useState(DEFAULT_VALUES)
  const [csvFile, setCsvFile] = useState(null)

  useEffect(() => {
    if (inputMode === 'manual') {
      const allFilled = PARAMS.every(p => values[p.key] !== '')
      if (allFilled) {
        const params = {}
        PARAMS.forEach(p => { params[p.key] = parseInt(values[p.key], 10) })
        onChange({ params, csvFile: null })
      } else {
        onChange(null)
      }
    } else {
      onChange(csvFile ? { params: null, csvFile } : null)
    }
  }, [values, csvFile, inputMode])

  function handleValueChange(key, val) {
    if (val !== '' && (isNaN(parseInt(val, 10)) || parseInt(val, 10) < 0)) return
    setValues(prev => ({ ...prev, [key]: val }))
  }

  function switchMode(m) {
    setInputMode(m)
    setValues(DEFAULT_VALUES)
    setCsvFile(null)
  }

  return (
    <div style={{ opacity: disabled ? 0.6 : 1, pointerEvents: disabled ? 'none' : 'auto' }}>
      <div className="input-toggle">
        <button
          className={`btn ${inputMode === 'manual' ? 'btn-active' : 'btn-secondary'}`}
          onClick={() => switchMode('manual')}
        >
          ✏️ Ручной ввод
        </button>
        <button
          className={`btn ${inputMode === 'csv' ? 'btn-active' : 'btn-secondary'}`}
          onClick={() => switchMode('csv')}
        >
          📂 Загрузка CSV
        </button>
      </div>

      {inputMode === 'manual' && (
        <table className="param-table">
          <thead>
            <tr>
              <th>Параметр</th>
              <th style={{ width: 160 }}>Значение</th>
            </tr>
          </thead>
          <tbody>
            {PARAMS.map(p => (
              <tr key={p.key}>
                <td>{p.label}</td>
                <td>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={values[p.key]}
                    onChange={e => handleValueChange(p.key, e.target.value)}
                    placeholder="0"
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {inputMode === 'csv' && (
        <>
          <p className="text-muted text-sm mb-4">
            CSV должен содержать колонки <strong>«Параметр»</strong> и <strong>«Значение»</strong>.
          </p>
          <FileUpload
            accept=".csv"
            label="Перетащите CSV файл сюда или нажмите для выбора"
            onFile={f => setCsvFile(f)}
          />
        </>
      )}
    </div>
  )
}

