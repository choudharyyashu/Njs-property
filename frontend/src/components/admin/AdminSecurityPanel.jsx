import React, { useState, useEffect, useCallback } from 'react';
import { History, KeyRound, LogOut, ShieldCheck, UserPlus, UserX, RefreshCw } from 'lucide-react';
import { api, setAuthToken } from '../../api/apiClient';
import { useAuth } from '../../auth/AuthContext';
import { useToast } from '../ToastContext';

export const AdminSecurityPanel = () => {
  const { user, refresh2faPolicy } = useAuth();
  const { addToast } = useToast();
  const isOwner = user?.adminLevel === 'OWNER' || !user?.adminLevel;
  const [admins, setAdmins] = useState([]);
  const [logs, setLogs] = useState([]);
  const [actionFilter, setActionFilter] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteLevel, setInviteLevel] = useState('STAFF');
  const [twoFaPolicy, setTwoFaPolicy] = useState(user?.admin2faPolicy || 'REQUIRED');
  const [selectedPolicy, setSelectedPolicy] = useState(user?.admin2faPolicy || 'REQUIRED');
  const [policySource, setPolicySource] = useState('default');
  const [isProdEnv, setIsProdEnv] = useState(false);
  const [ownerPassword, setOwnerPassword] = useState('');
  const [savingPolicy, setSavingPolicy] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [usersRes, logsRes, policyRes] = await Promise.allSettled([
        api.get('/users-and-roles'),
        api.get(`/users-and-roles/activity-logs${actionFilter ? `?action=${encodeURIComponent(actionFilter)}` : ''}`),
        api.get('/users-and-roles/2fa-policy'),
      ]);
      if (usersRes.status === 'fulfilled') {
        const all = usersRes.value?.data?.users || usersRes.value?.users || [];
        setAdmins(all.filter((u) => u.role === 'ADMIN'));
      }
      if (logsRes.status === 'fulfilled') {
        setLogs(logsRes.value?.data?.logs || logsRes.value?.logs || []);
      }
      if (policyRes.status === 'fulfilled') {
        const p = policyRes.value?.data || policyRes.value;
        if (p?.policy) {
          setTwoFaPolicy(p.policy);
          setSelectedPolicy(p.policy);
          setPolicySource(p.policySource || p.source || 'default');
          setIsProdEnv(Boolean(p.isProduction));
        }
      }
    } catch {
      // ignore
    }
  }, [actionFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleInvite = async (e) => {
    e.preventDefault();
    try {
      await api.post('/users-and-roles/admin-team/invite', {
        name: inviteName,
        email: inviteEmail,
        adminLevel: inviteLevel,
      });
      setInviteName('');
      setInviteEmail('');
      addToast({ type: 'success', title: 'Invitation Sent', message: 'Admin invitation sent' });
      await loadData();
    } catch (err) {
      addToast({ type: 'error', title: 'Error', message: err?.message || 'Invite failed (Owner access required)' });
    }
  };

  const handleAction = async (path, msg) => {
    try {
      await api.post(path, {});
      addToast({ type: 'success', title: 'Success', message: msg });
      await loadData();
    } catch (err) {
      addToast({ type: 'error', title: 'Error', message: err?.message || 'Action failed' });
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-[#2563EB]" />
          <div>
            <h3 className="text-base font-extrabold text-[#0B1F4D]">Admin Team & Security Activity Log</h3>
            <p className="text-xs text-slate-500">
              Owner-only team management (OWNER vs STAFF RBAC) and session controls.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={async () => {
            try {
              const res = await api.post('/auth/logout-others', {});
              const nextToken = res?.token || res?.data?.token;
              if (nextToken) {
                setAuthToken(nextToken);
              }
              addToast({ type: 'success', title: 'Sessions Cleared', message: 'Signed out all other sessions' });
            } catch (err) {
              addToast({ type: 'error', title: 'Error', message: err?.message || 'Failed to sign out other sessions' });
            }
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-[#0B1F4D] hover:bg-slate-50 cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" /> Sign Out Other Sessions
        </button>
      </div>

      {/* Admin 2FA Policy (OWNER only to change, password confirmed) */}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!isOwner) return;
          setSavingPolicy(true);
          try {
            const res = await api.put('/users-and-roles/2fa-policy', {
              policy: selectedPolicy,
              password: ownerPassword,
            });
            const data = res?.data || res;
            const nextPol = data?.policy || selectedPolicy;
            setTwoFaPolicy(nextPol);
            setOwnerPassword('');
            refresh2faPolicy(nextPol);
            addToast({
              type: 'success',
              title: '2FA Policy Updated',
              message: `Admin 2FA policy set to ${nextPol}.`,
            });
            await loadData();
          } catch (err) {
            addToast({
              type: 'error',
              title: 'Policy Update Failed',
              message: err?.message || 'Failed to update Admin 2FA policy.',
            });
          } finally {
            setSavingPolicy(false);
          }
        }}
        className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-extrabold text-[#0B1F4D]">
              Admin Two-Factor Authentication Policy
            </div>
            <p className="text-[11px] text-slate-500">
              Current effective policy: <strong>{twoFaPolicy}</strong> ({policySource}). Applies to ADMIN accounts only; Customer and Surveyor logins are unchanged.
            </p>
          </div>
          {twoFaPolicy === 'OFF' && isProdEnv && (
            <span className="px-2.5 py-1 rounded-full bg-amber-100 border border-amber-300 text-amber-900 text-[11px] font-bold">
              Admin two-factor authentication is off
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-end">
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">Policy Mode</label>
            <select
              disabled={!isOwner}
              value={selectedPolicy}
              onChange={(e) => setSelectedPolicy(e.target.value)}
              className="w-full px-3 py-2 text-xs border rounded-lg bg-white disabled:opacity-60"
            >
              <option value="OFF">OFF — Password only (no 2FA prompts)</option>
              <option value="OPTIONAL">OPTIONAL — Admin can enable in Profile</option>
              <option value="REQUIRED">REQUIRED — Mandatory for all Admins</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">Confirm Owner Password</label>
            <input
              type="password"
              disabled={!isOwner}
              placeholder="Re-enter your password"
              value={ownerPassword}
              onChange={(e) => setOwnerPassword(e.target.value)}
              className="w-full px-3 py-2 text-xs border rounded-lg bg-white disabled:opacity-60"
              required
            />
          </div>
          <button
            type="submit"
            disabled={!isOwner || savingPolicy || !ownerPassword}
            className="w-full sm:w-auto px-4 py-2 rounded-lg bg-[#0B1F4D] hover:bg-[#162E6E] disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
          >
            {savingPolicy ? 'Saving...' : 'Save 2FA Policy'}
          </button>
        </div>
      </form>

      {/* Invite Admin */}
      <form onSubmit={handleInvite} className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 items-end">
        <input
          type="text"
          placeholder="Full Name"
          value={inviteName}
          onChange={(e) => setInviteName(e.target.value)}
          className="w-full min-w-0 px-3 py-2 text-xs border rounded-lg bg-white"
          required
        />
        <input
          type="email"
          placeholder="Email Address"
          value={inviteEmail}
          onChange={(e) => setInviteEmail(e.target.value)}
          className="w-full min-w-0 px-3 py-2 text-xs border rounded-lg bg-white"
          required
        />
        <select
          value={inviteLevel}
          onChange={(e) => setInviteLevel(e.target.value)}
          className="w-full min-w-0 px-3 py-2 text-xs border rounded-lg bg-white"
        >
          <option value="STAFF">STAFF (Restricted)</option>
          <option value="OWNER">OWNER (Full Access)</option>
        </select>
        <button
          type="submit"
          className="w-full lg:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B1F4D] text-white text-xs font-bold cursor-pointer"
        >
          <UserPlus className="w-3.5 h-3.5" /> Invite Admin
        </button>
      </form>

      {/* Admin Team List */}
      <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
        {admins.length === 0 ? (
          <div className="p-3 text-xs text-slate-500 bg-white">No admin accounts found.</div>
        ) : (
          admins.map((a) => (
          <div key={a.id} className="p-3 flex flex-wrap items-center justify-between gap-2 text-xs bg-white">
            <div>
              <span className="font-bold text-[#0B1F4D]">{a.name}</span>{' '}
              <span className="text-slate-500">({a.email})</span>
              <span className="ml-2 px-2 py-0.5 rounded bg-blue-50 text-[#0B1F4D] font-bold">
                {a.adminLevel || 'OWNER'}
              </span>
              <span className="ml-1 px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                {a.status}
              </span>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handleAction(`/users-and-roles/admin-team/${a.id}/reset-2fa`, '2FA reset for admin')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-semibold hover:bg-slate-50 cursor-pointer"
              >
                <KeyRound className="w-3 h-3" /> Reset 2FA
              </button>
              {a.status === 'ACTIVE' ? (
                <button
                  type="button"
                  onClick={() => handleAction(`/users-and-roles/admin-team/${a.id}/disable`, 'Admin disabled')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-200 text-rose-700 text-xs font-semibold hover:bg-rose-50 cursor-pointer"
                >
                  <UserX className="w-3 h-3" /> Disable
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleAction(`/users-and-roles/admin-team/${a.id}/reactivate`, 'Admin reactivated')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-emerald-200 text-emerald-700 text-xs font-semibold hover:bg-emerald-50 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" /> Reactivate
                </button>
              )}
            </div>
          </div>
          ))
        )}
      </div>

      {/* Activity Log */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <History className="w-4 h-4" /> Admin Activity Log
          </h4>
          <input
            type="text"
            placeholder="Filter by action (e.g. LOGIN)..."
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="px-2.5 py-1 text-xs border rounded-lg"
          />
        </div>
        <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-xl">
          {logs.length === 0 ? (
            <div className="p-3 text-xs text-slate-500">No security activity logged yet.</div>
          ) : (
            logs.slice(0, 50).map((l) => (
              <div key={l.id} className="p-2.5 text-xs flex justify-between gap-3">
                <div>
                  <span className="font-bold text-[#0B1F4D]">{l.action}</span>{' '}
                  <span className="text-slate-600">{l.details}</span>
                </div>
                <span className="text-slate-400 whitespace-nowrap">
                  {new Date(l.createdAt).toLocaleString('en-GB')}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
