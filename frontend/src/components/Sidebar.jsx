import React, { useEffect, useRef, useState } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Building2,
  UserCheck,
  Target,
  ClipboardCheck,
  CreditCard,
  FileSignature,
  BarChart3,
  Settings,
  CalendarDays,
  FileText,
  Calendar,
  Briefcase,
  MapPin,
  UploadCloud,
  Clock,
  CalendarCheck,
  ReceiptPoundSterling as Receipt,
  PenTool,
  FileSpreadsheet,
  User,
  HelpCircle,
  LogOut,
  X,
  Compass,
  MessageSquare,
  Star,
  History,
  Handshake,
} from 'lucide-react';

const ADMIN_ROUTE_PRELOADERS = {
  '/admin/dashboard': () => import('../pages/admin/AdminDashboardPage'),
  '/admin/contacts': () => import('../pages/admin/AdminCrmEntitiesPage'),
  '/admin/quotes': () => import('../pages/admin/AdminQuotesPage'),
  '/admin/jobs': () => import('../pages/admin/AdminJobsPage'),
  '/admin/reports-and-analytics': () => import('../pages/admin/AdminReportsPage'),
  '/admin/messages': () => import('../pages/admin/AdminMessagesPage'),
  '/admin/settings': () => import('../pages/admin/AdminSettingsPage'),
  '/admin/users-and-roles': () => import('../pages/admin/AdminUsersPage'),
  '/admin/leads': () => import('../pages/admin/AdminLeadsPage'),
};

const preloadedRoutes = new Set();
const preloadAdminRoute = (path) => {
  const loader = ADMIN_ROUTE_PRELOADERS[path];
  if (!loader || preloadedRoutes.has(path)) return;
  preloadedRoutes.add(path);
  loader().catch(() => {
    preloadedRoutes.delete(path);
  });
};
import { useAuth } from '../auth/AuthContext';
import { ROLE_NAVIGATION } from '../data/navigation';
import { useRolePermissions } from '../data/permissions';
import { customerMessagesApi, customerQuotationsApi } from '../api/customerApi';

// Icon map for dynamically rendering Lucide icons by string name
const ICON_MAP = {
  LayoutDashboard,
  Users,
  Building2,
  UserCheck,
  Target,
  ClipboardCheck,
  CreditCard,
  FileSignature,
  BarChart3,
  Settings,
  CalendarDays,
  FileText,
  Calendar,
  Briefcase,
  MapPin,
  UploadCloud,
  Clock,
  CalendarCheck,
  Receipt,
  PenTool,
  FileSpreadsheet,
  User,
  HelpCircle,
  Compass,
  MessageSquare,
  Star,
  History,
  Handshake,
};

