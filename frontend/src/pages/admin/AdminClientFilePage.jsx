import React from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ClientProfileModal } from '../../components/crm/ClientProfileModal';

export const AdminClientFilePage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const email = searchParams.get('email') || '';
  const leadIdParam = searchParams.get('leadId');
  const jobIdParam = searchParams.get('jobId');
  const contactIdParam = searchParams.get('contactId');
  const initialTab = searchParams.get('tab') || 'overview';
  const prefillLead = location.state?.prefillLead || null;

  const leadObj = React.useMemo(() => {
    const base = prefillLead && typeof prefillLead === 'object' ? { ...prefillLead } : {};
    if (leadIdParam && !Number.isNaN(Number(leadIdParam))) {
      return {
        ...base,
        id: Number(leadIdParam),
        dbId: Number(leadIdParam),
        customerEmail: email || base.customerEmail || '',
      };
    }
    if (email) {
      return { ...base, customerEmail: email };
    }
    return Object.keys(base).length > 0 ? base : null;
  }, [leadIdParam, email, prefillLead]);

  const jobId = jobIdParam && !Number.isNaN(Number(jobIdParam)) ? Number(jobIdParam) : null;
  const contactId = contactIdParam && !Number.isNaN(Number(contactIdParam)) ? Number(contactIdParam) : null;

  return (
    <ClientProfileModal
      asPage
      isOpen
      onClose={() => navigate(-1)}
      clientEmail={email}
      lead={leadObj}
      jobId={jobId}
      contactId={contactId}
      initialTab={initialTab}
    />
  );
};
