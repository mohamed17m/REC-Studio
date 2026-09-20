import { useMemo } from 'react';
import { toCairoDateString } from '../../utils/dateUtils';

const WEEKDAYS = ['السبت', 'الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];

function pad(n) {
  return String(n).padStart(2, '0');
}

function buildMonthDays(year, month) {
  const first = new Date(year, month - 1, 1);
  const lastDay = new Date(year, month, 0).getDate();
  const startPad = (first.getDay() + 1) % 7;
  const cells = [];

  const prevMonth = month === 1 ? 12 : month - 1;
  const prevYear = month === 1 ? year - 1 : year;
  const prevLast = new Date(prevYear, prevMonth, 0).getDate();

  for (let i = startPad - 1; i >= 0; i--) {
    const d = prevLast - i;
    cells.push({
      date: `${prevYear}-${pad(prevMonth)}-${pad(d)}`,
      inMonth: false,
      day: d,
    });
  }

  for (let d = 1; d <= lastDay; d++) {
    cells.push({
      date: `${year}-${pad(month)}-${pad(d)}`,
      inMonth: true,
      day: d,
    });
  }

  const nextMonth = month === 12 ? 1 : month + 1;
  const nextYear = month === 12 ? year + 1 : year;
  let nextDay = 1;
  while (cells.length % 7 !== 0 || cells.length < 42) {
    cells.push({
      date: `${nextYear}-${pad(nextMonth)}-${pad(nextDay)}`,
      inMonth: false,
      day: nextDay,
    });
    nextDay += 1;
    if (cells.length >= 42) break;
  }

  return cells;
}

export default function MonthCalendar({
  year,
  month,
  bookingsByDate,
  selectedDate,
  onSelectDay,
  onPrevMonth,
  onNextMonth,
}) {
  const today = toCairoDateString();
  const monthLabel = useMemo(() => {
    const d = new Date(year, month - 1, 1);
    return d.toLocaleDateString('ar-EG', { month: 'long', year: 'numeric', timeZone: 'Africa/Cairo' });
  }, [year, month]);

  const days = useMemo(() => buildMonthDays(year, month), [year, month]);

  const countForDate = (dateStr) => {
    const list = bookingsByDate.get(dateStr) || [];
    return list.filter((b) => b.status !== 'cancelled').length;
  };

  return (
    <div className="calendar-wrap">
      <div className="calendar-header">
        <button type="button" className="btn btn-secondary btn-sm calendar-nav-btn" onClick={onPrevMonth} aria-label="الشهر السابق">
          ‹
        </button>
        <h2 className="calendar-month-title">{monthLabel}</h2>
        <button type="button" className="btn btn-secondary btn-sm calendar-nav-btn" onClick={onNextMonth} aria-label="الشهر التالي">
          ›
        </button>
      </div>
      <div className="calendar-weekdays">
        {WEEKDAYS.map((w) => (
          <div key={w} className="calendar-weekday">
            {w}
          </div>
        ))}
      </div>
      <div className="calendar-grid">
        {days.map((cell) => {
          const count = countForDate(cell.date);
          const isToday = cell.date === today;
          const isSelected = cell.date === selectedDate;
          const classes = [
            'calendar-day',
            !cell.inMonth && 'calendar-day--outside',
            count > 0 && 'calendar-day--has-events',
            isToday && 'calendar-day--today',
            isSelected && 'calendar-day--selected',
          ]
            .filter(Boolean)
            .join(' ');

          return (
            <button
              key={cell.date}
              type="button"
              className={classes}
              onClick={() => onSelectDay(cell.date)}
            >
              <span className="calendar-day-num">{cell.day}</span>
              {count > 0 && <span className="calendar-day-badge">{count}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
