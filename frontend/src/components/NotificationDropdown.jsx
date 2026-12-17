import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Clock, FileText, PoundSterling, ShieldAlert, Check, Loader2, MessageSquare, X, Trash2 } from 'lucide-react';
import { apiRequest } from '../api/apiClient';
import { useAuth } from '../auth/AuthContext';
import { useToast } from './ToastContext';

/**
 * Robust notification time formatter converting UTC / database timestamps
 * into the client browser's exact localized time and relative context.
 */
export const formatNotificationTime = (item) => {
  if (!item) return '';

  let dateObj = null;

  // 1. Try ISO string from item.createdAt
  if (item.createdAt) {
    const parsed = new Date(item.createdAt);
    if (!isNaN(parsed.getTime())) {
      dateObj = parsed;
    }
  }

  // 2. Try timestamp property
  if (!dateObj && item.timestamp) {
    const parsed = new Date(item.timestamp);
    if (!isNaN(parsed.getTime())) {
      dateObj = parsed;
    }
  }

  // 3. Fallback: Parse string in format "DD/MM/YYYY, HH:mm" (which server formatted in UTC)
  if (!dateObj && typeof item.time === 'string') {
    const match = item.time.match(/(\d{1,2})\/(\d{1,2})\/(\d{4}),?\s+(\d{1,2}):(\d{2})/);
    if (match) {
      const [, d, m, y, h, min] = match;
      const utc = new Date(Date.UTC(+y, +m - 1, +d, +h, +min));
      if (!isNaN(utc.getTime())) {
        dateObj = utc;
      }
    } else {
      const parsed = new Date(item.time);
      if (!isNaN(parsed.getTime())) {
        dateObj = parsed;
      }
    }
  }

  if (!dateObj) {
    return item.time || '';
  }

  // Format in user's browser local time
  const localDate = dateObj.toLocaleDateString('en-GB');
  const localTime = dateObj.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
  });

  return `${localDate}, ${localTime}`;
};

export const getNotificationTimeTooltip = (item) => {
  if (!item) return '';
  let dateObj = null;
  if (item.createdAt) {
    const p = new Date(item.createdAt);
    if (!isNaN(p.getTime())) dateObj = p;
  }
  if (!dateObj && typeof item.time === 'string') {
    const match = item.time.match(/(\d{1,2})\/(\d{1,2})\/(\d{4}),?\s+(\d{1,2}):(\d{2})/);
    if (match) {
      const [, d, m, y, h, min] = match;
      const utc = new Date(Date.UTC(+y, +m - 1, +d, +h, +min));
      if (!isNaN(utc.getTime())) dateObj = utc;
    }
  }
  if (!dateObj) return item.time || '';

  const now = new Date();
  const diffSec = Math.floor((now.getTime() - dateObj.getTime()) / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);
  const diffDays = Math.floor(diffHour / 24);

  let relative = 'Just now';
  if (diffSec < 45) {
    relative = 'Just now';
  } else if (diffMin < 60) {
    relative = `${diffMin}m ago`;
  } else if (diffHour < 24) {
    relative = `${diffHour}h ago`;
  } else if (diffDays === 1) {
    relative = 'Yesterday';
  } else if (diffDays > 1) {
    relative = `${diffDays} days ago`;
  }

  const localDate = dateObj.toLocaleDateString('en-GB');
  const localTime = dateObj.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
  });

  return `${relative} • ${localDate}, ${localTime}`;
};

const getNotifFingerprint = (item) =>
  `${String(item?.role || '').toUpperCase()}|${item?.title || ''}|${item?.desc || ''}|${item?.jobId || item?.jobRef || ''}`;

