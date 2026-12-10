import React, { Suspense, useState, useEffect } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Sidebar } from '../components/Sidebar';
import { TopBar } from '../components/TopBar';
import { BottomTabBar } from '../components/BottomTabBar';
import { ErrorBoundary } from '../components/common/ErrorBoundary';
import { useAuth } from '../auth/AuthContext';
import { checkBackendHealth, isBackendCurrentlyUnreachable } from '../api/apiClient';

export const AppLayout = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarHidden, setSidebarHidden] = useState(false);
  const [backendDown, setBackendDown] = useState(() => isBackendCurrentlyUnreachable());
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();

  useEffect(() => {
    const onDown = () => setBackendDown(true);
    const onUp = () => setBackendDown(false);
    window.addEventListener('njs_backend_unreachable', onDown);
    window.addEventListener('njs_backend_reachable', onUp);
    return () => {
      window.removeEventListener('njs_backend_unreachable', onDown);
      window.removeEventListener('njs_backend_reachable', onUp);
    };
  }, []);

  const isMessagesPage =
    location.pathname.startsWith('/admin/messages') ||
    location.pathname.startsWith('/admin/message') ||
    location.pathname.startsWith('/surveyor/messages') ||
    location.pathname.startsWith('/customer/messages');

  return (
    <ErrorBoundary locationKey={location.pathname}>
      <div
        className={
          isMessagesPage
            ? 'h-screen max-h-screen overflow-hidden bg-[#D5DAE2] flex flex-col antialiased overflow-x-hidden'
            : 'min-h-screen bg-[#D5DAE2] flex flex-col antialiased overflow-x-hidden'
        }
      >
        <a href="#portal-main-content" className="skip-link">
          Skip to main content
        </a>
        {/* Sidebar: Slide-over drawer below 1024px / Fixed 260px on lg+ */}
        <Sidebar
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          isHidden={sidebarHidden}
          onToggleHide={() => setSidebarHidden((prev) => !prev)}
        />

        {sidebarHidden && (
          <button
            type="button"
            onClick={() => setSidebarHidden(false)}
            title="Show navigation menu"
            className="hidden lg:inline-flex fixed top-3.5 left-3.5 z-50 items-center gap-1.5 px-2.5 py-2 rounded-xl bg-white border border-slate-300 shadow-md text-slate-700 hover:text-[#0B1F4D] hover:bg-slate-50 text-xs font-bold cursor-pointer"
          >
            <span>☰ Menu</span>
          </button>
        )}

        {/* Main Content Area */}
        <div
          className={`flex-1 flex flex-col ${sidebarHidden ? 'lg:pl-0' : 'lg:pl-[260px]'} min-w-0 w-full transition-all duration-300 ${
            isMessagesPage ? 'h-full max-h-screen overflow-hidden' : ''
          }`}
        >
          {/* Sticky Top Bar */}
          <TopBar onToggleSidebar={() => setSidebarOpen((prev) => !prev)} />

          {/* Persistent Security Warning Banner if Production runs with Admin 2FA OFF */}
          {(user?.role === 'super_admin' || user?.role === 'admin') &&
            (user?.adminLevel === 'OWNER' || !user?.adminLevel) &&
            user?.isProduction &&
            user?.admin2faPolicy === 'OFF' && (
              <div
                role="alert"
                className="mx-3.5 sm:mx-5 lg:mx-6 xl:mx-8 mt-3 px-4 py-2.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs font-semibold flex flex-wrap items-center justify-between gap-2 max-w-7xl w-auto"
              >
                <span>Admin two-factor authentication is off</span>
                <button
                  type="button"
                  onClick={() => navigate('/admin/settings')}
                  className="underline font-bold text-[#0B1F4D] cursor-pointer"
                >
                  Review Security Settings
                </button>
              </div>
            )}

          {/* Dynamic Page Content */}
          <main
            id="portal-main-content"
            tabIndex="-1"
            className={
              isMessagesPage
                ? 'flex-1 min-h-0 p-2 sm:p-3 lg:p-3.5 max-w-7xl w-full mx-auto flex flex-col overflow-hidden'
                : 'flex-1 p-3.5 sm:p-5 lg:p-6 xl:p-8 max-w-7xl w-full mx-auto pb-24 md:pb-8'
            }
          >
            <ErrorBoundary key={location.pathname} locationKey={location.pathname}>
              {backendDown ? (
                <div
                  data-testid="backend-inline-error"
                  className="rounded-2xl bg-rose-50 border border-rose-200 p-8 text-center space-y-3 my-6"
                >
                  <h2 className="text-base font-bold text-rose-900">Server Temporarily Unreachable</h2>
                  <p className="text-xs text-rose-700 max-w-md mx-auto">
                    Data cannot be loaded while the backend API is offline. Retrying automatically every 5 seconds.
                  </p>
                  <button
                    type="button"
                    onClick={() => checkBackendHealth()}
                    className="px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold cursor-pointer"
                  >
                    Retry Now
                  </button>
                </div>
              ) : (
                <Suspense
                  fallback={
                    <div className="flex items-center justify-center py-20" role="status" aria-label="Loading section">
                      <div className="w-8 h-8 rounded-full border-3 border-slate-200 border-t-[#0B1F4D] animate-spin" />
                    </div>
                  }
                >
                  <Outlet />
                </Suspense>
              )}
            </ErrorBoundary>
          </main>
        </div>

        {/* Mobile Bottom Tab Bar (visible below md) */}
        {!isMessagesPage && <BottomTabBar onOpenMore={() => setSidebarOpen(true)} />}
      </div>
    </ErrorBoundary>
  );
};
