import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Filter,
  GripVertical,
  MapPin,
  Plus,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { availabilityApi, adminSurveyJobsApi } from '../../api/adminApi';
import { useToast } from '../ToastContext';
import { triggerLiveRefresh, useLiveRefresh } from '../../hooks/useLiveRefresh';
import { LiveFreshnessBadge } from '../common/LiveFreshnessBadge';

const SURVEYOR_PALETTE = [
  'bg-blue-50 border-blue-400 text-blue-950',
  'bg-emerald-50 border-emerald-400 text-emerald-950',
  'bg-violet-50 border-violet-400 text-violet-950',
  'bg-amber-50 border-amber-400 text-amber-950',
  'bg-cyan-50 border-cyan-400 text-cyan-950',
  'bg-rose-50 border-rose-400 text-rose-950',
];
const CALENDAR_COLOUR_OPTIONS = [
  { id: 'blue', label: 'Blue', swatch: '#3b82f6', cls: 'bg-blue-50 border-blue-400 text-blue-950' },
  { id: 'emerald', label: 'Green', swatch: '#10b981', cls: 'bg-emerald-50 border-emerald-400 text-emerald-950' },
  { id: 'violet', label: 'Purple', swatch: '#8b5cf6', cls: 'bg-violet-50 border-violet-400 text-violet-950' },
  { id: 'amber', label: 'Amber', swatch: '#f59e0b', cls: 'bg-amber-100 border-amber-500 text-amber-950' },
  { id: 'orange', label: 'Orange', swatch: '#f97316', cls: 'bg-orange-50 border-orange-400 text-orange-950' },
  { id: 'cyan', label: 'Teal', swatch: '#06b6d4', cls: 'bg-cyan-50 border-cyan-400 text-cyan-950' },
  { id: 'sky', label: 'Sky', swatch: '#0ea5e9', cls: 'bg-sky-50 border-sky-400 text-sky-950' },
  { id: 'rose', label: 'Red', swatch: '#f43f5e', cls: 'bg-rose-50 border-rose-400 text-rose-950' },
  { id: 'indigo', label: 'Indigo', swatch: '#6366f1', cls: 'bg-indigo-50 border-indigo-400 text-indigo-950' },
  { id: 'pink', label: 'Pink', swatch: '#ec4899', cls: 'bg-pink-50 border-pink-400 text-pink-950' },
  { id: 'lime', label: 'Lime', swatch: '#84cc16', cls: 'bg-lime-50 border-lime-500 text-lime-950' },
  { id: 'slate', label: 'Grey', swatch: '#64748b', cls: 'bg-slate-100 border-slate-400 text-slate-900' },
];
const isHexColour = (val) => typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val);

const advanceDateByRepeat = (dateStr, repeat, stepIdx) => {
  if (!dateStr || stepIdx <= 0 || repeat === 'none') return dateStr;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (repeat === 'daily') dt.setUTCDate(dt.getUTCDate() + stepIdx);
  else if (repeat === 'weekly') dt.setUTCDate(dt.getUTCDate() + stepIdx * 7);
  else if (repeat === 'monthly') dt.setUTCMonth(dt.getUTCMonth() + stepIdx);
  else if (repeat === 'yearly') dt.setUTCFullYear(dt.getUTCFullYear() + stepIdx);
  return dt.toISOString().slice(0, 10);
};
const getColourClass = (colourId, fallbackId = 'blue') => {
  if (isHexColour(colourId)) return 'text-slate-900';
  return (CALENDAR_COLOUR_OPTIONS.find((c) => c.id === colourId) || CALENDAR_COLOUR_OPTIONS.find((c) => c.id === fallbackId))?.cls || SURVEYOR_PALETTE[0];
};
const getColourSwatch = (colourId, fallbackId = 'blue') => {
  if (isHexColour(colourId)) return colourId;
  return (CALENDAR_COLOUR_OPTIONS.find((c) => c.id === colourId) || CALENDAR_COLOUR_OPTIONS.find((c) => c.id === fallbackId))?.swatch || '#3b82f6';
};
const getCustomHexStyle = (colourId) =>
  isHexColour(colourId) ? { backgroundColor: `${colourId}1F`, borderColor: colourId, color: '#0f172a' } : undefined;

const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const HOURS = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18];
const AVAILABILITY_SLOT_PRESETS = [
  { label: 'AM (9:00 – 12:00)', startTime: '09:00', endTime: '12:00' },
  { label: 'PM (12:00 – 15:00)', startTime: '12:00', endTime: '15:00' },
  { label: 'Full Day (9:00 – 17:00)', startTime: '09:00', endTime: '17:00' },
];
const AVAILABILITY_TIME_OPTIONS = Array.from({ length: 25 }, (_, i) => {
  const totalMins = 7 * 60 + i * 30;
  const hh = String(Math.floor(totalMins / 60)).padStart(2, '0');
  const mm = String(totalMins % 60).padStart(2, '0');
  const val = `${hh}:${mm}`;
  const h12 = Math.floor(totalMins / 60) % 12 || 12;
  const ampm = totalMins < 12 * 60 ? 'AM' : 'PM';
  return { value: val, label: `${val} (${h12}:${mm} ${ampm})` };
});

