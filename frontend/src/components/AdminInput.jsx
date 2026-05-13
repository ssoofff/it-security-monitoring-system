import { useState, useEffect } from 'react'
import FileUpload from './FileUpload'

export default function AdminInput({ onChange, disabled }) {
  const [deptMode, setDeptMode] = useState('manual')  // 'manual' | 'txt'
  const [deptsText, setDeptsText] = useState('')
  const [deptsFile, setDeptsFile] = useState(null)
  const [adminsFile, setAdminsFile] = useState(null)

  const deptsReady = deptMode === 'manual'
    ? deptsText.trim().length > 0
    : !!deptsFile

  const ready = deptsReady && !!adminsFile

  useEffect(() => {
    if (ready) {
      onChange({
        deptsText: deptMode === 'manual' ? deptsText : null,
        deptsFile: deptMode === 'txt' ? deptsFile : null,
        adminsFile,
      })
    } else {
      onChange(null)
    }
  }, [deptsText, deptsFile, adminsFile, deptMode, ready])

  function switchDeptMode(m) {
    setDeptMode(m)
    setDeptsText('')
    setDeptsFile(null)
  }

  return (
    <div style={{ opacity: disabled ? 0.6 : 1, pointerEvents: disabled ? 'none' : 'auto' }}>
      {/* Step 1 — Departments */}
      <div style={{ marginBottom: '1.5rem' }}>
        <p className="text-sm font-bold" style={{ marginBottom: '0.75rem' }}>
          Шаг 1. Перечень ИТ-подразделений с правом на администраторский доступ
        </p>
        <div className="input-toggle">
          <button
            className={`btn ${deptMode === 'manual' ? 'btn-active' : 'btn-secondary'}`}
            onClick={() => switchDeptMode('manual')}
          >
            ✏️ Ручной ввод
          </button>
          <button
            className={`btn ${deptMode === 'txt' ? 'btn-active' : 'btn-secondary'}`}
            onClick={() => switchDeptMode('txt')}
          >
            📂 Загрузка TXT
          </button>
        </div>

        {deptMode === 'manual' && (
          <>
            <label>Введите подразделения (по одному на строку):</label>
            <textarea
              rows={6}
              value={deptsText}
              onChange={e => setDeptsText(e.target.value)}
              placeholder={'Отдел ИТ-безопасности\nСлужба технической поддержки\nОтдел сетевых технологий'}
              style={{ resize: 'vertical' }}
            />
          </>
        )}

        {deptMode === 'txt' && (
          <FileUpload
            accept=".txt"
            label="Перетащите TXT файл сюда (одно подразделение на строку)"
            onFile={f => setDeptsFile(f)}
          />
        )}
      </div>

      {/* Step 2 — Admins CSV */}
      <div style={{ opacity: deptsReady ? 1 : 0.5, pointerEvents: deptsReady ? 'auto' : 'none' }}>
        <p className="text-sm font-bold" style={{ marginBottom: '0.75rem' }}>
          Шаг 2. Загрузите CSV со списком администраторов
        </p>
        <p className="text-muted text-sm mb-4">
          Обязательные колонки: <strong>«Название учетной записи»</strong>,{' '}
          <strong>«Признак технической учетной записи»</strong> (true/false или 1/0),{' '}
          <strong>«ФИО»</strong>, <strong>«Должность»</strong>, <strong>«Подразделение»</strong>.
        </p>
        <FileUpload
          accept=".csv"
          label="Перетащите CSV файл со списком администраторов"
          onFile={f => setAdminsFile(f)}
        />
      </div>
    </div>
  )
}

