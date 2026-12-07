import { useState, useEffect, useMemo, useCallback } from 'react';
import api from '../services/api';
import { bookingDateKey, toCairoDateString } from '../utils/dateUtils';
import { useToast } from '../contexts/ToastContext';
import { useAuth } from '../contexts/AuthContext';
import SkeletonLoader from '../components/SkeletonLoader';
import MonthCalendar from '../components/calendar/MonthCalendar';
import DayBookingsPanel from '../components/calendar/DayBookingsPanel';

function getBookingDateKey(booking) {
  return bookingDateKey(booking.booking_date);
}

function groupBookingsByDate(bookings) {
  const map = new Map();
  for (const b of bookings) {
    const key = getBookingDateKey(b);
    if (!key) continue;
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(b);
  }
  return map;
}

export default function BookingsCalendarPage({ readOnly: readOnlyProp }) {
  const { user } = useAuth();
  const readOnly = readOnlyProp ?? user?.role === 'montir';
  const toast = useToast();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [bookings, setBookings] = useState([]);
  const [clients, setClients] = useState([]);
  const [categories, setCategories] = useState([]);
  const [clientPackages, setClientPackages] = useState([]);
  const [assignableUsers, setAssignableUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState(null);
  const [panelOpen, setPanelOpen] = useState(false);

  const monthKey = `${year}-${String(month).padStart(2, '0')}`;

  const fetchBookings = useCallback(async () => {
    try {
      const res = await api.get('/bookings', { params: { month: monthKey, all: 1 } });
      setBookings(res.data.data || res.data || []);
    } catch {
      toast.error('خطأ في تحميل الحجوزات');
      setBookings([]);
    }
  }, [monthKey, toast]);

  const fetchClients = useCallback(async () => {
    if (readOnly) return;
    try {
      const [clientsRes, usersRes, catsRes, cpRes] = await Promise.all([
        api.get('/clients?all=1'),
        api.get('/notes/assignable-users'),
        api.get('/categories'),
        api.get('/client-packages'),
      ]);
      setClients(clientsRes.data.data || clientsRes.data || []);
      setAssignableUsers(usersRes.data?.users || []);
      setCategories(catsRes.data || []);
      setClientPackages((cpRes.data || []).filter((cp) => !cp.is_completed));
    } catch {
      setClients([]);
    }
  }, [readOnly]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      await fetchBookings();
      if (!readOnly) await fetchClients();
      if (!cancelled) setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [fetchBookings, fetchClients, readOnly]);

  const bookingsByDate = useMemo(() => groupBookingsByDate(bookings), [bookings]);

  const dayBookings = selectedDate ? bookingsByDate.get(selectedDate) || [] : [];

  const handleSelectDay = (dateStr) => {
    const [y, m] = dateStr.split('-').map(Number);
    if (y !== year || m !== month) {
      setYear(y);
      setMonth(m);
    }
    setSelectedDate(dateStr);
    setPanelOpen(true);
  };

  const handlePrevMonth = () => {
    if (month === 1) {
      setYear((y) => y - 1);
      setMonth(12);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (month === 12) {
      setYear((y) => y + 1);
      setMonth(1);
    } else {
      setMonth((m) => m + 1);
    }
  };

  const handleBookingAdded = (booking) => {
    const key = getBookingDateKey(booking);
    setBookings((prev) => {
      const exists = prev.some((b) => b.id === booking.id);
      if (exists) return prev;
      return [...prev, booking];
    });
    if (key !== selectedDate && key.slice(0, 7) === monthKey) {
      setSelectedDate(key);
    }
  };

  const handleBookingDeleted = (id) => {
    setBookings((prev) => prev.filter((b) => b.id !== id));
  };

  if (loading) {
    return <SkeletonLoader rows={8} />;
  }

  return (
    <div className="bookings-calendar-page">
      <p className="calendar-page-hint">
        {readOnly
          ? 'اضغط على أي يوم لعرض الحجوزات (عرض فقط).'
          : 'اضغط على أي يوم لعرض الحجوزات وإضافة تذكير يدوي (عميل، وقت، وصف التصوير).'}
      </p>
      <MonthCalendar
        year={year}
        month={month}
        bookingsByDate={bookingsByDate}
        selectedDate={selectedDate}
        onSelectDay={handleSelectDay}
        onPrevMonth={handlePrevMonth}
        onNextMonth={handleNextMonth}
      />
      <DayBookingsPanel
        open={panelOpen}
        date={selectedDate}
        bookings={dayBookings}
        clients={clients}
        categories={categories}
        clientPackages={clientPackages}
        assignableUsers={assignableUsers}
        onClose={() => setPanelOpen(false)}
        onBookingAdded={handleBookingAdded}
        onBookingDeleted={handleBookingDeleted}
        toast={toast}
        readOnly={readOnly}
      />
    </div>
  );
}
