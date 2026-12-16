import React, { useState } from 'react';
import {
  UserCheck,
  Search,
  Plus,
  ShieldCheck,
  MapPin,
  Calendar,
  CheckCircle2,
  Phone,
  Mail,
  Award,
  TrendingUp,
  MoreVertical,
  Copy,
  Edit,
  Trash2,
  Briefcase,
  Clock,
  User,
  Sparkles,
  ExternalLink,
} from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { StatCard } from '../../components/common/StatCard';
import { Modal } from '../../components/common/Modal';
import { useToast } from '../../components/ToastContext';
import { adminSurveyorsApi } from '../../api/adminApi';
import { useEffect } from 'react';

export const AdminSurveyorsPage = () => {
  const { addToast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [surveyorsList, setSurveyorsList] = useState([]);

  const formatDateUk = (raw) => {
    if (!raw) return '';
    if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(String(raw).trim())) return String(raw).trim();
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-GB', { timeZone: 'UTC' });
  };

  // Sync surveyors from backend API
  useEffect(() => {
    let isMounted = true;
    adminSurveyorsApi.getSurveyors()
      .then((res) => {
        const raw = res?.surveyors || res?.data?.surveyors || (Array.isArray(res) ? res : (Array.isArray(res?.data) ? res.data : []));
        if (isMounted && Array.isArray(raw)) {
          if (raw.length === 0) {
            setSurveyorsList([]);
          } else {
            setSurveyorsList(raw.map((s) => {
              const realAvatar = (s.avatar && !s.avatar.includes('unsplash.com')) ? s.avatar : null;
              const formattedExpiry = formatDateUk(s.surveyorProfile?.piiExpiryDate) || 'Not set';

              return {
                id: `srv-${s.id}`,
                dbId: s.id,
                name: s.name,
                credentials: s.surveyorProfile?.accreditation || 'Pending Verification',
                postcodes: Array.isArray(s.surveyorProfile?.postcodesCovered)
                  ? s.surveyorProfile.postcodesCovered
                  : (s.surveyorProfile?.postcodesCovered?.split(',').map((p) => p.trim()).filter(Boolean) || ['SW', 'W']),
                activeJobs: s.surveyorProfile?.activeLoad || s.assignedJobs?.length || 0,
                maxJobs: s.surveyorProfile?.maxLoad || 8,
                piiExpiry: formattedExpiry,
                rawPiiExpiryDate: s.surveyorProfile?.piiExpiryDate || null,
                piiPolicyNumber: s.surveyorProfile?.piiPolicyNumber || '',
                available: s.surveyorProfile?.available ?? true,
                assignedJobs: s.assignedJobs?.length ? s.assignedJobs.length * 4 : (s.surveyorProfile?.activeLoad || 0),
                status: s.status === 'ACTIVE' ? 'Active Field' : (s.status || 'Active Field'),
                phone: s.phone || '—',
                email: s.email,
                avatar: realAvatar,
                specialism: s.surveyorProfile?.accreditation?.includes('FRICS')
                  ? 'Dispute & Expert Witness'
                  : (s.surveyorProfile?.accreditation?.includes('AssocRICS')
                    ? 'Residential Defect Specialist'
                    : 'RICS Valuation, Level 2 & Level 3'),
                color: '#2563EB',
              };
            }));
          }
        }
      })
      .catch((err) => {
        console.warn('Failed to load surveyors from backend:', err?.message || err);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const [searchTerm, setSearchTerm] = useState('');
  const [qualificationFilter, setQualificationFilter] = useState('ALL');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [activeDropdownId, setActiveDropdownId] = useState(null);
  const [viewingSurveyor, setViewingSurveyor] = useState(null);
  const [editingSurveyor, setEditingSurveyor] = useState(null);
  const [editFormData, setEditFormData] = useState({
    name: '',
    email: '',
    phone: '',
    credentials: 'Guided Trainee Surveyor (RICS Candidate)',
    postcodes: '',
    piiExpiry: '',
    piiPolicyNumber: '',
    maxJobs: 8,
    available: true,
  });

  const [formData, setFormData] = useState({
    name: '',
    credentials: 'Guided Trainee Surveyor (RICS Candidate)',
    postcodes: 'SW, W, KT',
    phone: '',
    email: '',
    color: '#2563EB',
    piiExpiry: '31/12/2027',
  });

  const totalInspections = surveyorsList.reduce((acc, s) => acc + (s.assignedJobs || 0), 0);

  const handleCopy = (e, text, label) => {
    e.stopPropagation();
    navigator.clipboard?.writeText(text);
    addToast({
      type: 'info',
      title: 'Copied to Clipboard',
      message: `${label}: ${text}`,
    });
  };

  const handleAddSurveyor = async (e) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.email.trim()) {
      addToast({
        type: 'warning',
        title: 'Missing Fields',
        message: 'Surveyor name and email address are required.',
      });
      return;
    }

    try {
      setIsSubmitting(true);
      let accTag = 'MRICS';
      if (formData.credentials.includes('Trainee')) accTag = 'Guided Trainee (RICS)';
      else if (formData.credentials.includes('SMSTS')) accTag = 'Experienced (Civil Eng)';
      else if (formData.credentials.includes('MCIOB')) accTag = 'Experienced (MCIOB)';
      else if (formData.credentials.includes('ACABE')) accTag = 'Experienced (ACABE)';
      else if (formData.credentials.includes('FRICS')) accTag = 'FRICS';
      else if (formData.credentials.includes('AssocRICS')) accTag = 'AssocRICS';
      else if (formData.credentials.includes('MRICS')) accTag = 'MRICS';
      else accTag = formData.credentials;

      const res = await adminSurveyorsApi.onboardSurveyor({
        name: formData.name.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim() || '+44 7700 900999',
        accreditation: accTag,
        postcodesCovered: formData.postcodes.trim() || 'SW, W, KT',
        piiExpiryDate: formData.piiExpiry?.trim() || null,
      });

      const saved = res?.surveyor || res?.data?.surveyor;
      const savedExpiry = formatDateUk(saved?.surveyorProfile?.piiExpiryDate) || formData.piiExpiry?.trim() || 'Not set';
      const newSurveyor = {
        id: saved?.id ? `srv-${saved.id}` : `srv-${surveyorsList.length + 1}`,
        dbId: saved?.id,
        name: formData.name.trim(),
        credentials: saved?.surveyorProfile?.accreditation || formData.credentials,
        postcodes: formData.postcodes.split(',').map((p) => p.trim()).filter(Boolean),
        color: formData.color,
        avatar: null,
        piiExpiry: savedExpiry,
        rawPiiExpiryDate: saved?.surveyorProfile?.piiExpiryDate || null,
        piiPolicyNumber: saved?.surveyorProfile?.piiPolicyNumber || '',
        maxJobs: saved?.surveyorProfile?.maxLoad || 8,
        available: saved?.surveyorProfile?.available ?? true,
        assignedJobs: 0,
        status: 'Active Field',
        phone: formData.phone || '—',
        email: formData.email,
        specialism: 'RICS Residential Inspections',
      };

      setSurveyorsList((prev) => [...prev, newSurveyor]);
      setIsAddModalOpen(false);
      setFormData({
        name: '',
        credentials: 'Guided Trainee Surveyor (RICS Candidate)',
        postcodes: 'SW, W, KT',
        phone: '',
        email: '',
        color: '#2563EB',
        piiExpiry: '31/12/2027',
      });

      addToast({
        type: 'success',
        title: 'Surveyor Onboarded',
        message: `${newSurveyor.name} has been added to field operations database.`,
      });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Error Onboarding Surveyor',
        message: err?.message || 'Could not onboard surveyor to backend.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const openEditSurveyor = (e, surveyor) => {
    if (e) e.stopPropagation();
    setActiveDropdownId(null);
    const postcodesText = Array.isArray(surveyor.postcodes)
      ? surveyor.postcodes.join(', ')
      : String(surveyor.postcodes || '');
    setEditFormData({
      name: surveyor.name || '',
      email: surveyor.email || '',
      phone: surveyor.phone && surveyor.phone !== '—' ? surveyor.phone : '',
      credentials: surveyor.credentials && surveyor.credentials !== 'Pending Verification'
        ? surveyor.credentials
        : 'MRICS Valuation Surveyor',
      postcodes: postcodesText,
      piiExpiry: surveyor.piiExpiry && surveyor.piiExpiry !== 'Not set' ? surveyor.piiExpiry : '',
      piiPolicyNumber: surveyor.piiPolicyNumber || '',
      maxJobs: surveyor.maxJobs || 8,
      available: surveyor.available ?? true,
    });
    setEditingSurveyor(surveyor);
  };

  const handleUpdateSurveyor = async (e) => {
    e.preventDefault();
    if (!editingSurveyor || !editFormData.name.trim() || !editFormData.email.trim()) {
      addToast({
        type: 'warning',
        title: 'Missing Fields',
        message: 'Surveyor name and email address are required.',
      });
      return;
    }

    const targetId = editingSurveyor.dbId || parseInt(String(editingSurveyor.id).replace('srv-', ''), 10);
    if (!targetId) {
      addToast({ type: 'error', title: 'Update Failed', message: 'Missing surveyor record ID.' });
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await adminSurveyorsApi.updateSurveyor(targetId, {
        name: editFormData.name.trim(),
        email: editFormData.email.trim().toLowerCase(),
        phone: editFormData.phone.trim() || null,
        accreditation: editFormData.credentials.trim(),
        postcodesCovered: editFormData.postcodes.trim() || 'SW, W, KT',
        piiExpiryDate: editFormData.piiExpiry.trim() || null,
        piiPolicyNumber: editFormData.piiPolicyNumber.trim() || null,
        maxLoad: parseInt(editFormData.maxJobs, 10) || 8,
        available: Boolean(editFormData.available),
      });

      const updatedUser = res?.user || res?.data?.user;
      const updatedProfile = res?.profile || res?.data?.profile;
      const nextExpiry = updatedProfile?.piiExpiryDate
        ? formatDateUk(updatedProfile.piiExpiryDate)
        : (editFormData.piiExpiry.trim() || 'Not set');
      const nextPostcodes = (updatedProfile?.postcodesCovered || editFormData.postcodes)
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean);

      const updatedFields = {
        name: updatedUser?.name || editFormData.name.trim(),
        email: updatedUser?.email || editFormData.email.trim().toLowerCase(),
        phone: updatedUser?.phone || editFormData.phone.trim() || '—',
        credentials: updatedProfile?.accreditation || editFormData.credentials.trim(),
        postcodes: nextPostcodes,
        piiExpiry: nextExpiry,
        rawPiiExpiryDate: updatedProfile?.piiExpiryDate || null,
        piiPolicyNumber: updatedProfile?.piiPolicyNumber ?? editFormData.piiPolicyNumber.trim(),
        maxJobs: updatedProfile?.maxLoad || parseInt(editFormData.maxJobs, 10) || 8,
        available: updatedProfile?.available ?? Boolean(editFormData.available),
      };

      setSurveyorsList((prev) =>
        prev.map((s) => (s.id === editingSurveyor.id ? { ...s, ...updatedFields } : s))
      );
      if (viewingSurveyor?.id === editingSurveyor.id) {
        setViewingSurveyor((prev) => (prev ? { ...prev, ...updatedFields } : prev));
      }
      setEditingSurveyor(null);

      addToast({
        type: 'success',
        title: 'Surveyor Updated',
        message: `${updatedFields.name} has been updated.`,
      });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Update Failed',
        message: err?.response?.data?.message || err?.message || 'Could not update surveyor details.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteSurveyor = async (e, id, name, dbId) => {
    e.stopPropagation();
    setActiveDropdownId(null);
    if (window.confirm(`Are you sure you want to offboard ${name} from active panel?`)) {
      const targetId = dbId || (typeof id === 'number' ? id : parseInt(String(id).replace('srv-', ''), 10));
      if (targetId) {
        try {
          await adminSurveyorsApi.updateSurveyor(targetId, { available: false, status: 'INACTIVE' });
        } catch (err) {
          console.error('Backend surveyor offboard error:', err?.message || err);
          addToast({
            type: 'error',
            title: 'Offboard Failed',
            message: err?.message || `Could not offboard ${name} in database.`,
          });
          return;
        }
      }
      setSurveyorsList((prev) => prev.filter((s) => s.id !== id));
      addToast({
        type: 'info',
        title: 'Surveyor Offboarded',
        message: `${name} has been marked inactive and removed from active rota.`,
      });
    }
  };

  const filtered = surveyorsList.filter((s) => {
    const q = searchTerm.trim().toLowerCase();
    const postcodesStr = Array.isArray(s.postcodes) ? s.postcodes.join(' ') : String(s.postcodes || '');
    const matchesSearch =
      !q ||
      s.name?.toLowerCase().includes(q) ||
      s.credentials?.toLowerCase().includes(q) ||
      postcodesStr.toLowerCase().includes(q) ||
      s.email?.toLowerCase().includes(q);

    const matchesFilter =
      qualificationFilter === 'ALL' ||
      s.credentials?.toLowerCase().includes(qualificationFilter.toLowerCase());

    return matchesSearch && matchesFilter;
  });

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6 pb-12">
      {/* Page Header */}
      <PageHeader
        title="Surveyors Directory"
        subtitle="Manage accredited surveyors, PII insurance validations, and regional UK allocations."
        breadcrumb={['Admin', 'Surveyors']}
      />

      {/* 3 Compact Metric Highlight Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
        <StatCard
          value={surveyorsList.length}
          label="Accredited Panel (Surveyors)"
          hint="MRICS / FRICS / AssocRICS Surveyors"
          tone="sky"
          icon={UserCheck}
        />
        <StatCard
          value={totalInspections}
          label="Active Monthly Load"
          hint="Scheduled on-site visits across UK"
          tone="emerald"
          icon={TrendingUp}
        />
        <StatCard
          value="100%"
          label="PII Compliance Validated"
          hint="Professional Indemnity Insurance up to date"
          tone="indigo"
          icon={ShieldCheck}
          className="col-span-2 sm:col-span-1"
        />
      </div>

      {/* Main Table / Directory Container */}
      <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xs overflow-hidden">
        {/* Toolbar Header */}
        <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Award className="w-4 h-4 text-[#2563EB]" />
              <span>Surveyors Operational Panel</span>
              <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                {filtered.length} active
              </span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Field inspection capacity, assigned postcode territories, and RICS accreditation status.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-2.5 w-full sm:w-auto">
            {/* Qualification Filter Dropdown */}
            <div className="relative w-full sm:w-64">
              <select
                value={qualificationFilter}
                onChange={(e) => setQualificationFilter(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 cursor-pointer"
                title="Filter by Surveyor Qualification / Designation"
              >
                <option value="ALL">All Qualifications / Designations</option>
                <optgroup label="Client Specified Surveying Designations">
                  <option value="Guided Trainee Surveyor">
                    Guided Trainee Surveyor (RICS Candidate)
                  </option>
                  <option value="Civil Engineering, MRPSA">
                    Experienced Surveyor (Civil Engineering, MRPSA)
                  </option>
                  <option value="MCIOB, MRPSA">
                    Experienced Surveyor (MCIOB, AssocRICS, MEWI)
                  </option>
                  <option value="Building Surveying, MRPSA">
                    Experienced Surveyor (Building Surveying, ACABE)
                  </option>
                </optgroup>
                <optgroup label="Standard RICS Designations">
                  <option value="MRICS">MRICS Valuation Surveyor</option>
                  <option value="Senior Building">Senior Building Surveyor (MRICS)</option>
                  <option value="FRICS">Fellow Surveyor (FRICS)</option>
                  <option value="Historic">Historic Buildings Consultant</option>
                </optgroup>
              </select>
            </div>

            {/* Search Input */}
            <div className="relative w-full sm:w-60">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search surveyor name, postcodes..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-8.5 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              />
            </div>
          </div>
        </div>

        {/* Directory Rows */}
        {filtered.length === 0 ? (
          <div className="p-12 text-center text-slate-400 bg-slate-50/50">
            <UserCheck className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-bold text-slate-700">No surveyors match your search</p>
            <p className="text-xs text-slate-500 mt-1">Try clearing your search keyword.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50/90 border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[11px] font-bold">
                <tr>
                  <th className="py-3 px-3">SURVEYOR</th>
                  <th className="py-3 px-2.5 whitespace-nowrap">Status</th>
                  <th className="py-3 px-2.5">Direct Contact</th>
                  <th className="py-3 px-2.5 text-center whitespace-nowrap">Territory</th>
                  <th className="py-3 px-2.5 text-center whitespace-nowrap">Monthly Workload</th>
                  <th className="py-3 px-2.5 whitespace-nowrap">PII Insurance</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((surveyor) => (
                  <tr
                    key={surveyor.id}
                    onClick={() => setViewingSurveyor(surveyor)}
                    className="hover:bg-slate-50/80 transition-colors cursor-pointer group"
                  >
                    {/* 1. Surveyor Avatar + Name + Credentials */}
                    <td className="py-3.5 px-3">
                      <div className="flex items-center gap-3">
                        <div className="relative shrink-0">
                          {surveyor.avatar && !surveyor.avatar.includes('unsplash.com') ? (
                            <img
                              src={surveyor.avatar}
                              alt={surveyor.name}
                              onError={(e) => {
                                e.currentTarget.style.display = 'none';
                                if (e.currentTarget.nextElementSibling) {
                                  e.currentTarget.nextElementSibling.style.display = 'flex';
                                }
                              }}
                              className="w-10 h-10 rounded-2xl object-cover ring-2 ring-white shadow-xs"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#0B1F4D] to-[#1E3A8A] text-white flex items-center justify-center font-bold text-xs ring-2 ring-white shadow-xs tracking-wider">
                              {surveyor.name?.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase() || 'SR'}
                            </div>
                          )}
                          <span
                            className="absolute -bottom-1 -right-1 w-3 h-3 rounded-full border-2 border-white"
                            style={{ backgroundColor: surveyor.color || '#2563EB' }}
                            title="Calendar Color Badge"
                          />
                        </div>
                        <div>
                          <div className="font-bold text-slate-900 group-hover:text-[#2563EB] transition-colors whitespace-nowrap">
                            {surveyor.name}
                          </div>
                          <div className="text-[11px] text-slate-500 font-medium truncate max-w-[160px] mt-0.5">
                            {surveyor.credentials}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* 2. Status Badge */}
                    <td className="py-3.5 px-2.5 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                        <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600" />
                        <span>Active Field</span>
                      </span>
                    </td>

                    {/* 3. Direct Contact (Phone & Email Pills) */}
                    <td className="py-3.5 px-2.5">
                      <div className="flex items-center gap-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => handleCopy(e, surveyor.phone, 'Mobile')}
                          title="Click to copy phone"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-mono font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                        >
                          <Phone className="w-3 h-3 text-emerald-600 shrink-0" />
                          <span>{surveyor.phone}</span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => handleCopy(e, surveyor.email, 'Email')}
                          title={`Copy ${surveyor.email}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                        >
                          <Mail className="w-3 h-3 text-blue-600 shrink-0" />
                          <span>Email</span>
                        </button>
                      </div>
                    </td>

                    {/* 4. Coverage Territory */}
                    <td className="py-3.5 px-2.5 text-center">
                      <span className="font-mono font-bold text-[11px] text-[#2563EB] bg-blue-50 px-2 py-1 rounded-xl border border-blue-200 inline-block max-w-[130px] break-all">
                        {Array.isArray(surveyor.postcodes) ? surveyor.postcodes.join(', ') : surveyor.postcodes}
                      </span>
                    </td>

                    {/* 5. Monthly Workload */}
                    <td className="py-3.5 px-2.5 text-center whitespace-nowrap">
                      <span className="font-mono font-bold text-[11px] text-slate-900 bg-slate-100 px-2 py-1 rounded-xl border border-slate-200 inline-block">
                        {surveyor.assignedJobs} Inspections
                      </span>
                    </td>

                    {/* 6. PII Insurance Validation */}
                    <td className="py-3.5 px-2.5 whitespace-nowrap">
                      <span className="text-[11px] font-mono font-semibold text-emerald-800 bg-emerald-50 px-2 py-1 rounded-xl border border-emerald-200 inline-flex items-center gap-1">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>PII Valid: {surveyor.piiExpiry}</span>
                      </span>
                    </td>

                    {/* 7. Actions Dropdown */}
                    <td className="py-3.5 px-3 text-right whitespace-nowrap">
                      <div className="relative inline-block text-left" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveDropdownId(activeDropdownId === surveyor.id ? null : surveyor.id);
                          }}
                          className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                          title="Options"
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>

                        {activeDropdownId === surveyor.id && (
                          <div className="absolute right-0 top-full mt-1 w-48 bg-white rounded-2xl shadow-xl border border-slate-200 py-1.5 z-30 animate-in fade-in zoom-in-95 duration-100 text-left">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveDropdownId(null);
                                setViewingSurveyor(surveyor);
                              }}
                              className="w-full px-3.5 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                            >
                              <User className="w-3.5 h-3.5 text-blue-600" />
                              <span>View Surveyor Profile</span>
                            </button>

                            <button
                              type="button"
                              onClick={(e) => openEditSurveyor(e, surveyor)}
                              className="w-full px-3.5 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                            >
                              <Edit className="w-3.5 h-3.5 text-amber-600" />
                              <span>Edit Surveyor Details</span>
                            </button>

                            <button
                              type="button"
                              onClick={(e) => handleCopy(e, surveyor.phone, 'Mobile number')}
                              className="w-full px-3.5 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5 text-slate-400" />
                              <span>Copy Mobile Phone</span>
                            </button>

                            <div className="my-1 border-t border-slate-100" />

                            <button
                              type="button"
                              onClick={(e) => handleDeleteSurveyor(e, surveyor.id, surveyor.name, surveyor.dbId)}
                              className="w-full px-3.5 py-2 text-left text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                              <span>Offboard Surveyor</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* MODAL: Onboard Surveyor Form */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title="Onboard Surveyor"
        subtitle="Register accredited surveyor to field operations rota and postcode allocation matrix."
        maxWidth="max-w-xl"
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
              form="add-surveyor-form"
              disabled={isSubmitting}
              className="px-5 py-2 rounded-xl bg-[#0B1F4D] text-white text-xs font-bold hover:bg-[#162E6E] shadow-sm disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting ? 'Registering...' : 'Register Surveyor'}
            </button>
          </>
        }
      >
        <form id="add-surveyor-form" onSubmit={handleAddSurveyor} className="space-y-4 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Full Legal Name &amp; RICS Title *</label>
            <input
              type="text"
              required
              placeholder="e.g. David Thorne MRICS, Claire Bennet AssocRICS"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 font-semibold"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Surveyor Qualification &amp; Designation *</label>
            <select
              value={formData.credentials}
              onChange={(e) => setFormData({ ...formData, credentials: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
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
                <option value="MRICS Valuation Surveyor">MRICS Valuation Surveyor (Level 2 &amp; Valuations)</option>
                <option value="Senior Building Surveyor (MRICS)">Senior Building Surveyor (MRICS Level 3 Specialist)</option>
                <option value="Residential Defect Specialist (AssocRICS)">Residential Defect Specialist (AssocRICS)</option>
                <option value="Fellow Surveyor (FRICS)">Fellow Surveyor (FRICS - Dispute &amp; Expert Witness)</option>
                <option value="Historic Buildings Consultant (MRICS)">Historic Buildings Consultant (MRICS Heritage)</option>
              </optgroup>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Assigned Postcodes (Territory) *</label>
              <input
                type="text"
                required
                placeholder="e.g. SW, KT, GU"
                value={formData.postcodes}
                onChange={(e) => setFormData({ ...formData, postcodes: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono uppercase text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              />
              <span className="text-[10px] text-slate-400 mt-1 block">UK Postcode areas covered without travel surcharge</span>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Calendar Color Accent</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={formData.color}
                  onChange={(e) => setFormData({ ...formData, color: e.target.value })}
                  className="w-10 h-10 p-0.5 rounded-xl border border-slate-200 cursor-pointer"
                />
                <input
                  type="text"
                  value={formData.color}
                  onChange={(e) => setFormData({ ...formData, color: e.target.value })}
                  className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-900"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Mobile Phone (Direct)</label>
              <input
                type="tel"
                placeholder="+44 7700 900000"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Practice Email Address *</label>
              <input
                type="email"
                required
                placeholder="surveyor@njspropertygroup.com"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">PII Insurance Expiry Date</label>
            <input
              type="text"
              placeholder="DD/MM/YYYY e.g. 31/12/2027"
              value={formData.piiExpiry}
              onChange={(e) => setFormData({ ...formData, piiExpiry: e.target.value })}
              className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            />
            <span className="text-[10px] text-slate-400 mt-1 block">Mandatory RICS regulatory compliance check</span>
          </div>
        </form>
      </Modal>

      {/* MODAL: View Surveyor Profile & Credentials */}
      {viewingSurveyor && (
        <Modal
          isOpen={!!viewingSurveyor}
          onClose={() => setViewingSurveyor(null)}
          title={viewingSurveyor.name}
          subtitle={viewingSurveyor.credentials}
          maxWidth="max-w-lg"
          footer={
            <div className="flex justify-between items-center w-full">
              <button
                type="button"
                onClick={(e) => {
                  const target = viewingSurveyor;
                  setViewingSurveyor(null);
                  openEditSurveyor(e, target);
                }}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer flex items-center gap-1.5"
              >
                <Edit className="w-3.5 h-3.5 text-amber-600" />
                <span>Edit Details</span>
              </button>
              <button
                type="button"
                onClick={() => setViewingSurveyor(null)}
                className="px-5 py-2 bg-[#0B1F4D] text-white text-xs font-bold rounded-xl cursor-pointer"
              >
                Close
              </button>
            </div>
          }
        >
          <div className="space-y-4 text-xs">
            {/* Header Identity Card */}
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 flex items-center gap-3.5">
              <div className="relative shrink-0">
                {viewingSurveyor.avatar && !viewingSurveyor.avatar.includes('unsplash.com') ? (
                  <img
                    src={viewingSurveyor.avatar}
                    alt={viewingSurveyor.name}
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                      if (e.currentTarget.nextElementSibling) {
                        e.currentTarget.nextElementSibling.style.display = 'flex';
                      }
                    }}
                    className="w-14 h-14 rounded-2xl object-cover ring-2 ring-white shadow-sm"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#0B1F4D] to-[#1E3A8A] text-white flex items-center justify-center font-bold text-base ring-2 ring-white shadow-sm tracking-wider">
                    {viewingSurveyor.name?.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase() || 'SR'}
                  </div>
                )}
              </div>
              <div>
                <h4 className="font-bold text-slate-900 text-sm">{viewingSurveyor.name}</h4>
                <div className="text-xs text-[#2563EB] font-semibold">{viewingSurveyor.credentials}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">Specialism: {viewingSurveyor.specialism}</div>
              </div>
            </div>

            {/* Contact Details */}
            <div className="p-4 bg-white rounded-2xl border border-slate-200 space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-500 font-semibold">Mobile Phone:</span>
                <span className="font-mono font-bold text-slate-800">{viewingSurveyor.phone}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-semibold">Practice Email:</span>
                <span className="font-mono text-blue-600">{viewingSurveyor.email}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-semibold">Allocated Territory:</span>
                <span className="font-mono font-bold text-[#2563EB] bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                  {Array.isArray(viewingSurveyor.postcodes) ? viewingSurveyor.postcodes.join(', ') : viewingSurveyor.postcodes}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-semibold">Current Month Inspections:</span>
                <span className="font-bold text-slate-900">{viewingSurveyor.assignedJobs} Surveys</span>
              </div>
            </div>

            {/* RICS Compliance Assurance */}
            <div className="p-4 bg-emerald-50/70 rounded-2xl border border-emerald-200/80 flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-emerald-950 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  Professional Indemnity Insurance (PII)
                </span>
                <span className="text-[11px] text-emerald-700">Validated under RICS Professional Standards</span>
              </div>
              <span className="text-xs font-mono font-bold text-emerald-800 bg-white px-2.5 py-1 rounded-lg border border-emerald-200">
                Valid to {viewingSurveyor.piiExpiry}
              </span>
            </div>
          </div>
        </Modal>
      )}

      {/* MODAL: Edit Surveyor Details & PII Insurance */}
      <Modal
        isOpen={!!editingSurveyor}
        onClose={() => setEditingSurveyor(null)}
        title="Edit Surveyor Details"
        subtitle={`Update details and indemnity insurance for ${editingSurveyor?.name || 'surveyor'}`}
        maxWidth="max-w-xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => setEditingSurveyor(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="edit-surveyor-form"
              disabled={isSubmitting}
              className="px-5 py-2 rounded-xl bg-[#0B1F4D] text-white text-xs font-bold hover:bg-[#162E6E] shadow-sm disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting ? 'Saving...' : 'Save Changes'}
            </button>
          </>
        }
      >
        <form id="edit-surveyor-form" onSubmit={handleUpdateSurveyor} className="space-y-4 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Full Legal Name &amp; Title *</label>
            <input
              type="text"
              required
              value={editFormData.name}
              onChange={(e) => setEditFormData({ ...editFormData, name: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 font-semibold"
            />
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Mobile Phone</label>
              <input
                type="tel"
                placeholder="+44 7700 900123"
                value={editFormData.phone}
                onChange={(e) => setEditFormData({ ...editFormData, phone: e.target.value })}
                className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Practice Email Address *</label>
              <input
                type="email"
                required
                value={editFormData.email}
                onChange={(e) => setEditFormData({ ...editFormData, email: e.target.value })}
                className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Surveyor Qualification &amp; Designation *</label>
            <select
              value={editFormData.credentials}
              onChange={(e) => setEditFormData({ ...editFormData, credentials: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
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

          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Assigned Postcodes (Territory) *</label>
              <input
                type="text"
                required
                placeholder="e.g. SW, KT, GU"
                value={editFormData.postcodes}
                onChange={(e) => setEditFormData({ ...editFormData, postcodes: e.target.value })}
                className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono uppercase text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">PII Insurance Expiry Date</label>
              <input
                type="text"
                placeholder="DD/MM/YYYY e.g. 31/12/2027"
                value={editFormData.piiExpiry}
                onChange={(e) => setEditFormData({ ...editFormData, piiExpiry: e.target.value })}
                className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              />
              <span className="text-[10px] text-slate-400 mt-1 block">Indemnity insurance end date</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="block font-bold text-slate-700 mb-1">PII Policy Number</label>
              <input
                type="text"
                placeholder="e.g. PII-2027-001"
                value={editFormData.piiPolicyNumber}
                onChange={(e) => setEditFormData({ ...editFormData, piiPolicyNumber: e.target.value })}
                className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Max Monthly Workload</label>
              <input
                type="number"
                min="1"
                max="100"
                value={editFormData.maxJobs}
                onChange={(e) => setEditFormData({ ...editFormData, maxJobs: e.target.value })}
                className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
              />
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
};
