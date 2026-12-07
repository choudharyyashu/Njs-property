import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Info, ShieldAlert } from 'lucide-react';
import { Container } from '../../components/common/Container';
import { siteConfig } from '../../config/siteConfig';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

export function ComplaintsProcedurePage() {
  useDocumentTitle(
    'Complaints Handling Procedure (Draft)',
    'Draft Complaints Handling Procedure (CHP) for NJS Property Group — two-stage complaint resolution process pending final client sign-off.'
  );

  return (
    <div style={{ padding: 'var(--space-12) 0 var(--space-16) 0', backgroundColor: '#F8FAFC', minHeight: '80vh' }}>
      <Container>
        <div style={{ marginBottom: 'var(--space-6)' }}>
          <Link
            to="/"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              fontSize: '0.82rem',
              fontWeight: 600,
              color: '#0B1F4D',
              textDecoration: 'none',
            }}
          >
            <ArrowLeft size={15} /> Back to Home
          </Link>
        </div>

        <div
          style={{
            backgroundColor: '#FFFFFF',
            border: '1px solid #E2E8F0',
            borderRadius: '20px',
            padding: '2rem',
            maxWidth: '900px',
            margin: '0 auto',
            boxShadow: '0 4px 20px rgba(15, 23, 42, 0.04)',
          }}
        >
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.45rem 0.85rem',
              borderRadius: '999px',
              backgroundColor: '#FEF3C7',
              border: '1px solid #F59E0B',
              color: '#92400E',
              fontSize: '0.75rem',
              fontWeight: 700,
              marginBottom: '1rem',
            }}
          >
            <Info size={14} />
            <span>Draft Template — Pending Client Review &amp; Approval</span>
          </div>

          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0F172A', marginBottom: '0.75rem' }}>
            Complaints Handling Procedure (CHP)
          </h1>

          <p style={{ fontSize: '0.92rem', color: '#475569', lineHeight: 1.65, marginBottom: '1.5rem' }}>
            {siteConfig.legalName} (Company No. {siteConfig.companyNumber}) aims to deliver clear, professional surveying services.
            If something goes wrong, please tell us so we can put it right.
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginBottom: '1.5rem' }}>
            <div style={{ padding: '1.15rem', backgroundColor: '#F8FAFC', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
              <h2 style={{ fontSize: '1rem', fontWeight: 700, color: '#0F172A', marginBottom: '0.45rem' }}>
                Stage 1 — Internal Review
              </h2>
              <p style={{ fontSize: '0.85rem', color: '#475569', lineHeight: 1.6, margin: 0 }}>
                Please submit your complaint in writing to our Complaints Handler at{' '}
                <strong>{siteConfig.contact.email}</strong> or by post to {siteConfig.contact.address.full}, including your job reference and details of your concern.
                We will acknowledge receipt promptly and provide a full written response following investigation.
              </p>
            </div>
          </div>

          <div style={{ padding: '1rem', backgroundColor: '#EFF6FF', borderRadius: '12px', border: '1px solid #BFDBFE', display: 'flex', alignItems: 'center', gap: '0.6rem', fontSize: '0.82rem', color: '#1E293B' }}>
            <ShieldAlert size={16} style={{ color: '#0B1F4D', flexShrink: 0 }} />
            <span>
              Contact: {siteConfig.contact.email} &bull; {siteConfig.contact.telephoneDisplay} &bull; {siteConfig.contact.address.full}
            </span>
          </div>
        </div>
      </Container>
    </div>
  );
}
export default ComplaintsProcedurePage;
