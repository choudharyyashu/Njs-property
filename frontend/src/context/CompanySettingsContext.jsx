import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { siteConfig } from '../config/siteConfig';
import apiClient from '../api/apiClient';

const DEFAULT_COMPANY_SETTINGS = {
  companyLegalName: siteConfig.legalName,
  companyName: siteConfig.companyName,
  companyNumber: siteConfig.companyNumber,
  registeredOfficeAddress: siteConfig.registeredOfficeAddress || 'The Belmont, Belmont Road, Uxbridge, UB8 1HE',
  tradingAddress: siteConfig.tradingAddress || siteConfig.contact.address.full,
  displayAddress: siteConfig.tradingAddress || siteConfig.contact.address.full,
  phoneMain: siteConfig.contact.telephoneDisplay,
  phoneMainTel: siteConfig.contact.telephone,
  phoneMobile: siteConfig.contact.mobileDisplay || '07444 918809',
  emailInfo: siteConfig.contact.email,
  openingHours: siteConfig.contact.openingHours,
  ricsFirmNumber: siteConfig.ricsFirmNumber || '',
  vatStatus: '',
  vatNumber: '',
  vatRate: 0,
  vatConfirmed: false,
  vatLabel: 'VAT status not confirmed',
};

const CompanySettingsContext = createContext({
  companySettings: DEFAULT_COMPANY_SETTINGS,
  loading: false,
  refreshCompanySettings: async () => {},
});

export const CompanySettingsProvider = ({ children }) => {
  const [companySettings, setCompanySettings] = useState(DEFAULT_COMPANY_SETTINGS);
  const [loading, setLoading] = useState(true);

  const refreshCompanySettings = useCallback(async () => {
    try {
      const res = await apiClient.get('/public/company-settings');
      const data = res?.data?.data || res?.data || res;
      if (data && data.companyLegalName) {
        setCompanySettings((prev) => ({
          ...prev,
          ...data,
        }));
      }
    } catch {
      // Fall back silently to siteConfig defaults when offline or prerendering
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshCompanySettings();
  }, [refreshCompanySettings]);

  return (
    <CompanySettingsContext.Provider value={{ companySettings, loading, refreshCompanySettings }}>
      {children}
    </CompanySettingsContext.Provider>
  );
};

export const useCompanySettings = () => useContext(CompanySettingsContext);
