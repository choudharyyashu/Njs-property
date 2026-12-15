import { useState, useEffect, useCallback } from 'react';

/**
 * Lightweight template metadata for UI selectors.
 * Authoritative legal terms text, field substitution, VAT wording, and versioning
 * live on the backend (`backend/src/templates/terms/*.md` via `termsTemplateService.js`).
 */
export const TERMS_TEMPLATES = [
  {
    id: 'terms_l2_l3_nov_2024',
    serviceKey: 'Homebuyer L2',
    aliases: ['level 2', 'level 3', 'homebuyer', 'building survey', 'rics level 2', 'rics level 3'],
    name: 'RICS Level 2 / Level 3 Survey Terms of Engagement',
    shortName: 'Level 2 & Level 3 Terms',
    version: '2024-11',
    isExpertWitness: false,
    clauses: [],
  },
  {
    id: 'level_2_with_valuation',
    serviceKey: 'Level 2 with Valuation',
    aliases: ['level 2 with valuation', 'homebuyer with valuation', 'l2 valuation'],
    name: 'RICS Level 2 Home Survey with Valuation Terms of Engagement',
    shortName: 'Level 2 with Valuation Terms',
    version: '2026-11',
    isExpertWitness: false,
    clauses: [],
  },
  {
    id: 'level_2_and_valuation_07',
    serviceKey: 'Level 2 & Valuation (07)',
    aliases: ['07_level_2'],
    name: 'RICS Level 2 and Valuation Terms (07)',
    shortName: 'Level 2 & Valuation (07)',
    version: '2026-11',
    isExpertWitness: false,
    clauses: [],
  },
  {
    id: 'level_3_with_valuation',
    serviceKey: 'Level 3 with Valuation',
    aliases: ['level 3 with valuation', 'building survey with valuation', 'l3 valuation'],
    name: 'RICS Level 3 Building Survey with Valuation Terms of Engagement',
    shortName: 'Level 3 with Valuation Terms',
    version: '2026-11',
    isExpertWitness: false,
    clauses: [],
  },
  {
    id: 'rics_standard_valuation',
    serviceKey: 'Valuation',
    aliases: ['valuation', 'red book'],
    name: 'RICS Standard Valuation Terms and Conditions',
    shortName: 'RICS Standard Valuation Terms',
    version: '2026-11',
    isExpertWitness: false,
    clauses: [],
  },
  {
    id: 'damp_and_timber',
    serviceKey: 'Damp & Timber',
    aliases: ['damp', 'timber'],
    name: 'Damp and Timber Survey Terms and Conditions',
    shortName: 'Damp & Timber Terms',
    version: '2026-11',
    isExpertWitness: false,
    clauses: [],
  },
  {
    id: 'defect_report',
    serviceKey: 'Defect Report',
    aliases: ['defect'],
    name: 'Specific Defect Report Terms of Engagement',
    shortName: 'Specific Defect Terms',
    version: '2026-11',
    isExpertWitness: false,
    clauses: [],
  },
  {
    id: 'snagging_survey',
    serviceKey: 'Snagging',
    aliases: ['snagging', 'new build snagging'],
    name: 'Snagging Survey Terms of Engagement',
    shortName: 'Snagging Survey Terms',
    version: '2026-11',
    isExpertWitness: false,
    clauses: [],
  },
  {
    id: 'cpr_part_35_expert_witness',
    serviceKey: 'Expert Witness',
    aliases: ['expert', 'part 35', 'cpr'],
    name: 'CPR Part 35 Expert Witness Mandate & Terms',
    shortName: 'CPR Part 35 Expert Witness',
    version: '2026-11',
    isExpertWitness: true,
    clauses: [],
  },
];

