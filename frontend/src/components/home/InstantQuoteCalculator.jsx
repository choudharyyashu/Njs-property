import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  ArrowRight,
  Sparkles,
  PhoneCall,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';
import { publicApi } from '../../api/publicApi';
import { siteConfig } from '../../config/siteConfig';
import { trackAnalyticsEvent } from '../../services/analyticsService';

export function InstantQuoteCalculator({ onComplete }) {
  const [step, setStep] = useState(1);

  // Form State (Step 1)
  const [postcode, setPostcode] = useState('');
  const [propertyAddress, setPropertyAddress] = useState('');
  const [postcodeAddresses, setPostcodeAddresses] = useState([]);
  const [postcodeLookupMsg, setPostcodeLookupMsg] = useState('');
  const [propertyType, setPropertyType] = useState('semi-detached');
  const [approxValue, setApproxValue] = useState('350-500k');
  const [bedrooms, setBedrooms] = useState('3');
  const [ageBand, setAgeBand] = useState('1940-1969');
  const [listedBuilding, setListedBuilding] = useState(false);

  // Backend Estimate State (Step 2)
  const [estimates, setEstimates] = useState({ level2: null, level3: null });
  const [selectedSurvey, setSelectedSurvey] = useState('level-2');
  const [isLoadingEstimate, setIsLoadingEstimate] = useState(false);
  const [postcodeError, setPostcodeError] = useState('');

  // Contact & Submission State
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [resultData, setResultData] = useState(null);

  const samplePostcodes = [
    { label: 'London (SW1)', code: 'SW1A 1AA' },
    { label: 'Ealing (W5)', code: 'W5 2AA' },
    { label: 'Guildford (GU1)', code: 'GU1 2PF' },
    { label: 'Reading (RG1)', code: 'RG1 1EX' },
  ];

  const handlePostcodeLookup = async () => {
    const clean = postcode.trim().toUpperCase();
    if (!clean || clean.length < 3) {
      setPostcodeError('Please enter a valid UK postcode (e.g. SW1A 1AA)');
      return;
    }
    setPostcodeError('');
    setPostcodeLookupMsg('Checking postcode...');
    try {
      const res = await publicApi.lookupPostcode(clean);
      const payload = res?.data?.data || res?.data || res || {};
      if (Array.isArray(payload.addresses) && payload.addresses.length > 0) {
        setPostcodeAddresses(payload.addresses);
        setPropertyAddress(payload.addresses[0].fullAddress || '');
        setPostcodeLookupMsg(`${payload.addresses.length} addresses found.`);
      } else if (payload.postcode) {
        setPostcodeAddresses([]);
        setPostcodeLookupMsg(`Validated postcode: ${payload.postcode}${payload.district ? ` (${payload.district})` : ''}. Enter street address manually below.`);
      } else {
        setPostcodeAddresses([]);
        setPostcodeLookupMsg('Enter your street address manually below.');
      }
    } catch {
      setPostcodeAddresses([]);
      setPostcodeLookupMsg('Postcode lookup unavailable — enter your address manually.');
    }
  };

  const handleStep1Submit = async (e) => {
    e.preventDefault();
    const cleanPostcode = postcode.trim().toUpperCase();
    if (!cleanPostcode || cleanPostcode.length < 3) {
      setPostcodeError('Please enter a valid UK postcode (e.g. SW1A 1AA)');
      return;
    }
    setPostcodeError('');
    setPostcode(cleanPostcode);
    setIsLoadingEstimate(true);
    setSubmitError('');

    const bedsNum = bedrooms === '5+' ? 5 : parseInt(bedrooms, 10) || 3;
    const basePayload = {
      postcode: cleanPostcode,
      propertyType,
      bedrooms: bedsNum,
      ageBand,
      approxValue,
      listedBuilding,
    };

    try {
      const [res2, res3] = await Promise.all([
        publicApi.getQuoteEstimate({ ...basePayload, serviceType: 'RICS Level 2 Home Survey' }),
        publicApi.getQuoteEstimate({ ...basePayload, serviceType: 'RICS Level 3 Building Survey' }),
      ]);
      const est2 = res2?.data?.data || res2?.data || res2 || null;
      const est3 = res3?.data?.data || res3?.data || res3 || null;
      setEstimates({ level2: est2, level3: est3 });
      trackAnalyticsEvent('quote_estimated', {
        postcode: cleanPostcode,
        property_type: propertyType,
        bedrooms: bedsNum,
      });
      setStep(2);
    } catch (err) {
      setPostcodeError(err?.response?.data?.message || err?.message || 'Could not calculate quote estimate. Please try again.');
    } finally {
      setIsLoadingEstimate(false);
    }
  };

  const activeEstimate = selectedSurvey === 'level-2' ? estimates.level2 : estimates.level3;
  const activeServiceName =
    selectedSurvey === 'level-2' ? 'RICS Level 2 Home Survey' : 'RICS Level 3 Building Survey';

  const handleAcceptOrReview = async (mode) => {
    setSubmitError('');
    if (!customerName.trim() || !customerEmail.trim() || !customerPhone.trim()) {
      setSubmitError('Please fill in your full name, email address, and phone number.');
      return;
    }
    if (!propertyAddress.trim()) {
      setSubmitError('Please enter the property street address.');
      return;
    }

    setIsSubmitting(true);
    const bedsNum = bedrooms === '5+' ? 5 : parseInt(bedrooms, 10) || 3;
    try {
      const res = await publicApi.acceptInstantQuote({
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim(),
        customerPhone: customerPhone.trim(),
        propertyAddress: propertyAddress.trim(),
        postcode: postcode.trim().toUpperCase(),
        propertyType,
        bedrooms: bedsNum,
        ageBand,
        approxValue,
        listedBuilding,
        serviceType: activeServiceName,
        mode,
      });
      const data = res?.data?.data || res?.data || {};
      trackAnalyticsEvent('quote_accepted', {
        service_type: activeServiceName,
        mode,
        postcode: postcode.trim().toUpperCase(),
      });
      setResultData(data);
      setStep(3);
      if (onComplete) onComplete(data);
    } catch (err) {
      setSubmitError(err?.response?.data?.message || 'Unable to submit quote request. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReset = () => {
    setStep(1);
    setPostcode('');
    setPropertyAddress('');
    setPostcodeAddresses([]);
    setPostcodeLookupMsg('');
    setEstimates({ level2: null, level3: null });
    setResultData(null);
    setSubmitError('');
  };

  return (
    <div className="instant-quote-widget">
      <div className="widget-header">
        <div className="widget-badge-row">
          <span className="widget-pill">
            <Sparkles size={13} className="text-amber-400 mr-1" />
            Instant Fixed Price
          </span>
          <span className="widget-tag">RICS Regulated Practice</span>
        </div>
        <h3 className="widget-title">
          {step === 1 && 'Get an Instant UK Survey Quote'}
          {step === 2 && 'Select Your Survey Level'}
          {step === 3 && (resultData?.manualReviewRequired ? 'Manual Review Requested' : 'Fixed-Fee Quote Accepted!')}
        </h3>
        <p className="widget-subtitle">
          {step === 1 && 'Enter property details to check approved NJS rate cards and VAT.'}
          {step === 2 && `Estimate for ${postcode} (${propertyType}, ${bedrooms} beds, ${ageBand})`}
          {step === 3 &&
            (resultData?.manualReviewRequired
              ? 'Our surveying team will review your property and issue a bespoke fixed-fee quote.'
              : 'Your quote is confirmed and Terms of Engagement are ready in your client portal.')}
        </p>
      </div>

      {step === 1 && (
        <form onSubmit={handleStep1Submit} className="widget-form-body">
          <div className="widget-field-group">
            <label htmlFor="quote-postcode" className="widget-label">
              Property UK Postcode <span className="text-red-500">*</span>
            </label>
            <div className="postcode-input-wrap flex gap-2">
              <input
                id="quote-postcode"
                type="text"
                placeholder="e.g. SW1A 1AA"
                value={postcode}
                onChange={(e) => {
                  setPostcode(e.target.value.toUpperCase());
                  setPostcodeError('');
                }}
                className={`widget-input postcode-input flex-1 ${postcodeError ? 'input-error' : ''}`}
                maxLength={10}
              />
              <button
                type="button"
                onClick={handlePostcodeLookup}
                className="quick-chip whitespace-nowrap"
              >
                Lookup
              </button>
            </div>
            {postcodeError && <span className="field-error-msg">{postcodeError}</span>}
            {postcodeLookupMsg && <span className="text-xs text-slate-600 mt-1 block">{postcodeLookupMsg}</span>}

            {postcodeAddresses.length > 0 && (
              <select
                className="widget-select mt-2"
                value={propertyAddress}
                onChange={(e) => setPropertyAddress(e.target.value)}
              >
                {postcodeAddresses.map((addr, idx) => (
                  <option key={idx} value={addr.fullAddress}>
                    {addr.fullAddress}
                  </option>
                ))}
              </select>
            )}

            <div className="quick-postcodes">
              <span className="quick-label">Try sample:</span>
              {samplePostcodes.map((item) => (
                <button
                  type="button"
                  key={item.code}
                  className="quick-chip"
                  onClick={() => {
                    setPostcode(item.code);
                    setPostcodeError('');
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="widget-field-group">
            <label htmlFor="quote-address" className="widget-label">
              Property Address (manual entry allowed)
            </label>
            <input
              id="quote-address"
              type="text"
              placeholder="House number & street"
              value={propertyAddress}
              onChange={(e) => setPropertyAddress(e.target.value)}
              className="widget-input"
            />
          </div>

          <div className="widget-field-group">
            <label className="widget-label">Property Type</label>
            <div className="property-type-grid">
              {[
                { id: 'semi-detached', label: 'Semi-Detached' },
                { id: 'detached', label: 'Detached' },
                { id: 'terraced', label: 'Terraced' },
                { id: 'flat', label: 'Flat / Apt' },
                { id: 'bungalow', label: 'Bungalow' },
              ].map((type) => (
                <button
                  key={type.id}
                  type="button"
                  onClick={() => setPropertyType(type.id)}
                  className={`type-chip ${propertyType === type.id ? 'is-selected' : ''}`}
                >
                  {type.label}
                </button>
              ))}
            </div>
          </div>

          <div className="widget-two-col">
            <div className="widget-field-group">
              <label htmlFor="quote-value" className="widget-label">Approx Value</label>
              <select
                id="quote-value"
                value={approxValue}
                onChange={(e) => setApproxValue(e.target.value)}
                className="widget-select"
              >
                <option value="under-350k">Up to £350,000</option>
                <option value="350-500k">£350,000 – £500,000</option>
                <option value="500-750k">£500,000 – £750,000</option>
                <option value="750-1m">£750,000 – £1,000,000</option>
                <option value="over-1m">Over £1,000,000</option>
              </select>
            </div>

            <div className="widget-field-group">
              <label htmlFor="quote-beds" className="widget-label">Bedrooms</label>
              <select
                id="quote-beds"
                value={bedrooms}
                onChange={(e) => setBedrooms(e.target.value)}
                className="widget-select"
              >
                <option value="1">1 Bed</option>
                <option value="2">2 Beds</option>
                <option value="3">3 Beds</option>
                <option value="4">4 Beds</option>
                <option value="5+">5+ Beds</option>
              </select>
            </div>
          </div>

          <div className="widget-two-col">
            <div className="widget-field-group">
              <label htmlFor="quote-age" className="widget-label">Property Age</label>
              <select
                id="quote-age"
                value={ageBand}
                onChange={(e) => setAgeBand(e.target.value)}
                className="widget-select"
              >
                <option value="pre-1837">Pre-1837 — Georgian / Earlier</option>
                <option value="1837-1901">1837–1901 — Victorian</option>
                <option value="1902-1918">1902–1918 — Edwardian / Early 20th Century</option>
                <option value="1919-1939">1919–1939 — Inter-War</option>
                <option value="1940-1969">1940–1969 — Wartime / Post-War</option>
                <option value="1970-1979">1970–1979 — 1970s Construction</option>
                <option value="1980-1999">1980–1999 — Late 20th Century</option>
                <option value="2000-2009">2000–2009 — Modern Construction</option>
                <option value="2010-present">2010–Present — Contemporary Construction</option>
                <option value="new-build">New Build — Newly Constructed Property</option>
                <option value="unknown">Unknown — Construction Date Unknown</option>
              </select>
            </div>

            <div className="widget-field-group flex items-end pb-2">
              <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={listedBuilding}
                  onChange={(e) => setListedBuilding(e.target.checked)}
                />
                <span>Listed / Unusual Property</span>
              </label>
            </div>
          </div>

          <button type="submit" disabled={isLoadingEstimate} className="widget-submit-btn group">
            <span>{isLoadingEstimate ? 'Checking Approved Rate Cards...' : 'Get Instant Quote'}</span>
            <ArrowRight size={16} className="ml-2 group-hover:translate-x-1 transition-transform" />
          </button>

          <div className="widget-trust-footer">
            <div className="trust-item">
              <CheckCircle2 size={13} className="text-emerald-500" />
              <span>No email required for estimate</span>
            </div>
            <div className="trust-item">
              <CheckCircle2 size={13} className="text-emerald-500" />
              <span>Approved NJS Rate Cards</span>
            </div>
          </div>
        </form>
      )}

      {step === 2 && (
        <div className="widget-form-body">
          <div className="survey-choice-cards">
            {[
              { key: 'level-2', title: 'RICS Level 2 Home Survey', badge: 'Most Popular', est: estimates.level2 },
              { key: 'level-3', title: 'RICS Level 3 Building Survey', badge: 'Comprehensive', est: estimates.level3 },
            ].map((card) => (
              <div
                key={card.key}
                className={`choice-card ${selectedSurvey === card.key ? 'is-active' : ''}`}
                onClick={() => setSelectedSurvey(card.key)}
              >
                <div className="choice-badge-row">
                  <span className="choice-title">{card.title}</span>
                  <span className="choice-popular">{card.badge}</span>
                </div>
                {card.est && !card.est.manualReviewRequired ? (
                  <>
                    <div className="choice-price">
                      <span className="price-num">£{card.est.totalInclVat}</span>
                      <span className="price-vat">
                        Incl. VAT (£{card.est.priceExclVat} + £{card.est.vatAmount} VAT)
                      </span>
                    </div>
                    <p className="text-xs text-emerald-700 font-medium mt-1">
                      Valid for {card.est.validForDays} days
                    </p>
                  </>
                ) : (
                  <div className="choice-price">
                    <span className="text-sm font-semibold text-amber-700 flex items-center gap-1">
                      <AlertCircle size={15} />
                      Manual Review Required
                    </span>
                    <span className="text-xs text-slate-600 block mt-1">
                      {card.est?.reason || 'Bespoke quotation required for this property.'}
                    </span>
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="contact-capture-box">
            <h4 className="capture-title">Your details to accept or request manual review:</h4>
            <div className="capture-grid">
              <input
                type="text"
                placeholder="Property Street Address *"
                value={propertyAddress}
                onChange={(e) => setPropertyAddress(e.target.value)}
                required
                className="widget-input"
              />
              <input
                type="text"
                placeholder="Your Full Name *"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                required
                className="widget-input"
              />
              <input
                type="email"
                placeholder="Email Address *"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                required
                className="widget-input"
              />
              <input
                type="tel"
                placeholder="UK Phone Number *"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                required
                className="widget-input"
              />
            </div>
            {submitError && <p className="text-xs text-red-600 mt-2">{submitError}</p>}
          </div>

          <div className="widget-step2-actions flex flex-wrap gap-2">
            <button type="button" onClick={() => setStep(1)} className="widget-back-btn">
              ← Back
            </button>
            {activeEstimate && !activeEstimate.manualReviewRequired && (
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => handleAcceptOrReview('accept')}
                className="widget-submit-btn flex-1"
              >
                <span>{isSubmitting ? 'Processing...' : `Accept & Continue (£${activeEstimate.totalInclVat} incl. VAT)`}</span>
                <ArrowRight size={16} className="ml-2" />
              </button>
            )}
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => handleAcceptOrReview('manual_review')}
              className="widget-back-btn flex-1"
            >
              {isSubmitting ? 'Submitting...' : 'Request Manual Review'}
            </button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="widget-success-view">
          <div className="success-icon-badge">
            <CheckCircle2 size={36} className="text-emerald-500" />
          </div>

          <h4 className="success-title">
            {resultData?.manualReviewRequired ? 'Manual Review Submitted' : 'Quote Accepted — Terms Ready'}
          </h4>
          <p className="success-desc">
            {resultData?.manualReviewRequired
              ? `We have logged your enquiry (${resultData.leadReference}) for manual surveyor review.`
              : `Quote ${resultData?.quoteReference} accepted for ${customerEmail}. Sign your Terms of Engagement in the client portal to proceed.`}
          </p>

          <div className="success-reference-card">
            <div className="ref-row">
              <span className="ref-label">Reference:</span>
              <span className="ref-val">{resultData?.quoteReference || resultData?.leadReference}</span>
            </div>
            {resultData?.jobReference && (
              <div className="ref-row">
                <span className="ref-label">Survey Job:</span>
                <span className="ref-val">{resultData.jobReference}</span>
              </div>
            )}
            {resultData?.estimate?.totalInclVat && (
              <div className="ref-row">
                <span className="ref-label">Total (Incl. VAT):</span>
                <span className="ref-val highlight-green">£{resultData.estimate.totalInclVat}</span>
              </div>
            )}
          </div>

          <div className="success-action-buttons">
            {!resultData?.manualReviewRequired && (
              <Link to="/customer/terms-to-sign" className="success-phone-btn">
                <span>Proceed to Terms of Engagement</span>
                <ArrowRight size={15} />
              </Link>
            )}
            <a href={`tel:${siteConfig.contact.telephone}`} className="success-phone-btn">
              <PhoneCall size={15} />
              <span>Call {siteConfig.contact.telephoneDisplay}</span>
            </a>
            <button type="button" onClick={handleReset} className="success-reset-btn">
              <RefreshCw size={14} className="mr-1" />
              Calculate Another Property
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
