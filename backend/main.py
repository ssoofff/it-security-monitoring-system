from __future__ import annotations

import csv
import io
import json
from datetime import datetime
from typing import Annotated

from fastapi import Depends, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from database import CheckHistory, get_db, init_db
from analyzers import (
    analyze_password,
    analyze_admins,
    analyze_backup,
    compute_summary,
)
from schemas import AnalysisResponse, HistoryRecord, PasswordParams, BackupSchedule

# ─── Сетап ────────────────────────────────────────────────────────────────

app = FastAPI(title="IT Compliance Monitor", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

MAX_FILE_SIZE = 10 * 1024 * 1024  # 10 MB


@app.on_event("startup")
def startup() -> None:
    init_db()


# ─── Вспомогательные функции ─────────────────────────────────────────────────────────────────

def _save_history(
    db: Session,
    mode: str,
    results: list[dict],
    summary: dict,
) -> int:
    record = CheckHistory(
        created_at=datetime.utcnow(),
        mode=mode,
        rows_checked=summary["rows_checked"],
        compliance_percent=summary["compliance_percent"],
        violations_count=summary["violations_count"],
        report_json=json.dumps(results, ensure_ascii=False),
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record.id


def _build_response(history_id: int, results: list[dict]) -> AnalysisResponse:
    summary = compute_summary(results)
    return AnalysisResponse(
        history_id=history_id,
        results=results,  # type: ignore[arg-type]
        **summary,
    )


def _parse_csv_bytes(data: bytes, context: str = "file") -> list[dict]:
    try:
        text = data.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = data.decode("cp1251", errors="replace")
    reader = csv.DictReader(io.StringIO(text))
    rows = [row for row in reader]
    if not rows:
        raise HTTPException(status_code=422, detail=f"CSV ({context}) не содержит данных.")
    return rows


def _validate_file_size(content: bytes, label: str = "Файл") -> None:
    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=413,
            detail=f"{label} превышает максимально допустимый размер 10 МБ.",
        )


# ─── Пароли ───────────────────────────────────────────────────────

@app.post("/api/analyze/password", response_model=AnalysisResponse)
async def analyze_password_endpoint(
    db: Annotated[Session, Depends(get_db)],
    # Manual input as JSON string
    params_json: str | None = Form(default=None),
    # CSV upload
    file: UploadFile | None = File(default=None),
) -> AnalysisResponse:
    if params_json:
        try:
            raw = json.loads(params_json)
            params = PasswordParams(**raw)
        except Exception as exc:
            raise HTTPException(status_code=422, detail=f"Некорректные параметры: {exc}") from exc
        results = analyze_password(params.model_dump())
    elif file:
        if not file.filename or not file.filename.lower().endswith(".csv"):
            raise HTTPException(status_code=422, detail="Поддерживается только формат .csv.")
        content = await file.read()
        _validate_file_size(content)
        rows = _parse_csv_bytes(content)
        # CSV is expected to have exactly one data row with column = param name, value = number
        # Try to map rows to params
        params_dict: dict[str, int] = {}
        _csv_key_map = {
            "минимальная длина пароля": "min_length",
            "максимальный срок действия пароля (дней)": "max_age_days",
            "максимальный срок действия": "max_age_days",
            "порог блокировки (неудачных попыток)": "lockout_threshold",
            "порог блокировки": "lockout_threshold",
            "история паролей (количество)": "password_history",
            "история паролей": "password_history",
            "минимум строчных букв": "min_lowercase",
            "минимум заглавных букв": "min_uppercase",
            "минимум цифр": "min_digits",
            "минимум специальных символов": "min_special",
        }
        for row in rows:
            # Expect columns "Параметр" and "Значение"
            param_name = str(row.get("Параметр", "")).strip().lower()
            value_str = str(row.get("Значение", "")).strip()
            key = _csv_key_map.get(param_name)
            if key and value_str.isdigit():
                params_dict[key] = int(value_str)
        if not params_dict:
            raise HTTPException(
                status_code=422,
                detail="CSV не содержит распознанных параметров. Ожидаются колонки «Параметр» и «Значение».",
            )
        results = analyze_password(params_dict)
    else:
        raise HTTPException(status_code=422, detail="Необходимо передать параметры или загрузить CSV файл.")

    summary = compute_summary(results)
    history_id = _save_history(db, "Анализ парольных настроек", results, summary)
    return _build_response(history_id, results)


# ─── Администраторы ───────────────────────────────────────────────────────────

@app.post("/api/analyze/admin", response_model=AnalysisResponse)
async def analyze_admin_endpoint(
    db: Annotated[Session, Depends(get_db)],
    depts_text: str | None = Form(default=None),
    depts_file: UploadFile | None = File(default=None),
    admins_file: UploadFile = File(...),
) -> AnalysisResponse:
    # Parse allowed departments
    if depts_text:
        allowed_depts = [line.strip() for line in depts_text.splitlines() if line.strip()]
    elif depts_file:
        content = await depts_file.read()
        try:
            text = content.decode("utf-8-sig")
        except UnicodeDecodeError:
            text = content.decode("cp1251", errors="replace")
        allowed_depts = [line.strip() for line in text.splitlines() if line.strip()]
    else:
        raise HTTPException(status_code=422, detail="Необходимо передать список ИТ-подразделений.")

    if not allowed_depts:
        raise HTTPException(status_code=422, detail="Список разрешённых подразделений пуст.")

    # Parse admins CSV
    if not admins_file.filename or not admins_file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=422, detail="Файл администраторов должен быть в формате .csv.")
    content = await admins_file.read()
    _validate_file_size(content)
    rows = _parse_csv_bytes(content, "администраторы")

    results = analyze_admins(allowed_depts, rows)
    summary = compute_summary(results)
    history_id = _save_history(db, "Анализ администраторов", results, summary)
    return _build_response(history_id, results)


