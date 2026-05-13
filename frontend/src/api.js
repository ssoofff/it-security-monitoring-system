const BASE = '/api'

async function handleResponse(res) {
  if (!res.ok) {
    let detail = `Ошибка ${res.status}`
    try {
      const body = await res.json()
      detail = body.detail || JSON.stringify(body)
    } catch {
      // ignore parse errors
    }
    throw new Error(detail)
  }
  return res.json()
}

/**
 * Analyze password policy.
 * @param {object|null} params  - manual params object
 * @param {File|null}   csvFile - uploaded CSV file
 */
export async function analyzePassword(params, csvFile) {
  const form = new FormData()
  if (params) {
    form.append('params_json', JSON.stringify(params))
  } else if (csvFile) {
    form.append('file', csvFile)
  }
  const res = await fetch(`${BASE}/analyze/password`, { method: 'POST', body: form })
  return handleResponse(res)
}

/**
 * Analyze administrator accounts.
 * @param {string}   deptsText  - newline-separated dept names (or null)
 * @param {File|null} deptsFile - uploaded TXT file (or null)
 * @param {File}     adminsFile - admins CSV
 */
export async function analyzeAdmins(deptsText, deptsFile, adminsFile) {
  const form = new FormData()
  if (deptsText) {
    form.append('depts_text', deptsText)
  } else if (deptsFile) {
    form.append('depts_file', deptsFile)
  }
  form.append('admins_file', adminsFile)
  const res = await fetch(`${BASE}/analyze/admin`, { method: 'POST', body: form })
  return handleResponse(res)
}

/**
 * Analyze backup logs against a schedule.
 * @param {object} schedule - schedule parameters object
 * @param {File}   logsFile - backup logs CSV
 */
export async function analyzeBackup(schedule, logsFile) {
  const form = new FormData()
  form.append('schedule_json', JSON.stringify(schedule))
  form.append('logs_file', logsFile)
  const res = await fetch(`${BASE}/analyze/backup`, { method: 'POST', body: form })
  return handleResponse(res)
}

/**
 * Fetch all history records.
 */
export async function getHistory() {
  const res = await fetch(`${BASE}/history`)
  return handleResponse(res)
}

/**
 * Get CSV export URL for a history record.
 */
export function exportCsvUrl(id) {
  return `${BASE}/history/${id}/export/csv`
}

/**
 * Get PDF export URL for a history record.
 */
export function exportPdfUrl(id) {
  return `${BASE}/history/${id}/export/pdf`
}