export const getTemplateForService = (surveyType = '') => {
  const lower = String(surveyType).toLowerCase();
  if (lower.includes('expert') || lower.includes('part 35') || lower.includes('cpr')) {
    return TERMS_TEMPLATES.find((t) => t.id === 'cpr_part_35_expert_witness');
  }
  if (lower.includes('damp') || lower.includes('timber')) {
    return TERMS_TEMPLATES.find((t) => t.id === 'damp_and_timber');
  }
  if (lower.includes('snagging')) {
    return TERMS_TEMPLATES.find((t) => t.id === 'snagging_survey');
  }
  if (lower.includes('defect')) {
    return TERMS_TEMPLATES.find((t) => t.id === 'defect_report');
  }
  if (lower.includes('level 3') || lower.includes('building survey')) {
    return lower.includes('valuation')
      ? TERMS_TEMPLATES.find((t) => t.id === 'level_3_with_valuation')
      : TERMS_TEMPLATES.find((t) => t.id === 'terms_l2_l3_nov_2024');
  }
  if (lower.includes('level 2') || lower.includes('homebuyer')) {
    return lower.includes('valuation')
      ? TERMS_TEMPLATES.find((t) => t.id === 'level_2_with_valuation')
      : TERMS_TEMPLATES.find((t) => t.id === 'terms_l2_l3_nov_2024');
  }
  if (lower.includes('valuation') || lower.includes('red book')) {
    return TERMS_TEMPLATES.find((t) => t.id === 'rics_standard_valuation');
  }
  return TERMS_TEMPLATES[0];
};

export const createAutoFilledAgreement = (jobOrQuote = {}, customFields = {}) => {
  const tmpl = getTemplateForService(jobOrQuote.surveyType || jobOrQuote.service);
  return {
    id: `TERM-${Date.now()}`,
    jobNo: jobOrQuote.jobNo || jobOrQuote.reference || 'NJS-PENDING',
    refNo: jobOrQuote.refNo || jobOrQuote.reference || 'NJS-PENDING',
    templateId: tmpl.id,
    templateName: tmpl.name,
    templateVersion: tmpl.version,
    client: jobOrQuote.client || jobOrQuote.clientName || 'Valued Client',
    clientEmail: jobOrQuote.clientEmail || '',
    property: jobOrQuote.property || jobOrQuote.propertyAddress || 'Subject Property',
    surveyType: jobOrQuote.surveyType || 'RICS Level 2 Home Survey',
    agreedFee: jobOrQuote.agreedFee || 'As per issued quotation',
    status: 'Sent',
    signed: false,
    ...customFields,
  };
};

export const INITIAL_AGREEMENTS = [];
let memoryAgreements = [];

export const getStoredAgreements = () => memoryAgreements;

export const saveStoredAgreements = (agreements) => {
  memoryAgreements = Array.isArray(agreements) ? agreements : [];
  window.dispatchEvent(new Event('propertygroup_agreements_updated'));
};

export const useTerms = () => {
  const [agreements, setAgreementsState] = useState(getStoredAgreements);

  useEffect(() => {
    const onUpdate = () => setAgreementsState(getStoredAgreements());
    window.addEventListener('propertygroup_agreements_updated', onUpdate);
    return () => window.removeEventListener('propertygroup_agreements_updated', onUpdate);
  }, []);

  const setAgreements = useCallback((updater) => {
    setAgreementsState((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      saveStoredAgreements(next);
      return next;
    });
  }, []);

  const addAgreement = useCallback((newAgreement) => {
    setAgreements((prev) => [newAgreement, ...prev]);
  }, [setAgreements]);

  const markAgreementSigned = useCallback((idOrJobNo, details = {}) => {
    setAgreements((prev) =>
      prev.map((a) => {
        if (a.id !== idOrJobNo && a.jobNo !== idOrJobNo && a.refNo !== idOrJobNo) return a;
        return {
          ...a,
          status: 'Signed',
          signed: true,
          signedDate: details.signedDate || new Date().toLocaleDateString('en-GB'),
          signerIp: details.signerIp || '',
          auditCode: details.auditCode || '',
          signatureType: details.signatureType || 'typed',
          signatureValue: details.signatureValue || a.client,
        };
      })
    );
  }, [setAgreements]);

  return { agreements, setAgreements, addAgreement, markAgreementSigned };
};
