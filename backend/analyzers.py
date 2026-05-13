from __future__ import annotations

from datetime import datetime, timedelta
from typing import Any
import calendar

# ─── Нормализация даты и времени (для резервного копирования) ────────────────────────────────────────────────────

def _normalize_backup_type(value: str) -> str:
    return str(value or "").strip().lower()


def _parse_datetime_from_row(row: dict) -> datetime | None:
    date_str = str(row.get(BACKUP_COL_DATE, "")).strip()
    time_str = str(row.get(BACKUP_COL_TIME, "")).strip()
    dt_str = f"{date_str} {time_str}".strip()

    for fmt in (
        "%d.%m.%Y %H:%M",
        "%Y-%m-%d %H:%M",
        "%d/%m/%Y %H:%M",
        "%d.%m.%Y %H:%M:%S",
        "%Y-%m-%d %H:%M:%S",
    ):
        try:
            return datetime.strptime(dt_str, fmt)
        except ValueError:
            continue
    return None


def _is_success_status(status: str) -> bool:
    return str(status).strip().lower() in {
        "успешно", "success", "успех", "ok", "выполнено", "completed"
    }


def _add_month(dt: datetime) -> datetime:
    month = dt.month + 1 if dt.month < 12 else 1
    year = dt.year if dt.month < 12 else dt.year + 1
    day = min(dt.day, calendar.monthrange(year, month)[1])
    return dt.replace(year=year, month=month, day=day)


def _next_expected_strict(dt: datetime, periodicity: str) -> datetime:
    if periodicity == "every_hour":
        return dt + timedelta(hours=1)
    if periodicity == "every_2h":
        return dt + timedelta(hours=2)
    if periodicity == "every_3h":
        return dt + timedelta(hours=3)
    if periodicity == "every_4h":
        return dt + timedelta(hours=4)
    if periodicity == "daily":
        return dt + timedelta(days=1)
    if periodicity == "weekly":
        return dt + timedelta(days=7)
    if periodicity == "monthly":
        return _add_month(dt)
    if periodicity == "weekdays":
        nxt = dt + timedelta(days=1)
        while nxt.weekday() >= 5:  # 5 = Saturday, 6 = Sunday
            nxt += timedelta(days=1)
        return nxt
    return dt + timedelta(days=1)


def _build_expected_dt(
    base_dt: datetime,
    exact_time: str | None,
) -> datetime:
    if not exact_time:
        return base_dt
    hour, minute = _parse_time(exact_time)
    return base_dt.replace(hour=hour, minute=minute, second=0, microsecond=0)


def _find_matching_backup_in_slot(
    expected_dt: datetime,
    entries: list[tuple[int, datetime, dict]],
    used_indexes: set[int],
    periodicity: str,
    window_start: str | None,
    window_end: str | None,
    exact_time: str | None,
    tolerance_minutes: int,
) -> tuple[int, datetime, dict] | None:
    """
    Ищет подходящую запись ТОЛЬКО нужного типа РК для конкретного ожидаемого слота.
    """

    # Для hourly сценариев слот задаем как [expected_dt, next_expected_dt)
    if periodicity in {"every_hour", "every_2h", "every_3h", "every_4h"}:
        slot_end = _next_expected_strict(expected_dt, periodicity)
        for item in entries:
            idx, log_dt, row = item
            if idx in used_indexes:
                continue
            if expected_dt <= log_dt < slot_end:
                if exact_time:
                    if _time_in_window(
                        log_dt.hour, log_dt.minute,
                        None, None, exact_time, tolerance_minutes
                    ):
                        return item
                elif window_start and window_end:
                    if _time_in_window(
                        log_dt.hour, log_dt.minute,
                        window_start, window_end, None, tolerance_minutes
                    ):
                        return item
                else:
                    return item
        return None

    # Для daily / weekly / monthly / weekdays ищем запись в тот же календарный день
    for item in entries:
        idx, log_dt, row = item
        if idx in used_indexes:
            continue
        if log_dt.date() != expected_dt.date():
            continue

        if exact_time:
            if _time_in_window(
                log_dt.hour, log_dt.minute,
                None, None, exact_time, tolerance_minutes
            ):
                return item
        elif window_start and window_end:
            if _time_in_window(
                log_dt.hour, log_dt.minute,
                window_start, window_end, None, tolerance_minutes
            ):
                return item
        else:
            return item

    return None

# ─── Парольные настройки (нормы) ────────────────────────────────────────────────────

