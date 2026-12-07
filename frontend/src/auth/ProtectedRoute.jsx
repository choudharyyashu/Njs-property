import React from 'react';
import { Navigate, useLocation, Outlet } from 'react-router-dom';
import { useAuth } from './AuthContext';
import { siteConfig } from '../config/siteConfig';
import { Loader2, Building2 } from 'lucide-react';

export const ProtectedRoute = ({ allowedRoles = null, children }) => {
  const { user, isAuthenticated, isLoading } = useAuth();
  const location = useLocation();
  const isClientLoginEnabled = Boolean(siteConfig.features?.showPublicPortalLogin);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#D5DAE2] flex flex-col items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-[#0B1F4D] flex items-center justify-center text-white shadow-xl shadow-[#0B1F4D]/20">
            <Building2 className="w-6 h-6 text-white stroke-[2.2]" />
          </div>
          <div className="flex items-center gap-2 text-sm font-medium text-slate-700">
            <Loader2 className="w-4 h-4 animate-spin text-[#2563EB]" />
            <span>Verifying session security...</span>
          </div>
        </div>
      </div>
    );
  }

  // 1. Strict Authentication Check: If user is not logged in, redirect to designated portal
  if (!isAuthenticated || !user) {
    const path = location.pathname;
    if (path.startsWith('/admin') || path.startsWith('/superadmin') || path.startsWith('/staff')) {
      return <Navigate to="/login/admin" state={{ from: location }} replace />;
    }
    if (path.startsWith('/surveyor')) {
      return <Navigate to="/login/surveyor" state={{ from: location }} replace />;
    }
    if (path.startsWith('/customer')) {
      return <Navigate to="/customer/login" state={{ from: location }} replace />;
    }
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // 2. Strict Role Authorization Check:
  const userRole = user.role;
  const isAdmin = userRole === 'super_admin' || userRole === 'admin';
  const isStaff2faRole = isAdmin || userRole === 'surveyor';

  // Admin & Surveyor accounts are gated by 2FA policy when require2faSetup or twoFactorEnabled is set
  if (isStaff2faRole) {
    const path = location.pathname || '';
    const policy = user.admin2faPolicy || 'REQUIRED';

    if (policy === 'OFF') {
      if (path.startsWith('/admin/2fa-') && !(user.twoFactorEnabled && !user.twoFactorVerified)) {
        return <Navigate to={userRole === 'surveyor' ? '/surveyor/dashboard' : '/admin/dashboard'} replace />;
      }
      if (!path.startsWith('/admin/2fa-') && user.mustChangePassword && path !== '/change-password') {
        return <Navigate to="/change-password" replace />;
      }
      if (isAdmin) {
        return children ? children : <Outlet />;
      }
    }

    if (!path.startsWith('/admin/2fa-')) {
      if (policy === 'REQUIRED' && user.require2faSetup && !user.twoFactorEnabled) {
        try {
          if (!sessionStorage.getItem('njs_2fa_return_to')) {
            sessionStorage.setItem('njs_2fa_return_to', `${path}${location.search || ''}`);
          }
        } catch {
          // ignore
        }
        return <Navigate to="/admin/2fa-setup" replace />;
      }
      if (user.twoFactorEnabled && !user.twoFactorVerified) {
        try {
          if (!sessionStorage.getItem('njs_2fa_return_to')) {
            sessionStorage.setItem('njs_2fa_return_to', `${path}${location.search || ''}`);
          }
        } catch {
          // ignore
        }
        return <Navigate to="/admin/2fa-verify" replace />;
      }
    }
    if (isAdmin) {
      if (!path.startsWith('/admin/2fa-') && user.mustChangePassword && path !== '/change-password') {
        return <Navigate to="/change-password" replace />;
      }
      return children ? children : <Outlet />;
    }
  }

  if (!location.pathname.startsWith('/admin/2fa-') && user.mustChangePassword && location.pathname !== '/change-password') {
    return <Navigate to="/change-password" replace />;
  }

  // If specific roles are required, ensure user has permitted role
  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(userRole)) {
    // If a Customer attempts to enter Admin or Surveyor routes -> bounce back to Customer dashboard
    if (userRole === 'customer') {
      return <Navigate to="/customer/my-dashboard" replace />;
    }
    // If a Surveyor attempts to enter Admin or Customer routes -> bounce back to Surveyor portal
    if (userRole === 'surveyor') {
      return <Navigate to="/surveyor/dashboard" replace />;
    }
    return <Navigate to="/403" replace />;
  }

  return children ? children : <Outlet />;
};