export const NotificationDropdown = () => {
  const { user } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [activeFilter, setActiveFilter] = useState('all');
  const [expandedIds, setExpandedIds] = useState(() => new Set());
  const [isClearing, setIsClearing] = useState(false);
  const dropdownRef = useRef(null);
  const knownNotifIdsRef = useRef(new Set());
  const initializedUserRef = useRef(null);
  const hasLoadedOnceRef = useRef(false);

  const isSurveyor = (user?.role || '').toLowerCase() === 'surveyor';
  const isCustomer = (user?.role || '').toLowerCase() === 'customer';
  const isAdmin = (user?.role || '').toLowerCase() === 'super_admin' || (user?.role || '').toLowerCase() === 'admin' || user?.email === 'admin@demo.com';
  const userEmail = (user?.email || '').toLowerCase().trim();
  const userName = (user?.name || '').toLowerCase().trim();
  const cleanCurrentUserId = user?.id ? String(user.id).replace(/^usr_/, '').replace(/^srv-/, '') : '';
  const isDemo = Boolean(userEmail && (userEmail === 'customer@demo.com' || userEmail.includes('demo')));

  // Fetch role-based notifications from backend API
  const fetchNotifications = useCallback(async (silent = false) => {
    if (!silent) setIsLoading(true);
    try {
      const res = await apiRequest('/notifications', { cache: 'no-store' }).catch(() => null);
      const rawNotifs = res?.notifications || res?.data?.notifications || (Array.isArray(res) ? res : []);
      let notifs = (Array.isArray(rawNotifs) ? rawNotifs : []).map((n) => ({
        ...n,
        fromApi: true,
        userId: n.userId || (isCustomer && cleanCurrentUserId ? cleanCurrentUserId : undefined),
        recipientEmail: n.recipientEmail || (isCustomer && userEmail ? userEmail : undefined),
      }));

      // Sort newest first
      notifs.sort((a, b) => new Date(b.createdAt || b.time || 0) - new Date(a.createdAt || a.time || 0));

      setNotifications((prev) => {
        const apiFingerprints = new Set(notifs.map((n) => getNotifFingerprint(n)));
        const now = Date.now();
        // Keep recent local client-* notifications only if their backend twin hasn't arrived yet
        const pendingLocal = prev.filter((n) => {
          if (!String(n.id || '').startsWith('client-')) return false;
          if (apiFingerprints.has(getNotifFingerprint(n))) return false;
          const ts = n.createdAt ? new Date(n.createdAt).getTime() : 0;
          return ts && now - ts < 60000;
        });
        const merged = [...pendingLocal, ...notifs];
        merged.sort((a, b) => new Date(b.createdAt || b.time || 0) - new Date(a.createdAt || a.time || 0));
        return merged;
      });
    } catch (err) {
      console.warn('Could not load notifications from API:', err?.message || err);
    } finally {
      hasLoadedOnceRef.current = true;
      if (!silent) setIsLoading(false);
    }
  }, [user?.role, user?.id, userEmail, cleanCurrentUserId, isCustomer, isDemo]);

  // Fetch notifications on mount & periodically when document is visible
  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        fetchNotifications(true);
      }
    }, 15000);
    return () => clearInterval(interval);
  }, [fetchNotifications, user?.id]);

  // Listen for instant message notifications & instant lifecycle action events dispatched anywhere
  useEffect(() => {
    const handleNewMessage = () => {
      fetchNotifications(true);
    };
    const handleNewAction = (event) => {
      if (event?.detail) {
        setNotifications((prev) => {
          const detail = event.detail;
          const exists = prev.some((n) => n.id === detail.id || (n.title === detail.title && n.desc === detail.desc));
          if (exists) return prev;
          return [detail, ...prev];
        });
      } else {
        fetchNotifications(true);
      }
    };

    window.addEventListener('njs_new_message_notification', handleNewMessage);
    window.addEventListener('njs_new_action_notification', handleNewAction);
    return () => {
      window.removeEventListener('njs_new_message_notification', handleNewMessage);
      window.removeEventListener('njs_new_action_notification', handleNewAction);
    };
  }, [fetchNotifications]);

  // Refetch when dropdown opens
  useEffect(() => {
    if (isOpen) {
      fetchNotifications(true);
    }
  }, [isOpen, fetchNotifications]);

  // Close dropdown on outside click
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  // Strict Privacy Shield for Surveyors & Customer Notification Isolation
  const visibleNotifications = notifications.filter((item) => {
    const itemRole = (item.role || '').toUpperCase();

    if (isSurveyor) {
      if (itemRole === 'CUSTOMER') return false;
      if (item.type === 'payment') return false;
      if (item.amount) return false;
      const title = (item.title || '').toLowerCase();
      const desc = (item.desc || '').toLowerCase();
      if (
        title.includes('payment') ||
        desc.includes('payment') ||
        title.includes('invoice') ||
        desc.includes('invoice') ||
        title.includes('paid') ||
        title.includes('£') ||
        desc.includes('£')
      ) {
        return false;
      }
      if (
        (title.includes('terms') || title.includes('contract')) &&
        (title.includes('signed') || desc.includes('signed'))
      ) {
        return false;
      }
      return true;
    }

    if (isCustomer) {
      if (itemRole === 'SURVEYOR' || itemRole === 'ADMIN') return false;

      const title = (item.title || '').toLowerCase();
      const desc = (item.desc || '').toLowerCase();

      // 1. Never show generic seed/demo notifications from templates or other clients
      if (
        desc.includes('kq-9042') ||
        desc.includes('inv-2026-891') ||
        desc.includes('18 highfield ave') ||
        desc.includes('emma watson') ||
        title.includes('emma watson') ||
        desc.includes('claire bennet')
      ) {
        return false;
      }

      // 2. If notification specifies recipient or client email, only show if it matches current customer
      const targetEmail = (item.recipientEmail || item.clientEmail || item.customerEmail || '').toLowerCase().trim();
      if (targetEmail && userEmail && targetEmail !== userEmail) {
        return false;
      }

      // 3. If notification is tied to another user id, filter it out (handling usr_ prefix cleanly)
      const cleanItemUserId = item.userId ? String(item.userId).replace(/^usr_/, '').replace(/^srv-/, '') : '';
      if (cleanItemUserId && cleanCurrentUserId) {
        if (cleanItemUserId !== cleanCurrentUserId && !targetEmail) {
          return false;
        }
      }

      // 3b. Customer Privacy Boundary: API items are already backend-scoped; local items require explicit recipient match.
      const matchesEmail = Boolean(targetEmail && userEmail && (targetEmail === userEmail || userEmail.includes(targetEmail) || targetEmail.includes(userEmail)));
      const matchesUserId = Boolean(cleanItemUserId && cleanCurrentUserId && cleanItemUserId === cleanCurrentUserId);
      if (!item.fromApi && !matchesEmail && !matchesUserId && !isDemo) {
        return false;
      }

      // 4. Strict Registration Timeline Isolation: Never show notifications created prior to account registration!
      if (user?.createdAt || user?.dateJoined) {
        let registrationTimestamp = null;
        if (user.createdAt) {
          const d = new Date(user.createdAt);
          if (!isNaN(d.getTime())) registrationTimestamp = d.getTime();
        } else if (user.dateJoined) {
          const parts = String(user.dateJoined).split('/');
          if (parts.length === 3) {
            const d = new Date(`${parts[2]}-${parts[1]}-${parts[0]}T00:00:00Z`);
            if (!isNaN(d.getTime())) registrationTimestamp = d.getTime();
          }
        }

        if (registrationTimestamp) {
          let itemTimestamp = null;
          if (item.createdAt) {
            const id = new Date(item.createdAt);
            if (!isNaN(id.getTime())) itemTimestamp = id.getTime();
          } else if (item.time) {
            const parts = String(item.time).split(',');
            if (parts.length >= 1) {
              const dateParts = parts[0].trim().split('/');
              if (dateParts.length === 3) {
                const id = new Date(`${dateParts[2]}-${dateParts[1]}-${dateParts[0]}T00:00:00Z`);
                if (!isNaN(id.getTime())) itemTimestamp = id.getTime();
              }
            }
          }

          if (itemTimestamp && itemTimestamp < registrationTimestamp - 60000) {
            return false;
          }
        }
      }

      return true;
    }

    // Default for Admin / Super Admin: show all operational & central alerts
    return true;
  });

  const unreadCount = visibleNotifications.filter((n) => !n.read).length;

  const markAllAsRead = async () => {
    const prevNotifications = notifications;
    try {
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      await apiRequest('/notifications/mark-all-read', { method: 'PATCH' });
      await fetchNotifications(true);
    } catch (err) {
      console.error('Error marking all as read:', err);
      setNotifications(prevNotifications);
      addToast?.({
        type: 'error',
        title: 'Notification Update Failed',
        message: err?.message || 'Could not mark notifications as read.',
      });
    }
  };

  const resolveSafeNotificationLink = useCallback((rawLink) => {
    if (!rawLink || typeof rawLink !== 'string') return '';
    let path = rawLink.trim();
    if (/^https?:\/\//i.test(path)) {
      try {
        const parsed = new URL(path);
        path = `${parsed.pathname}${parsed.search}${parsed.hash}`;
      } catch {
        return '';
      }
    }
    if (!path.startsWith('/')) path = `/${path}`;

    if (!isSurveyor && !isCustomer) {
      // Admin must stay in Admin portal — never switch into Surveyor or Customer portal
      if (path.startsWith('/surveyor')) {
        if (path.includes('report')) return '/admin/reports';
        if (path.includes('calendar')) return '/admin/calendar';
        if (path.includes('message')) return '/admin/messages';
        return '/admin/jobs';
      }
      if (path.startsWith('/customer')) {
        if (path.includes('quote') || path.includes('invoice')) return '/admin/quotes';
        if (path.includes('term')) return '/admin/terms';
        if (path.includes('report')) return '/admin/reports';
        if (path.includes('message')) return '/admin/messages';
        return '/admin/jobs';
      }
    } else if (isSurveyor && (path.startsWith('/admin') || path.startsWith('/customer'))) {
      return '/surveyor/my-jobs';
    } else if (isCustomer && (path.startsWith('/admin') || path.startsWith('/surveyor'))) {
      return '/customer/my-dashboard';
    }
    return path;
  }, [isSurveyor, isCustomer]);

  const markSingle = async (id, link) => {
    const safeLink = resolveSafeNotificationLink(link);
    try {
      setNotifications((prev) =>
        prev.map((n) => (n && n.id === id ? { ...n, read: true } : n))
      );
      if (typeof id === 'number' || (typeof id === 'string' && (id.startsWith('msg-') || id.startsWith('live-')))) {
        await apiRequest(`/notifications/${id}/read`, { method: 'PATCH' }).catch((err) => {
          console.error('Failed to mark notification as read on server:', err);
        });
      }
      if (safeLink) {
        navigate(safeLink);
        setIsOpen(false);
      }
    } catch (err) {
      console.error('Error toggling notification read status:', err);
      if (safeLink) {
        navigate(safeLink);
        setIsOpen(false);
      }
    }
  };

  const matchesFilter = useCallback((item, filter) => {
    if (filter === 'all') return true;
    const type = (item.type || '').toLowerCase();
    const isMsg = type === 'message';
    const isPay = type === 'payment';
    const isBook = type === 'booking' || type === 'inspection';
    const isTerms = type === 'terms';
    const isQuote = type === 'quote' || type === 'enquiry';
    const isRep = type === 'report';

    if (filter === 'surveys') return isBook || isRep;
    if (filter === 'finance') return isQuote || isTerms || isPay;
    if (filter === 'messages') return isMsg;
    return true;
  }, []);

  const clearButtonLabel =
    activeFilter === 'surveys'
      ? 'Clear Surveys'
      : activeFilter === 'finance'
      ? 'Clear Quotes'
      : activeFilter === 'messages'
      ? 'Clear Messages'
      : 'Clear all';

  const clearAll = async () => {
    if (isClearing) return;
    const filterAtClick = activeFilter;
    const labelAtClick = clearButtonLabel;
    const prevNotifications = notifications;

    setIsClearing(true);
    setNotifications((prev) => prev.filter((item) => !matchesFilter(item, filterAtClick)));

    try {
      const res = await apiRequest('/notifications/clear', {
        method: 'PATCH',
        body: { category: filterAtClick },
      });
      const data = res?.data || {};
      addToast({
        type: 'info',
        title: labelAtClick,
        message: 'Notifications cleared.',
        duration: 5000,
        actionLabel: 'Undo',
        onAction: async () => {
          try {
            await apiRequest('/notifications/restore', {
              method: 'POST',
              body: {
                category: filterAtClick,
                clearedIds: data.clearedIds || [],
                previousClearedBefore: data.previousClearedBefore || null,
              },
            });
            await fetchNotifications(true);
          } catch (restoreErr) {
            console.error('Error restoring notifications:', restoreErr);
            setNotifications(prevNotifications);
          }
        },
      });
    } catch (err) {
      console.error('Error clearing notifications:', err);
      setNotifications(prevNotifications);
    } finally {
      setIsClearing(false);
    }
  };

  const toggleExpanded = (e, id) => {
    e.stopPropagation();
    const strId = String(id);
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(strId)) next.delete(strId);
      else next.add(strId);
      return next;
    });
  };

  const removeNotification = async (e, id) => {
    e.stopPropagation();
    const strId = String(id);
    setNotifications((prev) => prev.filter((n) => String(n.id) !== strId));

    const isPersistableId =
      typeof id === 'number' || /^\d+$/.test(strId) || strId.startsWith('live-') || strId.startsWith('msg-');
    if (isPersistableId) {
      await apiRequest(`/notifications/${encodeURIComponent(strId)}`, { method: 'DELETE' }).catch((err) => {
        console.warn('Failed to delete notification on server:', err);
      });
    }
  };

  // Filter based on active category pill
  const filteredNotifications = visibleNotifications.filter((item) => matchesFilter(item, activeFilter));

  // Show a live toast popup whenever a genuinely new unread notification arrives for the active user
  useEffect(() => {
    const userKey = user?.id ? String(user.id) : null;
    if (!userKey) {
      knownNotifIdsRef.current = new Set();
      initializedUserRef.current = null;
      hasLoadedOnceRef.current = false;
      return;
    }
    if (isLoading || !hasLoadedOnceRef.current) return;

    if (initializedUserRef.current !== userKey) {
      const initialKeys = new Set();
      visibleNotifications.forEach((n) => {
        initialKeys.add(String(n.id));
        initialKeys.add(getNotifFingerprint(n));
      });
      knownNotifIdsRef.current = initialKeys;
      initializedUserRef.current = userKey;
      return;
    }

    const newUnread = [];
    const seenThisBatch = new Set();
    for (const n of visibleNotifications) {
      const idKey = String(n.id);
      const fpKey = getNotifFingerprint(n);
      const alreadyKnown =
        knownNotifIdsRef.current.has(idKey) ||
        knownNotifIdsRef.current.has(fpKey) ||
        seenThisBatch.has(fpKey);
      knownNotifIdsRef.current.add(idKey);
      knownNotifIdsRef.current.add(fpKey);
      seenThisBatch.add(fpKey);
      if (!n.read && !alreadyKnown) {
        newUnread.push(n);
      }
    }

    if (!isCustomer) {
      newUnread.slice(0, 1).forEach((item) => {
        addToast({
          type: 'info',
          title: item.title || 'New Notification',
          message: item.desc || 'You have a new update.',
          duration: 4000,
        });
      });
    }
  }, [visibleNotifications, isLoading, user?.id, addToast]);

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2.5 rounded-xl text-slate-600 hover:text-[#0B1F4D] hover:bg-slate-100 transition-colors focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40"
        aria-label="View notifications"
      >
        <Bell className="w-5 h-5 text-slate-600" />
        {unreadCount > 0 && (
          <span className="absolute top-1.5 right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-rose-600 text-[10px] font-bold text-white shadow-sm ring-2 ring-white">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-[calc(100vw-1.5rem)] max-w-sm sm:w-96 rounded-2xl bg-white shadow-2xl border border-slate-200/80 overflow-hidden z-50 animate-in fade-in slide-in-from-top-2 duration-200">
          {/* Header */}
          <div className="flex items-center justify-between gap-2 px-4 py-3 bg-[#0B1F4D] text-white">
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-sm font-bold">Notifications</span>
              {unreadCount > 0 && (
                <span className="px-2 py-0.5 text-[11px] font-bold rounded-full bg-blue-500 text-white">
                  {unreadCount} new
                </span>
              )}
            </div>
            <div className="flex items-center gap-3 flex-wrap justify-end">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllAsRead}
                  className="text-xs text-[#C9D3E3] hover:text-white flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  Mark all read
                </button>
              )}
              {filteredNotifications.length > 0 && (
                <button
                  type="button"
                  onClick={clearAll}
                  disabled={isClearing}
                  className="text-xs text-[#C9D3E3] hover:text-white flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {clearButtonLabel}
                </button>
              )}
            </div>
          </div>

          {/* Category Filter Switcher */}
          <div className="flex items-center gap-1.5 px-3 py-2 bg-slate-50/90 border-b border-slate-100 text-[11px] font-semibold overflow-x-auto">
            {[
              { id: 'all', label: `All (${visibleNotifications.length})` },
              { id: 'surveys', label: 'Surveys & Rota' },
              { id: 'finance', label: 'Quotes & Billing' },
              { id: 'messages', label: 'Messages' },
            ].map((tab) => {
              const isTabActive = activeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveFilter(tab.id)}
                  className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                    isTabActive
                      ? 'bg-[#0B1F4D] text-white shadow-xs font-bold'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Notifications List */}
          <div className="divide-y divide-slate-100 max-h-[360px] overflow-y-auto">
            {isLoading && visibleNotifications.length === 0 ? (
              <div className="p-8 text-center text-slate-400 flex flex-col items-center justify-center gap-2">
                <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
                <span className="text-xs font-medium">Checking live notifications...</span>
              </div>
            ) : filteredNotifications.length === 0 ? (
              <div className="p-8 text-center text-slate-400">
                <Check className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
                <p className="text-xs font-medium text-slate-600">No notifications in this view</p>
                <p className="text-[11px] text-slate-400 mt-0.5">Switch category or wait for new live events.</p>
              </div>
            ) : (
              filteredNotifications.filter((item) => item && item.id != null).map((item) => {
                const type = (item.type || '').toLowerCase();
                const isMsg = type === 'message';
                const isPay = type === 'payment';
                const isBook = type === 'booking' || type === 'inspection';
                const isTerms = type === 'terms';
                const isQuote = type === 'quote' || type === 'enquiry';
                const isRep = type === 'report';

                return (
                  <div
                    key={item.id}
                    onClick={() => markSingle(item.id, item.link)}
                    className={`p-3.5 flex items-start gap-3 transition-colors cursor-pointer hover:bg-slate-50 ${
                      !item.read ? 'bg-blue-50/60' : 'bg-white'
                    }`}
                  >
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                        isMsg
                          ? 'bg-blue-100 text-blue-700'
                          : isPay
                          ? 'bg-emerald-100 text-emerald-700'
                          : isBook
                          ? 'bg-blue-100 text-blue-700'
                          : isTerms
                          ? 'bg-amber-100 text-amber-700'
                          : isQuote
                          ? 'bg-indigo-100 text-indigo-700'
                          : isRep
                          ? 'bg-purple-100 text-purple-700'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {isMsg && <MessageSquare className="w-4 h-4" />}
                      {isPay && <PoundSterling className="w-4 h-4" />}
                      {isBook && <Clock className="w-4 h-4" />}
                      {isTerms && <FileText className="w-4 h-4" />}
                      {isQuote && <FileText className="w-4 h-4" />}
                      {isRep && <FileText className="w-4 h-4" />}
                      {!isMsg && !isPay && !isBook && !isTerms && !isQuote && !isRep && (
                        <Bell className="w-4 h-4" />
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <p
                          title={item.title}
                          className={`text-xs font-semibold leading-snug line-clamp-2 break-words ${
                            !item.read ? 'text-[#0B1F4D]' : 'text-slate-700'
                          }`}
                        >
                          {item.title}
                        </p>
                        <span
                          className="text-[10px] text-slate-400 shrink-0 font-medium select-none pt-0.5"
                          title={getNotificationTimeTooltip(item)}
                        >
                          {formatNotificationTime(item)}
                        </span>
                      </div>
                      <p
                        title={item.desc}
                        className={`text-xs text-slate-500 mt-0.5 leading-snug break-words ${
                          expandedIds.has(String(item.id)) ? '' : 'line-clamp-3'
                        }`}
                      >
                        {item.desc}
                      </p>
                      {(item.desc || '').length > 110 && (
                        <button
                          type="button"
                          onClick={(e) => toggleExpanded(e, item.id)}
                          className="mt-0.5 text-[11px] font-semibold text-[#0B1F4D] hover:underline cursor-pointer"
                        >
                          {expandedIds.has(String(item.id)) ? 'Show less' : 'Show more'}
                        </button>
                      )}
                      {!isSurveyor && item.amount && (
                        <span className="inline-block mt-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                          Amount: {typeof item.amount === 'number' ? `£${item.amount.toLocaleString('en-GB', { minimumFractionDigits: 2 })}` : item.amount}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 mt-0.5">
                      {!item.read && (
                        <span className="w-2 h-2 rounded-full bg-[#2563EB]" />
                      )}
                      <button
                        type="button"
                        onClick={(e) => removeNotification(e, item.id)}
                        title="Remove notification"
                        aria-label="Remove notification"
                        className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer */}
          <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-100 text-center">
            <span className="text-[11px] text-slate-500 font-medium">
              Real-time Survey & RICS Compliance Alerts
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
