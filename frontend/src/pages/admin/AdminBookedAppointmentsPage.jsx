import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CalendarCheck,
  CalendarClock,
  Eye,
  MapPin,
  Search,
  UserCheck,
  Ban,
  RefreshCw,
} from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { Modal } from '../../components/common/Modal';
import { RescheduleModal } from '../../components/crm/RescheduleModal';
import { useToast } from '../../components/ToastContext';
import { adminSurveyJobsApi, adminSurveyorsApi, bookingChangesApi } from '../../api/adminApi';
import { useLiveRefresh, triggerLiveRefresh } from '../../hooks/useLiveRefresh';
import { LiveFreshnessBadge } from '../../components/common/LiveFreshnessBadge';

const toLondonYmd = (d) => {
  if (!d) return '';
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return '';
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/London',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(dt);
};

const formatUkDate = (d) => {
  if (!d) return 'Date: TBD';
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return 'Date: TBD';
  return dt.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Europe/London',
  });
};

export const AdminBookedAppointmentsPage = () => {
  const navigate = useNavigate();
  const { addToast } = useToast();

  const [bookings, setBookings] = useState([]);
  const [surveyors, setSurveyors] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [surveyorFilter, setSurveyorFilter] = useState('');
  const [serviceFilter, setServiceFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('all'); // 'all' | 'today' | 'upcoming'

  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);

  const loadBookings = useCallback(async () => {
    try {
      const res = await adminSurveyJobsApi.getJobs('tab=Scheduled&limit=200');
      const rows = res?.data?.jobs || res?.jobs || [];
      setBookings(Array.isArray(rows) ? rows.filter((j) => !j.cancelled) : []);
    } catch {
      addToast({ type: 'error', title: 'Error', message: 'Could not load booked appointments.' });
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    loadBookings();
    adminSurveyorsApi
      .getSurveyors()
      .then((res) => {
        const list = res?.data?.surveyors || res?.surveyors || [];
        if (Array.isArray(list)) setSurveyors(list);
      })
      .catch(() => {});
  }, [loadBookings]);

  const { updatedLabel, isRefreshing, refreshNow } = useLiveRefresh(loadBookings, { intervalMs: 20000 });

  const serviceOptions = useMemo(() => {
    return Array.from(new Set(bookings.map((b) => b.serviceType).filter(Boolean))).sort();
  }, [bookings]);

  const todayYmd = useMemo(() => toLondonYmd(new Date()), []);

  const filteredBookings = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookings
      .filter((b) => {
        if (surveyorFilter && String(b.surveyorId || b.surveyor?.id || '') !== String(surveyorFilter)) {
          return false;
        }
        if (serviceFilter && b.serviceType !== serviceFilter) {
          return false;
        }
        const ymd = toLondonYmd(b.inspectionDate);
        if (dateFilter === 'today' && ymd !== todayYmd) return false;
        if (dateFilter === 'upcoming' && (!ymd || ymd < todayYmd)) return false;

        if (!q) return true;
        return [
          b.reference,
          b.clientName,
          b.clientEmail,
          b.propertyAddress,
          b.postcode,
          b.serviceType,
          b.surveyor?.name,
        ]
          .filter(Boolean)
          .some((val) => String(val).toLowerCase().includes(q));
      })
      .sort((a, b) => {
        const da = a.inspectionDate ? new Date(a.inspectionDate).getTime() : Number.MAX_SAFE_INTEGER;
        const db = b.inspectionDate ? new Date(b.inspectionDate).getTime() : Number.MAX_SAFE_INTEGER;
        return da - db;
      });
  }, [bookings, search, surveyorFilter, serviceFilter, dateFilter, todayYmd]);

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-5 pb-12">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageHeader
          title="Booked Appointments"
          subtitle="All confirmed survey inspections with direct view, reschedule, and cancel actions."
          breadcrumb={['Operations', 'Booked Appointments']}
        />
        <div className="flex items-center gap-2">
          <LiveFreshnessBadge updatedLabel={updatedLabel} isRefreshing={isRefreshing} onRefresh={refreshNow} />
          <button
            type="button"
            onClick={refreshNow}
            className="px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-[#0B1F4D] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search client, address, ref..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:bg-white"
          />
        </div>

        <select
          value={surveyorFilter}
          onChange={(e) => setSurveyorFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700"
        >
          <option value="">All Surveyors</option>
          {surveyors.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>

        <select
          value={serviceFilter}
          onChange={(e) => setServiceFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700"
        >
          <option value="">All Survey Types</option>
          {serviceOptions.map((svc) => (
            <option key={svc} value={svc}>
              {svc}
            </option>
          ))}
        </select>

        <select
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700"
        >
          <option value="all">All Booked Dates ({bookings.length})</option>
          <option value="today">Today</option>
          <option value="upcoming">Upcoming</option>
        </select>
      </div>

      {/* Table / Cards */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-xs text-slate-400">Loading booked appointments...</div>
        ) : filteredBookings.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <CalendarCheck className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-sm font-bold text-slate-700">No booked appointments match your filters</p>
            <p className="text-xs text-slate-400">Adjust search or filters above to see scheduled surveys.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Date &amp; Time</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Property Address</th>
                  <th className="py-3 px-4">Survey Type</th>
                  <th className="py-3 px-4">Surveyor</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredBookings.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="font-mono font-bold text-[#0B1F4D]">{b.reference || `JOB-${b.id}`}</div>
                      <div className="font-semibold text-slate-800 mt-0.5">{formatUkDate(b.inspectionDate)}</div>
                      <div className="text-[11px] text-slate-500">{b.inspectionTime || 'Time: TBD'}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900">{b.clientName || 'Client'}</div>
                      {b.clientEmail && <div className="text-[11px] text-slate-500">{b.clientEmail}</div>}
                      {b.clientPhone && <div className="text-[11px] text-slate-500">{b.clientPhone}</div>}
                    </td>
                    <td className="py-3.5 px-4 max-w-xs">
                      <div className="font-semibold text-slate-800 flex items-start gap-1">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                        <span>{b.propertyAddress || 'Subject Property'}</span>
                      </div>
                      {b.postcode && (
                        <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-slate-100 font-mono text-[10px] font-bold text-slate-700">
                          {b.postcode}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-700">{b.serviceType || '—'}</td>
                    <td className="py-3.5 px-4">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-50 text-[#0B1F4D] border border-blue-200 font-bold text-[11px]">
                        <UserCheck className="w-3 h-3 text-blue-600" />
                        {b.surveyor?.name || 'Unassigned'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => navigate(`/admin/jobs/${b.id}`)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[#0B1F4D] font-bold inline-flex items-center gap-1 cursor-pointer"
                          title="View Job File"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          View
                        </button>
                        <button
                          type="button"
                          onClick={() => setRescheduleTarget(b)}
                          className="px-2.5 py-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-[#0B1F4D] font-bold inline-flex items-center gap-1 cursor-pointer"
                          title="Reschedule Inspection"
                        >
                          <CalendarClock className="w-3.5 h-3.5" />
                          Reschedule
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCancelReason('');
                            setCancelTarget(b);
                          }}
                          className="px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-800 font-bold inline-flex items-center gap-1 cursor-pointer"
                          title="Cancel Booking"
                        >
                          <Ban className="w-3.5 h-3.5" />
                          Cancel
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Reschedule Modal */}
      {rescheduleTarget && (
        <RescheduleModal
          isOpen={Boolean(rescheduleTarget)}
          onClose={() => setRescheduleTarget(null)}
          job={{
            id: rescheduleTarget.reference || rescheduleTarget.id,
            dbId: rescheduleTarget.id,
            jobNo: rescheduleTarget.reference,
            customer: rescheduleTarget.clientName,
            customerEmail: rescheduleTarget.clientEmail,
            property: rescheduleTarget.propertyAddress,
            surveyType: rescheduleTarget.serviceType,
            surveyor: rescheduleTarget.surveyor?.name || 'Pending Allocation',
            surveyorId: rescheduleTarget.surveyorId,
            date: rescheduleTarget.inspectionDate
              ? new Date(rescheduleTarget.inspectionDate).toISOString().split('T')[0]
              : '',
            timeSlot: rescheduleTarget.inspectionTime || '09:00 AM - 12:00 PM',
            accessArrangements: rescheduleTarget.keyCollectionDetails || '',
          }}
          onRescheduled={async () => {
            setRescheduleTarget(null);
            await loadBookings();
            triggerLiveRefresh();
          }}
        />
      )}

      {/* Cancel Booking Modal */}
      <Modal
        isOpen={Boolean(cancelTarget)}
        onClose={() => !cancelling && setCancelTarget(null)}
        title="Cancel Booked Appointment"
        subtitle={`${cancelTarget?.reference || ''} • ${cancelTarget?.clientName || ''}`}
        maxWidth="max-w-md"
        footer={
          <div className="flex justify-end gap-2 w-full">
            <button
              type="button"
              disabled={cancelling}
              onClick={() => setCancelTarget(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Keep Booking
            </button>
            <button
              type="button"
              disabled={cancelling || !cancelReason.trim()}
              onClick={async () => {
                if (!cancelTarget?.id || !cancelReason.trim()) return;
                setCancelling(true);
                try {
                  await bookingChangesApi.cancelJob(cancelTarget.id, { reason: cancelReason.trim() });
                  addToast({
                    type: 'success',
                    title: 'Booking Cancelled',
                    message: `${cancelTarget.reference || `JOB-${cancelTarget.id}`} has been cancelled.`,
                  });
                  setCancelTarget(null);
                  await loadBookings();
                  triggerLiveRefresh();
                } catch (err) {
                  addToast({
                    type: 'error',
                    title: 'Cancel Failed',
                    message: err?.response?.data?.message || err?.message || 'Could not cancel booking.',
                  });
                } finally {
                  setCancelling(false);
                }
              }}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
            >
              {cancelling ? 'Cancelling...' : 'Confirm Cancel'}
            </button>
          </div>
        }
      >
        <div className="space-y-3 text-xs text-slate-700">
          <p>
            Cancelling <strong>{cancelTarget?.reference}</strong> ({cancelTarget?.propertyAddress}) will release the scheduled slot and mark the job as cancelled.
          </p>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Cancellation Reason *</label>
            <textarea
              rows={3}
              required
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Enter reason for cancelling..."
              className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>
        </div>
      </Modal>
    </div>
  );
};