# ─── Резервное копирование ─────────────────────────────────────────────────────────

@app.post("/api/analyze/backup", response_model=AnalysisResponse)
async def analyze_backup_endpoint(
    db: Annotated[Session, Depends(get_db)],
    schedule_json: str = Form(...),
    logs_file: UploadFile = File(...),
) -> AnalysisResponse:
    try:
        schedule = json.loads(schedule_json)
        BackupSchedule(**schedule)  # validate
    except Exception as exc:
        raise HTTPException(status_code=422, detail=f"Некорректное расписание: {exc}") from exc

    if not logs_file.filename or not logs_file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=422, detail="Логи должны быть в формате .csv.")
    content = await logs_file.read()
    _validate_file_size(content)
    rows = _parse_csv_bytes(content, "логи РК")

    results = analyze_backup(schedule, rows)
    summary = compute_summary(results)
    history_id = _save_history(db, "Проверка резервного копирования", results, summary)
    return _build_response(history_id, results)


# ─── Журнал ─────────────────────────────────────────────────────────────────

@app.get("/api/history", response_model=list[HistoryRecord])
def get_history(db: Annotated[Session, Depends(get_db)]) -> list[CheckHistory]:
    return db.query(CheckHistory).order_by(CheckHistory.created_at.desc()).all()


