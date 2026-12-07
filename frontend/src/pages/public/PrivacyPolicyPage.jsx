import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Lock, FileText, Mail, Phone, MapPin, ArrowLeft } from 'lucide-react';
import { Container } from '../../components/common/Container';
import { siteConfig } from '../../config/siteConfig';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

export function PrivacyPolicyPage() {
  useDocumentTitle(
    'Privacy Notice & Data Protection',
    'UK GDPR privacy notice and data protection policy for NJS Property Group clients, survey enquiries, and portal users.'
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
          className="privacy-notice-card"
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
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
            <div
              style={{
                width: '44px',
                height: '44px',
                borderRadius: '12px',
                backgroundColor: '#EFF6FF',
                color: '#0B1F4D',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <ShieldCheck size={22} />
            </div>
            <div>
              <span style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#2563EB' }}>
                UK GDPR &amp; Data Protection Act 2018
              </span>
              <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0F172A', margin: 0 }}>
                Privacy Notice &amp; Data Protection Policy
              </h1>
            </div>
          </div>

          <p style={{ fontSize: '0.92rem', color: '#475569', lineHeight: 1.65, marginBottom: '1.5rem' }}>
            <strong>Data Controller:</strong> {siteConfig.legalName} (Company No. {siteConfig.companyNumber}, {siteConfig.contact.address.full}) (&ldquo;we&rdquo;, &ldquo;our&rdquo;, or &ldquo;us&rdquo;) is committed to protecting your personal data under the UK General Data Protection Regulation (UK GDPR) and the Data Protection Act 2018. <em>[Marked for client legal review]</em>
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1rem', marginBottom: '1.75rem' }}>
            <div className="privacy-subcard" style={{ padding: '1.1rem', backgroundColor: '#F8FAFC', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
              <h2 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#0F172A', marginBottom: '0.45rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <FileText size={16} /> 1. Data We Collect
              </h2>
              <p style={{ fontSize: '0.84rem', color: '#475569', lineHeight: 1.55, margin: 0 }}>
                We collect your name, contact details (email and telephone), property address and postcode, survey instruction details, access arrangements, and correspondence records required to prepare quotations and deliver surveying services.
              </p>
            </div>

            <div className="privacy-subcard" style={{ padding: '1.1rem', backgroundColor: '#F8FAFC', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
              <h2 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#0F172A', marginBottom: '0.45rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Lock size={16} /> 2. Lawful Basis &amp; Purpose
              </h2>
              <p style={{ fontSize: '0.84rem', color: '#475569', lineHeight: 1.55, margin: 0 }}>
                Personal data is processed strictly for performing your survey contract, taking steps prior to instruction at your request, complying with RICS regulatory obligations, and maintaining professional indemnity records.
              </p>
            </div>

            <div className="privacy-subcard" style={{ padding: '1.1rem', backgroundColor: '#F8FAFC', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
              <h2 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#0F172A', marginBottom: '0.45rem' }}>
                3. Data Retention &amp; Security
              </h2>
              <p style={{ fontSize: '0.84rem', color: '#475569', lineHeight: 1.55, margin: 0 }}>
                Survey files, signed Terms of Engagement, invoices, and inspection reports are stored securely with role-based access control and retained in line with RICS and UK statutory limitation periods. We never sell personal data to third parties.
              </p>
            </div>

            <div className="privacy-subcard" style={{ padding: '1.1rem', backgroundColor: '#F8FAFC', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
              <h2 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#0F172A', marginBottom: '0.45rem' }}>
                4. Your Rights &amp; Cookies
              </h2>
              <p style={{ fontSize: '0.84rem', color: '#475569', lineHeight: 1.55, margin: 0 }}>
                You have the right to request access, export, rectification, erasure/anonymisation, or restriction of your personal data, and to complain to the ICO. Optional analytics cookies are disabled unless you opt in via our cookie banner.
              </p>
            </div>
          </div>

          <div style={{ padding: '1.15rem', backgroundColor: '#EFF6FF', borderRadius: '12px', border: '1px solid #BFDBFE' }}>
            <h3 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#0B1F4D', marginTop: 0, marginBottom: '0.6rem' }}>
              Data Protection Contact
            </h3>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1.25rem', fontSize: '0.84rem', color: '#1E293B' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <Mail size={15} /> {siteConfig.contact.email}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <Phone size={15} /> {siteConfig.contact.telephoneDisplay}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <MapPin size={15} /> {siteConfig.contact.address.full}
              </span>
            </div>
          </div>
        </div>
      </Container>
    </div>
  );
}
