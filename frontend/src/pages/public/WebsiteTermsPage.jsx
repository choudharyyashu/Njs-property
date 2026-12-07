import React from 'react';
import { Link } from 'react-router-dom';
import { Container } from '../../components/common/Container';
import { siteConfig } from '../../config/siteConfig';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

export function WebsiteTermsPage() {
  useDocumentTitle(
    'Website Terms of Use',
    'Terms of use governing access to the NJS Property Group website and customer portal.'
  );
  return (
    <section className="section py-12">
      <Container>
        <div className="max-w-3xl mx-auto bg-white rounded-2xl border border-slate-200 p-8 shadow-sm space-y-4">
          <h1 className="text-2xl font-bold text-[#0B1F4D]">Website Terms of Use</h1>
          <p className="text-sm text-slate-600">
            These terms govern your use of the {siteConfig.companyName} website and client portal. Survey instructions are governed separately by your signed RICS Terms of Engagement.
          </p>
          <h2 className="text-lg font-semibold text-slate-900">1. Portal Account Security</h2>
          <p className="text-sm text-slate-600">
            You are responsible for maintaining the confidentiality of your portal login credentials and notifying us immediately at{' '}
            <a href={`mailto:${siteConfig.contact.email}`} className="text-emerald-700 underline">
              {siteConfig.contact.email}
            </a>{' '}
            of any unauthorised access.
          </p>
          <h2 className="text-lg font-semibold text-slate-900">2. Privacy &amp; Data Protection</h2>
          <p className="text-sm text-slate-600">
            Personal data is processed in accordance with UK GDPR. See our{' '}
            <Link to="/privacy-policy" className="text-emerald-700 underline font-medium">
              Privacy Policy
            </Link>
            .
          </p>
        </div>
      </Container>
    </section>
  );
}