@app.get("/api/history/{record_id}/export/csv")
def export_csv(
    record_id: int,
    db: Annotated[Session, Depends(get_db)],
) -> StreamingResponse:
    record = db.get(CheckHistory, record_id)
    if not record:
        raise HTTPException(status_code=404, detail="Запись не найдена.")
    results: list[dict] = json.loads(record.report_json)

    output = io.StringIO()
    if results:
        writer = csv.DictWriter(output, fieldnames=list(results[0].keys()))
        writer.writeheader()
        writer.writerows(results)

    output.seek(0)
    filename = f"report_{record_id}_{record.created_at.strftime('%Y%m%d_%H%M%S')}.csv"
    return StreamingResponse(
        iter([output.getvalue().encode("utf-8-sig")]),
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@app.get("/api/history/{record_id}/export/pdf")
def export_pdf(
    record_id: int,
    db: Annotated[Session, Depends(get_db)],
) -> StreamingResponse:
    record = db.get(CheckHistory, record_id)
    if not record:
        raise HTTPException(status_code=404, detail="Запись не найдена.")
    results: list[dict] = json.loads(record.report_json)

    pdf_bytes = _generate_pdf(record, results)
    filename = f"report_{record_id}_{record.created_at.strftime('%Y%m%d_%H%M%S')}.pdf"
    return StreamingResponse(
        iter([pdf_bytes]),
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


# ─── ПДФ отчет ──────────────────────────────────────────────────────────

# Шрифты
#   Fedora/RHEL: /usr/share/fonts/dejavu-sans-fonts/
#   Debian/Ubuntu (Docker): /usr/share/fonts/truetype/dejavu/
_DEJAVU_CANDIDATES = [
    ("/usr/share/fonts/dejavu-sans-fonts/DejaVuSans.ttf",
     "/usr/share/fonts/dejavu-sans-fonts/DejaVuSans-Bold.ttf"),
    ("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
     "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"),
]
_DEJAVU_REGULAR, _DEJAVU_BOLD = next(
    ((r, b) for r, b in _DEJAVU_CANDIDATES if __import__("os").path.exists(r)),
    ("", ""),
)


def _generate_pdf(record: CheckHistory, results: list[dict]) -> bytes:
    from fpdf import FPDF
    import os

    summary = compute_summary(results)

    # Разметка
    pdf = FPDF(orientation="L", format="A4")
    pdf.set_auto_page_break(auto=True, margin=12)
    pdf.add_page()

    if os.path.exists(_DEJAVU_REGULAR) and os.path.exists(_DEJAVU_BOLD):
        pdf.add_font("DejaVu", style="",  fname=_DEJAVU_REGULAR)
        pdf.add_font("DejaVu", style="B", fname=_DEJAVU_BOLD)
        FONT = "DejaVu"
    else:
        FONT = "Helvetica"

    def fit(text: str, max_w: float) -> str:
        """Truncate text with '…' until it fits within max_w mm at the current font size."""
        text = str(text)
        if pdf.get_string_width(text) <= max_w:
            return text
        while text and pdf.get_string_width(text + "…") > max_w:
            text = text[:-1]
        return (text + "…") if text else ""

    # ── Название ────────────────────────────────────────────────────────────────
    pdf.set_font(FONT, "B", 16)
    pdf.cell(0, 10, "Отчёт о проверке соответствия", new_x="LMARGIN", new_y="NEXT", align="C")
    pdf.ln(3)

    # ── Выводы ──────────────────────────────────────────
    pdf.set_font(FONT, "", 10)
    left = [
        f"Режим: {record.mode}",
        f"Дата:  {record.created_at.strftime('%d.%m.%Y %H:%M')}",
    ]
    right = [
        f"Проверено строк: {summary['rows_checked']}    "
        f"Соответствует: {summary['compliant_count']}    "
        f"Нарушений: {summary['violations_count']}    "
        f"Требует проверки: {summary['requires_review_count']}    "
        f"Compliance: {summary['compliance_percent']}%",
    ]
    for line in left:
        pdf.cell(0, 6, line, new_x="LMARGIN", new_y="NEXT")
    for line in right:
        pdf.cell(0, 6, line, new_x="LMARGIN", new_y="NEXT")
    pdf.ln(5)

    # ── Таблица ────────────────────────────────────────────────────────────────
    #   №    Объект   Требование   Факт   Статус   Комментарий
    COL_W   = [12,    55,          52,    42,      36,          80]
    HEADERS = ["№", "Объект / УЗ", "Требование", "Факт", "Статус", "Комментарий"]
    ROW_H   = 6   # mm per data row
    HEAD_H  = 7   # mm for header row

    PAD = 2

    # Название
    pdf.set_font(FONT, "B", 8)
    pdf.set_fill_color(230, 235, 245)
    for h, w in zip(HEADERS, COL_W):
        pdf.set_font(FONT, "B", 8)
        pdf.cell(w, HEAD_H, fit(h, w - PAD), border=1, fill=True)
    pdf.ln()

    # Строки
    pdf.set_font(FONT, "", 8)
    for r in results:
        status = r.get("status", "")

        # Цвета
        if status == "Нарушение":
            text_rgb   = (180, 0, 0)
            fill_color = (255, 245, 245)
        elif status == "Требует проверки":
            text_rgb   = (160, 90, 0)
            fill_color = (255, 252, 235)
        else:
            text_rgb   = (0, 110, 0)
            fill_color = (245, 255, 248)

        pdf.set_fill_color(*fill_color)
        pdf.set_text_color(*text_rgb)

        row_vals = [
            str(r.get("row", "")),
            r.get("object", ""),
            r.get("requirement", ""),
            r.get("actual", ""),
            status,
            r.get("comment", ""),
        ]

        for val, w in zip(row_vals, COL_W):
            pdf.cell(w, ROW_H, fit(str(val), w - PAD), border=1, fill=True)
        pdf.ln()

    pdf.set_text_color(0, 0, 0)

    raw = pdf.output()
    return bytes(raw)