PASSWORD_NORMS: list[dict[str, Any]] = [
    {
        "key": "min_length",
        "label": "Минимальная длина пароля",
        "operator": ">=",
        "threshold": 12,
        "requirement": "≥ 12",
        "unit": "",
    },
    {
        "key": "max_age_days",
        "label": "Максимальный срок действия пароля (дней)",
        "operator": "<=",
        "threshold": 180,
        "requirement": "≤ 180 дней",
        "unit": "дней",
    },
    {
        "key": "lockout_threshold",
        "label": "Порог блокировки (неудачных попыток)",
        "operator": "<=",
        "threshold": 5,
        "requirement": "≤ 5 попыток",
        "unit": "попыток",
    },
    {
        "key": "password_history",
        "label": "История паролей (количество)",
        "operator": ">=",
        "threshold": 5,
        "requirement": "≥ 5",
        "unit": "",
    },
    {
        "key": "min_lowercase",
        "label": "Минимум строчных букв",
        "operator": ">=",
        "threshold": 1,
        "requirement": "≥ 1",
        "unit": "",
    },
    {
        "key": "min_uppercase",
        "label": "Минимум заглавных букв",
        "operator": ">=",
        "threshold": 1,
        "requirement": "≥ 1",
        "unit": "",
    },
    {
        "key": "min_digits",
        "label": "Минимум цифр",
        "operator": ">=",
        "threshold": 1,
        "requirement": "≥ 1",
        "unit": "",
    },
    {
        "key": "min_special",
        "label": "Минимум специальных символов",
        "operator": ">=",
        "threshold": 1,
        "requirement": "≥ 1",
        "unit": "",
    },
]


def _compare(value: float, operator: str, threshold: float) -> bool:
    if operator == ">=":
        return value >= threshold
    if operator == "<=":
        return value <= threshold
    if operator == ">":
        return value > threshold
    if operator == "<":
        return value < threshold
    return value == threshold


def analyze_password(params: dict[str, int]) -> list[dict]:
    """Compare password policy params against norms."""
    results: list[dict] = []
    for idx, norm in enumerate(PASSWORD_NORMS, start=1):
        key = norm["key"]
        if key not in params:
            continue
        value = params[key]
        passed = _compare(value, norm["operator"], norm["threshold"])
        status = "Соответствует" if passed else "Нарушение"
        if passed:
            comment = "Параметр соответствует нормативному требованию."
        else:
            comment = (
                f"Требуется привести значение к нормативу: {norm['requirement']}. "
                f"Текущее значение: {value}{' ' + norm['unit'] if norm['unit'] else ''}."
            )
        results.append(
            {
                "row": idx,
                "object": norm["label"],
                "requirement": norm["requirement"],
                "actual": str(value),
                "status": status,
                "comment": comment,
                "source": "Парольная политика",
            }
        )
    return results


# ─── Анализ администраторов ───────────────────────────────────────────────────────────

# Ожидаемые столбцы вводимых данных
ADMIN_COL_ACCOUNT = "Название учетной записи"
ADMIN_COL_TECHNICAL = "Признак технической учетной записи"
ADMIN_COL_FIO = "ФИО"
ADMIN_COL_POSITION = "Должность"
ADMIN_COL_DEPT = "Подразделение"


def _is_true(value: str) -> bool:
    return str(value).strip().lower() in {"true", "1", "yes", "да"}


def analyze_admins(allowed_depts: list[str], rows: list[dict]) -> list[dict]:
    """Check each admin account for compliance."""
    allowed_set = {d.strip().lower() for d in allowed_depts if d.strip()}
    results: list[dict] = []

    for idx, row in enumerate(rows, start=1):
        account = str(row.get(ADMIN_COL_ACCOUNT, "")).strip()
        is_technical = _is_true(row.get(ADMIN_COL_TECHNICAL, "false"))
        dept = str(row.get(ADMIN_COL_DEPT, "")).strip()

        if is_technical:
            status = "Требует проверки"
            comment = "Техническая учетная запись. Проверьте, у кого есть доступ к данной УЗ."
            requirement = "Техническая УЗ: требует ручной проверки"
            actual = account or "(без имени)"
        elif dept.lower() not in allowed_set:
            status = "Нарушение"
            comment = "Подразделение не входит в перечень ИТ-подразделений, имеющих право на администраторский доступ."
            requirement = "Подразделение из разрешённого списка"
            actual = dept or "(не указано)"
        else:
            status = "Соответствует"
            comment = "Учётная запись принадлежит разрешённому ИТ-подразделению."
            requirement = "Подразделение из разрешённого списка"
            actual = dept

        results.append(
            {
                "row": idx,
                "object": account or f"Строка {idx}",
                "requirement": requirement,
                "actual": actual,
                "status": status,
                "comment": comment,
                "source": "Анализ администраторов",
            }
        )
    return results


