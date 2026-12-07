import React from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ClientProfileModal } from '../../components/crm/ClientProfileModal';

export const AdminClientFilePage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const email = searchParams.get('email') || '';
  const leadIdParam = searchParams.get('leadId');
  const jobIdParam = searchParams.get('jobId');
  const initialTab = searchParams.get('tab') || 'overview';

  const leadObj = React.useMemo(() => {
    if (leadIdParam && !Number.isNaN(Number(leadIdParam))) {
      return { id: Number(leadIdParam), dbId: Number(leadIdParam), customerEmail: email };
    }
    return email ? { customerEmail: email } : null;
  }, [leadIdParam, email]);

  const jobId = jobIdParam && !Number.isNaN(Number(jobIdParam)) ? Number(jobIdParam) : null;

  return (
    <ClientProfileModal
      asPage
      isOpen
      onClose={() => navigate(-1)}
      clientEmail={email}
      lead={leadObj}
      jobId={jobId}
      initialTab={initialTab}
    />
  );
};