export const Sidebar = ({ isOpen, onClose, isHidden = false, onToggleHide }) => {
  const { user, logout, getRoleDashboard } = useAuth();
  const dashboardPath = typeof getRoleDashboard === 'function' ? getRoleDashboard(user?.role) : '/admin/dashboard';
  const navigate = useNavigate();
  const location = useLocation();
  const drawerRef = useRef(null);

  // Tablet hover expansion state
  const [isHovered, setIsHovered] = useState(false);
  // Instant optimistic active path while React Router transitions/loads lazy chunks
  const [pendingNav, setPendingNav] = useState(null);
  useEffect(() => {
    setPendingNav(null);
  }, [location.pathname]);
  const effectivePath =
    pendingNav && pendingNav.from === location.pathname
      ? pendingNav.to
      : location.pathname;

  // Derive active role from URL path prefix so opening any role's menu shows that role and its menus
  const getActiveRole = () => {
    if (location.pathname.startsWith('/superadmin') || location.pathname.startsWith('/admin')) return 'super_admin';
    if (location.pathname.startsWith('/staff')) return 'admin_staff';
    if (location.pathname.startsWith('/surveyor')) return 'surveyor';
    if (location.pathname.startsWith('/customer')) return 'customer';
    return user?.role || 'super_admin';
  };

  const { isMenuPermitted } = useRolePermissions();

  const [quoteAcceptedTick, setQuoteAcceptedTick] = useState(0);
  useEffect(() => {
    const handleQuoteStatusChange = () => {
      setTimeout(() => {
        setQuoteAcceptedTick((t) => t + 1);
      }, 0);
    };
    window.addEventListener('propertygroup_jobs_updated', handleQuoteStatusChange);
    window.addEventListener('propertygroup_quote_accepted', handleQuoteStatusChange);
    window.addEventListener('storage', handleQuoteStatusChange);
    return () => {
      window.removeEventListener('propertygroup_jobs_updated', handleQuoteStatusChange);
      window.removeEventListener('propertygroup_quote_accepted', handleQuoteStatusChange);
      window.removeEventListener('storage', handleQuoteStatusChange);
    };
  }, []);

  // NOTE: state must be declared BEFORE menuItems filter uses it (avoids TDZ error)
  const [unreadMsgCount, setUnreadMsgCount] = useState(0);
  const [hasAcceptedQuoteOrTerms, setHasAcceptedQuoteOrTerms] = useState(false);

  const activeRole = getActiveRole();
  const roleConfig = ROLE_NAVIGATION[activeRole] || ROLE_NAVIGATION.super_admin;
  const allMenuItems = roleConfig.items || [];
  const menuItems = allMenuItems.filter((item) => {
    if (!isMenuPermitted(activeRole, item.id)) return false;

    // Client Bug 5: The signed terms should only appear as an option for the client once they accept the survey fee. They should not be visible otherwise.
    if (activeRole === 'customer' && item.id === 'terms-to-sign') {
      return hasAcceptedQuoteOrTerms;
    }

    return true;
  });

  useEffect(() => {
    if (activeRole !== 'customer') return;
    let mounted = true;
    const checkAccepted = async () => {
      try {
        const res = await customerQuotationsApi.getQuotations();
        const quotes = res?.data?.quotations || res?.quotations || res?.data || [];
        const accepted = Array.isArray(quotes) && quotes.some((q) => {
          const st = String(q.status || '').toUpperCase();
          const stage = String(q.job?.stage || q.stage || '').toUpperCase();
          return st === 'ACCEPTED' || q.termsSigned || stage === 'QUOTE_ACCEPTED' || stage === 'TERMS_SIGNED' || stage === 'PAYMENT_CLAIMED' || stage === 'PAID' || stage === 'SITE_VISIT_BOOKED' || stage === 'COMPLETE';
        });
        if (mounted) setHasAcceptedQuoteOrTerms(accepted);
      } catch {
        // Keep current state on error
      }
    };
    checkAccepted();
    window.addEventListener('propertygroup_jobs_updated', checkAccepted);
    window.addEventListener('propertygroup_agreements_updated', checkAccepted);
    return () => {
      mounted = false;
      window.removeEventListener('propertygroup_jobs_updated', checkAccepted);
      window.removeEventListener('propertygroup_agreements_updated', checkAccepted);
    };
  }, [activeRole]);

  useEffect(() => {
    let isMounted = true;
    const checkUnread = async () => {
      try {
        const res = await customerMessagesApi.getContacts({ summaryOnly: true });
        const payload = res?.data ?? res ?? {};
        let count = 0;
        if (typeof payload.unreadMsgCount === 'number') {
          count = payload.unreadMsgCount;
        } else {
          const contacts = payload.contacts || [];
          contacts.forEach((c) => {
            if (c.unread || c.unreadCount > 0) {
              count += c.unreadCount || 1;
            }
          });
        }
        if (isMounted) setUnreadMsgCount(count);
      } catch {
        // API unavailable; keep existing unread count
      }
    };

    checkUnread();
    const handleSync = () => checkUnread();
    window.addEventListener('storage', handleSync);
    window.addEventListener('njs_new_message_notification', handleSync);
    window.addEventListener('propertygroup_conversations_updated', handleSync);

    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        checkUnread();
      }
    }, 60000);

    return () => {
      isMounted = false;
      clearInterval(interval);
      window.removeEventListener('storage', handleSync);
      window.removeEventListener('njs_new_message_notification', handleSync);
      window.removeEventListener('propertygroup_conversations_updated', handleSync);
    };
  }, [activeRole]);

  // Close mobile drawer on route change
  useEffect(() => {
    if (isOpen) {
      onClose();
    }
  }, [location.pathname]);

  // Quietly preload main admin route chunks in background so sidebar menu clicks switch instantly
  useEffect(() => {
    if (activeRole !== 'super_admin' && activeRole !== 'admin') return;
    const paths = Object.keys(ADMIN_ROUTE_PRELOADERS);
    const timers = paths.map((p, idx) => setTimeout(() => preloadAdminRoute(p), 300 + idx * 150));
    return () => timers.forEach(clearTimeout);
  }, [activeRole]);

  // Close on Escape key & trap focus
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  const handleLogout = () => {
    logout();
  };

  return (
    <>
      {/* Drawer Backdrop (below 1024px) */}
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-sm lg:hidden transition-opacity duration-300"
          aria-hidden="true"
        />
      )}

      {/* 
        Sidebar Container:
        - Below 1024px (< lg): Slide-over drawer (w-[270px] sm:w-[280px])
        - Desktop (1024px+ / lg+): Fixed w-[260px]
      */}
      <aside
        ref={drawerRef}
        role="dialog"
        aria-modal={isOpen ? 'true' : 'false'}
        aria-label="Navigation Sidebar"
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className={`fixed top-0 bottom-0 left-0 z-50 flex flex-col bg-white text-slate-700 shadow-xl border-r border-slate-300/80 transition-all duration-300 ease-in-out
          ${isOpen
            ? 'translate-x-0 w-[270px] sm:w-[280px] lg:w-[260px]'
            : isHidden
              ? '-translate-x-full lg:-translate-x-full lg:w-[260px]'
              : '-translate-x-full lg:translate-x-0 lg:w-[260px]'
          }
        `}
      >
        {/* Brand Header matching Login Page */}
        <div className="flex items-center justify-between min-h-[76px] px-4 py-2.5 border-b border-slate-200/90 bg-white shrink-0">
          <button
            type="button"
            onClick={() => {
              navigate(dashboardPath);
              if (onClose) onClose();
            }}
            title="Go to main dashboard"
            className={`flex items-center min-w-0 flex-1 cursor-pointer hover:opacity-85 transition-opacity ${isHovered ? 'justify-start' : 'md:justify-center xl:justify-start'}`}
          >
            <img
              src="/images/njs-logo.png"
              alt="NJS Property Group"
              className={`object-contain transition-all duration-200 shrink-0 ${isHovered ? 'h-14 w-auto' : 'h-10 md:w-11 xl:h-14 xl:w-auto'
                }`}
              style={{ maxHeight: isHovered ? '56px' : undefined }}
            />
          </button>

          {/* Hide button for desktop */}
          {onToggleHide && (
            <button
              type="button"
              onClick={onToggleHide}
              title="Hide navigation menu"
              className="hidden lg:flex p-1.5 text-slate-400 hover:text-[#0B1F4D] hover:bg-slate-100 rounded-lg transition-colors items-center justify-center cursor-pointer"
              aria-label="Hide navigation menu"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          {/* Close button for mobile drawer */}
          <button
            onClick={onClose}
            className="md:hidden p-2 text-slate-500 hover:text-[#0B1F4D] hover:bg-slate-100 rounded-xl transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer"
            aria-label="Close navigation menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Menu (Scrollable) */}
        <div className="flex-1 px-2.5 py-3.5 space-y-1 overflow-y-auto overflow-x-hidden scrollbar-none">
          {menuItems.map((item) => {
            const IconComponent = ICON_MAP[item.icon] || Compass;

            // Intelligent active matching for nested routes (e.g. /admin/jobs/:id belongs to survey-jobs)
            const currentPath = effectivePath;
            const isActive =
              currentPath === item.path ||
              (item.id === 'survey-jobs' && (currentPath.startsWith('/admin/jobs') || currentPath.startsWith('/admin/survey-jobs') || currentPath.startsWith('/superadmin/jobs'))) ||
              (item.id === 'crm-leads' && (currentPath.startsWith('/admin/leads') || currentPath.startsWith('/admin/crm-and-leads'))) ||
              (item.id === 'users-roles' && (currentPath.startsWith('/admin/users') || currentPath.startsWith('/admin/users-and-roles'))) ||
              (item.id === 'quotations-payments' && (currentPath.startsWith('/admin/quotes') || currentPath.startsWith('/admin/quotations-and-payments'))) ||
              (item.id === 'terms-documents' && (currentPath.startsWith('/admin/terms') || currentPath.startsWith('/admin/terms-and-documents'))) ||
              (item.id === 'messages' && (currentPath.startsWith('/admin/messages') || currentPath.startsWith('/admin/inbox'))) ||
              (item.id === 'dashboard' && (currentPath === '/admin' || currentPath === '/admin/dashboard'));

            return (
              <NavLink
                key={item.id}
                to={item.path}
                title={item.name}
                onMouseEnter={() => preloadAdminRoute(item.path)}
                onFocus={() => preloadAdminRoute(item.path)}
                onClick={(e) => {
                  if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                    setPendingNav(item.path === location.pathname ? null : { from: location.pathname, to: item.path });
                  }
                }}
                className={`group relative flex items-center min-h-[44px] rounded-xl text-xs font-semibold transition-colors duration-75 px-3 py-2.5 ${isActive
                  ? 'bg-[#0B1F4D] text-white shadow-md shadow-[#0B1F4D]/25 font-bold'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-[#0B1F4D]'
                  }`}
              >
                <div className="flex items-center gap-3 w-full min-w-0">
                  <IconComponent
                    className={`w-5 h-5 shrink-0 transition-transform group-hover:scale-105 ${isActive ? 'text-white' : 'text-slate-400 group-hover:text-[#0B1F4D]'
                      }`}
                  />
                  {/* Name label shown on mobile, desktop, and tablet when hovered */}
                  <span
                    className={`leading-snug whitespace-normal transition-opacity duration-200 ${isHovered ? 'md:inline' : 'md:hidden lg:inline'
                      }`}
                  >
                    {item.name}
                  </span>
                </div>

                {/* Dynamic Message Badge or standard badge */}
                {item.id === 'messages' && unreadMsgCount > 0 ? (
                  <span
                    className={`ml-auto px-1.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 transition-opacity bg-blue-600 text-white animate-pulse ${isHovered ? 'md:inline' : 'md:hidden lg:inline'
                      }`}
                  >
                    {unreadMsgCount}
                  </span>
                ) : item.badge ? (
                  <span
                    className={`ml-auto px-1.5 py-0.5 rounded-full text-[9px] font-bold shrink-0 transition-opacity ${isActive
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-100 text-slate-600'
                      } ${isHovered ? 'md:inline' : 'md:hidden lg:inline'}`}
                  >
                    {item.badge}
                  </span>
                ) : null}

                {/* Active indicator bar */}
                {isActive && (
                  <div className="absolute right-0 top-2 bottom-2 w-1 bg-amber-400 rounded-l-full" />
                )}

                {/* Tablet Icon Rail Tooltip (when collapsed on md) */}
                <div className="hidden md:group-hover:hidden md:block lg:hidden absolute left-full ml-2 px-2.5 py-1 bg-[#0B1F4D] text-white text-[11px] font-bold rounded-md opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity whitespace-nowrap z-50 shadow-xl border border-slate-700">
                  {item.name}
                </div>
              </NavLink>
            );
          })}
        </div>

        {/* User Session Footer */}
        <div className="p-3 border-t border-slate-200/90 bg-slate-50/90 shrink-0">
          <div className="flex items-center justify-between">
            <div className={`flex items-center gap-2.5 overflow-hidden ${isHovered ? 'md:flex' : 'md:hidden lg:flex'}`}>
              {user?.avatar ? (
                <img
                  src={user.avatar}
                  alt={user?.name || 'User'}
                  className="w-8 h-8 rounded-full object-cover ring-2 ring-slate-200 shrink-0"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#0B1F4D] to-[#2563EB] text-white font-bold text-xs flex items-center justify-center ring-2 ring-slate-200 shrink-0">
                  {(user?.name || 'U').split(' ').filter(Boolean).map((n) => n[0]).join('').substring(0, 2).toUpperCase()}
                </div>
              )}
              <div className="overflow-hidden">
                <div className="text-xs font-bold text-[#0B1F4D] truncate max-w-[130px]">
                  {user?.name}
                </div>
                <div className="text-[10px] font-medium text-slate-500 truncate" title={user?.roleLabel}>
                  {user?.roleLabel}
                </div>
              </div>
            </div>

            {/* Logout button */}
            <button
              onClick={handleLogout}
              className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer"
              title="Sign Out"
              aria-label="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};