# ─── Анализ резервного копирования ─────────────────────────────────────────────────────────

BACKUP_COL_DATE = "Дата начала выполнения"
BACKUP_COL_TIME = "Время начала"
BACKUP_COL_TYPE = "Вид резервного копирования"
BACKUP_COL_STATUS = "Статус выполнения"

PERIODICITY_DELTAS: dict[str, timedelta | None] = {
    "every_hour": timedelta(hours=1),
    "every_2h": timedelta(hours=2),
    "every_3h": timedelta(hours=3),
    "every_4h": timedelta(hours=4),
    "daily": timedelta(days=1),
    "weekly": timedelta(weeks=1),
    "monthly": None,
    "weekdays": timedelta(days=1),
}

PERIODICITY_LABELS: dict[str, str] = {
    "every_hour": "каждый час",
    "every_2h": "каждые 2 часа",
    "every_3h": "каждые 3 часа",
    "every_4h": "каждые 4 часа",
    "daily": "ежедневно",
    "weekly": "еженедельно",
    "monthly": "ежемесячно",
    "weekdays": "по дням недели",
}


def _parse_time(t: str) -> tuple[int, int]:
    """Парсить HH:MM → (hour, minute)."""
    parts = t.strip().split(":")
    return int(parts[0]), int(parts[1])


def _time_in_window(
    actual_hour: int,
    actual_minute: int,
    window_start: str | None,
    window_end: str | None,
    exact_time: str | None,
    tolerance_minutes: int,
) -> bool:
    actual_mins = actual_hour * 60 + actual_minute

    if exact_time:
        eh, em = _parse_time(exact_time)
        expected = eh * 60 + em
        return abs(actual_mins - expected) <= tolerance_minutes

    if window_start and window_end:
        sh, sm = _parse_time(window_start)
        eh, em = _parse_time(window_end)
        start = sh * 60 + sm - tolerance_minutes
        end = eh * 60 + em + tolerance_minutes
        return start <= actual_mins <= end

    return True  # no window defined – always in window


def _next_expected(dt: datetime, periodicity: str) -> datetime:
    delta = PERIODICITY_DELTAS.get(periodicity)
    if delta:
        return dt + delta
    # monthly: same day next month
    month = dt.month + 1 if dt.month < 12 else 1
    year = dt.year if dt.month < 12 else dt.year + 1
    try:
        return dt.replace(year=year, month=month)
    except ValueError:
        import calendar
        last_day = calendar.monthrange(year, month)[1]
        return dt.replace(year=year, month=month, day=last_day)


