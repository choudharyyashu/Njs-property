import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ROLE_NAVIGATION } from '../data/navigation';
import { useToast } from '../components/ToastContext';
import { authApi } from '../api/authApi';
import api, { setAuthToken, clearAuthToken, clearApiCache } from '../api/apiClient';
import { siteConfig } from '../config/siteConfig';

const AuthContext = createContext(null);

const isClientPortalEnabled = () => true;
const getFallbackPublicRoute = () => '/login';

const STORAGE_KEY = 'property_group_user_session';
const AUTH_TOKEN_KEY = 'property_group_auth_token';
const REMEMBERED_EMAIL_KEY = 'property_group_remembered_email';

export const AuthProvider = ({ children }) => {
  // Initialize user strictly from localStorage; default to null if not authenticated
  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed && parsed.email && parsed.role) {
          // Clear any cached customer session while public client login is deactivated
          if (parsed.role === 'customer' && !isClientPortalEnabled()) {
            localStorage.removeItem(STORAGE_KEY);
            localStorage.removeItem(AUTH_TOKEN_KEY);
            return null;
          }
          return parsed;
        }
      }
    } catch {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(AUTH_TOKEN_KEY);
      sessionStorage.clear();
    }
    return null;
  });

  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();
  const { addToast } = useToast();

  // Verify existing token with backend on mount & handle 401 session invalidation
  useEffect(() => {
    const handleAuthExpired = () => {
      localStorage.removeItem(STORAGE_KEY);
      clearAuthToken();
      setUser(null);
      const path = window.location.pathname || '';
      if (path.startsWith('/admin') || path.startsWith('/superadmin') || path.startsWith('/staff')) {
        navigate('/login/admin', { replace: true });
      } else if (path.startsWith('/surveyor')) {
        navigate('/login/surveyor', { replace: true });
      } else if (path.startsWith('/customer')) {
        navigate('/customer/login', { replace: true });
      } else if (!path.includes('/login') && !path.includes('/forgot-password') && !path.includes('/reset-password')) {
        navigate('/login', { replace: true });
      }
    };

    window.addEventListener('njs_auth_expired', handleAuthExpired);

    const handle2faRequired = (event) => {
      const code = event?.detail?.code;
      const returnTo = event?.detail?.returnTo || '';
      if (returnTo && !returnTo.includes('/admin/2fa-') && !returnTo.includes('/login')) {
        try {
          sessionStorage.setItem('njs_2fa_return_to', returnTo);
        } catch {
          // ignore
        }
      }
      setUser((prev) => {
        if (!prev) return prev;
        const next = {
          ...prev,
          require2faSetup: code === 'TWO_FACTOR_SETUP_REQUIRED',
          twoFactorVerified: false,
        };
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      const target = code === 'TWO_FACTOR_SETUP_REQUIRED' ? '/admin/2fa-setup' : '/admin/2fa-verify';
      if (window.location.pathname !== target) {
        navigate(target, { replace: true });
      }
    };
    window.addEventListener('njs_admin_2fa_required', handle2faRequired);

    const handleStorageSync = (e) => {
      if (e.key !== STORAGE_KEY && e.key !== AUTH_TOKEN_KEY) return;
      try {
        const nextToken = localStorage.getItem(AUTH_TOKEN_KEY);
        const nextStored = localStorage.getItem(STORAGE_KEY);
        if (!nextToken || !nextStored) {
          clearApiCache();
          if (typeof sessionStorage !== 'undefined') {
            sessionStorage.removeItem(AUTH_TOKEN_KEY);
          }
          setUser(null);
          return;
        }
        const parsed = JSON.parse(nextStored);
        if (parsed && parsed.email && parsed.role) {
          clearApiCache();
          setUser(parsed);
          const path = window.location.pathname || '';
          const role = String(parsed.role).toLowerCase();
          if (role === 'customer' && (path.startsWith('/admin') || path.startsWith('/surveyor'))) {
            navigate('/customer/my-dashboard', { replace: true });
          } else if ((role === 'super_admin' || role === 'admin') && (path.startsWith('/customer') || path.startsWith('/surveyor'))) {
            navigate('/admin/dashboard', { replace: true });
          } else if (role === 'surveyor' && (path.startsWith('/admin') || path.startsWith('/customer'))) {
            navigate('/surveyor/dashboard', { replace: true });
          }
        }
      } catch {
        setUser(null);
      }
    };
    window.addEventListener('storage', handleStorageSync);

    const token = localStorage.getItem(AUTH_TOKEN_KEY);
    if (token) {
      authApi.getMe()
        .then((res) => {
          const backendUser = res?.user || res?.data?.user;
          if (backendUser?.email && backendUser?.role) {
            const roleLower = backendUser.role.toLowerCase();
            const mappedRole = roleLower === 'admin' ? 'super_admin' : roleLower;
            const verifiedUser = {
              id: `usr_${backendUser.id}`,
              email: backendUser.email,
              name: backendUser.name,
              role: mappedRole,
              adminLevel: backendUser.adminLevel || 'OWNER',
              require2faSetup: Boolean(backendUser.require2faSetup && !backendUser.twoFactorEnabled),
              twoFactorEnabled: Boolean(backendUser.twoFactorEnabled),
              twoFactorVerified: Boolean(backendUser.twoFactorVerified),
              twoFactorMethod: backendUser.twoFactorMethod || 'TOTP',
              mustChangePassword: Boolean(backendUser.mustChangePassword),
              admin2faPolicy: backendUser.admin2faPolicy || 'REQUIRED',
              isProduction: Boolean(backendUser.isProduction),
              roleLabel:
                mappedRole === 'super_admin'
                  ? 'Admin'
                  : mappedRole === 'surveyor'
                  ? (backendUser.surveyorProfile?.accreditation || 'Chartered Surveyor')
                  : 'Property Client',
              surveyorProfile: backendUser.surveyorProfile || null,
              company: 'NJS Property Group',
              phone: backendUser.phone || '',
              avatar: backendUser.avatar || null,
              token,
              createdAt: backendUser.createdAt,
            };
            setUser(verifiedUser);
            localStorage.setItem(STORAGE_KEY, JSON.stringify(verifiedUser));
          }
        })
        .catch(() => {
          // 401 is handled by apiClient njs_auth_expired event
        });
    } else if (localStorage.getItem(STORAGE_KEY)) {
      localStorage.removeItem(STORAGE_KEY);
      setUser(null);
    }

    return () => {
      window.removeEventListener('njs_auth_expired', handleAuthExpired);
      window.removeEventListener('njs_admin_2fa_required', handle2faRequired);
      window.removeEventListener('storage', handleStorageSync);
    };
  }, [navigate]);

  // Role switcher disabled for security (all authentication must go through real backend login)
  const switchRole = useCallback(async () => null, []);

  // Helper to determine the role default redirect path
  const getRoleDashboard = useCallback((role) => {
    if (role === 'customer') {
      return '/customer/my-dashboard';
    }
    if (role === 'surveyor') {
      return '/surveyor/dashboard';
    }
    if (role === 'super_admin' || role === 'admin') {
      return '/admin/dashboard';
    }
    if (ROLE_NAVIGATION[role]?.defaultPath) {
      return ROLE_NAVIGATION[role].defaultPath;
    }
    return '/customer/my-dashboard';
  }, []);

  // Login handler with real backend API authentication & graceful fallback
  const login = async (email, password, rememberMe = false, redirectTo = null, expectedRole = null) => {
    setIsLoading(true);

    const trimmedEmail = (email || '').trim().toLowerCase();
    const cleanPassword = typeof password === 'string' ? password.trim() : '';

    let backendUser = null;
    let authToken = null;

    try {
      const res = await authApi.login(trimmedEmail, cleanPassword, expectedRole);
      if (res?.requiresTwoFactor && res?.pendingToken && res?.user) {
        authToken = res.pendingToken;
        backendUser = { ...res.user, twoFactorVerified: false };
        setAuthToken(authToken);
      } else if (res?.token && res?.user) {
        authToken = res.token;
        backendUser = res.user;
        setAuthToken(authToken);
      }
    } catch (apiErr) {
      console.warn('Real backend authentication attempt:', apiErr.message);
      const errMsg = apiErr.message || '';
      // If backend explicitly rejected the login (blocked, inactive, access denied), STOP and throw!
      if (
        errMsg.includes('blocked') ||
        errMsg.includes('inactive') ||
        errMsg.includes('deactivated') ||
        errMsg.includes('suspended') ||
        errMsg.includes('Access Denied') ||
        errMsg.includes('strictly') ||
        errMsg.includes('Forbidden') ||
        errMsg.includes('forbidden') ||
        apiErr.status === 403 ||
        apiErr.response?.status === 403
      ) {
        setIsLoading(false);
        throw new Error(errMsg || 'Your account is blocked or inactive. Please contact administration.');
      }

      // If backend rejected login because not registered (status 404 or message)
      if (
        errMsg.toLowerCase().includes('not found') ||
        errMsg.toLowerCase().includes('no registered account') ||
        errMsg.toLowerCase().includes('register your account') ||
        errMsg.toLowerCase().includes('create your account') ||
        apiErr.status === 404 ||
        apiErr.response?.status === 404
      ) {
        setIsLoading(false);
        const notFoundErr = new Error(errMsg || 'No registered account found with this email. Please create an account first.');
        notFoundErr.isNotRegistered = true;
        throw notFoundErr;
      }

      // If invalid password
      if (
        errMsg.includes('Invalid') ||
        errMsg.includes('password') ||
        apiErr.status === 401 ||
        apiErr.response?.status === 401
      ) {
        setIsLoading(false);
        throw new Error(errMsg || 'Invalid email or password. Please verify your credentials.');
      }

      if (
        errMsg.toLowerCase().includes('verification code email') ||
        apiErr.status >= 500 ||
        apiErr.response?.status >= 500
      ) {
        const friendlyMsg = 'Unable to send verification code email. Please try again or contact support.';
        addToast({
          type: 'error',
          title: 'Email Delivery Failed',
          message: friendlyMsg,
        });
        setIsLoading(false);
        throw new Error(friendlyMsg);
      }

      setIsLoading(false);
      throw new Error(errMsg || 'Authentication failed. Please try again.');
    }

    if (!backendUser || !authToken) {
      setIsLoading(false);
      throw new Error('Authentication failed. Please verify your credentials.');
    }

    const roleLower = (backendUser.role || 'customer').toLowerCase();
    const mappedRole = roleLower === 'admin' ? 'super_admin' : roleLower;
    const matchedUser = {
      id: `usr_${backendUser.id}`,
      email: backendUser.email,
      name: backendUser.name,
      role: mappedRole,
      adminLevel: backendUser.adminLevel || 'OWNER',
      require2faSetup: Boolean(backendUser.require2faSetup && !backendUser.twoFactorEnabled),
      twoFactorEnabled: Boolean(backendUser.twoFactorEnabled),
      twoFactorVerified: Boolean(backendUser.twoFactorVerified),
      twoFactorMethod: backendUser.twoFactorMethod || 'TOTP',
      mustChangePassword: Boolean(backendUser.mustChangePassword),
      admin2faPolicy: backendUser.admin2faPolicy || 'REQUIRED',
      isProduction: Boolean(backendUser.isProduction),
      roleLabel:
        mappedRole === 'super_admin'
          ? 'Admin'
          : mappedRole === 'surveyor'
          ? (backendUser.surveyorProfile?.accreditation || 'Chartered Surveyor')
          : 'Property Client',
      surveyorProfile: backendUser.surveyorProfile || null,
      company: 'NJS Property Group',
      phone: backendUser.phone || '',
      avatar: backendUser.avatar || null,
      token: authToken,
      createdAt: backendUser.createdAt,
    };

    // ========================================================
    // STRICT PORTAL ROLE ISOLATION
    // Ensures Admin logs in from Admin, Surveyor from Surveyor, Customer from Customer
    // ========================================================
    if (expectedRole) {
      const exp = String(expectedRole).toLowerCase();
      if ((exp === 'super_admin' || exp === 'admin') && matchedUser.role !== 'super_admin' && matchedUser.role !== 'admin') {
        setIsLoading(false);
        throw new Error(
          'Access Denied: This login portal is strictly reserved for NJS Operations & Administrative personnel. Customers please use the Client Portal, and Surveyors use the Surveyor Portal.'
        );
      }
      if (exp === 'surveyor' && matchedUser.role !== 'surveyor') {
        setIsLoading(false);
        throw new Error(
          'Access Denied: This login portal is strictly reserved for RICS Field Surveyors. Customers please use the Client Portal, and Staff use the Admin Portal.'
        );
      }
      if (exp === 'customer' && matchedUser.role !== 'customer' && matchedUser.role !== 'client') {
        setIsLoading(false);
        throw new Error(
          'Access Denied: This portal is strictly for Property Clients. Staff and surveyors please use the Staff Back-Office.'
        );
      }
    }

    if (matchedUser.role === 'customer' && !isClientPortalEnabled()) {
      clearAuthToken();
      setIsLoading(false);
      throw new Error('Client portal login is currently deactivated. Please submit a quote enquiry or contact our office directly.');
    }

    if (!password || password.trim().length < 4) {
      setIsLoading(false);
      throw new Error('Password must be at least 4 characters.');
    }

    localStorage.setItem(STORAGE_KEY, JSON.stringify(matchedUser));

    if (rememberMe) {
      localStorage.setItem(`${REMEMBERED_EMAIL_KEY}_${matchedUser.role}`, trimmedEmail);
      localStorage.setItem(REMEMBERED_EMAIL_KEY, trimmedEmail);
    } else {
      localStorage.removeItem(`${REMEMBERED_EMAIL_KEY}_${matchedUser.role}`);
      localStorage.removeItem(REMEMBERED_EMAIL_KEY);
    }

    setUser(matchedUser);
    setIsLoading(false);

    const requires2faNow =
      (matchedUser.role === 'super_admin' || matchedUser.role === 'admin' || matchedUser.role === 'surveyor') &&
      matchedUser.admin2faPolicy !== 'OFF' &&
      ((matchedUser.admin2faPolicy === 'REQUIRED' && matchedUser.require2faSetup && !matchedUser.twoFactorEnabled) ||
        (matchedUser.twoFactorEnabled && !matchedUser.twoFactorVerified));

    if (!requires2faNow) {
      addToast({
        type: 'success',
        title: `Welcome, ${matchedUser.name}`,
        message: `Signed in as ${matchedUser.roleLabel || 'User'}`,
      });
    } else if (matchedUser.twoFactorEnabled && !matchedUser.twoFactorVerified && matchedUser.twoFactorMethod === 'EMAIL') {
      addToast({
        type: 'success',
        title: 'Verification Code Sent',
        message: 'A 6-digit verification code has been sent to the admin email.',
      });
    }

    const defaultRolePath = getRoleDashboard(matchedUser.role);

    const isTargetAllowed =
      redirectTo &&
      !redirectTo.includes('/login') &&
      !redirectTo.includes('/403') &&
      (
        matchedUser.role === 'super_admin' ||
        matchedUser.role === 'admin' ||
        (matchedUser.role === 'surveyor' && redirectTo.startsWith('/surveyor')) ||
        (matchedUser.role === 'customer' && redirectTo.startsWith('/customer'))
      );

    const destination = isTargetAllowed ? redirectTo : defaultRolePath;

    if ((matchedUser.role === 'super_admin' || matchedUser.role === 'admin' || matchedUser.role === 'surveyor') && matchedUser.admin2faPolicy !== 'OFF') {
      if (matchedUser.admin2faPolicy === 'REQUIRED' && matchedUser.require2faSetup && !matchedUser.twoFactorEnabled) {
        try {
          sessionStorage.setItem('njs_2fa_return_to', destination);
        } catch {
          // ignore
        }
        navigate('/admin/2fa-setup', { replace: true });
        return matchedUser;
      }
      if (matchedUser.twoFactorEnabled && !matchedUser.twoFactorVerified) {
        try {
          sessionStorage.setItem('njs_2fa_return_to', destination);
        } catch {
          // ignore
        }
        navigate('/admin/2fa-verify', { replace: true });
        return matchedUser;
      }
    }

    if (matchedUser.mustChangePassword) {
      navigate('/change-password', { replace: true });
      return matchedUser;
    }

    navigate(destination, { replace: true });
    return matchedUser;
  };

  const completePasswordChange = useCallback(({ token } = {}) => {
    if (token) {
      setAuthToken(token);
    }
    setUser((prev) => {
      if (!prev) return prev;
      const next = {
        ...prev,
        ...(token ? { token } : {}),
        mustChangePassword: false,
      };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const complete2faSession = useCallback(({ token, user: updatedBackendUser }) => {
    if (token) {
      setAuthToken(token);
    }
    setUser((prev) => {
      const next = {
        ...(prev || {}),
        ...(updatedBackendUser
          ? {
              id: `usr_${updatedBackendUser.id}`,
              email: updatedBackendUser.email,
              name: updatedBackendUser.name,
              adminLevel: updatedBackendUser.adminLevel || prev?.adminLevel || 'OWNER',
            }
          : {}),
        ...(token ? { token } : {}),
        require2faSetup: false,
        twoFactorEnabled: true,
        twoFactorVerified: true,
      };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  // Customer registration
  const registerCustomer = async ({
    fullName,
    email,
    phone,
    address,
    postcode,
    password,
    autoLogin = false,
  }) => {
    if (!isClientPortalEnabled()) {
      setIsLoading(false);
      throw new Error('Client portal registration is currently deactivated. Please submit an enquiry instead.');
    }
    setIsLoading(true);

    const trimmedEmail = (email || '').trim().toLowerCase();
    let backendUser = null;
    let authToken = null;

    try {
      const res = await authApi.register({
        name: fullName,
        email: trimmedEmail,
        password,
        phone,
        address,
        postcode,
      });
      if (res?.user) {
        backendUser = res.user;
      }
      if (res?.token) {
        authToken = res.token;
        setAuthToken(authToken);
      }
    } catch (err) {
      setIsLoading(false);
      throw err;
    }

    if (!authToken || !autoLogin) {
      setIsLoading(false);
      addToast({
        type: 'success',
        title: 'Verification Email Sent',
        message: 'If this email can be registered, check your inbox to activate your account.',
      });
      return { pendingVerification: true, email: trimmedEmail };
    }

    const newCustomer = {
      id: backendUser ? `usr_${backendUser.id}` : 'usr_cust_' + Date.now(),
      email: trimmedEmail,
      name: fullName,
      role: 'customer',
      roleLabel: 'Property Client',
      department: 'Private Client',
      company: 'Private Residential',
      phone,
      address: address || '',
      postcode: postcode || '',
      currency: 'GBP',
      dateJoined: new Date().toLocaleDateString('en-GB'),
      badgeColor: 'bg-blue-100 text-blue-800 border-blue-200',
      token: authToken || null,
    };

    // Clean out any stale progress keys for brand new user session
    if (autoLogin) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(newCustomer));
      setUser(newCustomer);
      setIsLoading(false);

      addToast({
        type: 'success',
        title: `Welcome, ${newCustomer.name}!`,
        message: 'Your account has been created and you are now signed in.',
      });

      navigate('/customer/my-dashboard', { replace: true });
      return newCustomer;
    }

    setIsLoading(false);

    addToast({
      type: 'success',
      title: 'Registration Complete',
      message: 'Account created. You can now sign in.',
    });

    return newCustomer;
  };

  // Logout handler with backend API notification
  const logout = async () => {
    const previousRole = user?.role;
    try {
      await authApi.logout();
    } catch (e) {
      // ignore
    }
    localStorage.removeItem(STORAGE_KEY);
    clearAuthToken();
    try {
      sessionStorage.removeItem('njs_2fa_return_to');
    } catch {
      // ignore
    }
    setUser(null);
    addToast({
      type: 'info',
      title: 'Signed Out',
      message: 'You have been securely signed out.',
    });

    if (previousRole === 'super_admin' || previousRole === 'admin') {
      navigate('/login/admin', { replace: true });
    } else if (previousRole === 'surveyor') {
      navigate('/login/surveyor', { replace: true });
    } else {
      navigate(getFallbackPublicRoute(), { replace: true });
    }
  };

  // Profile update
  const updateProfile = async (data) => {
    if (!user) return;
    try {
      const res = await api.patch('/auth/me', {
        name: data.name,
        phone: data.phone,
        avatar: data.avatar,
      });
      const serverUser = res?.data?.user || {};
      const updated = { ...user, ...data, ...serverUser };
      setUser(updated);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      addToast({
        type: 'success',
        title: 'Profile Updated',
        message: 'Your personal details have been saved.',
      });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Update Failed',
        message: err?.response?.data?.message || err?.message || 'Unable to save profile changes.',
      });
    }
  };

  const forgotPassword = useCallback(async (email, portalRole = null) => {
    return authApi.forgotPassword(email, portalRole);
  }, []);

  const resetPassword = useCallback(async (token, password) => {
    return authApi.resetPassword(token, password);
  }, []);

  const hasRole = useCallback(
    (allowedRoles) => {
      if (!user) return false;
      if (Array.isArray(allowedRoles)) {
        return allowedRoles.includes(user.role);
      }
      return user.role === allowedRoles;
    },
    [user]
  );

  const refresh2faPolicy = useCallback((nextPolicy) => {
    setUser((prev) => {
      if (!prev) return prev;
      const next = { ...prev, admin2faPolicy: nextPolicy };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        isAuthenticated: Boolean(user),
        isLoading,
        login,
        registerCustomer,
        forgotPassword,
        resetPassword,
        logout,
        updateProfile,
        switchRole,
        hasRole,
        getRoleDashboard,
        complete2faSession,
        completePasswordChange,
        refresh2faPolicy,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
