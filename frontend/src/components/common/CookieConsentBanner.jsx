import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { getCookieConsent, setCookieConsent, initAnalyticsIfConsented } from '../../services/analyticsService';

export function CookieConsentBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const consent = getCookieConsent();
    if (!consent) {
      setVisible(true);
    } else if (consent === 'accepted') {
      initAnalyticsIfConsented();
    }
  }, []);

  if (!visible) return null;

  const handleChoice = (choice) => {
    setCookieConsent(choice);
    setVisible(false);
  };

  return (
    <div
      role="dialog"
      aria-label="Cookie and Analytics Preferences"
      className="fixed bottom-4 left-4 right-4 md:left-auto md:right-6 md:max-w-md z-50 rounded-2xl bg-slate-950/95 border border-slate-700 p-4 shadow-2xl text-slate-200 backdrop-blur"
    >
      <div className="flex items-start gap-2.5 mb-3">
        <ShieldCheck size={18} className="text-emerald-400 shrink-0 mt-0.5" />
        <p className="text-xs leading-relaxed">
          We use essential storage for portal functionality and optional analytics to measure enquiries and bookings. Analytics only runs if you accept. See our{' '}
          <Link to="/privacy-policy" className="text-emerald-400 underline">
            Privacy Notice
          </Link>
          .
        </p>
      </div>
      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => handleChoice('declined')}
          className="px-3.5 py-1.5 rounded-lg border border-slate-600 text-xs font-semibold text-slate-200 hover:bg-slate-800 transition"
        >
          Decline Optional
        </button>
        <button
          type="button"
          onClick={() => handleChoice('accepted')}
          className="px-3.5 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-extrabold hover:bg-emerald-400 transition"
        >
          Accept Analytics
        </button>
      </div>
    </div>
  );
}
