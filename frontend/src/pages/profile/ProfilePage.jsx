import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, Mail, Phone, Building2, Shield, Calendar, Save, Check, Camera, Trash2, UploadCloud } from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { useToast } from '../../components/ToastContext';
import { PageHeader } from '../../components/PageHeader';
import { authApi } from '../../api/authApi';

export const ProfilePage = () => {
  const { user, setUser, updateProfile } = useAuth();
  const navigate = useNavigate();
  const { addToast } = useToast();
  const fileInputRef = useRef(null);

  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [company, setCompany] = useState(user?.company || '');
  const [department, setDepartment] = useState(user?.department || '');
  const [avatar, setAvatar] = useState(user?.avatar || null);

  const initials = (name || user?.name || 'U')
    .split(' ')
    .filter(Boolean)
    .map((n) => n[0])
    .join('')
    .substring(0, 2)
    .toUpperCase();

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      addToast({
        type: 'error',
        title: 'Invalid File',
        message: 'Please select an image file (PNG, JPG, WEBP).',
      });
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      addToast({
        type: 'error',
        title: 'File Too Large',
        message: 'Profile picture must be under 5MB.',
      });
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result;
      setAvatar(dataUrl);
      updateProfile({ avatar: dataUrl });
      addToast({
        type: 'success',
        title: 'Profile Picture Updated',
        message: 'Your new avatar has been applied successfully.',
      });
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveAvatar = () => {
    setAvatar(null);
    updateProfile({ avatar: null });
    if (fileInputRef.current) fileInputRef.current.value = '';
    addToast({
      type: 'info',
      title: 'Profile Picture Removed',
      message: 'Avatar reset to default initials.',
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    updateProfile({
      name,
      phone,
      company,
      department,
      avatar,
    });
  };

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6">
      <PageHeader
        title="My Profile"
        subtitle="Manage your personal details, UK contact preferences, and role credentials."
        breadcrumb={['Account', 'My Profile']}
        showDate={false}
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Left card: User summary */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200/90 shadow-sm flex flex-col items-center text-center">
          {/* Avatar with Camera Trigger */}
          <div className="relative mb-3 group">
            <div
              onClick={() => fileInputRef.current?.click()}
              className="w-24 h-24 rounded-full overflow-hidden ring-4 ring-[#2563EB]/20 shadow-md cursor-pointer relative bg-slate-100 flex items-center justify-center transition-transform hover:scale-105"
              title="Click to change profile picture"
            >
              {avatar ? (
                <img
                  src={avatar}
                  alt={user?.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-[#0B1F4D] to-[#2563EB] text-white flex items-center justify-center text-2xl font-black tracking-wider">
                  {initials}
                </div>
              )}

              {/* Hover overlay */}
              <div className="absolute inset-0 bg-black/40 text-white flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity rounded-full backdrop-blur-[2px]">
                <Camera className="w-6 h-6 mb-0.5 text-white" />
                <span className="text-[10px] font-bold">Change</span>
              </div>
            </div>

            {/* Active status indicator */}
            <span className="absolute bottom-1 right-1 w-4 h-4 rounded-full bg-emerald-500 ring-2 ring-white" />

            {/* Hidden File Input */}
            <input
              type="file"
              ref={fileInputRef}
              accept="image/png, image/jpeg, image/webp, image/gif"
              className="hidden"
              onChange={handleFileChange}
            />
          </div>

          {/* DP Action Buttons */}
          <div className="flex items-center gap-2 mb-4">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-1.5 rounded-xl bg-blue-50 text-[#2563EB] hover:bg-blue-100 border border-blue-200 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>{avatar ? 'Change DP' : 'Upload DP'}</span>
            </button>

            {avatar && (
              <button
                type="button"
                onClick={handleRemoveAvatar}
                className="px-3 py-1.5 rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100 border border-rose-200 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                title="Delete profile picture"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Remove</span>
              </button>
            )}
          </div>

          <h2 className="text-lg font-bold text-[#0B1F4D]">{user?.name}</h2>
          <p className="text-xs text-slate-500 mt-0.5">{user?.email}</p>

          <div className="mt-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#0B1F4D] text-white shadow-xs">
              <Shield className="w-3.5 h-3.5 text-[#C9D3E3]" />
              {user?.roleLabel}
            </span>
          </div>

          <div className="w-full mt-6 pt-5 border-t border-slate-100 text-left space-y-2 text-xs text-slate-600">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Account ID:</span>
              <span className="font-mono font-medium text-slate-800">{user?.id}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Member Since:</span>
              <span className="font-medium text-slate-800">{user?.dateJoined || '27/10/2026'}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Standard Currency:</span>
              <span className="font-bold text-slate-800">GBP (£)</span>
            </div>
          </div>
        </div>

        {/* Right card: Profile details edit form */}
        <div className="md:col-span-2 bg-white p-6 rounded-2xl border border-slate-200/90 shadow-sm">
          <h3 className="text-base font-bold text-[#0B1F4D] mb-4 pb-2 border-b border-slate-100">
            Personal Information
          </h3>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Name
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <User className="w-4 h-4 text-slate-400" />
                  </div>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 focus:border-[#2563EB] focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Email Address (Locked)
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Mail className="w-4 h-4 text-slate-400" />
                  </div>
                  <input
                    type="email"
                    value={user?.email || ''}
                    disabled
                    className="w-full pl-9 pr-3 py-2 bg-slate-100 border border-slate-200 rounded-xl text-sm text-slate-500 cursor-not-allowed"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  UK Contact Phone
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Phone className="w-4 h-4 text-slate-400" />
                  </div>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 focus:border-[#2563EB] focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Organisation / Company
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Building2 className="w-4 h-4 text-slate-400" />
                  </div>
                  <input
                    type="text"
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 focus:border-[#2563EB] focus:bg-white"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Department / Practice Area
              </label>
              <input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40 focus:border-[#2563EB] focus:bg-white"
              />
            </div>

            <div className="pt-3 flex justify-end">
              <button
                type="submit"
                className="py-2.5 px-5 rounded-xl bg-[#0B1F4D] hover:bg-[#162E6E] text-white text-xs sm:text-sm font-semibold shadow-md shadow-[#0B1F4D]/20 transition-all flex items-center gap-2"
              >
                <Save className="w-4 h-4" />
                Save Changes
              </button>
            </div>
          </form>

          {(user?.role === 'super_admin' || user?.role === 'admin') && user?.admin2faPolicy !== 'OFF' && (
            <div className="mt-6 pt-5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4 className="text-xs font-extrabold text-[#0B1F4D]">Two-Factor Authentication (2FA)</h4>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Status: <strong>{user?.twoFactorEnabled ? 'Enabled' : 'Not enabled'}</strong> (Policy: {user?.admin2faPolicy || 'REQUIRED'})
                </p>
              </div>
              <div className="flex items-center gap-2">
                {!user?.twoFactorEnabled ? (
                  <button
                    type="button"
                    onClick={() => navigate('/admin/2fa-setup')}
                    className="px-3.5 py-2 rounded-xl bg-[#0B1F4D] text-white text-xs font-bold hover:bg-[#162E6E] cursor-pointer"
                  >
                    Enable 2FA
                  </button>
                ) : user?.admin2faPolicy === 'OPTIONAL' ? (
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await authApi.disable2fa();
                        setUser((prev) => (prev ? { ...prev, twoFactorEnabled: false, twoFactorVerified: false } : prev));
                        addToast({ type: 'success', title: '2FA Disabled', message: 'Two-factor authentication disabled for your account.' });
                      } catch (err) {
                        addToast({ type: 'error', title: 'Error', message: err?.message || 'Failed to disable 2FA.' });
                      }
                    }}
                    className="px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-xs font-bold hover:bg-rose-100 cursor-pointer"
                  >
                    Disable 2FA
                  </button>
                ) : null}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
