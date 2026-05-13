from datetime import datetime
from typing import Optional
from pydantic import BaseModel


# ─── Check result row ──────────────────────────────────

class CheckResult(BaseModel):
    row: int
    object: str          # parameter name / account name / backup entry
    requirement: str     # expected value description
    actual: str          # actual value as string
    status: str          # "Соответствует" | "Нарушение" | "Требует проверки"
    comment: str
    source: str          # source / check type label


# ─── Analysis response ───────────────────────────────────────────────────────

class AnalysisResponse(BaseModel):
    history_id: int
    results: list[CheckResult]
    rows_checked: int
    total_checks: int
    compliant_count: int
    violations_count: int
    requires_review_count: int
    compliance_percent: float


# ─── Password analysis ───────────────────────────────────────────────────────

class PasswordParams(BaseModel):
    min_length: int
    max_age_days: int
    lockout_threshold: int
    password_history: int
    min_lowercase: int
    min_uppercase: int
    min_digits: int
    min_special: int


# ─── Backup schedule ─────────────────────────────────────────────────────────

class BackupSchedule(BaseModel):
    backup_type: str            # Полное | Инкрементальное | Дифференциальное | Другое
    periodicity: str            # every_hour | every_2h | every_3h | every_4h | daily | weekly | monthly | weekdays
    window_start: Optional[str] = None   # HH:MM
    window_end: Optional[str] = None     # HH:MM
    exact_time: Optional[str] = None     # HH:MM (if fixed time used instead of window)
    tolerance_minutes: int = 0


# ─── History ─────────────────────────────────────────────────────────────────

class HistoryRecord(BaseModel):
    id: int
    created_at: datetime
    mode: str
    rows_checked: int
    compliance_percent: float
    violations_count: int

    class Config:
        from_attributes = True

