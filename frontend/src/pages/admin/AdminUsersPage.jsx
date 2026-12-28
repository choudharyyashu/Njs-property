import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  Users,
  Search,
  Plus,
  CheckCircle2,
  Lock,
  PhoneCall,
  AlertTriangle,
  Eye,
  EyeOff,
  Pencil,
  ShieldCheck,
  Sliders,
  Trash2,
  Mail,
  Phone,
  Building,
  Calendar,
  Clock,
  Award,
  Copy,
  MapPin,
  ChevronLeft,
  ChevronRight,
  LogOut,
} from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { Tabs } from '../../components/common/Tabs';
import { Table } from '../../components/common/Table';
import { Modal } from '../../components/common/Modal';
import { useToast } from '../../components/ToastContext';
import { ClientProfileModal } from '../../components/crm/ClientProfileModal';
import { useClientProfiles } from '../../data/clientProfiles';
import { RolePermissionsManager } from '../../components/admin/RolePermissionsManager';
import { adminUsersAndRolesApi, adminSurveyorsApi, adminCrmAndLeadsApi } from '../../api/adminApi';
import { clearAuthToken } from '../../api/apiClient';

const DEFAULT_PLATFORM_USERS = [
  {
    id: 'USR-29',
    dbId: 29,
    name: 'admin',
    email: 'njsadmin@gmail.com',
    role: 'super_admin',
    roleLabel: 'Admin',
    org: 'NJS Property Group HQ',
    status: 'Active',
    phone: '0333 305 2777',
    createdAt: '19 Nov 2026',
    lastLogin: 'Active Now',
    clientJobsCount: 0,
    assignedJobsCount: 0,
  },
];

const PROTECTED_PLATFORM_EMAILS = new Set([
  'njsadmin@gmail.com',
]);