function toLondonDateStr(dateInput) {
  const d = new Date(dateInput);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/London',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

function formatUkDate(yyyyMmDd) {
  if (!yyyyMmDd || !String(yyyyMmDd).includes('-')) return yyyyMmDd || '';
  const [y, m, d] = String(yyyyMmDd).slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

function toLondonTimeStr(dateInput) {
  const d = new Date(dateInput);
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/London',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);
}

function addDaysStr(yyyyMmDd, delta) {
  const [y, m, d] = yyyyMmDd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return dt.toISOString().slice(0, 10);
}

function getMondayOfWeek(yyyyMmDd) {
  const [y, m, d] = yyyyMmDd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const day = dt.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  dt.setUTCDate(dt.getUTCDate() + diff);
  return dt.toISOString().slice(0, 10);
}

function londonSlotToIso(dateStr, hour, minute = 0) {
  const hh = String(hour).padStart(2, '0');
  const mm = String(minute).padStart(2, '0');
  // Build Europe/London wall-clock timestamp accurately via Intl offset probe
  const approx = new Date(`${dateStr}T${hh}:${mm}:00Z`);
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/London',
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(approx);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const inLondon = new Date(`${map.year}-${map.month}-${map.day}T${map.hour}:${map.minute}:00Z`);
  const offsetMs = inLondon.getTime() - approx.getTime();
  return new Date(approx.getTime() - offsetMs).toISOString();
}

export function AdminDiaryView() {
  const navigate = useNavigate();
  const { addToast } = useToast();

  const [viewMode, setViewMode] = useState(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'agenda' : 'month'
  );
  const [anchorDate, setAnchorDate] = useState(() => toLondonDateStr(new Date()));
  const [filterSurveyorId, setFilterSurveyorId] = useState('');
  const [filterService, setFilterService] = useState('');
  const [filterStatus, setFilterStatus] = useState('');

  const [diary, setDiary] = useState({
    surveyors: [],
    appointments: [],
    timeOffs: [],
    availabilities: [],
    unscheduledJobs: [],
    reportDueJobs: [],
    conflictIds: [],
    services: [],
    timeOffRequiresApproval: false,
    colourPreferences: { surveyors: {}, reportDue: 'amber', adminTask: 'blue' },
  });
  const [isColourModalOpen, setIsColourModalOpen] = useState(false);
  const [colourForm, setColourForm] = useState({ surveyors: {}, reportDue: 'amber', adminTask: 'blue' });
  const [savingColours, setSavingColours] = useState(false);
  const [loading, setLoading] = useState(true);
  const [selectedAppt, setSelectedAppt] = useState(null);
  const [dayPopupStr, setDayPopupStr] = useState(null);
  const [dragPayload, setDragPayload] = useState(null); // { type: 'job' | 'appt', item }

  // Time-off & availability manager modal
  const [isManageOpen, setIsManageOpen] = useState(false);
  const [manageSurveyorId, setManageSurveyorId] = useState('');
  const [timeOffForm, setTimeOffForm] = useState({ from: '', to: '', reason: '', allDay: false, repeat: 'none', repeatCount: 4 });
  const timeOffToRef = useRef(null);
  const timeOffReasonRef = useRef(null);
  const editTimeOffToRef = useRef(null);
  const editTimeOffReasonRef = useRef(null);
  const [windowForm, setWindowForm] = useState({
    mode: 'date',
    specificDate: toLondonDateStr(new Date()),
    weekday: '1',
    startTime: '09:00',
    endTime: '17:00',
  });
  const availMatchesDay = (av, dayStr, wd) =>
    av?.specificDate ? av.specificDate === dayStr : av?.weekday === wd;
  const isAllDayTimeOff = (t) => String(t?.reason || '').startsWith('[ALL_DAY]');
  const displayTimeOffReason = (t) =>
    String(t?.reason || '').replace(/^\[ALL_DAY\]\s*/i, '').trim() || 'Day Off';
  const [editingTimeOff, setEditingTimeOff] = useState(null);
  const [editingWindow, setEditingWindow] = useState(null);

  const todayStr = toLondonDateStr(new Date());
  const [selectedDayStr, setSelectedDayStr] = useState(() => toLondonDateStr(new Date()));
  const [expandedMonthDays, setExpandedMonthDays] = useState(() => new Set());
  const [adminTasks, setAdminTasks] = useState(() => {
    try {
      const saved = localStorage.getItem('njs_admin_calendar_tasks');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [taskForm, setTaskForm] = useState({ title: '', time: '10:00', notes: '', repeat: 'none', repeatCount: 4 });

  const saveTasks = (nextTasks) => {
    setAdminTasks(nextTasks);
    try {
      localStorage.setItem('njs_admin_calendar_tasks', JSON.stringify(nextTasks));
    } catch {
      // ignore storage quota errors
    }
  };

  const handleAddTask = (e) => {
    e.preventDefault();
    if (!taskForm.title.trim()) return;
    const repeatMode = taskForm.repeat || 'none';
    const count = repeatMode === 'none' ? 1 : Math.min(52, Math.max(1, Number(taskForm.repeatCount) || 1));
    const baseId = Date.now();
    const newTasks = [];
    for (let i = 0; i < count; i += 1) {
      newTasks.push({
        id: baseId + i,
        date: advanceDateByRepeat(selectedDayStr, repeatMode, i),
        title: taskForm.title.trim(),
        time: taskForm.time || '09:00',
        notes: taskForm.notes.trim(),
        done: false,
      });
    }
    saveTasks([...newTasks, ...adminTasks]);
    setTaskForm({ title: '', time: '10:00', notes: '', repeat: 'none', repeatCount: 4 });
    setIsTaskModalOpen(false);
    addToast({
      type: 'success',
      title: 'Task Added',
      message: count > 1
        ? `${count} recurring tasks added starting ${formatUkDate(selectedDayStr)}.`
        : `Task added for ${formatUkDate(selectedDayStr)}.`,
    });
  };

  const handleToggleTask = (id) => {
    saveTasks(adminTasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
  };

  const handleDeleteTask = (id) => {
    saveTasks(adminTasks.filter((t) => t.id !== id));
  };

  const visibleRange = useMemo(() => {
    if (viewMode === 'day') {
      return { from: anchorDate, to: anchorDate, days: [anchorDate] };
    }
    if (viewMode === 'week') {
      const start = getMondayOfWeek(anchorDate);
      const days = Array.from({ length: 7 }, (_, i) => addDaysStr(start, i));
      return { from: start, to: days[6], days };
    }
    if (viewMode === 'month') {
      const [y, m] = anchorDate.split('-').map(Number);
      const firstOfMonth = `${y}-${String(m).padStart(2, '0')}-01`;
      const gridStart = getMondayOfWeek(firstOfMonth);
      const days = Array.from({ length: 35 }, (_, i) => addDaysStr(gridStart, i));
      return { from: days[0], to: days[34], days };
    }
    // agenda: 14-day window
    const days = Array.from({ length: 14 }, (_, i) => addDaysStr(anchorDate, i));
    return { from: days[0], to: days[13], days };
  }, [anchorDate, viewMode]);

  const loadDiary = useCallback(async () => {
    try {
      const res = await availabilityApi.getDiary({
        from: visibleRange.from,
        to: visibleRange.to,
        ...(filterSurveyorId ? { surveyorId: filterSurveyorId } : {}),
        ...(filterService ? { service: filterService } : {}),
        ...(filterStatus ? { status: filterStatus } : {}),
      });
      const data = res?.data?.data || res?.data || res || {};
      setDiary({
        surveyors: data.surveyors || [],
        appointments: data.appointments || [],
        timeOffs: data.timeOffs || [],
        availabilities: data.availabilities || [],
        unscheduledJobs: data.unscheduledJobs || [],
        reportDueJobs: data.reportDueJobs || [],
        conflictIds: data.conflictIds || [],
        services: data.services || [],
        timeOffRequiresApproval: Boolean(data.timeOffRequiresApproval),
        colourPreferences: data.colourPreferences || { surveyors: {}, reportDue: 'amber', adminTask: 'blue' },
      });
      if (!manageSurveyorId && data.surveyors?.length > 0) {
        setManageSurveyorId(String(data.surveyors[0].id));
      }
    } catch {
      addToast({ type: 'error', title: 'Error', message: 'Failed to load scheduling calendar.' });
    } finally {
      setLoading(false);
    }
  }, [visibleRange.from, visibleRange.to, filterSurveyorId, filterService, filterStatus, addToast, manageSurveyorId]);

  const { updatedLabel, isRefreshing, refreshNow } = useLiveRefresh(loadDiary, { intervalMs: 20000 });

  // Keyboard navigation (ArrowLeft/ArrowRight, T=Today, 1-4 views, Esc=close panel)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target?.tagName)) return;
      if (e.key === 'ArrowLeft') {
        const step = viewMode === 'day' ? -1 : viewMode === 'week' ? -7 : viewMode === 'month' ? -28 : -14;
        setAnchorDate((d) => addDaysStr(d, step));
      } else if (e.key === 'ArrowRight') {
        const step = viewMode === 'day' ? 1 : viewMode === 'week' ? 7 : viewMode === 'month' ? 28 : 14;
        setAnchorDate((d) => addDaysStr(d, step));
      } else if (e.key.toLowerCase() === 't') {
        setAnchorDate(toLondonDateStr(new Date()));
      } else if (e.key === '1') setViewMode('month');
      else if (e.key === '2') setViewMode('week');
      else if (e.key === '3') setViewMode('day');
      else if (e.key === '4') setViewMode('agenda');
      else if (e.key === 'Escape') setSelectedAppt(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewMode]);

  const surveyorColorMap = useMemo(() => {
    const map = new Map();
    const custom = diary.colourPreferences?.surveyors || {};
    diary.surveyors.forEach((s, idx) => {
      const customId = custom[String(s.id)];
      map.set(s.id, customId ? getColourClass(customId) : SURVEYOR_PALETTE[idx % SURVEYOR_PALETTE.length]);
    });
    return map;
  }, [diary.surveyors, diary.colourPreferences]);

  const openColourModal = () => {
    const current = diary.colourPreferences || { surveyors: {}, reportDue: 'amber', adminTask: 'blue' };
    const surveyorsMap = { ...(current.surveyors || {}) };
    diary.surveyors.forEach((s, idx) => {
      if (!surveyorsMap[String(s.id)]) {
        surveyorsMap[String(s.id)] = CALENDAR_COLOUR_OPTIONS[idx % 6].id;
      }
    });
    setColourForm({
      surveyors: surveyorsMap,
      reportDue: current.reportDue || 'amber',
      adminTask: current.adminTask || 'blue',
    });
    setIsColourModalOpen(true);
  };

  const handleSaveColours = async (e) => {
    e.preventDefault();
    setSavingColours(true);
    try {
      await availabilityApi.saveColours(colourForm);
      setDiary((prev) => ({ ...prev, colourPreferences: colourForm }));
      setIsColourModalOpen(false);
      addToast({ type: 'success', title: 'Colours Updated', message: 'Calendar colours saved.' });
      triggerLiveRefresh();
    } catch (err) {
      addToast({ type: 'error', title: 'Error', message: err?.message || 'Failed to save calendar colours.' });
    } finally {
      setSavingColours(false);
    }
  };

  const conflictSet = useMemo(() => new Set(diary.conflictIds || []), [diary.conflictIds]);

  const handleDropOnSlot = async (targetDateStr, targetHour = 10, targetSurveyorId = null) => {
    if (!dragPayload) return;
    const chosenSurveyorId =
      targetSurveyorId ||
      dragPayload.item.surveyorId ||
      (filterSurveyorId ? Number(filterSurveyorId) : diary.surveyors[0]?.id);

    if (!chosenSurveyorId) {
      addToast({ type: 'error', title: 'Surveyor Required', message: 'Please select or filter a surveyor before dropping.' });
      setDragPayload(null);
      return;
    }

    const startIso = londonSlotToIso(targetDateStr, targetHour, 0);
    const defaultDurationMs =
      dragPayload.type === 'appt'
        ? Math.max(30 * 60 * 1000, new Date(dragPayload.item.end).getTime() - new Date(dragPayload.item.start).getTime())
        : 120 * 60 * 1000;
    const endIso = new Date(new Date(startIso).getTime() + defaultDurationMs).toISOString();

    try {
      if (dragPayload.type === 'job' || dragPayload.item?.isVirtualFromJob) {
        const targetJobId = dragPayload.type === 'job' ? dragPayload.item.id : dragPayload.item.jobId;
        const targetRef = dragPayload.type === 'job' ? dragPayload.item.reference : dragPayload.item.job?.reference;
        await availabilityApi.bookSlot({
          jobId: targetJobId,
          surveyorId: chosenSurveyorId,
          start: startIso,
          end: endIso,
        });
        addToast({ type: 'success', title: 'Survey Booked', message: `Booked ${targetRef} in Europe/London time.` });
      } else {
        await availabilityApi.rescheduleAppointment(dragPayload.item.id, {
          start: startIso,
          end: endIso,
          surveyorId: chosenSurveyorId,
        });
        addToast({ type: 'success', title: 'Rescheduled', message: 'Appointment rescheduled cleanly without conflict.' });
      }
      triggerLiveRefresh({ event: 'CALENDAR_UPDATED' });
      await loadDiary();
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Scheduling Conflict',
        message: err?.message || err?.response?.data?.message || 'Slot is unavailable or overlaps another booking/time-off.',
      });
    } finally {
      setDragPayload(null);
    }
  };

  const handleResizeDuration = async (appt, deltaMinutes) => {
    const startDt = new Date(appt.start);
    const endDt = new Date(new Date(appt.end).getTime() + deltaMinutes * 60 * 1000);
    if (endDt <= startDt) return;
    try {
      await availabilityApi.rescheduleAppointment(appt.id, {
        start: startDt.toISOString(),
        end: endDt.toISOString(),
        surveyorId: appt.surveyorId,
      });
      addToast({ type: 'success', title: 'Duration Updated', message: `Appointment updated by ${deltaMinutes > 0 ? '+' : ''}${deltaMinutes}m.` });
      triggerLiveRefresh({ event: 'CALENDAR_UPDATED' });
      await loadDiary();
    } catch (err) {
      addToast({ type: 'error', title: 'Overlap Error', message: err?.message || 'Cannot resize into a conflicting slot.' });
    }
  };

  const handleAddTimeOff = async (e) => {
    e.preventDefault();
    if (!manageSurveyorId || !timeOffForm.from || !timeOffForm.to) return;
    const baseReason = String(timeOffForm.reason || '').trim() || 'Unavailable / Day Off';
    const finalReason = timeOffForm.allDay ? `[ALL_DAY] ${baseReason}` : baseReason;
    const repeatMode = timeOffForm.repeat || 'none';
    const count = repeatMode === 'none' ? 1 : Math.min(52, Math.max(1, Number(timeOffForm.repeatCount) || 1));
    try {
      for (let i = 0; i < count; i += 1) {
        const fromStr = advanceDateByRepeat(timeOffForm.from, repeatMode, i);
        const toStr = advanceDateByRepeat(timeOffForm.to, repeatMode, i);
        await availabilityApi.addTimeOff({
          surveyorId: Number(manageSurveyorId),
          from: new Date(`${fromStr}T00:00:00Z`).toISOString(),
          to: new Date(`${toStr}T23:59:59Z`).toISOString(),
          reason: finalReason,
        });
      }
      setTimeOffForm({ from: '', to: '', reason: '', allDay: false, repeat: 'none', repeatCount: 4 });
      addToast({
        type: 'success',
        title: 'Time Off Added',
        message: count > 1
          ? `${count} recurring time-off entries saved to surveyor calendar.`
          : 'Blocked range saved to surveyor calendar.',
      });
      triggerLiveRefresh();
      await loadDiary();
    } catch (err) {
      addToast({ type: 'error', title: 'Error', message: err?.message || 'Failed to add time off.' });
    }
  };

  const handleDeleteTimeOff = async (id) => {
    try {
      await availabilityApi.deleteTimeOff(id);
      addToast({ type: 'success', title: 'Removed', message: 'Time off block removed.' });
      triggerLiveRefresh();
      await loadDiary();
    } catch (err) {
      addToast({ type: 'error', title: 'Error', message: err?.message || 'Failed to remove time off.' });
    }
  };

  const handleAddWindow = async (e) => {
    e.preventDefault();
    if (!manageSurveyorId) return;
    if (windowForm.mode === 'date' && !windowForm.specificDate) return;
    try {
      await availabilityApi.addWindow({
        surveyorId: Number(manageSurveyorId),
        ...(windowForm.mode === 'date'
          ? { specificDate: windowForm.specificDate }
          : { weekday: Number(windowForm.weekday) }),
        startTime: windowForm.startTime,
        endTime: windowForm.endTime,
      });
      addToast({ type: 'success', title: 'Availability Added', message: 'Working hours window saved.' });
      triggerLiveRefresh();
      await loadDiary();
    } catch (err) {
      addToast({ type: 'error', title: 'Error', message: err?.message || 'Failed to add availability window.' });
    }
  };

  const handleDeleteWindow = async (id) => {
    try {
      await availabilityApi.deleteWindow(id);
      addToast({ type: 'success', title: 'Removed', message: 'Availability window removed.' });
      triggerLiveRefresh();
      await loadDiary();
    } catch (err) {
      addToast({ type: 'error', title: 'Error', message: err?.message || 'Failed to delete window.' });
    }
  };

  const openEditTimeOff = (t) => {
    setEditingTimeOff({
      id: t.id,
      surveyorId: t.surveyorId,
      surveyorName: t.surveyor?.name || `Surveyor #${t.surveyorId}`,
      from: toLondonDateStr(t.from),
      to: toLondonDateStr(t.to),
      reason: displayTimeOffReason(t),
      allDay: isAllDayTimeOff(t),
      repeat: 'none',
      repeatCount: 4,
    });
  };

  const handleSaveEditTimeOff = async (e) => {
    e.preventDefault();
    if (!editingTimeOff) return;
    const baseReason = String(editingTimeOff.reason || '').trim() || 'Day Off';
    const finalReason = editingTimeOff.allDay ? `[ALL_DAY] ${baseReason}` : baseReason;
    const repeatMode = editingTimeOff.repeat || 'none';
    const count = repeatMode === 'none' ? 1 : Math.min(52, Math.max(1, Number(editingTimeOff.repeatCount) || 1));
    try {
      await availabilityApi.updateTimeOff(editingTimeOff.id, {
        from: new Date(`${editingTimeOff.from}T00:00:00Z`).toISOString(),
        to: new Date(`${editingTimeOff.to}T23:59:59Z`).toISOString(),
        reason: finalReason,
      });
      if (repeatMode !== 'none' && editingTimeOff.surveyorId) {
        for (let i = 1; i < count; i += 1) {
          const nextFrom = advanceDateByRepeat(editingTimeOff.from, repeatMode, i);
          const nextTo = advanceDateByRepeat(editingTimeOff.to, repeatMode, i);
          await availabilityApi.addTimeOff({
            surveyorId: Number(editingTimeOff.surveyorId),
            from: new Date(`${nextFrom}T00:00:00Z`).toISOString(),
            to: new Date(`${nextTo}T23:59:59Z`).toISOString(),
            reason: finalReason,
          });
        }
      }
      addToast({
        type: 'success',
        title: 'Time Off Updated',
        message: repeatMode !== 'none' && count > 1
          ? `Updated and repeated ${count - 1} more time(s).`
          : 'Blocked dates updated.',
      });
      setEditingTimeOff(null);
      triggerLiveRefresh();
      await loadDiary();
    } catch (err) {
      addToast({ type: 'error', title: 'Error', message: err?.message || 'Failed to update time off.' });
    }
  };

  const openEditWindow = (av) => {
    const surv = diary.surveyors.find((s) => s.id === av.surveyorId);
    setEditingWindow({
      id: av.id,
      surveyorName: surv?.name || `Surveyor #${av.surveyorId}`,
      specificDate: av.specificDate || '',
      weekday: av.weekday != null ? String(av.weekday) : '1',
      startTime: av.startTime,
      endTime: av.endTime,
    });
  };

  const handleSaveEditWindow = async (e) => {
    e.preventDefault();
    if (!editingWindow) return;
    try {
      await availabilityApi.updateWindow(editingWindow.id, {
        ...(editingWindow.specificDate
          ? { specificDate: editingWindow.specificDate }
          : { weekday: Number(editingWindow.weekday) }),
        startTime: editingWindow.startTime,
        endTime: editingWindow.endTime,
      });
      addToast({ type: 'success', title: 'Availability Updated', message: 'Working hours updated.' });
      setEditingWindow(null);
      triggerLiveRefresh();
      await loadDiary();
    } catch (err) {
      addToast({ type: 'error', title: 'Error', message: err?.message || 'Failed to update availability.' });
    }
  };

  const navigateStep = (dir) => {
    if (viewMode === 'month') {
      setAnchorDate((d) => {
        const [y, m] = d.split('-').map(Number);
        const dt = new Date(Date.UTC(y, m - 1 + dir, 1));
        return dt.toISOString().slice(0, 10);
      });
      return;
    }
    const step = viewMode === 'day' ? dir : viewMode === 'week' ? dir * 7 : dir * 14;
    setAnchorDate((d) => addDaysStr(d, step));
  };

  const activeMonthLabel = useMemo(() => {
    const [y, m] = anchorDate.split('-').map(Number);
    if (!y || !m) return '';
    return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-GB', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    });
  }, [anchorDate]);

  return (
    <div className="space-y-4">
      {/* Toolbar: Views, Date Navigation, Filters & Time Off Button */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => navigateStep(-1)}
              aria-label="Previous period"
              className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setAnchorDate(todayStr)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-bold text-[#0B1F4D] cursor-pointer"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => navigateStep(1)}
              aria-label="Next period"
              className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <div className="ml-1 flex flex-wrap items-baseline gap-2">
              <span className="text-base font-extrabold text-[#0B1F4D]">
                {activeMonthLabel}
              </span>
              <span className="text-xs font-semibold text-slate-500">
                ({formatUkDate(visibleRange.from)} → {formatUkDate(visibleRange.to)} • Europe/London)
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <LiveFreshnessBadge updatedLabel={updatedLabel} isRefreshing={isRefreshing} onRefresh={refreshNow} />
            <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-bold">
              {['month', 'week', 'day', 'agenda'].map((m) => (
                <button
                  key={m}
                  type="button"
                  data-testid={`calendar-view-${m}`}
                  onClick={() => setViewMode(m)}
                  className={`px-3 py-1 rounded-lg capitalize cursor-pointer ${
                    viewMode === m ? 'bg-white text-[#0B1F4D] shadow-xs' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={openColourModal}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0B1F4D] text-xs font-bold cursor-pointer"
              title="Customize surveyor and calendar colours"
            >
              Colours
            </button>
            <button
              type="button"
              onClick={() => setIsManageOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0B1F4D] hover:bg-[#162E6E] text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Availability &amp; Time Off
            </button>
          </div>
        </div>

        {/* Filters + Surveyor Colour Legend */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <select
              aria-label="Filter by surveyor"
              value={filterSurveyorId}
              onChange={(e) => setFilterSurveyorId(e.target.value)}
              className="px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white text-xs"
            >
              <option value="">All Surveyors</option>
              {diary.surveyors.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
            <select
              aria-label="Filter by service"
              value={filterService}
              onChange={(e) => setFilterService(e.target.value)}
              className="px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white text-xs"
            >
              <option value="">All Services</option>
              {diary.services.map((srv) => (
                <option key={srv} value={srv}>{srv}</option>
              ))}
            </select>
            <select
              aria-label="Filter by status"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white text-xs"
            >
              <option value="">All Statuses</option>
              <option value="SCHEDULED">Scheduled</option>
              <option value="COMPLETED">Completed</option>
              <option value="REPORT_DUE">Report Due</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            {diary.surveyors.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={openColourModal}
                title="Click to customize calendar colours"
                style={getCustomHexStyle(diary.colourPreferences?.surveyors?.[String(s.id)])}
                className={`px-2 py-0.5 rounded-full border font-semibold cursor-pointer hover:opacity-80 ${surveyorColorMap.get(s.id) || ''}`}
              >
                {s.name}
              </button>
            ))}
            <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-300 font-semibold">
              Time Off / Blocked
            </span>
            <button
              type="button"
              onClick={openColourModal}
              title="Click to customize Report Due colour"
              style={getCustomHexStyle(diary.colourPreferences?.reportDue)}
              className={`px-2 py-0.5 rounded-full border font-semibold cursor-pointer hover:opacity-80 ${getColourClass(diary.colourPreferences?.reportDue, 'amber')}`}
            >
              Report Due
            </button>
          </div>
        </div>
      </div>

      {/* Main Split: Unscheduled Queue + Calendar Grid / Agenda */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        {/* Unscheduled Jobs Panel */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#0B1F4D]">
              Awaiting Booking ({diary.unscheduledJobs.length})
            </h3>
            <span className="text-[10px] text-slate-400">Drag onto slot</span>
          </div>
          {diary.unscheduledJobs.length === 0 ? (
            <p className="text-xs text-slate-400 py-4 text-center">No jobs awaiting booking.</p>
          ) : (
            <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
              {diary.unscheduledJobs.map((job) => (
                <div
                  key={job.id}
                  draggable
                  onDragStart={() => setDragPayload({ type: 'job', item: job })}
                  className="p-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-blue-50/50 cursor-grab active:cursor-grabbing space-y-1 text-xs"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono font-bold text-[#0B1F4D] flex items-center gap-1">
                      <GripVertical className="w-3 h-3 text-slate-400" />
                      {job.reference}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                      {job.stage}
                    </span>
                  </div>
                  <div className="font-semibold text-slate-800 truncate">{job.propertyAddress}</div>
                  <div className="text-[11px] text-slate-500 truncate">
                    {job.postcode} • {job.serviceType}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Calendar Surface */}
        <div className="lg:col-span-3 bg-white rounded-2xl border border-slate-200 shadow-sm p-4 overflow-x-auto">
          {loading ? (
            <div className="py-12 text-center text-xs text-slate-400">Loading scheduling calendar...</div>
          ) : viewMode === 'agenda' ? (
            <div className="space-y-3" data-testid="calendar-agenda-view">
              {visibleRange.days.map((dayStr) => {
                const wd = new Date(`${dayStr}T12:00:00Z`).getUTCDay();
                const dayAppts = diary.appointments.filter((a) => toLondonDateStr(a.start) === dayStr);
                const dayTimeOffs = diary.timeOffs.filter(
                  (t) => toLondonDateStr(t.from) <= dayStr && toLondonDateStr(t.to) >= dayStr
                );
                const timeOffIds = new Set(dayTimeOffs.map((t) => t.surveyorId));
                const dayAvailList = diary.availabilities.filter(
                  (av) => availMatchesDay(av, dayStr, wd) && !timeOffIds.has(av.surveyorId)
                );
                const dayReportDues = (diary.reportDueJobs || []).filter(
                  (r) => r.reportDueDate && toLondonDateStr(r.reportDueDate) === dayStr
                );
                if (dayAppts.length === 0 && dayTimeOffs.length === 0 && dayAvailList.length === 0 && dayReportDues.length === 0) return null;
                return (
                  <div
                    key={dayStr}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => handleDropOnSlot(dayStr, 10)}
                    className={`p-3 rounded-xl border ${dayStr === todayStr ? 'border-blue-400 bg-blue-50/20' : 'border-slate-200'}`}
                  >
                    <div className="text-xs font-extrabold text-[#0B1F4D] mb-2 flex items-center gap-2">
                      <span>{formatUkDate(dayStr)}</span>
                      {dayStr === todayStr && (
                        <span className="px-2 py-0.5 rounded-full bg-blue-600 text-white text-[10px]">Today</span>
                      )}
                    </div>
                    <div className="space-y-2">
                      {dayAvailList.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {dayAvailList.map((av) => {
                            const surv = diary.surveyors.find((s) => s.id === av.surveyorId);
                            return (
                              <button
                                key={`av-${av.id}`}
                                type="button"
                                onClick={() => openEditWindow(av)}
                                title="Click to edit working hours"
                                className="px-2 py-0.5 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-[10px] font-semibold cursor-pointer"
                              >
                                Avail: {surv?.name || `Surveyor #${av.surveyorId}`} ({av.startTime}–{av.endTime})
                              </button>
                            );
                          })}
                        </div>
                      )}
                      {dayTimeOffs.map((t) => (
                        <div key={`to-${t.id}`} className="p-2 rounded-lg bg-rose-50 border border-rose-200 text-xs flex items-center justify-between">
                          <button
                            type="button"
                            onClick={() => openEditTimeOff(t)}
                            className="text-rose-800 font-semibold hover:underline cursor-pointer text-left"
                          >
                            Blocked: {t.surveyor?.name} — {displayTimeOffReason(t)}
                          </button>
                          <button type="button" onClick={() => handleDeleteTimeOff(t.id)} className="text-rose-600 hover:underline text-[11px] cursor-pointer">
                            Remove
                          </button>
                        </div>
                      ))}
                      {dayReportDues.map((r) => (
                        <button
                          key={`due-${r.id}`}
                          type="button"
                          onClick={() => navigate(`/admin/jobs/${r.id}`)}
                          className="w-full text-left p-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 border-l-4 border-l-amber-500 text-xs flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <div>
                            <div className="font-bold text-amber-950">Report Due: {r.reference} — {r.clientName || 'Client'}</div>
                            <div className="text-[11px] text-amber-800">{r.propertyAddress} {r.surveyor?.name ? `• ${r.surveyor.name}` : ''}</div>
                          </div>
                          <span className="px-2 py-0.5 rounded-full bg-amber-200 text-amber-950 text-[10px] font-bold shrink-0">Open Job</span>
                        </button>
                      ))}
                      {dayAppts.map((a) => (
                        <button
                          key={a.id}
                          type="button"
                          draggable
                          onDragStart={() => setDragPayload({ type: 'appt', item: a })}
                          onClick={() => setSelectedAppt(a)}
                          style={!conflictSet.has(a.id) ? getCustomHexStyle(diary.colourPreferences?.surveyors?.[String(a.surveyorId)]) : undefined}
                          className={`w-full text-left p-3 rounded-xl border-l-4 cursor-pointer flex flex-wrap items-center justify-between gap-2 ${
                            conflictSet.has(a.id) ? 'ring-2 ring-rose-500 bg-rose-50 border-rose-600' : surveyorColorMap.get(a.surveyorId) || 'bg-slate-50 border-slate-400'
                          }`}
                        >
                          <div className="space-y-0.5 text-xs">
                            <div className="font-bold flex items-center gap-2">
                              <span>{toLondonTimeStr(a.start)}–{toLondonTimeStr(a.end)}</span>
                              <span className="font-mono">{a.job?.reference}</span>
                              {conflictSet.has(a.id) && (
                                <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[10px]">Conflict</span>
                              )}
                            </div>
                            <div className="font-semibold">{a.job?.propertyAddress} ({a.job?.postcode})</div>
                            <div className="text-[11px] opacity-80">{a.job?.serviceType} • {a.surveyor?.name}</div>
                          </div>
                          <span className="px-2 py-0.5 rounded-full bg-white/80 text-[10px] font-bold">{a.status}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
              {diary.appointments.length === 0 && diary.timeOffs.length === 0 && (diary.reportDueJobs || []).length === 0 && (
                <div className="py-10 text-center text-xs text-slate-400">No appointments, time off, or reports due in this range.</div>
              )}
            </div>
          ) : viewMode === 'month' ? (
            <div className="min-w-[680px]" data-testid="calendar-month-view">
              <div className="flex items-center justify-between pb-3 mb-2 border-b border-slate-100">
                <button
                  type="button"
                  onClick={() => navigateStep(-1)}
                  aria-label="Previous month"
                  className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <h3 className="text-lg font-extrabold tracking-tight text-[#0B1F4D]">
                  {activeMonthLabel}
                </h3>
                <button
                  type="button"
                  onClick={() => navigateStep(1)}
                  aria-label="Next month"
                  className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-7 gap-1.5">
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                <div key={d} className="text-[11px] font-bold text-slate-500 text-center py-1">{d}</div>
              ))}
              {visibleRange.days.map((dayStr) => {
                const wd = new Date(`${dayStr}T12:00:00Z`).getUTCDay();
                const dayAppts = diary.appointments.filter((a) => toLondonDateStr(a.start) === dayStr);
                const dayTimeOffs = diary.timeOffs.filter(
                  (t) => toLondonDateStr(t.from) <= dayStr && toLondonDateStr(t.to) >= dayStr
                );
                const timeOffIds = new Set(dayTimeOffs.map((t) => t.surveyorId));
                const dayAvailList = diary.availabilities.filter(
                  (av) => availMatchesDay(av, dayStr, wd) && !timeOffIds.has(av.surveyorId)
                );
                const uniqueAvailSurveyors = Array.from(
                  new Map(dayAvailList.map((av) => [av.surveyorId, av])).values()
                );
                const dayReportDues = (diary.reportDueJobs || []).filter(
                  (r) => r.reportDueDate && toLondonDateStr(r.reportDueDate) === dayStr
                );
                const isCurrentMonth = dayStr.slice(0, 7) === anchorDate.slice(0, 7);
                const dayNum = Number(dayStr.slice(8));
                const shortMonth = (!isCurrentMonth || dayNum === 1)
                  ? new Date(`${dayStr}T12:00:00Z`).toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' })
                  : '';
                return (
                  <div
                    key={dayStr}
                    onClick={() => setSelectedDayStr(dayStr)}
                    onDoubleClick={() => {
                      setSelectedDayStr(dayStr);
                      setDayPopupStr(dayStr);
                    }}
                    title="Double-click to view full day summary"
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => handleDropOnSlot(dayStr, 10)}
                    className={`min-h-[104px] p-1.5 rounded-xl border text-[11px] space-y-1 cursor-pointer ${
                      dayStr === selectedDayStr
                        ? 'border-[#0B1F4D] ring-1 ring-[#0B1F4D]/30 bg-blue-50/40'
                        : dayStr === todayStr
                        ? 'border-blue-500 bg-blue-50/30'
                        : isCurrentMonth
                        ? 'border-slate-200 bg-white'
                        : 'border-slate-200/70 bg-slate-100/80 opacity-70'
                    }`}
                  >
                    <div className={`flex items-center justify-between font-bold ${isCurrentMonth ? 'text-slate-700' : 'text-slate-400'}`}>
                      <span>{dayStr.slice(8)}{shortMonth ? ` ${shortMonth}` : ''}</span>
                      {dayStr === todayStr && <span className="w-2 h-2 rounded-full bg-blue-600" />}
                    </div>
                    {dayTimeOffs.slice(0, 1).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => openEditTimeOff(t)}
                        title="Click to edit dates or reason"
                        className="w-full text-left px-1.5 py-0.5 rounded bg-rose-100 hover:bg-rose-200 text-rose-800 truncate text-[10px] cursor-pointer"
                      >
                        Off: {t.surveyor?.name}
                      </button>
                    ))}
                    {uniqueAvailSurveyors.slice(0, 2).map((av) => {
                      const surv = diary.surveyors.find((s) => s.id === av.surveyorId);
                      return (
                        <button
                          key={`av-${av.id}`}
                          type="button"
                          onClick={() => openEditWindow(av)}
                          title={`${surv?.name || 'Surveyor'} available ${av.startTime}–${av.endTime} (Click to edit)`}
                          className="w-full text-left px-1.5 py-0.5 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 truncate text-[10px] font-semibold cursor-pointer"
                        >
                          Avail: {surv?.name || `Surveyor #${av.surveyorId}`}
                        </button>
                      );
                    })}
                    {uniqueAvailSurveyors.length > 2 && (
                      <div className="text-[9px] text-emerald-700 font-semibold px-1">
                        +{uniqueAvailSurveyors.length - 2} more avail
                      </div>
                    )}
                    {(expandedMonthDays.has(dayStr) ? dayAppts : dayAppts.slice(0, 3)).map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        draggable
                        onDragStart={() => setDragPayload({ type: 'appt', item: a })}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedAppt(a);
                        }}
                        style={!conflictSet.has(a.id) ? getCustomHexStyle(diary.colourPreferences?.surveyors?.[String(a.surveyorId)]) : undefined}
                        className={`w-full text-left px-1.5 py-0.5 rounded border-l-2 truncate text-[10px] font-semibold cursor-pointer ${
                          conflictSet.has(a.id) ? 'bg-rose-100 border-rose-600 text-rose-900' : surveyorColorMap.get(a.surveyorId) || 'bg-slate-100'
                        }`}
                      >
                        {toLondonTimeStr(a.start)} {a.job?.reference}
                      </button>
                    ))}
                    {(expandedMonthDays.has(dayStr) ? dayReportDues : dayReportDues.slice(0, 2)).map((r) => (
                      <button
                        key={`due-${r.id}`}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/admin/jobs/${r.id}`);
                        }}
                        title={`Report Due: ${r.reference} — ${r.clientName || ''} (${r.propertyAddress || ''})`}
                        className="w-full text-left px-1.5 py-0.5 rounded bg-amber-100 hover:bg-amber-200 border-l-2 border-amber-500 text-amber-950 truncate text-[10px] font-bold cursor-pointer"
                      >
                        Due: {r.reference}
                      </button>
                    ))}
                    {(dayAppts.length > 3 || dayReportDues.length > 2) && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setExpandedMonthDays((prev) => {
                            const next = new Set(prev);
                            if (next.has(dayStr)) next.delete(dayStr);
                            else next.add(dayStr);
                            return next;
                          });
                        }}
                        className="text-[10px] text-blue-700 hover:underline font-bold cursor-pointer"
                      >
                        {expandedMonthDays.has(dayStr)
                          ? 'Show less'
                          : `+${Math.max(0, dayAppts.length - 3) + Math.max(0, dayReportDues.length - 2)} more`}
                      </button>
                    )}
                  </div>
                );
              })}
              </div>
            </div>
          ) : (
            /* Week & Day Time Grid */
            <div className="min-w-[680px]" data-testid={`calendar-${viewMode}-view`}>
              <div className={`grid ${viewMode === 'day' ? 'grid-cols-2' : 'grid-cols-8'} border-b border-slate-200 pb-2 text-xs font-bold text-[#0B1F4D]`}>
                <div className="text-slate-400">Time (UK)</div>
                {visibleRange.days.map((dayStr) => {
                  const wd = new Date(`${dayStr}T12:00:00Z`).getUTCDay();
                  const headerDues = (diary.reportDueJobs || []).filter(
                    (r) => r.reportDueDate && toLondonDateStr(r.reportDueDate) === dayStr
                  );
                  const offHourAppts = diary.appointments.filter((a) => {
                    if (toLondonDateStr(a.start) !== dayStr) return false;
                    const startHr = parseInt(toLondonTimeStr(a.start).split(':')[0], 10);
                    return startHr < HOURS[0] || startHr > HOURS[HOURS.length - 1];
                  });
                  const headerTimeOffs = diary.timeOffs.filter(
                    (t) => isAllDayTimeOff(t) && toLondonDateStr(t.from) <= dayStr && toLondonDateStr(t.to) >= dayStr
                  );
                  return (
                    <div
                      key={dayStr}
                      onClick={() => setSelectedDayStr(dayStr)}
                      onDoubleClick={() => {
                        setSelectedDayStr(dayStr);
                        setDayPopupStr(dayStr);
                      }}
                      title="Double-click to view full day summary"
                      className={`px-1 text-center space-y-1 cursor-pointer ${dayStr === todayStr ? 'text-blue-600' : ''}`}
                    >
                      <div>{WEEKDAY_NAMES[wd]} {formatUkDate(dayStr).slice(0, 5)}</div>
                      {headerTimeOffs.map((t) => (
                        <button
                          key={`htoff-${t.id}`}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openEditTimeOff(t);
                          }}
                          title={`${t.surveyor?.name} — ${displayTimeOffReason(t)} (Click to edit)`}
                          className="inline-block px-1.5 py-0.5 rounded bg-rose-100 hover:bg-rose-200 text-rose-800 border border-rose-300 text-[9px] font-bold cursor-pointer"
                        >
                          OFF – All Day: {t.surveyor?.name}
                        </button>
                      ))}
                      {offHourAppts.map((a) => (
                        <button
                          key={`oh-${a.id}`}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedAppt(a);
                          }}
                          style={getCustomHexStyle(diary.colourPreferences?.surveyors?.[String(a.surveyorId)])}
                          className={`inline-block px-1.5 py-0.5 rounded border-l-2 text-[9px] font-bold cursor-pointer ${
                            surveyorColorMap.get(a.surveyorId) || 'bg-slate-100 border-slate-400'
                          }`}
                        >
                          {toLondonTimeStr(a.start)} {a.job?.reference}
                        </button>
                      ))}
                      {headerDues.map((r) => (
                        <button
                          key={`wdue-${r.id}`}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/admin/jobs/${r.id}`);
                          }}
                          className="inline-block px-1.5 py-0.5 rounded bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 text-[9px] font-bold cursor-pointer"
                          title={`Report Due: ${r.reference} — ${r.clientName || ''}`}
                        >
                          Due: {r.reference}
                        </button>
                      ))}
                    </div>
                  );
                })}
              </div>
              {HOURS.map((hr) => (
                <div key={hr} className={`grid ${viewMode === 'day' ? 'grid-cols-2' : 'grid-cols-8'} border-b border-slate-100 min-h-[58px]`}>
                  <div className="text-[11px] font-mono text-slate-400 py-2 pr-2">{String(hr).padStart(2, '0')}:00</div>
                  {visibleRange.days.map((dayStr) => {
                    const wd = new Date(`${dayStr}T12:00:00Z`).getUTCDay();
                    const hasAvailability = diary.availabilities.some((av) => {
                      const sh = parseInt(String(av.startTime).split(':')[0], 10);
                      const eh = parseInt(String(av.endTime).split(':')[0], 10);
                      return availMatchesDay(av, dayStr, wd) && hr >= sh && hr < eh;
                    });
                    const slotStartIso = londonSlotToIso(dayStr, hr, 0);
                    const slotEndIso = londonSlotToIso(dayStr, hr + 1, 0);
                    const allSlotTimeOffs = diary.timeOffs.filter(
                      (t) => new Date(t.from) < new Date(slotEndIso) && new Date(t.to) > new Date(slotStartIso)
                    );
                    const slotTimeOffs = allSlotTimeOffs.filter((t) => !isAllDayTimeOff(t));
                    const slotAppts = diary.appointments.filter((a) => {
                      if (toLondonDateStr(a.start) !== dayStr) return false;
                      const startHr = parseInt(toLondonTimeStr(a.start).split(':')[0], 10);
                      return startHr === hr;
                    });
                    const busyIds = new Set([
                      ...allSlotTimeOffs.map((t) => t.surveyorId),
                      ...slotAppts.map((a) => a.surveyorId),
                    ]);
                    const slotAvailSurveyors = Array.from(
                      new Set(
                        diary.availabilities
                          .filter((av) => {
                            const sh = parseInt(String(av.startTime).split(':')[0], 10);
                            const eh = parseInt(String(av.endTime).split(':')[0], 10);
                            return availMatchesDay(av, dayStr, wd) && hr >= sh && hr < eh && !busyIds.has(av.surveyorId);
                          })
                          .map((av) => av.surveyorId)
                      )
                    );
                    return (
                      <div
                        key={`${dayStr}-${hr}`}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => handleDropOnSlot(dayStr, hr)}
                        className={`p-1 border-l border-slate-100 space-y-1 ${
                          slotTimeOffs.length > 0
                            ? 'bg-rose-50/70'
                            : hasAvailability
                            ? 'bg-emerald-50/35'
                            : 'bg-slate-50/30'
                        }`}
                      >
                        {slotTimeOffs.map((t) => (
                          <button
                            key={`to-${t.id}`}
                            type="button"
                            onClick={() => openEditTimeOff(t)}
                            className="w-full text-left px-1 py-0.5 rounded bg-rose-100 hover:bg-rose-200 text-rose-800 text-[9px] font-semibold truncate cursor-pointer"
                          >
                            Off: {t.surveyor?.name}
                          </button>
                        ))}
                        {slotAvailSurveyors.length > 0 && slotAppts.length === 0 && (
                          <div className="flex flex-wrap gap-0.5">
                            {slotAvailSurveyors.map((sid) => {
                              const surv = diary.surveyors.find((s) => s.id === sid);
                              const matchingAv = diary.availabilities.find((av) => {
                                const sh = parseInt(String(av.startTime).split(':')[0], 10);
                                const eh = parseInt(String(av.endTime).split(':')[0], 10);
                                return av.surveyorId === sid && availMatchesDay(av, dayStr, wd) && hr >= sh && hr < eh;
                              });
                              return (
                                <button
                                  key={`free-${sid}`}
                                  type="button"
                                  onClick={() => matchingAv && openEditWindow(matchingAv)}
                                  title="Click to edit working hours"
                                  className="px-1 py-0.5 rounded bg-emerald-100/80 hover:bg-emerald-200 text-emerald-800 text-[9px] font-semibold truncate cursor-pointer"
                                >
                                  Free: {surv?.name}
                                </button>
                              );
                            })}
                          </div>
                        )}
                        {slotAppts.map((a) => (
                          <button
                            key={a.id}
                            type="button"
                            draggable
                            onDragStart={() => setDragPayload({ type: 'appt', item: a })}
                            onClick={() => setSelectedAppt(a)}
                            style={!conflictSet.has(a.id) ? getCustomHexStyle(diary.colourPreferences?.surveyors?.[String(a.surveyorId)]) : undefined}
                            className={`w-full text-left p-1.5 rounded-lg border-l-4 text-[10px] cursor-pointer shadow-2xs ${
                              conflictSet.has(a.id)
                                ? 'bg-rose-100 border-rose-600 text-rose-950 ring-1 ring-rose-500'
                                : surveyorColorMap.get(a.surveyorId) || 'bg-blue-50 border-blue-500'
                            }`}
                          >
                            <div className="font-bold truncate">{a.job?.reference} • {toLondonTimeStr(a.start)}</div>
                            <div className="truncate opacity-80">{a.job?.postcode} • {a.surveyor?.name}</div>
                          </button>
                        ))}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Unified Daily Jobs & Admin To-Do Tasks Panel */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h4 className="text-sm font-extrabold text-[#0B1F4D]">
              Schedule &amp; Tasks for {formatUkDate(selectedDayStr)} {selectedDayStr === todayStr ? '(Today)' : ''}
            </h4>
            <p className="text-[11px] text-slate-400">
              Click any date on the calendar above to view its inspections or add Admin tasks.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {selectedDayStr !== todayStr && (
              <button
                type="button"
                onClick={() => setSelectedDayStr(todayStr)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Jump to Today
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsTaskModalOpen(true)}
              className="px-3.5 py-1.5 rounded-xl bg-[#0B1F4D] hover:bg-[#162E6E] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Task
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Booked Jobs for Selected Day */}
          <div className="space-y-2">
            <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
              Inspections on {formatUkDate(selectedDayStr)}
            </div>
            {diary.appointments.filter((a) => toLondonDateStr(a.start) === selectedDayStr).length === 0 ? (
              <p className="text-xs text-slate-400 py-3">No inspections booked on this date.</p>
            ) : (
              diary.appointments
                .filter((a) => toLondonDateStr(a.start) === selectedDayStr)
                .map((a) => (
                  <button
                    key={`daily-${a.id}`}
                    type="button"
                    onClick={() => setSelectedAppt(a)}
                    style={getCustomHexStyle(diary.colourPreferences?.surveyors?.[String(a.surveyorId)])}
                    className={`w-full text-left p-3 rounded-xl border-l-4 text-xs cursor-pointer ${
                      surveyorColorMap.get(a.surveyorId) || 'bg-slate-50 border-slate-400'
                    }`}
                  >
                    <div className="font-bold flex items-center justify-between">
                      <span>{toLondonTimeStr(a.start)}–{toLondonTimeStr(a.end)} • {a.job?.reference}</span>
                      <span className="text-[10px] font-semibold">{a.surveyor?.name || 'Unassigned'}</span>
                    </div>
                    <div className="truncate text-[11px] opacity-80">{a.job?.propertyAddress} ({a.job?.postcode})</div>
                  </button>
                ))
            )}

            {(diary.reportDueJobs || []).filter((r) => r.reportDueDate && toLondonDateStr(r.reportDueDate) === selectedDayStr).length > 0 && (
              <div className="pt-2 space-y-1.5">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-800">
                  Reports Due on {formatUkDate(selectedDayStr)}
                </div>
                {(diary.reportDueJobs || [])
                  .filter((r) => r.reportDueDate && toLondonDateStr(r.reportDueDate) === selectedDayStr)
                  .map((r) => (
                    <button
                      key={`daily-due-${r.id}`}
                      type="button"
                      onClick={() => navigate(`/admin/jobs/${r.id}`)}
                      className="w-full text-left p-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 border-l-4 border-l-amber-500 text-xs cursor-pointer"
                    >
                      <div className="font-bold text-amber-950 flex items-center justify-between">
                        <span>Due: {r.reference} — {r.clientName || 'Client'}</span>
                        <span className="text-[10px] font-semibold">{r.surveyor?.name || 'Unassigned'}</span>
                      </div>
                      <div className="truncate text-[11px] text-amber-800">{r.propertyAddress} ({r.postcode})</div>
                    </button>
                  ))}
              </div>
            )}
          </div>

          {/* Admin Tasks for Selected Day */}
          <div className="space-y-2">
            <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
              Admin Tasks ({adminTasks.filter((t) => t.date === selectedDayStr).length})
            </div>
            {adminTasks.filter((t) => t.date === selectedDayStr).length === 0 ? (
              <p className="text-xs text-slate-400 py-3">No tasks added for this date.</p>
            ) : (
              adminTasks
                .filter((t) => t.date === selectedDayStr)
                .map((t) => (
                  <div
                    key={t.id}
                    className={`p-3 rounded-xl border text-xs flex items-start justify-between gap-2 ${
                      t.done ? 'bg-slate-50 border-slate-200 opacity-60' : 'bg-amber-50/40 border-amber-200'
                    }`}
                  >
                    <label className="flex items-start gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(t.done)}
                        onChange={() => handleToggleTask(t.id)}
                        className="mt-0.5 cursor-pointer"
                      />
                      <div>
                        <div className={`font-bold text-[#0B1F4D] ${t.done ? 'line-through' : ''}`}>
                          {t.time ? `${t.time} • ` : ''}{t.title}
                        </div>
                        {t.notes && <div className="text-[11px] text-slate-600">{t.notes}</div>}
                      </div>
                    </label>
                    <button
                      type="button"
                      onClick={() => handleDeleteTask(t.id)}
                      className="text-rose-600 hover:underline text-[11px] cursor-pointer shrink-0"
                    >
                      Remove
                    </button>
                  </div>
                ))
            )}
          </div>
        </div>
      </div>

      {/* Add Task Modal */}
      {isTaskModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleAddTask} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h4 className="text-base font-extrabold text-[#0B1F4D]">Add Task ({formatUkDate(selectedDayStr)})</h4>
              <button type="button" onClick={() => setIsTaskModalOpen(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-600 mb-1">Task Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Call vendor for keys, Follow up report"
                  value={taskForm.title}
                  onChange={(e) => setTaskForm((p) => ({ ...p, title: e.target.value }))}
                  className="w-full px-3 py-2 border rounded-xl bg-white"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-600 mb-1">Time</label>
                <input
                  type="time"
                  value={taskForm.time}
                  onChange={(e) => setTaskForm((p) => ({ ...p, time: e.target.value }))}
                  className="w-full px-3 py-2 border rounded-xl bg-white"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-600 mb-1">Notes (Optional)</label>
                <textarea
                  rows={2}
                  value={taskForm.notes}
                  onChange={(e) => setTaskForm((p) => ({ ...p, notes: e.target.value }))}
                  className="w-full px-3 py-2 border rounded-xl bg-white"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-slate-600 mb-1">Repeat</label>
                  <select
                    value={taskForm.repeat}
                    onChange={(e) => setTaskForm((p) => ({ ...p, repeat: e.target.value }))}
                    className="w-full px-3 py-2 border rounded-xl bg-white"
                  >
                    <option value="none">Does not repeat</option>
                    <option value="daily">Every Day (Daily)</option>
                    <option value="weekly">Every Week (Weekly)</option>
                    <option value="monthly">Every Month (Monthly)</option>
                    <option value="yearly">Every Year (Yearly)</option>
                  </select>
                </div>
                {taskForm.repeat !== 'none' && (
                  <div>
                    <label className="block font-bold text-slate-600 mb-1">Times (max 52)</label>
                    <input
                      type="number"
                      min={1}
                      max={52}
                      value={taskForm.repeatCount}
                      onChange={(e) => setTaskForm((p) => ({ ...p, repeatCount: Number(e.target.value) || 1 }))}
                      className="w-full px-3 py-2 border rounded-xl bg-white"
                    />
                  </div>
                )}
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setIsTaskModalOpen(false)} className="px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-[#0B1F4D] text-white text-xs font-bold cursor-pointer">
                Save Task
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Appointment Details Modal */}
      {selectedAppt && (
        <div
          onClick={() => setSelectedAppt(null)}
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-md w-full max-h-[85vh] overflow-y-auto p-6 space-y-5 shadow-2xl border border-slate-200"
          >
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[11px] font-mono font-bold text-[#2563EB]">{selectedAppt.job?.reference}</div>
              <h4 className="text-base font-extrabold text-[#0B1F4D]">{selectedAppt.job?.propertyAddress}</h4>
              <p className="text-xs text-slate-500">{selectedAppt.job?.postcode} • {selectedAppt.job?.serviceType}</p>
            </div>
            <button type="button" onClick={() => setSelectedAppt(null)} className="p-1.5 rounded-lg border border-slate-200 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>

          {conflictSet.has(selectedAppt.id) && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>Conflict detected with another appointment or surveyor time off.</span>
            </div>
          )}

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
            <div className="flex items-center gap-2">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              <span>
                <strong>{formatUkDate(toLondonDateStr(selectedAppt.start))}</strong> • {toLondonTimeStr(selectedAppt.start)} – {toLondonTimeStr(selectedAppt.end)} (Europe/London)
              </span>
            </div>
            <div className="flex items-center gap-2">
              <UserCheck className="w-3.5 h-3.5 text-slate-400" />
              <span>
                Surveyor(s):{' '}
                <strong>
                  {selectedAppt.surveyor?.name || 'Unassigned'}
                  {selectedAppt.secondarySurveyor?.name ? ` + ${selectedAppt.secondarySurveyor.name}` : ''}
                </strong>
              </span>
            </div>
            <div className="pt-1">
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                Second Surveyor (Optional)
              </label>
              <select
                value={selectedAppt.secondarySurveyorId || ''}
                onChange={async (e) => {
                  const val = e.target.value ? Number(e.target.value) : null;
                  try {
                    await adminSurveyJobsApi.inlineUpdateJobFile(selectedAppt.jobId, { secondarySurveyorId: val });
                    const secSurv = diary.surveyors.find((s) => s.id === val) || null;
                    setSelectedAppt((prev) =>
                      prev
                        ? {
                            ...prev,
                            secondarySurveyorId: val,
                            secondarySurveyor: secSurv ? { id: secSurv.id, name: secSurv.name } : null,
                          }
                        : prev
                    );
                    addToast({ type: 'success', title: 'Updated', message: 'Second surveyor updated for this job.' });
                    await loadDiary();
                  } catch (err) {
                    addToast({ type: 'error', title: 'Error', message: err?.message || 'Failed to update second surveyor.' });
                  }
                }}
                className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white text-xs"
              >
                <option value="">None</option>
                {diary.surveyors
                  .filter((s) => s.id !== selectedAppt.surveyorId)
                  .map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
              </select>
            </div>
            <div className="flex items-center gap-2">
              <MapPin className="w-3.5 h-3.5 text-slate-400" />
              <span>Client: <strong>{selectedAppt.job?.clientName || 'Client'}</strong></span>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-bold text-[#0B1F4D]">Resize Duration</div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handleResizeDuration(selectedAppt, -30)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold hover:bg-slate-50 cursor-pointer"
              >
                -30 min
              </button>
              <button
                type="button"
                onClick={() => handleResizeDuration(selectedAppt, 30)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold hover:bg-slate-50 cursor-pointer"
              >
                +30 min
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate(`/admin/jobs/${selectedAppt.jobId}`)}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0B1F4D] hover:bg-[#162E6E] text-white text-xs font-bold cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" /> Open Full Job File
          </button>
          </div>
        </div>
      )}

      {/* Edit Time Off Modal */}
      {editingTimeOff && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleSaveEditTimeOff} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h4 className="text-base font-extrabold text-[#0B1F4D]">Edit Day Off — {editingTimeOff.surveyorName}</h4>
              <button type="button" onClick={() => setEditingTimeOff(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-bold text-slate-600 mb-1">From Date</label>
                <input
                  type="date"
                  required
                  value={editingTimeOff.from}
                  onChange={(e) => {
                    const nextFrom = e.target.value;
                    setEditingTimeOff((p) => ({
                      ...p,
                      from: nextFrom,
                      to: !p.to || p.to < nextFrom ? nextFrom : p.to,
                    }));
                    if (nextFrom) {
                      setTimeout(() => {
                        editTimeOffToRef.current?.focus();
                        try { editTimeOffToRef.current?.showPicker?.(); } catch {}
                      }, 0);
                    }
                  }}
                  className="w-full px-2.5 py-1.5 border rounded-lg bg-white"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-600 mb-1">To Date</label>
                <input
                  ref={editTimeOffToRef}
                  type="date"
                  required
                  min={editingTimeOff.from || undefined}
                  value={editingTimeOff.to}
                  onChange={(e) => {
                    const nextTo = e.target.value;
                    setEditingTimeOff((p) => ({ ...p, to: nextTo }));
                    if (nextTo) {
                      setTimeout(() => editTimeOffReasonRef.current?.focus(), 0);
                    }
                  }}
                  className="w-full px-2.5 py-1.5 border rounded-lg bg-white"
                />
              </div>
            </div>
            <div className="text-xs">
              <label className="block font-bold text-slate-600 mb-1">Reason</label>
              <input
                ref={editTimeOffReasonRef}
                type="text"
                value={editingTimeOff.reason}
                onChange={(e) => setEditingTimeOff((p) => ({ ...p, reason: e.target.value }))}
                className="w-full px-2.5 py-1.5 border rounded-lg bg-white"
              />
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(editingTimeOff.allDay)}
                onChange={(e) => setEditingTimeOff((p) => ({ ...p, allDay: e.target.checked }))}
                className="rounded border-slate-300 text-rose-600 focus:ring-rose-500"
              />
              <span>OFF – All Day (show as compact header badge in Week/Day view)</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <div>
                <label className="block font-bold text-slate-600 mb-1">Repeat</label>
                <select
                  value={editingTimeOff.repeat || 'none'}
                  onChange={(e) => setEditingTimeOff((p) => ({ ...p, repeat: e.target.value }))}
                  className="w-full px-2.5 py-1.5 border rounded-lg bg-white"
                >
                  <option value="none">Does not repeat</option>
                  <option value="daily">Every Day (Daily)</option>
                  <option value="weekly">Every Week (Weekly)</option>
                  <option value="monthly">Every Month (Monthly)</option>
                  <option value="yearly">Every Year (Yearly)</option>
                </select>
              </div>
              {editingTimeOff.repeat && editingTimeOff.repeat !== 'none' && (
                <div>
                  <label className="block font-bold text-slate-600 mb-1">Total occurrences (max 52)</label>
                  <input
                    type="number"
                    min={1}
                    max={52}
                    value={editingTimeOff.repeatCount || 4}
                    onChange={(e) => setEditingTimeOff((p) => ({ ...p, repeatCount: Number(e.target.value) || 1 }))}
                    className="w-full px-2.5 py-1.5 border rounded-lg bg-white"
                  />
                </div>
              )}
            </div>
            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={async () => {
                  const id = editingTimeOff.id;
                  setEditingTimeOff(null);
                  await handleDeleteTimeOff(id);
                }}
                className="px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold cursor-pointer"
              >
                Delete
              </button>
              <div className="flex gap-2">
                <button type="button" onClick={() => setEditingTimeOff(null)} className="px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-1.5 rounded-lg bg-[#0B1F4D] text-white text-xs font-bold cursor-pointer">
                  Save Changes
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Edit Availability Window Modal */}
      {editingWindow && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleSaveEditWindow} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h4 className="text-base font-extrabold text-[#0B1F4D]">Edit Availability — {editingWindow.surveyorName}</h4>
              <button type="button" onClick={() => setEditingWindow(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs">
              {editingWindow.specificDate ? (
                <div>
                  <label className="block font-bold text-slate-600 mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={editingWindow.specificDate}
                    onChange={(e) => setEditingWindow((p) => ({ ...p, specificDate: e.target.value }))}
                    className="w-full px-2.5 py-1.5 border rounded-lg bg-white"
                  />
                </div>
              ) : (
                <div>
                  <label className="block font-bold text-slate-600 mb-1">Day</label>
                  <select
                    value={editingWindow.weekday}
                    onChange={(e) => setEditingWindow((p) => ({ ...p, weekday: e.target.value }))}
                    className="w-full px-2.5 py-1.5 border rounded-lg bg-white"
                  >
                    {WEEKDAY_NAMES.map((name, idx) => (
                      <option key={idx} value={idx}>{name}</option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="block font-bold text-slate-600 mb-1">Start</label>
                <select
                  required
                  value={editingWindow.startTime}
                  onChange={(e) => setEditingWindow((p) => ({ ...p, startTime: e.target.value }))}
                  className="w-full px-2.5 py-1.5 border rounded-lg bg-white"
                >
                  {!AVAILABILITY_TIME_OPTIONS.some((o) => o.value === editingWindow.startTime) && editingWindow.startTime && (
                    <option value={editingWindow.startTime}>{editingWindow.startTime}</option>
                  )}
                  {AVAILABILITY_TIME_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-600 mb-1">End</label>
                <select
                  required
                  value={editingWindow.endTime}
                  onChange={(e) => setEditingWindow((p) => ({ ...p, endTime: e.target.value }))}
                  className="w-full px-2.5 py-1.5 border rounded-lg bg-white"
                >
                  {!AVAILABILITY_TIME_OPTIONS.some((o) => o.value === editingWindow.endTime) && editingWindow.endTime && (
                    <option value={editingWindow.endTime}>{editingWindow.endTime}</option>
                  )}
                  {AVAILABILITY_TIME_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {AVAILABILITY_SLOT_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setEditingWindow((p) => ({ ...p, startTime: preset.startTime, endTime: preset.endTime }))}
                  className={`px-2 py-1 rounded-md text-[11px] font-bold border cursor-pointer ${
                    editingWindow.startTime === preset.startTime && editingWindow.endTime === preset.endTime
                      ? 'bg-emerald-700 text-white border-emerald-700'
                      : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={async () => {
                  const id = editingWindow.id;
                  setEditingWindow(null);
                  await handleDeleteWindow(id);
                }}
                className="px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold cursor-pointer"
              >
                Delete
              </button>
              <div className="flex gap-2">
                <button type="button" onClick={() => setEditingWindow(null)} className="px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-bold cursor-pointer">
                  Save Changes
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Manage Surveyor Time Off & Availability Modal */}
      {isManageOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h4 className="text-base font-extrabold text-[#0B1F4D]">Manage Surveyor Availability &amp; Days Off</h4>
              <button type="button" onClick={() => setIsManageOpen(false)} className="p-1.5 rounded-lg border border-slate-200 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Surveyor</label>
              <select
                value={manageSurveyorId}
                onChange={(e) => setManageSurveyorId(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs"
              >
                {diary.surveyors.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>

            {/* Add Time Off */}
            <form onSubmit={handleAddTimeOff} className="p-4 rounded-xl bg-rose-50/50 border border-rose-200 space-y-3">
              <div className="text-xs font-bold text-rose-900">Add Day Off / Blocked Range</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="date"
                  required
                  value={timeOffForm.from}
                  onChange={(e) => {
                    const nextFrom = e.target.value;
                    setTimeOffForm((p) => ({
                      ...p,
                      from: nextFrom,
                      to: !p.to || p.to < nextFrom ? nextFrom : p.to,
                    }));
                    if (nextFrom) {
                      setTimeout(() => {
                        timeOffToRef.current?.focus();
                        try { timeOffToRef.current?.showPicker?.(); } catch {}
                      }, 0);
                    }
                  }}
                  className="px-2.5 py-1.5 border rounded-lg text-xs bg-white"
                />
                <input
                  ref={timeOffToRef}
                  type="date"
                  required
                  min={timeOffForm.from || undefined}
                  value={timeOffForm.to}
                  onChange={(e) => {
                    const nextTo = e.target.value;
                    setTimeOffForm((p) => ({ ...p, to: nextTo }));
                    if (nextTo) {
                      setTimeout(() => timeOffReasonRef.current?.focus(), 0);
                    }
                  }}
                  className="px-2.5 py-1.5 border rounded-lg text-xs bg-white"
                />
                <input
                  ref={timeOffReasonRef}
                  type="text"
                  placeholder="Reason (e.g. Annual Leave)"
                  value={timeOffForm.reason}
                  onChange={(e) => setTimeOffForm((p) => ({ ...p, reason: e.target.value }))}
                  className="px-2.5 py-1.5 border rounded-lg text-xs bg-white"
                />
              </div>
              <label className="flex items-center gap-2 text-xs font-semibold text-rose-950 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(timeOffForm.allDay)}
                  onChange={(e) => setTimeOffForm((p) => ({ ...p, allDay: e.target.checked }))}
                  className="rounded border-rose-300 text-rose-600 focus:ring-rose-500"
                />
                <span>OFF – All Day (show as small top badge instead of blocking all day in red)</span>
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  value={timeOffForm.repeat}
                  onChange={(e) => setTimeOffForm((p) => ({ ...p, repeat: e.target.value }))}
                  className="px-2.5 py-1.5 border rounded-lg text-xs bg-white"
                >
                  <option value="none">Does not repeat</option>
                  <option value="daily">Every Day (Daily)</option>
                  <option value="weekly">Every Week (Weekly)</option>
                  <option value="monthly">Every Month (Monthly)</option>
                  <option value="yearly">Every Year (Yearly)</option>
                </select>
                {timeOffForm.repeat !== 'none' && (
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold text-rose-900 whitespace-nowrap">Repeat times:</span>
                    <input
                      type="number"
                      min={1}
                      max={52}
                      value={timeOffForm.repeatCount}
                      onChange={(e) => setTimeOffForm((p) => ({ ...p, repeatCount: Number(e.target.value) || 1 }))}
                      className="w-20 px-2.5 py-1.5 border rounded-lg text-xs bg-white"
                    />
                  </div>
                )}
              </div>
              <button type="submit" className="px-3 py-1.5 rounded-lg bg-rose-700 text-white text-xs font-bold cursor-pointer">
                Block Time Off
              </button>
            </form>

            {/* Add Availability Window */}
            <form onSubmit={handleAddWindow} className="p-4 rounded-xl bg-emerald-50/50 border border-emerald-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-emerald-900">Add Available Working Hours</div>
                <div className="inline-flex rounded-lg border border-emerald-200 bg-white p-0.5 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setWindowForm((p) => ({ ...p, mode: 'date' }))}
                    className={`px-2.5 py-1 rounded-md cursor-pointer ${windowForm.mode === 'date' ? 'bg-emerald-700 text-white' : 'text-slate-600'}`}
                  >
                    Specific Date
                  </button>
                  <button
                    type="button"
                    onClick={() => setWindowForm((p) => ({ ...p, mode: 'weekly' }))}
                    className={`px-2.5 py-1 rounded-md cursor-pointer ${windowForm.mode === 'weekly' ? 'bg-emerald-700 text-white' : 'text-slate-600'}`}
                  >
                    Weekly Day
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {windowForm.mode === 'date' ? (
                  <input
                    type="date"
                    required
                    value={windowForm.specificDate}
                    onChange={(e) => setWindowForm((p) => ({ ...p, specificDate: e.target.value }))}
                    className="px-2.5 py-1.5 border rounded-lg text-xs bg-white"
                  />
                ) : (
                  <select
                    value={windowForm.weekday}
                    onChange={(e) => setWindowForm((p) => ({ ...p, weekday: e.target.value }))}
                    className="px-2.5 py-1.5 border rounded-lg text-xs bg-white"
                  >
                    {WEEKDAY_NAMES.map((name, idx) => (
                      <option key={idx} value={idx}>{name}</option>
                    ))}
                  </select>
                )}
                <select
                  value={windowForm.startTime}
                  onChange={(e) => setWindowForm((p) => ({ ...p, startTime: e.target.value }))}
                  className="px-2.5 py-1.5 border rounded-lg text-xs bg-white"
                >
                  {AVAILABILITY_TIME_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
                <select
                  value={windowForm.endTime}
                  onChange={(e) => setWindowForm((p) => ({ ...p, endTime: e.target.value }))}
                  className="px-2.5 py-1.5 border rounded-lg text-xs bg-white"
                >
                  {AVAILABILITY_TIME_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold text-emerald-900">Quick Slots:</span>
                {AVAILABILITY_SLOT_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setWindowForm((p) => ({ ...p, startTime: preset.startTime, endTime: preset.endTime }))}
                    className={`px-2 py-1 rounded-md text-[11px] font-bold border cursor-pointer ${
                      windowForm.startTime === preset.startTime && windowForm.endTime === preset.endTime
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'bg-white text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <button type="submit" className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-bold cursor-pointer">
                Add Availability
              </button>
            </form>

            {/* Existing Windows for Selected Surveyor */}
            <div className="space-y-2 text-xs">
              <div className="font-bold text-[#0B1F4D]">Active Windows for Selected Surveyor</div>
              <div className="flex flex-wrap gap-2">
                {diary.availabilities
                  .filter((a) => String(a.surveyorId) === String(manageSurveyorId))
                  .map((a) => (
                    <span key={a.id} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200">
                      <button
                        type="button"
                        onClick={() => {
                          setIsManageOpen(false);
                          openEditWindowModal(a);
                        }}
                        className="hover:underline cursor-pointer text-left"
                        title="Click to edit timings"
                      >
                        {a.specificDate ? formatUkDate(a.specificDate) : WEEKDAY_NAMES[a.weekday]} {a.startTime}–{a.endTime}
                      </button>
                      <button type="button" onClick={() => handleDeleteWindow(a.id)} className="text-rose-600 cursor-pointer">
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Customize Calendar Colours Modal */}
      {isColourModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <form onSubmit={handleSaveColours} className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-base font-extrabold text-[#0B1F4D]">Customize Calendar Colours</h4>
              <button type="button" onClick={() => setIsColourModalOpen(false)} className="p-1.5 rounded-lg border border-slate-200 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1 text-xs">
              {diary.surveyors.map((s) => (
                <div key={s.id} className="flex items-center justify-between gap-3 py-1.5 border-b border-slate-100">
                  <span className="font-bold text-slate-800">{s.name}</span>
                  <div className="flex flex-wrap items-center justify-end gap-1.5">
                    {CALENDAR_COLOUR_OPTIONS.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        title={c.label}
                        onClick={() =>
                          setColourForm((p) => ({
                            ...p,
                            surveyors: { ...(p.surveyors || {}), [String(s.id)]: c.id },
                          }))
                        }
                        style={{ backgroundColor: c.swatch }}
                        className={`w-5 h-5 rounded-full cursor-pointer transition-transform ${
                          colourForm.surveyors?.[String(s.id)] === c.id ? 'ring-2 ring-offset-2 ring-[#0B1F4D] scale-110' : 'opacity-75 hover:opacity-100'
                        }`}
                      />
                    ))}
                    <input
                      type="color"
                      title="Pick any custom colour"
                      value={getColourSwatch(colourForm.surveyors?.[String(s.id)])}
                      onChange={(e) =>
                        setColourForm((p) => ({
                          ...p,
                          surveyors: { ...(p.surveyors || {}), [String(s.id)]: e.target.value },
                        }))
                      }
                      className="w-6 h-6 rounded border border-slate-300 cursor-pointer p-0 bg-transparent"
                    />
                  </div>
                </div>
              ))}
              <div className="flex items-center justify-between gap-3 py-1.5 border-b border-slate-100">
                <span className="font-bold text-slate-800">Reports Due</span>
                <div className="flex flex-wrap items-center justify-end gap-1.5">
                  {CALENDAR_COLOUR_OPTIONS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      title={c.label}
                      onClick={() => setColourForm((p) => ({ ...p, reportDue: c.id }))}
                      style={{ backgroundColor: c.swatch }}
                      className={`w-5 h-5 rounded-full cursor-pointer transition-transform ${
                        colourForm.reportDue === c.id ? 'ring-2 ring-offset-2 ring-[#0B1F4D] scale-110' : 'opacity-75 hover:opacity-100'
                      }`}
                    />
                  ))}
                  <input
                    type="color"
                    title="Pick any custom colour"
                    value={getColourSwatch(colourForm.reportDue, 'amber')}
                    onChange={(e) => setColourForm((p) => ({ ...p, reportDue: e.target.value }))}
                    className="w-6 h-6 rounded border border-slate-300 cursor-pointer p-0 bg-transparent"
                  />
                </div>
              </div>
              <div className="flex items-center justify-between gap-3 py-1.5">
                <span className="font-bold text-slate-800">Admin Tasks</span>
                <div className="flex flex-wrap items-center justify-end gap-1.5">
                  {CALENDAR_COLOUR_OPTIONS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      title={c.label}
                      onClick={() => setColourForm((p) => ({ ...p, adminTask: c.id }))}
                      style={{ backgroundColor: c.swatch }}
                      className={`w-5 h-5 rounded-full cursor-pointer transition-transform ${
                        colourForm.adminTask === c.id ? 'ring-2 ring-offset-2 ring-[#0B1F4D] scale-110' : 'opacity-75 hover:opacity-100'
                      }`}
                    />
                  ))}
                  <input
                    type="color"
                    title="Pick any custom colour"
                    value={getColourSwatch(colourForm.adminTask, 'blue')}
                    onChange={(e) => setColourForm((p) => ({ ...p, adminTask: e.target.value }))}
                    className="w-6 h-6 rounded border border-slate-300 cursor-pointer p-0 bg-transparent"
                  />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setIsColourModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={savingColours} className="px-4 py-2 rounded-xl bg-[#0B1F4D] text-white text-xs font-bold cursor-pointer disabled:opacity-50">
                {savingColours ? 'Saving...' : 'Save Colours'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Double-Click Day Overview Pop-up */}
      {dayPopupStr && (() => {
        const wd = new Date(`${dayPopupStr}T12:00:00Z`).getUTCDay();
        const popAppts = diary.appointments.filter((a) => toLondonDateStr(a.start) === dayPopupStr);
        const popTimeOffs = diary.timeOffs.filter(
          (t) => toLondonDateStr(t.from) <= dayPopupStr && toLondonDateStr(t.to) >= dayPopupStr
        );
        const offIds = new Set(popTimeOffs.map((t) => t.surveyorId));
        const popAvails = diary.availabilities.filter(
          (av) => availMatchesDay(av, dayPopupStr, wd) && !offIds.has(av.surveyorId)
        );
        const popDues = (diary.reportDueJobs || []).filter(
          (r) => r.reportDueDate && toLondonDateStr(r.reportDueDate) === dayPopupStr
        );
        const popTasks = adminTasks.filter((t) => t.date === dayPopupStr);
        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
            onClick={() => setDayPopupStr(null)}
          >
            <div
              className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[88vh] overflow-y-auto p-6 space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="space-y-3 pb-3 border-b border-slate-200">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h4 className="text-base font-extrabold text-[#0B1F4D]">
                      {WEEKDAY_NAMES[wd]} {formatUkDate(dayPopupStr)} {dayPopupStr === todayStr ? '(Today)' : ''}
                    </h4>
                    <p className="text-[11px] text-slate-500">All scheduled inspections, reports due, surveyor availability, days off, and admin tasks</p>
                  </div>
                  <button type="button" onClick={() => setDayPopupStr(null)} className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 shrink-0 cursor-pointer">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDayStr(dayPopupStr);
                      setDayPopupStr(null);
                      setIsTaskModalOpen(true);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-[#0B1F4D] text-white text-xs font-bold cursor-pointer"
                  >
                    + Add Task
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTimeOffForm((p) => ({ ...p, from: dayPopupStr, to: dayPopupStr }));
                      setWindowForm((p) => ({ ...p, mode: 'date', specificDate: dayPopupStr }));
                      setDayPopupStr(null);
                      setIsManageOpen(true);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                  >
                    + Availability / Off
                  </button>
                </div>
              </div>

              <div className="space-y-4 text-xs">
                {/* Scheduled Inspections */}
                <div className="space-y-1.5">
                  <div className="font-extrabold uppercase tracking-wider text-slate-500 text-[11px]">
                    Scheduled Inspections ({popAppts.length})
                  </div>
                  {popAppts.length === 0 ? (
                    <p className="text-slate-400">No inspections scheduled.</p>
                  ) : (
                    popAppts.map((a) => (
                      <button
                        key={`pop-appt-${a.id}`}
                        type="button"
                        style={!conflictSet.has(a.id) ? getCustomHexStyle(diary.colourPreferences?.surveyors?.[String(a.surveyorId)]) : undefined}
                        onClick={() => {
                          setDayPopupStr(null);
                          setSelectedAppt(a);
                        }}
                        className={`w-full text-left p-2.5 rounded-xl border-l-4 cursor-pointer flex items-center justify-between gap-2 ${
                          conflictSet.has(a.id) ? 'bg-rose-50 border-rose-600 text-rose-950' : surveyorColorMap.get(a.surveyorId) || 'bg-slate-50 border-slate-400'
                        }`}
                      >
                        <div>
                          <div className="font-bold">{toLondonTimeStr(a.start)}–{toLondonTimeStr(a.end)} • {a.job?.reference}</div>
                          <div className="text-[11px] opacity-80">{a.job?.propertyAddress} ({a.job?.postcode})</div>
                        </div>
                        <span className="font-semibold text-[11px] shrink-0">{a.surveyor?.name || 'Unassigned'}</span>
                      </button>
                    ))
                  )}
                </div>

                {/* Reports Due */}
                <div className="space-y-1.5">
                  <div className="font-extrabold uppercase tracking-wider text-amber-800 text-[11px]">
                    Reports Due ({popDues.length})
                  </div>
                  {popDues.length === 0 ? (
                    <p className="text-slate-400">No reports due on this date.</p>
                  ) : (
                    popDues.map((r) => (
                      <button
                        key={`pop-due-${r.id}`}
                        type="button"
                        onClick={() => {
                          setDayPopupStr(null);
                          navigate(`/admin/jobs/${r.id}`);
                        }}
                        className="w-full text-left p-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 border-l-4 border-l-amber-500 cursor-pointer flex items-center justify-between gap-2"
                      >
                        <div>
                          <div className="font-bold text-amber-950">Due: {r.reference} — {r.clientName || 'Client'}</div>
                          <div className="text-[11px] text-amber-800">{r.propertyAddress} ({r.postcode})</div>
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-amber-200 text-amber-950 text-[10px] font-bold shrink-0">Open Job</span>
                      </button>
                    ))
                  )}
                </div>

                {/* Surveyor Availability & Time Off */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <div className="font-extrabold uppercase tracking-wider text-emerald-800 text-[11px]">
                      Surveyor Availability ({popAvails.length})
                    </div>
                    {popAvails.length === 0 ? (
                      <p className="text-slate-400">No availability windows.</p>
                    ) : (
                      popAvails.map((av) => {
                        const surv = diary.surveyors.find((s) => s.id === av.surveyorId);
                        return (
                          <button
                            key={`pop-av-${av.id}`}
                            type="button"
                            onClick={() => {
                              setDayPopupStr(null);
                              openEditWindowModal(av);
                            }}
                            className="w-full text-left px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-900 font-semibold cursor-pointer"
                          >
                            {surv?.name || `Surveyor #${av.surveyorId}`}: {av.startTime}–{av.endTime}
                          </button>
                        );
                      })
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <div className="font-extrabold uppercase tracking-wider text-rose-800 text-[11px]">
                      Days Off / Leave ({popTimeOffs.length})
                    </div>
                    {popTimeOffs.length === 0 ? (
                      <p className="text-slate-400">No time off blocked.</p>
                    ) : (
                      popTimeOffs.map((t) => (
                        <button
                          key={`pop-to-${t.id}`}
                          type="button"
                          onClick={() => {
                            setDayPopupStr(null);
                            openEditTimeOff(t);
                          }}
                          className="w-full text-left px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-900 font-semibold cursor-pointer"
                        >
                          {t.surveyor?.name}: {displayTimeOffReason(t)}
                        </button>
                      ))
                    )}
                  </div>
                </div>

                {/* Admin Tasks */}
                <div className="space-y-1.5">
                  <div className="font-extrabold uppercase tracking-wider text-slate-500 text-[11px]">
                    Admin Tasks ({popTasks.length})
                  </div>
                  {popTasks.length === 0 ? (
                    <p className="text-slate-400">No admin tasks for this date.</p>
                  ) : (
                    popTasks.map((t) => (
                      <div key={`pop-task-${t.id}`} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(t.done)}
                            onChange={() => handleToggleTask(t.id)}
                            className="rounded border-slate-300"
                          />
                          <span className={t.done ? 'line-through text-slate-400' : 'font-semibold text-slate-800'}>
                            {t.time ? `${t.time} • ` : ''}{t.title}
                          </span>
                        </label>
                        <button type="button" onClick={() => handleDeleteTask(t.id)} className="text-rose-600 text-[11px] font-semibold cursor-pointer">
                          Delete
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