def analyze_backup(schedule: dict, rows: list[dict]) -> list[dict]:
    """
    Проверяет резервное копирование строго по заявленному расписанию.

    Логика:
    1. Из всех строк лога берутся только строки нужного вида РК.
    2. Отсчёт начинается с первого найденного РК нужного вида.
    3. Далее рассчитываются ожидаемые даты/времена по periodicity.
    4. На каждом ожидаемом шаге ищется РК нужного вида.
    5. Остальные виды РК полностью игнорируются.
    """
    expected_type = str(schedule.get("backup_type", "")).strip()
    periodicity = str(schedule.get("periodicity", "daily")).strip()
    window_start = schedule.get("window_start")
    window_end = schedule.get("window_end")
    exact_time = schedule.get("exact_time")
    tolerance = int(schedule.get("tolerance_minutes") or 0)

    period_label = PERIODICITY_LABELS.get(periodicity, periodicity)

    if exact_time:
        time_req = f"Точное время: {exact_time} ±{tolerance} мин"
    elif window_start and window_end:
        time_req = f"Окно: {window_start}–{window_end} ±{tolerance} мин"
    else:
        time_req = "Без ограничения по времени"

    requirement = f"Тип: {expected_type}, {period_label}, {time_req}"

    results: list[dict] = []
    result_row_num = 0

    # Парсим все строки
    parsed_rows: list[tuple[int, datetime, dict]] = []
    invalid_rows: list[int] = []

    for raw_idx, row in enumerate(rows, start=1):
        dt = _parse_datetime_from_row(row)
        if dt is None:
            invalid_rows.append(raw_idx)
            continue
        parsed_rows.append((raw_idx, dt, row))

    parsed_rows.sort(key=lambda x: x[1])

    # Ошибки формата даты/времени показываем отдельно
    for raw_idx in invalid_rows:
        result_row_num += 1
        results.append(
            {
                "row": result_row_num,
                "object": f"Строка {raw_idx}",
                "requirement": requirement,
                "actual": "(не удалось распознать дату/время)",
                "status": "Нарушение",
                "comment": "Не удалось распознать формат даты или времени в строке лога.",
                "source": "Резервное копирование",
            }
        )

    if not parsed_rows:
        return results

    # Фильтруем только нужный вид РК
    expected_type_norm = _normalize_backup_type(expected_type)
    relevant_rows = [
        (raw_idx, dt, row)
        for raw_idx, dt, row in parsed_rows
        if _normalize_backup_type(row.get(BACKUP_COL_TYPE, "")) == expected_type_norm
    ]

    if not relevant_rows:
        result_row_num += 1
        results.append(
            {
                "row": result_row_num,
                "object": "Резервное копирование",
                "requirement": requirement,
                "actual": f"В логе отсутствуют записи вида «{expected_type}»",
                "status": "Нарушение",
                "comment": "Невозможно проверить соблюдение расписания: в выгрузке нет резервного копирования требуемого вида.",
                "source": "Резервное копирование",
            }
        )
        return results

    # Начало отсчёта — первое РК нужного типа
    anchor_raw_idx, anchor_dt_original, anchor_row = relevant_rows[0]

    # Если указано exact_time, базовую точку нормализуем по exact_time
    anchor_dt = _build_expected_dt(anchor_dt_original, exact_time)

    # Горизонт проверки:
    # логично проверять до последней даты в выгрузке вообще
    last_dt_in_log = parsed_rows[-1][1]

    used_relevant_indexes: set[int] = set()

    current_expected = anchor_dt

    while current_expected <= last_dt_in_log:
        match = _find_matching_backup_in_slot(
            expected_dt=current_expected,
            entries=relevant_rows,
            used_indexes=used_relevant_indexes,
            periodicity=periodicity,
            window_start=window_start,
            window_end=window_end,
            exact_time=exact_time,
            tolerance_minutes=tolerance,
        )

        result_row_num += 1

        if match is None:
            expected_repr = current_expected.strftime("%d.%m.%Y %H:%M")
            results.append(
                {
                    "row": result_row_num,
                    "object": f"Ожидаемое выполнение: {expected_repr}",
                    "requirement": requirement,
                    "actual": "Отсутствует",
                    "status": "Нарушение",
                    "comment": f"Не найдено резервное копирование вида «{expected_type}» в ожидаемый период.",
                    "source": "Резервное копирование",
                }
            )
        else:
            raw_idx, log_dt, log_row = match
            used_relevant_indexes.add((raw_idx))

            actual_status_raw = str(log_row.get(BACKUP_COL_STATUS, "")).strip()
            actual_type = str(log_row.get(BACKUP_COL_TYPE, "")).strip()
            actual_str = (
                f"{log_dt.strftime('%d.%m.%Y %H:%M')}, "
                f"тип: {actual_type}, статус: {actual_status_raw}"
            )

            if not _is_success_status(actual_status_raw):
                results.append(
                    {
                        "row": result_row_num,
                        "object": f"Выполнение: {log_dt.strftime('%d.%m.%Y %H:%M')}",
                        "requirement": requirement,
                        "actual": actual_str,
                        "status": "Нарушение",
                        "comment": "Резервное копирование найдено в ожидаемый период, но завершилось с ошибкой.",
                        "source": "Резервное копирование",
                    }
                )
            else:
                results.append(
                    {
                        "row": result_row_num,
                        "object": f"Выполнение: {log_dt.strftime('%d.%m.%Y %H:%M')}",
                        "requirement": requirement,
                        "actual": actual_str,
                        "status": "Соответствует",
                        "comment": "Резервное копирование нужного вида выполнено успешно и соответствует расписанию.",
                        "source": "Резервное копирование",
                    }
                )

        current_expected = _next_expected_strict(current_expected, periodicity)

    return results

# ─── Выводы ──────────────────────────────────────────────────────

def compute_summary(results: list[dict]) -> dict:
    total = len(results)
    compliant = sum(1 for r in results if r["status"] == "Соответствует")
    violations = sum(1 for r in results if r["status"] == "Нарушение")
    review = sum(1 for r in results if r["status"] == "Требует проверки")
    # Не выводит поля "Нуждаются в проверке"
    denominator = total - review
    compliance_pct = round(compliant / denominator * 100, 1) if denominator > 0 else 0.0
    return {
        "rows_checked": total,
        "total_checks": total,
        "compliant_count": compliant,
        "violations_count": violations,
        "requires_review_count": review,
        "compliance_percent": compliance_pct,
    }

