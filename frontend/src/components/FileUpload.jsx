import { useRef, useState } from 'react'

const MAX_SIZE = 10 * 1024 * 1024

/**
 * Reusable drag-and-drop file upload zone.
 * Props:
 *   accept      - e.g. ".csv" | ".txt"
 *   onFile      - callback(File)
 *   label       - description text
 */
export default function FileUpload({ accept = '.csv', onFile, label }) {
  const inputRef = useRef(null)
  const [file, setFile] = useState(null)
  const [dragOver, setDragOver] = useState(false)
  const [fileError, setFileError] = useState(null)

  function processFile(f) {
    if (!f) return
    const ext = f.name.split('.').pop().toLowerCase()
    const acceptedExts = accept.replace(/\s/g, '').split(',').map(e => e.replace('.', ''))
    if (!acceptedExts.includes(ext)) {
      setFileError(`Неверный формат файла. Допустимые: ${accept}.`)
      return
    }
    if (f.size > MAX_SIZE) {
      setFileError('Файл превышает максимально допустимый размер 10 МБ.')
      return
    }
    setFileError(null)
    setFile(f)
    onFile(f)
  }

  function onDrop(e) {
    e.preventDefault()
    setDragOver(false)
    processFile(e.dataTransfer.files[0])
  }

  function onInputChange(e) {
    processFile(e.target.files[0])
    e.target.value = ''
  }

  function handleClear() {
    setFile(null)
    setFileError(null)
    onFile(null)
  }

  return (
    <div>
      {!file ? (
        <div
          className={`upload-zone ${dragOver ? 'drag-over' : ''}`}
          onDragOver={e => { e.preventDefault(); setDragOver(true) }}
          onDragLeave={() => setDragOver(false)}
          onDrop={onDrop}
          onClick={() => inputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={e => e.key === 'Enter' && inputRef.current?.click()}
        >
          <div className="upload-zone__icon">📁</div>
          <div className="upload-zone__text">
            {label || 'Перетащите файл сюда или нажмите для выбора'}
          </div>
          <div className="upload-zone__hint">
            Формат: {accept} · Максимум 10 МБ
          </div>
          <input
            ref={inputRef}
            type="file"
            accept={accept}
            style={{ display: 'none' }}
            onChange={onInputChange}
          />
        </div>
      ) : (
        <div className="upload-success">
          <span>✅</span>
          <span style={{ flex: 1 }}>{file.name}</span>
          <button
            className="btn btn-sm btn-secondary"
            onClick={e => { e.stopPropagation(); handleClear() }}
            style={{ marginLeft: 'auto' }}
          >
            Удалить
          </button>
        </div>
      )}
      {fileError && (
        <div className="error-msg mt-2">
          <span>⚠️</span>
          <span>{fileError}</span>
        </div>
      )}
    </div>
  )
}