export const AdminUsersPage = () => {
  const navigate = useNavigate();
  const { addToast } = useToast();
  const { profiles } = useClientProfiles();
  const [selectedClientEmail, setSelectedClientEmail] = useState(null);
  const [clientModalTab, setClientModalTab] = useState('calls');

  const [searchParams] = useSearchParams();
  const initialView = searchParams.get('view') === 'permissions' || searchParams.get('tab') === 'permissions' ? 'permissions' : 'users';
  const [activeTab, setActiveTab] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const [totalUsers, setTotalUsers] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [roleCounts, setRoleCounts] = useState({ all: 0, super_admin: 0, surveyor: 0, customer: 0 });
  const [isLoadingUsers, setIsLoadingUsers] = useState(true);
  const [users, setUsers] = useState([]);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [mainView, setMainView] = useState(initialView); // 'users' | 'permissions'
  const pageCacheRef = useRef({});
  const inFlightPrefetchRef = useRef(new Set());
  const activeQueryKeyRef = useRef('');

  const buildCacheKey = (tab, search, pageNum) => `${tab}::${search}::${pageNum}`;

  const formatDateUk = (raw) => {
    if (!raw) return '';
    if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(String(raw).trim())) return String(raw).trim();
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-GB', { timeZone: 'UTC' });
  };

  const mapApiUsers = (rawUsers) => {
    const roleLabelMap = { ADMIN: 'Admin', SURVEYOR: 'SURVEYOR', CUSTOMER: 'Customer' };
    return rawUsers
      .filter((u) => {
        const email = (u.email || '').toLowerCase().trim();
        if (u.status === 'INACTIVE' || (email && email.startsWith('deleted_'))) {
          return false;
        }
        return Boolean(email);
      })
      .map((u) => {
        const createdDate = u.createdAt ? new Date(u.createdAt) : null;
        const updatedDate = u.updatedAt ? new Date(u.updatedAt) : null;
        const formattedCreated = createdDate && !isNaN(createdDate.getTime())
          ? createdDate.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
          : '—';
        const formattedLastActive = updatedDate && !isNaN(updatedDate.getTime())
          ? `${updatedDate.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}, ${updatedDate.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`
          : '—';

        const defaultRoleOrg = u.role === 'ADMIN'
          ? 'NJS Property Group HQ'
          : u.role === 'SURVEYOR'
            ? 'NJS Surveyors Practice'
            : 'Private Client';
        const resolvedOrg = u.companyName || u.company?.name || defaultRoleOrg;
        return {
          id: `USR-${String(u.id).padStart(2, '0')}`,
          dbId: u.id,
          name: u.name,
          email: u.email,
          role: u.role === 'ADMIN' ? 'super_admin' : u.role.toLowerCase(),
          roleLabel: roleLabelMap[u.role] || u.role,
          org: resolvedOrg,
          status: u.status === 'ACTIVE' ? 'Active' : (u.status === 'BLOCKED' ? 'Blocked' : 'Inactive'),
          phone: u.phone || '—',
          createdAt: formattedCreated,
          rawCreatedAt: u.createdAt,
          lastLogin: formattedLastActive,
          surveyorProfile: u.surveyorProfile || null,
          assignedJobsCount: u._count?.assignedJobs || 0,
          clientJobsCount: u._count?.clientJobs || 0,
        };
      });
  };

  const requestUsersPage = async (targetTab, targetSearch, targetPage) => {
    const params = new URLSearchParams();
    params.set('page', String(targetPage));
    params.set('limit', String(pageSize));
    if (targetTab !== 'All') {
      const apiRole = targetTab === 'super_admin' ? 'ADMIN' : targetTab.toUpperCase();
      params.set('role', apiRole);
    }
    if (targetSearch) {
      params.set('search', targetSearch);
    }

    const usersRes = await adminUsersAndRolesApi.getUsers(params.toString());
    const payload = usersRes?.data || usersRes || {};
    const rawUsers = payload.users || (Array.isArray(payload) ? payload : []);
    const mapped = mapApiUsers(rawUsers);

    return {
      users: mapped,
      total: typeof payload.total === 'number' ? payload.total : mapped.length,
      totalPages: typeof payload.totalPages === 'number' ? payload.totalPages : 1,
      counts: payload.counts || null,
    };
  };

  const prefetchPage = async (targetTab, targetSearch, targetPage) => {
    const key = buildCacheKey(targetTab, targetSearch, targetPage);
    if (pageCacheRef.current[key] || inFlightPrefetchRef.current.has(key)) return;
    inFlightPrefetchRef.current.add(key);
    try {
      const result = await requestUsersPage(targetTab, targetSearch, targetPage);
      pageCacheRef.current[key] = result;
    } catch {
      // Silent background prefetch failure
    } finally {
      inFlightPrefetchRef.current.delete(key);
    }
  };

  const schedulePrefetch = (currentTab, currentSearch, currentPage, knownTotalPages) => {
    const pagesToWarm = [currentPage + 1, currentPage + 2].filter((p) => p <= knownTotalPages);
    pagesToWarm.forEach((p) => prefetchPage(currentTab, currentSearch, p));

    if (!currentSearch) {
      ['All', 'super_admin', 'surveyor', 'customer']
        .filter((t) => t !== currentTab)
        .forEach((t) => prefetchPage(t, '', 1));
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  useEffect(() => {
    setPage(1);
  }, [activeTab, debouncedSearch]);

  // Sync users with backend API (Single Source of Truth, paginated + cached + prefetched)
  const fetchUsers = async ({
    targetPage = page,
    targetTab = activeTab,
    targetSearch = debouncedSearch,
    force = false,
    quiet = false,
  } = {}) => {
    const key = buildCacheKey(targetTab, targetSearch, targetPage);
    activeQueryKeyRef.current = key;

    if (force) {
      pageCacheRef.current = {};
    }

    const cached = !force ? pageCacheRef.current[key] : null;
    if (cached) {
      setUsers(cached.users);
      setTotalUsers(cached.total);
      setTotalPages(cached.totalPages);
      if (cached.counts) {
        setRoleCounts(cached.counts);
      }
      setIsLoadingUsers(false);
      schedulePrefetch(targetTab, targetSearch, targetPage, cached.totalPages);
      return;
    }

    if (!quiet) {
      setIsLoadingUsers(true);
    }
    try {
      const result = await requestUsersPage(targetTab, targetSearch, targetPage);
      pageCacheRef.current[key] = result;

      if (activeQueryKeyRef.current === key) {
        setUsers(result.users);
        setTotalUsers(result.total);
        setTotalPages(result.totalPages);
        if (result.counts) {
          setRoleCounts(result.counts);
        }
      }

      schedulePrefetch(targetTab, targetSearch, targetPage, result.totalPages);
    } catch (err) {
      console.warn('Backend users fetch error:', err);
    } finally {
      if (activeQueryKeyRef.current === key) {
        setIsLoadingUsers(false);
      }
    }
  };

  useEffect(() => {
    fetchUsers({ targetPage: page, targetTab: activeTab, targetSearch: debouncedSearch });
    const handleMutationSync = () =>
      fetchUsers({ targetPage: page, targetTab: activeTab, targetSearch: debouncedSearch, force: true });
    const handleFocusSync = () =>
      fetchUsers({ targetPage: page, targetTab: activeTab, targetSearch: debouncedSearch, force: true, quiet: true });
    window.addEventListener('storage', handleMutationSync);
    window.addEventListener('propertygroup_leads_updated', handleMutationSync);
    window.addEventListener('propertygroup_users_updated', handleMutationSync);
    window.addEventListener('focus', handleFocusSync);
    return () => {
      window.removeEventListener('storage', handleMutationSync);
      window.removeEventListener('propertygroup_leads_updated', handleMutationSync);
      window.removeEventListener('propertygroup_users_updated', handleMutationSync);
      window.removeEventListener('focus', handleFocusSync);
    };
  }, [page, activeTab, debouncedSearch]);

  const [showModalPassword, setShowModalPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    role: 'surveyor',
    org: '',
    // Surveyor specific
    credentials: 'MRICS Valuation Surveyor',
    postcodes: 'SW, W, KT, GU',
    color: '#2563EB',
    piiExpiry: '31/12/2027',
    // Customer specific
    clientType: 'Private Residential Buyer / Homeowner',
    address: '',
    postcode: '',
    // Admin specific
    adminTitle: 'Operations & Dispatch Manager',
  });

  const handleAddUser = async (e) => {
    e.preventDefault();
    const trimmedName = formData.name.trim();
    const trimmedEmail = formData.email.trim();
    const trimmedPassword = formData.password.trim();

    if (!trimmedName || !trimmedEmail || !trimmedPassword) {
      addToast({
        type: 'warning',
        title: 'Missing Required Fields',
        message: 'Please provide legal name, email address, and login password.',
      });
      return;
    }

    if (trimmedPassword.length < 6) {
      addToast({
        type: 'warning',
        title: 'Invalid Password',
        message: 'Login password must be at least 6 characters long.',
      });
      return;
    }

    if (formData.role === 'surveyor' && (!formData.credentials?.trim() || !formData.postcodes?.trim())) {
      addToast({
        type: 'warning',
        title: 'Missing Surveyor Details',
        message: 'Please provide RICS qualification and coverage postcode sectors.',
      });
      return;
    }

    const roleMap = {
      super_admin: 'Admin',
      surveyor: 'SURVEYOR',
      customer: 'Customer',
    };

    setIsSubmitting(true);
    try {
      const cleanEmail = formData.email.toLowerCase().trim();
      const cleanPhone = formData.phone ? formData.phone.trim() : '';
      const cleanPw = formData.password.trim();

      // Persist to real backend database with hashed password and role-specific fields
      const backendRole = formData.role === 'super_admin' ? 'ADMIN' : (formData.role === 'surveyor' ? 'SURVEYOR' : 'CUSTOMER');
      await adminUsersAndRolesApi.createUser({
        name: formData.name.trim(),
        email: cleanEmail,
        password: cleanPw,
        role: backendRole,
        phone: cleanPhone || undefined,
        accreditation: formData.role === 'surveyor' ? formData.credentials : undefined,
        postcodesCovered: formData.role === 'surveyor' ? formData.postcodes.trim() : undefined,
        piiExpiryDate: formData.role === 'surveyor' ? (formData.piiExpiry?.trim() || null) : undefined,
      });

      const defaultOrg = formData.org?.trim() || (
        formData.role === 'super_admin' ? 'NJS Property Group HQ' :
          formData.role === 'surveyor' ? 'NJS Surveyors Practice' :
            'Private Client'
      );

      const newUser = {
        id: `USR-${String(users.length + 1).padStart(2, '0')}`,
        name: formData.name.trim(),
        email: cleanEmail,
        phone: cleanPhone || '—',
        role: formData.role,
        roleLabel: roleMap[formData.role] || 'User',
        org: defaultOrg,
        lastLogin: 'Never',
        status: 'Active',
      };

      pageCacheRef.current = {};
      setUsers((prev) => [newUser, ...prev]);
      fetchUsers({ force: true });
      setIsAddModalOpen(false);
      setFormData({
        name: '',
        email: '',
        password: '',
        role: 'surveyor',
        org: '',
        phone: '',
        credentials: 'MRICS Valuation Surveyor',
        postcodes: 'SW, W, KT, GU',
        color: '#2563EB',
        piiExpiry: '31/12/2027',
        clientType: 'Private Residential Buyer / Homeowner',
        address: '',
        postcode: '',
        adminTitle: 'Operations & Dispatch Manager',
      });

      addToast({
        type: 'success',
        title: 'User Account Created',
        message: `${newUser.name} created! Can now log in using ${newUser.email} and password: ${cleanPw}`,
      });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Account Creation Failed',
        message: err?.response?.data?.message || err?.message || 'Could not save user to database.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const [viewingUser, setViewingUser] = useState(null);
  const [showViewingPassword, setShowViewingPassword] = useState(true);
  const [isResettingPassword, setIsResettingPassword] = useState(false);
  const [newQuickPassword, setNewQuickPassword] = useState('');
  const [revealedPasswords, setRevealedPasswords] = useState({});

  const togglePasswordVisibility = (email) => {
    const clean = (email || '').toLowerCase().trim();
    setRevealedPasswords((prev) => ({ ...prev, [clean]: !prev[clean] }));
  };

  const getUserPassword = () => null;

  const getUserPhone = (email) => {
    if (!email) return '—';
    const cleanEmail = email.toLowerCase().trim();
    const matched = users.find((u) => (u.email || '').toLowerCase().trim() === cleanEmail);
    return matched?.phone || '—';
  };

  const [editingUser, setEditingUser] = useState(null);
  const [editFormData, setEditFormData] = useState({
    name: '',
    email: '',
    phone: '',
    role: 'surveyor',
    org: '',
    status: 'Active',
    password: '',
    credentials: 'MRICS Valuation Surveyor',
    postcodes: '',
    piiExpiry: '',
    piiPolicyNumber: '',
    maxLoad: 8,
  });

  const handleViewUser = (user) => {
    setViewingUser(user);
    setShowViewingPassword(true);
    setIsResettingPassword(false);
    setNewQuickPassword('');
  };

  const handleQuickResetPassword = async () => {
    if (!newQuickPassword.trim() || newQuickPassword.trim().length < 6) {
      addToast({
        type: 'warning',
        title: 'Invalid Password',
        message: 'Password must be at least 6 characters long.',
      });
      return;
    }

    const cleanPw = newQuickPassword.trim();
    const targetEmail = (viewingUser?.email || '').toLowerCase().trim();
    const targetId = viewingUser?.dbId || viewingUser?.id || targetEmail;

    try {
      await adminUsersAndRolesApi.updateUser(targetId, {
        password: cleanPw,
        email: targetEmail,
        name: viewingUser?.name,
        role: viewingUser?.role === 'super_admin' ? 'ADMIN' : (viewingUser?.role === 'surveyor' ? 'SURVEYOR' : 'CUSTOMER'),
      });

      addToast({
        type: 'success',
        title: 'Password Updated',
        message: `Password for ${viewingUser.name} has been updated.`,
      });
      setIsResettingPassword(false);
      setNewQuickPassword('');
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Update Failed',
        message: err?.message || 'Could not update password on server.',
      });
    }
  };

  const handleEditUser = (user) => {
    setEditingUser(user);
    const cleanPhone = (user.phone && user.phone !== '—') ? user.phone : (getUserPhone(user.email) !== '—' ? getUserPhone(user.email) : '');
    const defaultRoleOrg = user.role === 'super_admin'
      ? 'NJS Property Group HQ'
      : (user.role === 'surveyor' ? 'NJS Surveyors Practice' : 'Private Client');
    const cleanOrg = (user.org && user.org !== '—') ? user.org : defaultRoleOrg;
    const prof = user.surveyorProfile || {};

    setEditFormData({
      name: user.name,
      email: user.email || '',
      phone: cleanPhone,
      role: user.role,
      org: cleanOrg,
      status: user.status || 'Active',
      password: '',
      credentials: prof.accreditation || 'MRICS Valuation Surveyor',
      postcodes: prof.postcodesCovered || 'SW, W, KT, GU',
      piiExpiry: formatDateUk(prof.piiExpiryDate),
      piiPolicyNumber: prof.piiPolicyNumber || '',
      maxLoad: prof.maxLoad || 8,
    });
  };

  const handleSaveEditUser = async (e) => {
    e.preventDefault();
    if (!editFormData.name.trim()) return;

    const roleMap = {
      super_admin: 'Admin',
      surveyor: 'SURVEYOR',
      customer: 'Customer',
    };

    const targetEmail = (editFormData.email || editingUser.email || '').toLowerCase().trim();
    const isBlocking = editFormData.status === 'Blocked' || editFormData.status === 'Inactive' || editFormData.status?.toUpperCase()?.includes('BLOCK');
    const cleanPhone = editFormData.phone?.trim() || '';
    const cleanOrg = editFormData.org?.trim() || '';
    const targetId = editingUser.dbId || editingUser.id || targetEmail;

    try {
      const payload = {
        name: editFormData.name.trim(),
        phone: cleanPhone || null,
        role: editFormData.role === 'super_admin' ? 'ADMIN' : (editFormData.role === 'surveyor' ? 'SURVEYOR' : 'CUSTOMER'),
        status: isBlocking ? 'INACTIVE' : 'ACTIVE',
        email: targetEmail,
      };
      if (editFormData.password && editFormData.password.trim().length >= 6) {
        payload.password = editFormData.password.trim();
      }
      if (editFormData.role === 'surveyor') {
        payload.accreditation = editFormData.credentials?.trim() || undefined;
        payload.postcodesCovered = editFormData.postcodes?.trim() || undefined;
        payload.piiExpiryDate = editFormData.piiExpiry?.trim() || null;
        payload.piiPolicyNumber = editFormData.piiPolicyNumber?.trim() || null;
        if (editFormData.maxLoad) {
          payload.maxLoad = parseInt(editFormData.maxLoad, 10) || 8;
        }
      }
      const res = await adminUsersAndRolesApi.updateUser(targetId, payload);
      const savedUser = res?.data?.user || res?.user;
      pageCacheRef.current = {};
      setUsers((prev) =>
        prev.map((u) =>
          (editingUser.dbId && u.dbId === editingUser.dbId) || u.id === editingUser.id
            ? {
              ...u,
              name: editFormData.name.trim(),
              email: targetEmail || u.email,
              phone: cleanPhone || u.phone || '—',
              role: editFormData.role,
              roleLabel: roleMap[editFormData.role] || u.roleLabel,
              org: cleanOrg || u.org,
              status: editFormData.status,
              surveyorProfile: savedUser?.surveyorProfile ?? u.surveyorProfile,
            }
            : u
        )
      );
      await fetchUsers({ force: true });
      setEditingUser(null);
      addToast({
        type: 'success',
        title: 'User Profile Updated',
        message: `${editFormData.name} has been updated (${editFormData.status}).${editFormData.password ? ' Password reset successfully.' : ''}`,
      });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Update Failed',
        message: err?.response?.data?.message || err?.message || 'Could not update user.',
      });
    }
  };

  const handleForceLogoutUser = async (row) => {
    const targetId = row?.dbId || row?.id;
    if (!targetId) return;
    if (
      typeof window !== 'undefined' &&
      !window.confirm(`Force log out "${row.name || row.email}" from all active devices and sessions?`)
    ) {
      return;
    }
    try {
      await adminUsersAndRolesApi.forceLogout(targetId);
      setUsers((prev) =>
        prev.map((u) => ((u.dbId || u.id) === targetId ? { ...u, isOnline: false } : u))
      );
      addToast({
        type: 'success',
        title: 'Sessions Revoked',
        message: `${row.name || row.email} has been logged out everywhere.`,
      });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Force Logout Failed',
        message: err?.response?.data?.message || err?.message || 'Could not revoke user sessions.',
      });
    }
  };

  const handleDeleteUser = async (userOrId, maybeName, maybeEmail) => {
    const targetUser = typeof userOrId === 'object' && userOrId !== null ? userOrId : null;
    const userId = targetUser ? (targetUser.dbId || targetUser.id) : userOrId;
    const userName = targetUser ? targetUser.name : (maybeName || 'User');
    const userEmail = targetUser ? targetUser.email : (maybeEmail || '');
    const cleanEmail = (userEmail || (typeof userId === 'string' && userId.includes('@') ? userId : '')).toLowerCase().trim();

    if (
      cleanEmail === 'njsadmin@gmail.com' ||
      userName === 'NJS Operations Admin' ||
      userId === 29 ||
      userId === 'USR-29' ||
      userId === 'USR-01'
    ) {
      addToast({
        type: 'warning',
        title: 'Action Protected',
        message: 'This platform system account cannot be deleted.',
      });
      return;
    }

    if (
      typeof window !== 'undefined' &&
      !window.confirm(`Permanently delete "${userName}" (${userEmail || userId}) and any linked CRM leads? This cannot be undone.`)
    ) {
      return;
    }

    // 1. Call backend API to delete from database (User and Customer Lead/Jobs if Customer)
    try {
      const apiTarget = targetUser?.dbId || cleanEmail || userId;
      await adminUsersAndRolesApi.deleteUser(apiTarget);
    } catch (err) {
      const isNotFound =
        err?.status === 404 ||
        err?.response?.status === 404 ||
        String(err?.message || '').toLowerCase().includes('not found');
      if (!isNotFound) {
        console.error('Backend user delete error:', err?.message || err);
        addToast({
          type: 'error',
          title: 'Delete Failed',
          message: err?.response?.data?.message || err?.message || 'Could not delete user account from database.',
        });
        return;
      }
    }
    if (targetUser?.role === 'customer' && cleanEmail) {
      try {
        await adminCrmAndLeadsApi.deleteLead(cleanEmail);
      } catch (err) {
        console.warn('Backend lead delete error:', err?.message || err);
      }
    }

    // 2. Clear cache and update local state (match by id/dbId, not email, in case another role shares email)
    pageCacheRef.current = {};
    setUsers((prev) =>
      prev.filter((u) => {
        if (targetUser?.dbId && u.dbId) return u.dbId !== targetUser.dbId;
        return u.id !== userId;
      })
    );

    try {
      const curSession = JSON.parse(localStorage.getItem('property_group_user_session') || '{}');
      const isSameSessionUser =
        targetUser?.dbId && curSession.id
          ? Number(curSession.id) === Number(targetUser.dbId)
          : ((curSession.email || '').toLowerCase().trim() === cleanEmail &&
            String(curSession.role || '').toLowerCase() === String(targetUser?.role || '').toLowerCase());
      if (isSameSessionUser) {
        localStorage.removeItem('property_group_user_session');
        clearAuthToken();
      }

      window.dispatchEvent(new Event('propertygroup_jobs_updated'));
      window.dispatchEvent(new Event('propertygroup_leads_updated'));
      window.dispatchEvent(new Event('propertygroup_agreements_updated'));
      window.dispatchEvent(new Event('propertygroup_users_updated'));
      window.dispatchEvent(new Event('storage'));
    } catch (err) {
      console.warn('Failed to purge local user cache:', err);
    }

    await fetchUsers({ force: true });

    addToast({
      type: 'info',
      title: 'User Removed',
      message: `${userName} has been permanently deleted from platform users.`,
    });
  };

  const tabs = useMemo(() => {
    return [
      { id: 'All', label: 'All Users', count: roleCounts.all },
      { id: 'super_admin', label: 'Admins', count: roleCounts.super_admin },
      { id: 'surveyor', label: 'Surveyors', count: roleCounts.surveyor },
      { id: 'customer', label: 'Customers', count: roleCounts.customer },
    ];
  }, [roleCounts]);

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      if (activeTab !== 'All' && u.role !== activeTab) return false;
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        return (
          u.name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.org.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [users, activeTab, searchTerm]);

  const columns = [
    {
      key: 'name',
      header: 'Full Legal Name',
      sortable: true,
      className: 'w-[26%] min-w-[190px]',
      render: (val, row) => {
        if (row.role === 'customer') {
          return (
            <button
              onClick={() => {
                const params = new URLSearchParams();
                if (row.email) params.set('email', row.email);
                params.set('tab', 'calls');
                navigate(`/admin/client-file?${params.toString()}`);
              }}
              className="text-left group cursor-pointer block max-w-full"
            >
              <div className="font-bold text-[#0B1F4D] group-hover:text-[#2563EB] group-hover:underline text-xs flex items-center gap-1.5 flex-wrap">
                <span>{val}</span>
                <span className="text-[10px] px-1.5 py-0.2 rounded bg-blue-50 text-[#2563EB] font-bold whitespace-nowrap">Client Profile</span>
              </div>
              <div className="text-[11px] text-slate-400 font-mono mt-0.5">{row.email}</div>
            </button>
          );
        }
        return (
          <div>
            <div className="font-bold text-slate-900 text-xs">{val}</div>
            <div className="text-[11px] text-slate-400 font-mono mt-0.5">{row.email}</div>
          </div>
        );
      },
    },
    {
      key: 'phone',
      header: 'Contact Phone',
      sortable: false,
      className: 'w-[16%] min-w-[130px]',
      render: (val, row) => {
        const phone = (val && val !== '—') ? val : getUserPhone(row.email);
        return phone && phone !== '—' ? (
          <span className="inline-flex items-center gap-1.5 text-slate-700 font-mono text-[11px]">
            <Phone className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
            <span>{phone}</span>
          </span>
        ) : (
          <span className="text-slate-400 text-xs">—</span>
        );
      },
    },
    {
      key: 'roleLabel',
      header: 'Assigned Role',
      sortable: true,
      className: 'w-[16%] min-w-[120px]',
      render: (val, row) => {
        let badgeColor = 'bg-[#0B1F4D] text-white';
        if (row.role === 'surveyor') badgeColor = 'bg-purple-100 text-purple-800 border border-purple-200';
        if (row.role === 'customer') badgeColor = 'bg-emerald-100 text-emerald-800 border border-emerald-200';

        return (
          <span className={`inline-block px-2.5 py-1 rounded-xl text-xs font-bold whitespace-nowrap ${badgeColor}`}>
            {val}
          </span>
        );
      },
    },
    {
      key: 'org',
      header: 'Organisation / Practice',
      sortable: true,
      className: 'w-[20%] min-w-[140px] text-xs text-slate-700 font-medium',
      render: (val) => (val && val !== '—') ? val : <span className="text-slate-400">—</span>,
    },
    {
      key: 'status',
      header: 'Status',
      sortable: true,
      className: 'w-[11%] min-w-[90px]',
      render: (val) => (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 whitespace-nowrap">
          <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
          {val}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      sortable: false,
      headerClassName: 'text-center w-[11%] min-w-[90px]',
      className: 'text-center w-[11%] min-w-[90px] whitespace-nowrap',
      render: (_, row) => (
        <div className="flex items-center justify-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          {/* 1. View User */}
          <button
            type="button"
            onClick={() => handleViewUser(row)}
            className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer"
            title="View User Details"
            aria-label="View user"
          >
            <Eye className="w-4 h-4" />
          </button>

          {/* 2. Edit User */}
          <button
            type="button"
            onClick={() => handleEditUser(row)}
            className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50 transition-colors cursor-pointer"
            title="Edit User"
            aria-label="Edit user"
          >
            <Pencil className="w-4 h-4" />
          </button>

          {/* 2.5 Force Logout All Sessions */}
          <button
            type="button"
            onClick={() => handleForceLogoutUser(row)}
            disabled={!row.dbId}
            className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 disabled:opacity-25 transition-colors cursor-pointer"
            title="Force Logout All Sessions"
            aria-label="Force logout user"
          >
            <LogOut className="w-4 h-4" />
          </button>

          {/* 3. Delete User */}
          <button
            type="button"
            onClick={() => handleDeleteUser(row)}
            disabled={row.email === 'njsadmin@gmail.com' || row.role === 'super_admin'}
            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 disabled:opacity-25 disabled:hover:bg-transparent disabled:hover:text-slate-400 transition-colors cursor-pointer"
            title={row.email === 'njsadmin@gmail.com' || row.role === 'super_admin' ? 'Primary admin cannot be deleted' : 'Delete User'}
            aria-label="Delete user"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6 pb-12">
      <PageHeader
        title="Users & Access Roles"
        subtitle={
          mainView === 'permissions'
            ? 'Superadmin RBAC control: Activate or deactivate specific menu items for Admin, Surveyor, and Customer roles.'
            : 'Provision employee logins, define RBAC permissions, and manage surveyor accounts across the UK.'
        }
        breadcrumb={['Admin', 'Users & Roles']}
        actionLabel={mainView === 'users' ? 'Add New User' : null}
        actionIcon={mainView === 'users' ? Plus : null}
        onAction={mainView === 'users' ? () => setIsAddModalOpen(true) : null}
      />

      {/* Main View Switcher: User Accounts vs Role Permissions */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-2 rounded-2xl border border-slate-200/90 shadow-2xs">
        <div className="flex items-center gap-1.5 p-1 bg-slate-100/90 rounded-xl w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setMainView('users')}
            className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${mainView === 'users'
              ? 'bg-white text-[#0B1F4D] shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
              }`}
          >
            <Users className="w-3.5 h-3.5 text-[#2563EB]" />
            <span>User Accounts & Directory</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-slate-100 text-slate-700 font-semibold">
              {roleCounts.all || totalUsers}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMainView('permissions')}
            className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${mainView === 'permissions'
              ? 'bg-[#0B1F4D] text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
              }`}
          >
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>View Permissions</span>
            <span className="px-2 py-0.5 rounded-full text-[10px] bg-emerald-500/20 text-emerald-700 font-bold uppercase tracking-wider">
              Active / Inactive
            </span>
          </button>
        </div>

        {mainView === 'users' && (
          <div className="flex items-center gap-2 px-2">
            <button
              type="button"
              onClick={() => setMainView('permissions')}
              className="text-xs font-bold text-[#2563EB] hover:text-[#1d4ed8] hover:underline flex items-center gap-1 cursor-pointer"
            >
              <Sliders className="w-3 h-3" />
              <span>View Permissions</span>
            </button>
          </div>
        )}
      </div>

      {mainView === 'permissions' ? (
        /* Role Permissions & Visibility Manager */
        <RolePermissionsManager />
      ) : (
        /* User Accounts & Directory View */
        <div className="space-y-6">
          {/* Tabs */}
          <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

          {/* Search Toolbar */}
          <div className="bg-white p-4 rounded-3xl border border-slate-200/90 shadow-xs flex items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search by name, email, or practice..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 focus:bg-white"
              />
            </div>
          </div>

          {/* Table */}
          <Table
            columns={columns}
            data={filteredUsers}
            isLoading={isLoadingUsers}
            pageSize={Math.max(pageSize, filteredUsers.length || pageSize)}
            emptyTitle="No users found"
            emptyMessage="No platform users match the chosen role or search term."
          />

          {/* Server-Side Pagination */}
          {totalPages > 1 && (
            <div className="px-4 py-3 rounded-2xl border border-slate-200/90 bg-white shadow-2xs flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
              <div className="text-center sm:text-left">
                Showing <strong className="text-slate-800">{(page - 1) * pageSize + 1}</strong> to{' '}
                <strong className="text-slate-800">
                  {Math.min(page * pageSize, totalUsers)}
                </strong> of <strong className="text-slate-800">{totalUsers}</strong> entries
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1 || isLoadingUsers}
                  className="p-2 sm:px-3 sm:py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-slate-700 font-semibold min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer"
                  aria-label="Previous page"
                >
                  <ChevronLeft className="w-4 h-4 mr-0 sm:mr-1" />
                  <span className="hidden sm:inline">Prev</span>
                </button>

                <span className="sm:hidden px-3 py-1 text-xs font-bold text-slate-700">
                  {page} / {totalPages}
                </span>

                <div className="hidden sm:flex items-center gap-1">
                  {Array.from({ length: totalPages }, (_, i) => i + 1)
                    .slice(Math.max(0, page - 3), page + 2)
                    .map((p) => (
                      <button
                        type="button"
                        key={p}
                        onClick={() => setPage(p)}
                        disabled={isLoadingUsers}
                        className={`min-w-[36px] h-9 rounded-xl text-xs font-bold transition-all min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer ${p === page
                            ? 'bg-[#0B1F4D] text-white shadow-sm'
                            : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                          }`}
                      >
                        {p}
                      </button>
                    ))}
                </div>

                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages || isLoadingUsers}
                  className="p-2 sm:px-3 sm:py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-slate-700 font-semibold min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer"
                  aria-label="Next page"
                >
                  <span className="hidden sm:inline">Next</span>
                  <ChevronRight className="w-4 h-4 ml-0 sm:ml-1" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Add User Modal */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title="Provision Platform User"
        subtitle="Grant role-based credentials and configure role-specific permissions & profiles."
        maxWidth="max-w-2xl"
        footer={
          <>
            <button
              onClick={() => setIsAddModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="add-user-form"
              disabled={isSubmitting}
              className="px-5 py-2 rounded-xl bg-[#0B1F4D] text-white text-xs font-bold hover:bg-[#162E6E] disabled:opacity-50 cursor-pointer shadow-sm"
            >
              {isSubmitting
                ? 'Creating Account...'
                : formData.role === 'surveyor'
                  ? 'Provision Surveyor'
                  : formData.role === 'customer'
                    ? 'Create Customer Account'
                    : 'Create Administrator Account'}
            </button>
          </>
        }
      >
        <form id="add-user-form" onSubmit={handleAddUser} className="space-y-4">
          {/* 1. ROLE SELECTION (Clean Segmented Switcher) */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
              Select User Role <span className="text-rose-500">*</span>
            </label>
            <div className="bg-slate-100/80 p-1 rounded-xl flex items-center gap-1 border border-slate-200/60">
              <button
                type="button"
                onClick={() => setFormData({ ...formData, role: 'surveyor' })}
                className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${formData.role === 'surveyor'
                  ? 'bg-white text-[#0B1F4D] shadow-sm border border-slate-200/80'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
                  }`}
              >
                <Award className={`w-3.5 h-3.5 ${formData.role === 'surveyor' ? 'text-blue-600' : 'text-slate-400'}`} />
                <span>Surveyor</span>
              </button>

              <button
                type="button"
                onClick={() => setFormData({ ...formData, role: 'customer' })}
                className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${formData.role === 'customer'
                  ? 'bg-white text-emerald-950 shadow-sm border border-slate-200/80'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
                  }`}
              >
                <Users className={`w-3.5 h-3.5 ${formData.role === 'customer' ? 'text-emerald-600' : 'text-slate-400'}`} />
                <span>Customer</span>
              </button>

              <button
                type="button"
                onClick={() => setFormData({ ...formData, role: 'super_admin' })}
                className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${formData.role === 'super_admin'
                  ? 'bg-white text-indigo-950 shadow-sm border border-slate-200/80'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
                  }`}
              >
                <ShieldCheck className={`w-3.5 h-3.5 ${formData.role === 'super_admin' ? 'text-indigo-600' : 'text-slate-400'}`} />
                <span>Admin</span>
              </button>
            </div>
          </div>

          {/* 2. CORE LOGIN & CONTACT CREDENTIALS */}
          <div className="space-y-3 pt-1">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                1. Account Credentials
              </span>
              <div className="flex-1 h-px bg-slate-100" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Legal Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder={
                    formData.role === 'surveyor'
                      ? 'e.g. David Thorne MRICS'
                      : formData.role === 'customer'
                        ? 'e.g. Emily Watson'
                        : 'e.g. Operations Admin'
                  }
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full h-9.5 px-3 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0B1F4D] focus:ring-1 focus:ring-[#0B1F4D] transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Email Address (Login Username) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="email"
                  required
                  placeholder={
                    formData.role === 'surveyor'
                      ? 'surveyor@njspropertygroup.com'
                      : formData.role === 'customer'
                        ? 'client@gmail.com'
                        : 'admin@njspropertygroup.com'
                  }
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full h-9.5 px-3 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0B1F4D] focus:ring-1 focus:ring-[#0B1F4D] transition-all"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Direct Mobile / Phone
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <Phone className="w-3.5 h-3.5" />
                  </div>
                  <input
                    type="tel"
                    placeholder="+44 7700 900000"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full h-9.5 pl-8.5 pr-3 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-900 font-mono placeholder:text-slate-400 focus:outline-none focus:border-[#0B1F4D] focus:ring-1 focus:ring-[#0B1F4D] transition-all"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Login Password <span className="text-rose-500">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowModalPassword(!showModalPassword)}
                    className="text-[11px] text-[#2563EB] hover:underline flex items-center gap-1 cursor-pointer font-medium"
                  >
                    {showModalPassword ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                    {showModalPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <Lock className="w-3.5 h-3.5" />
                  </div>
                  <input
                    type={showModalPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    placeholder="Min 6 characters"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    className="w-full h-9.5 pl-8.5 pr-3 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-900 font-mono placeholder:text-slate-400 focus:outline-none focus:border-[#0B1F4D] focus:ring-1 focus:ring-[#0B1F4D] transition-all"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* 3. DYNAMIC ROLE-SPECIFIC FORM FIELDS */}
          {formData.role === 'surveyor' && (
            <div className="space-y-3 pt-2">
              <div className="flex items-center gap-2">
                <Award className="w-3.5 h-3.5 text-blue-600" />
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-700">
                  2. Surveyor Qualifications &amp; Coverage
                </span>
                <div className="flex-1 h-px bg-slate-100" />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Surveyor Qualification &amp; RICS Designation <span className="text-rose-500">*</span>
                </label>
                <select
                  value={formData.credentials}
                  onChange={(e) => setFormData({ ...formData, credentials: e.target.value })}
                  className="w-full h-9.5 px-3 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-900 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 transition-all"
                >
                  <optgroup label="Client Specified Surveying Designations">
                    <option value="Guided Trainee Surveyor (RICS Candidate)">
                      Guided Trainee Surveyor (RICS Candidate)
                    </option>
                    <option value="Experienced Surveyor (BSC Hons Civil Engineering, MRPSA, DAE, Retrofit Assessor, SMSTS)">
                      Experienced Surveyor (BSC Hons Civil Engineering, MRPSA, DAE, Retrofit Assessor, SMSTS)
                    </option>
                    <option value="Experienced Surveyor (MCIOB, MRPSA, AssocRICS, LLB Hons, MEWI)">
                      Experienced Surveyor (MCIOB, MRPSA, AssocRICS, LLB Hons, MEWI)
                    </option>
                    <option value="Experienced Surveyor (BTEC Civil Engineering, MSC Building Surveying, MRPSA, ACABE)">
                      Experienced Surveyor (BTEC Civil Engineering, MSC Building Surveying, MRPSA, ACABE)
                    </option>
                  </optgroup>
                  <optgroup label="Standard RICS Designations">
                    <option value="MRICS Valuation Surveyor">
                      MRICS Valuation Surveyor (Level 2 &amp; Valuations)
                    </option>
                    <option value="Senior Building Surveyor (MRICS)">
                      Senior Building Surveyor (MRICS Level 3 Specialist)
                    </option>
                    <option value="Residential Defect Specialist (AssocRICS)">
                      Residential Defect Specialist (AssocRICS)
                    </option>
                    <option value="Fellow Surveyor (FRICS)">
                      Fellow Surveyor (FRICS - Dispute &amp; Expert Witness)
                    </option>
                    <option value="Historic Buildings Consultant (MRICS)">
                      Historic Buildings Consultant (MRICS Heritage)
                    </option>
                  </optgroup>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Coverage Postcode Sectors <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. SW, KT, GU, W, NW"
                    value={formData.postcodes}
                    onChange={(e) => setFormData({ ...formData, postcodes: e.target.value })}
                    className="w-full h-9.5 px-3 bg-white border border-slate-200 rounded-lg text-xs font-mono uppercase text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    PII Insurance Expiry Date
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 31/12/2027"
                    value={formData.piiExpiry}
                    onChange={(e) => setFormData({ ...formData, piiExpiry: e.target.value })}
                    className="w-full h-9.5 px-3 bg-white border border-slate-200 rounded-lg text-xs font-mono text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 transition-all"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Surveying Practice / Firm Name
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. NJS Surveyors Practice"
                    value={formData.org}
                    onChange={(e) => setFormData({ ...formData, org: e.target.value })}
                    className="w-full h-9.5 px-3 bg-white border border-slate-200 rounded-lg text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Calendar Rota Color Accent
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={formData.color}
                      onChange={(e) => setFormData({ ...formData, color: e.target.value })}
                      className="w-9.5 h-9.5 p-0.5 rounded-lg border border-slate-200 cursor-pointer bg-white"
                    />
                    <input
                      type="text"
                      value={formData.color}
                      onChange={(e) => setFormData({ ...formData, color: e.target.value })}
                      className="flex-1 h-9.5 px-3 bg-white border border-slate-200 rounded-lg text-xs font-mono text-slate-900 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 transition-all"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {formData.role === 'customer' && (
            <div className="space-y-3 pt-2">
              <div className="flex items-center gap-2">
                <Users className="w-3.5 h-3.5 text-emerald-600" />
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-700">
                  2. Property Client &amp; Billing Profile
                </span>
                <div className="flex-1 h-px bg-slate-100" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Property / Billing Address <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 14 Mayfair Gate, Mayfair, London"
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    className="w-full h-9.5 px-3 bg-white border border-slate-200 rounded-lg text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    UK Postcode <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. W1K 2PB"
                    value={formData.postcode}
                    onChange={(e) => setFormData({ ...formData, postcode: e.target.value })}
                    className="w-full h-9.5 px-3 bg-white border border-slate-200 rounded-lg text-xs font-mono uppercase text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Organisation / Firm (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Private Client or Company"
                  value={formData.org}
                  onChange={(e) => setFormData({ ...formData, org: e.target.value })}
                  className="w-full h-9.5 px-3 bg-white border border-slate-200 rounded-lg text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 transition-all"
                />
              </div>
            </div>
          )}

          {formData.role === 'super_admin' && (
            <div className="space-y-3 pt-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-3.5 h-3.5 text-indigo-600" />
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-700">
                  2. Administrator Role &amp; Access Scope
                </span>
                <div className="flex-1 h-px bg-slate-100" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Administrative Job Title / Position <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={formData.adminTitle}
                    onChange={(e) => setFormData({ ...formData, adminTitle: e.target.value })}
                    className="w-full h-9.5 px-3 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-900 focus:outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 transition-all"
                  >
                    <option value="Operations & Dispatch Manager">Operations &amp; Dispatch Manager</option>
                    <option value="Senior Operations Director">Senior Operations Director</option>
                    <option value="Client Relationship Manager">Client Relationship Manager</option>
                    <option value="Accounts & Finance Controller">Accounts &amp; Finance Controller</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Headquarters / Organisation
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. NJS Property Group HQ"
                    value={formData.org}
                    onChange={(e) => setFormData({ ...formData, org: e.target.value })}
                    className="w-full h-9.5 px-3 bg-white border border-slate-200 rounded-lg text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 transition-all"
                  />
                </div>
              </div>
            </div>
          )}
        </form>
      </Modal>

      {/* View User Details Modal */}
      <Modal
        isOpen={!!viewingUser}
        onClose={() => setViewingUser(null)}
        title="User Profile"
        subtitle={`User ID: #${viewingUser?.dbId || viewingUser?.id?.replace('USR-', '') || viewingUser?.id || ''}`}
        maxWidth="max-w-xl"
        footer={
          <div className="flex items-center justify-between w-full">
            <button
              type="button"
              onClick={() => {
                const u = viewingUser;
                setViewingUser(null);
                handleEditUser(u);
              }}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 flex items-center gap-1.5 cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5 text-amber-600" />
              <span>Edit Account</span>
            </button>
            <button
              onClick={() => setViewingUser(null)}
              className="px-5 py-2 rounded-xl bg-[#0B1F4D] text-white text-xs font-bold hover:bg-[#162E6E] cursor-pointer"
            >
              Close
            </button>
          </div>
        }
      >
        {viewingUser && (
          <div className="space-y-4 text-xs">
            {/* Header Profile Card */}
            <div className="flex items-center gap-3.5 p-3.5 bg-slate-50 rounded-2xl border border-slate-200/80">
              <div className="w-12 h-12 rounded-2xl bg-[#0B1F4D] text-white font-black flex items-center justify-center text-base shadow-sm">
                {(viewingUser.name || 'U').charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h4 className="font-bold text-sm text-slate-900">{viewingUser.name}</h4>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${viewingUser.role === 'super_admin' ? 'bg-[#0B1F4D] text-white' :
                    viewingUser.role === 'surveyor' ? 'bg-purple-100 text-purple-800' :
                      'bg-emerald-100 text-emerald-800'
                    }`}>
                    {viewingUser.roleLabel || viewingUser.role}
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    {viewingUser.status || 'Active'}
                  </span>
                </div>
                <div className="text-slate-500 text-xs mt-0.5 flex items-center gap-1 font-mono">
                  <Mail className="w-3 h-3 text-slate-400" />
                  <span>{viewingUser.email}</span>
                </div>
              </div>
            </div>

            {/* Core Account Details Grid */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-3 bg-slate-50/80 rounded-xl border border-slate-100">
                <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">Contact Phone</span>
                <span className="font-bold text-slate-800 flex items-center gap-1 font-mono text-xs">
                  <Phone className="w-3.5 h-3.5 text-blue-600" />
                  <span>{(viewingUser.phone && viewingUser.phone !== '—') ? viewingUser.phone : 'Not provided'}</span>
                </span>
              </div>

              {viewingUser.org && viewingUser.org !== '—' && (
                <div className="p-3 bg-slate-50/80 rounded-xl border border-slate-100">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">Organisation / Practice</span>
                  <span className="font-semibold text-slate-800 flex items-center gap-1 truncate">
                    <Building className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    <span className="truncate">{viewingUser.org}</span>
                  </span>
                </div>
              )}

              <div className="p-3 bg-slate-50/80 rounded-xl border border-slate-100">
                <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">Account Created</span>
                <span className="font-semibold text-slate-700 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-slate-500" />
                  <span>{viewingUser.createdAt && viewingUser.createdAt !== '19 Nov 2026' ? viewingUser.createdAt : '—'}</span>
                </span>
              </div>

              {viewingUser.lastLogin && viewingUser.lastLogin !== '—' && viewingUser.lastLogin !== 'Active Today' && (
                <div className="p-3 bg-slate-50/80 rounded-xl border border-slate-100">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">Last Updated</span>
                  <span className="font-semibold text-slate-700 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-slate-500" />
                    <span>{viewingUser.lastLogin}</span>
                  </span>
                </div>
              )}
            </div>

            {/* Role-Specific Operational Block */}
            {viewingUser.role === 'super_admin' && (
              <div className="p-3 bg-blue-50/60 rounded-xl border border-blue-200/60 space-y-1">
                <div className="flex items-center gap-1.5 text-blue-900 font-bold">
                  <ShieldCheck className="w-4 h-4 text-blue-600" />
                  <span>Administrative Access</span>
                </div>
                <p className="text-[11px] text-blue-700 leading-relaxed">
                  Full administrative privileges across practice operations and user management.
                </p>
              </div>
            )}

            {viewingUser.role === 'surveyor' && viewingUser.surveyorProfile && (
              <div className="p-3 bg-purple-50/60 rounded-xl border border-purple-200/60 space-y-2">
                <div className="flex items-center justify-between text-purple-900 font-bold">
                  <span className="flex items-center gap-1.5">
                    <Award className="w-4 h-4 text-purple-600" />
                    <span>Surveyor Credentials &amp; Logistics</span>
                  </span>
                  {viewingUser.surveyorProfile?.accreditation && (
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-purple-100 text-purple-800">
                      {viewingUser.surveyorProfile.accreditation}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px] pt-1 border-t border-purple-200/40 text-purple-800">
                  {viewingUser.surveyorProfile?.postcodesCovered && (
                    <div>
                      <span className="text-slate-500">Coverage: </span>
                      <span className="font-semibold">{viewingUser.surveyorProfile.postcodesCovered}</span>
                    </div>
                  )}
                  <div>
                    <span className="text-slate-500">Active Load: </span>
                    <span className="font-semibold">{viewingUser.assignedJobsCount || 0} Assigned Jobs</span>
                  </div>
                  <div>
                    <span className="text-slate-500">PII Expiry Date: </span>
                    <span className="font-mono font-semibold">
                      {formatDateUk(viewingUser.surveyorProfile?.piiExpiryDate) || 'Not set'}
                    </span>
                  </div>
                  {viewingUser.surveyorProfile?.piiPolicyNumber && (
                    <div>
                      <span className="text-slate-500">PII Policy No: </span>
                      <span className="font-mono font-semibold">{viewingUser.surveyorProfile.piiPolicyNumber}</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {viewingUser.role === 'customer' && (
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/60 space-y-2">
                <div className="flex items-center justify-between text-slate-800 font-bold">
                  <span className="flex items-center gap-1.5">
                    <Building className="w-4 h-4 text-[#2563EB]" />
                    <span>Client Instruction &amp; Case Record</span>
                  </span>
                  <span className="text-[11px] font-semibold text-slate-600">
                    {viewingUser.clientJobsCount || 0} Survey Instructions
                  </span>
                </div>
                <div className="pt-2 border-t border-slate-200/60 flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const email = viewingUser.email;
                      setViewingUser(null);
                      const params = new URLSearchParams();
                      if (email) params.set('email', email);
                      params.set('tab', 'calls');
                      navigate(`/admin/client-file?${params.toString()}`);
                    }}
                    className="flex-1 py-2 px-3 rounded-xl border border-blue-200 bg-blue-50 text-blue-700 font-semibold text-xs flex items-center justify-center gap-1.5 hover:bg-blue-100 transition-colors cursor-pointer"
                  >
                    <PhoneCall className="w-3.5 h-3.5" />
                    <span>Client Call Notes</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const email = viewingUser.email;
                      setViewingUser(null);
                      const params = new URLSearchParams();
                      if (email) params.set('email', email);
                      params.set('tab', 'complaints');
                      navigate(`/admin/client-file?${params.toString()}`);
                    }}
                    className="flex-1 py-2 px-3 rounded-xl border border-amber-200 bg-amber-50 text-amber-700 font-semibold text-xs flex items-center justify-center gap-1.5 hover:bg-amber-100 transition-colors cursor-pointer"
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Complaints Log</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Edit User Modal */}
      <Modal
        isOpen={!!editingUser}
        onClose={() => setEditingUser(null)}
        title="Edit Platform User"
        subtitle={`Update details for ${editingUser?.name || 'user'}`}
        maxWidth="max-w-md"
        footer={
          <div className="flex items-center justify-between gap-2 w-full">
            {editingUser && editingUser.email !== 'njsadmin@gmail.com' && editingUser.role !== 'super_admin' ? (
              <button
                type="button"
                onClick={() => {
                  const target = editingUser;
                  setEditingUser(null);
                  handleDeleteUser(target);
                }}
                className="px-4 py-2 rounded-xl border border-rose-200 bg-rose-50 text-xs font-bold text-rose-700 hover:bg-rose-100 cursor-pointer flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Account</span>
              </button>
            ) : <span />}
            <div className="flex items-center gap-2">
              <button
                onClick={() => setEditingUser(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="edit-user-form"
                className="px-5 py-2 rounded-xl bg-[#0B1F4D] text-white text-xs font-bold hover:bg-[#162E6E] cursor-pointer"
              >
                Save Changes
              </button>
            </div>
          </div>
        }
      >
        {editingUser && (
          <form id="edit-user-form" onSubmit={handleSaveEditUser} className="space-y-4 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Full Legal Name *</label>
              <input
                type="text"
                required
                value={editFormData.name}
                onChange={(e) => setEditFormData({ ...editFormData, name: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Email Address *</label>
              <input
                type="email"
                required
                value={editFormData.email}
                onChange={(e) => setEditFormData({ ...editFormData, email: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 focus:border-[#2563EB]"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Contact Phone Number</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Phone className="w-4 h-4" />
                </div>
                <input
                  type="tel"
                  placeholder="e.g. +44 7700 900382 or 07123 456789"
                  value={editFormData.phone}
                  onChange={(e) => setEditFormData({ ...editFormData, phone: e.target.value })}
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 focus:border-[#2563EB]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Role *</label>
                <select
                  value={editFormData.role}
                  onChange={(e) => setEditFormData({ ...editFormData, role: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900"
                >
                  <option value="super_admin">Admin</option>
                  <option value="surveyor">Surveyor</option>
                  <option value="customer">Customer</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Status</label>
                <select
                  value={editFormData.status}
                  onChange={(e) => setEditFormData({ ...editFormData, status: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900"
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                  <option value="Blocked">Blocked / Deactivated</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Reset / Change Password</label>
              <input
                type="password"
                placeholder="Enter new password (min. 6 chars, or leave blank to keep current)"
                value={editFormData.password}
                onChange={(e) => setEditFormData({ ...editFormData, password: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-mono text-xs"
              />
              <span className="text-[10px] text-slate-400 mt-0.5 block">
                Leave blank to keep existing password unchanged.
              </span>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Organisation</label>
              <input
                type="text"
                value={editFormData.org}
                onChange={(e) => setEditFormData({ ...editFormData, org: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900"
              />
            </div>

            {editFormData.role === 'surveyor' && (
              <div className="pt-3 border-t border-slate-200 space-y-3">
                <div className="flex items-center gap-2">
                  <Award className="w-3.5 h-3.5 text-blue-600" />
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-700">
                    Surveyor Qualifications &amp; PII Insurance
                  </span>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Surveyor Qualification &amp; Designation</label>
                  <select
                    value={editFormData.credentials}
                    onChange={(e) => setEditFormData({ ...editFormData, credentials: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-900"
                  >
                    {![
                      'Guided Trainee Surveyor (RICS Candidate)',
                      'Experienced Surveyor (BSC Hons Civil Engineering, MRPSA, DAE, Retrofit Assessor, SMSTS)',
                      'Experienced Surveyor (MCIOB, MRPSA, AssocRICS, LLB Hons, MEWI)',
                      'Experienced Surveyor (BTEC Civil Engineering, MSC Building Surveying, MRPSA, ACABE)',
                      'MRICS Valuation Surveyor',
                      'Senior Building Surveyor (MRICS)',
                      'Residential Defect Specialist (AssocRICS)',
                      'Fellow Surveyor (FRICS)',
                      'Historic Buildings Consultant (MRICS)',
                    ].includes(editFormData.credentials) && editFormData.credentials && (
                        <option value={editFormData.credentials}>{editFormData.credentials}</option>
                      )}
                    <option value="Guided Trainee Surveyor (RICS Candidate)">Guided Trainee Surveyor (RICS Candidate)</option>
                    <option value="Experienced Surveyor (BSC Hons Civil Engineering, MRPSA, DAE, Retrofit Assessor, SMSTS)">
                      Experienced Surveyor (BSC Hons Civil Engineering, MRPSA, DAE, Retrofit Assessor, SMSTS)
                    </option>
                    <option value="Experienced Surveyor (MCIOB, MRPSA, AssocRICS, LLB Hons, MEWI)">
                      Experienced Surveyor (MCIOB, MRPSA, AssocRICS, LLB Hons, MEWI)
                    </option>
                    <option value="Experienced Surveyor (BTEC Civil Engineering, MSC Building Surveying, MRPSA, ACABE)">
                      Experienced Surveyor (BTEC Civil Engineering, MSC Building Surveying, MRPSA, ACABE)
                    </option>
                    <option value="MRICS Valuation Surveyor">MRICS Valuation Surveyor (Level 2 &amp; Valuations)</option>
                    <option value="Senior Building Surveyor (MRICS)">Senior Building Surveyor (MRICS Level 3 Specialist)</option>
                    <option value="Residential Defect Specialist (AssocRICS)">Residential Defect Specialist (AssocRICS)</option>
                    <option value="Fellow Surveyor (FRICS)">Fellow Surveyor (FRICS - Dispute &amp; Expert Witness)</option>
                    <option value="Historic Buildings Consultant (MRICS)">Historic Buildings Consultant (MRICS Heritage)</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Coverage Postcode Sectors</label>
                    <input
                      type="text"
                      placeholder="e.g. SW, KT, GU, W, NW"
                      value={editFormData.postcodes}
                      onChange={(e) => setEditFormData({ ...editFormData, postcodes: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono uppercase text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">PII Insurance Expiry Date</label>
                    <input
                      type="text"
                      placeholder="DD/MM/YYYY e.g. 31/12/2027"
                      value={editFormData.piiExpiry}
                      onChange={(e) => setEditFormData({ ...editFormData, piiExpiry: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-900"
                    />
                    <span className="text-[10px] text-slate-400 mt-0.5 block">Indemnity insurance end date</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">PII Policy Number</label>
                    <input
                      type="text"
                      placeholder="e.g. PII-2027-001"
                      value={editFormData.piiPolicyNumber}
                      onChange={(e) => setEditFormData({ ...editFormData, piiPolicyNumber: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Max Monthly Workload</label>
                    <input
                      type="number"
                      min="1"
                      max="100"
                      value={editFormData.maxLoad}
                      onChange={(e) => setEditFormData({ ...editFormData, maxLoad: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-900"
                    />
                  </div>
                </div>
              </div>
            )}
          </form>
        )}
      </Modal>

      {/* Client Profile, Call Notes & Complaints Modal */}
      <ClientProfileModal
        isOpen={!!selectedClientEmail}
        onClose={() => setSelectedClientEmail(null)}
        clientEmail={selectedClientEmail}
        initialTab={clientModalTab}
      />
    </div>
  );
};
