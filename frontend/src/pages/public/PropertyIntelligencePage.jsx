import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  MapPin,
  AlertTriangle,
  ExternalLink,
  ArrowRight,
  Home,
  Database,
  ShieldAlert,
} from 'lucide-react';
import { Container } from '../../components/common/Container';
import { Button } from '../../components/common/Button';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { publicApi } from '../../api/publicApi';

export function PropertyIntelligencePage() {
  useDocumentTitle(
    'Property Intelligence & Postcode Insights',
    'Check sourced HM Land Registry, ONS, EPC, Planning Data conservation area, and Environment Agency flood information for any UK postcode.'
  );

  const [postcode, setPostcode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [report, setReport] = useState(null);

  const handleSearch = async (e) => {
    e.preventDefault();
    const clean = postcode.trim().toUpperCase();
    if (!clean || clean.length < 3) {
      setError('Please enter a valid UK postcode (e.g. W5 2AA).');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res = await publicApi.getPropertyIntelligence(clean);
      setReport(res?.data?.data || res?.data || res || null);
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Unable to fetch property intelligence right now.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="property-intelligence-page luxury-site-canvas text-white">
      <section className="bg-gradient-to-b from-slate-950 via-[#0B1F4D] to-slate-900 pt-24 pb-14 border-b border-slate-800">
        <Container>
          <nav aria-label="Breadcrumb" className="mb-6 flex items-center gap-2 text-xs font-semibold text-slate-400">
            <Link to="/" className="hover:text-white transition-colors flex items-center gap-1">
              <Home size={13} />
              <span>Home</span>
            </Link>
            <span>/</span>
            <span className="text-emerald-400">Property Intelligence</span>
          </nav>

          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold mb-4">
              <Database size={14} />
              <span>Official UK Open Data Insights</span>
            </div>
            <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white mb-4">
              Postcode Property Intelligence
            </h1>
            <p className="text-base text-slate-300 leading-relaxed mb-6">
              Enter a UK postcode to view available public-sector data from HM Land Registry, ONS, Planning Data, and the Environment Agency, alongside a suggested survey option.
            </p>

            <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-3 max-w-xl">
              <label htmlFor="pi-postcode" className="sr-only">
                UK Postcode
              </label>
              <input
                id="pi-postcode"
                type="text"
                value={postcode}
                onChange={(e) => setPostcode(e.target.value.toUpperCase())}
                placeholder="Enter UK postcode (e.g. W5 2AA)"
                className="flex-1 px-4 py-3 rounded-xl bg-slate-950 border border-slate-700 text-white placeholder-slate-400 text-base focus:outline-none focus:border-emerald-400"
              />
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-emerald-500 text-slate-950 font-extrabold text-sm hover:bg-emerald-400 transition disabled:opacity-60"
              >
                <Search size={16} />
                <span>{loading ? 'Searching...' : 'Check Postcode'}</span>
              </button>
            </form>

            {error && (
              <p role="alert" className="mt-3 text-sm text-rose-300 font-semibold">
                {error}
              </p>
            )}
          </div>
        </Container>
      </section>

      {report && (
        <section className="section py-14 bg-slate-900/60">
          <Container>
            {/* Prominent Disclaimer */}
            <div className="p-4 sm:p-5 rounded-2xl bg-amber-500/10 border border-amber-400/40 text-amber-200 flex items-start gap-3 mb-8">
              <ShieldAlert size={20} className="text-amber-300 shrink-0 mt-0.5" />
              <div className="text-xs sm:text-sm leading-relaxed">
                <strong>Important Disclaimer:</strong> {report.disclaimer}
              </div>
            </div>

            {/* Postcode Header + Survey Recommendation CTA */}
            <div className="p-6 rounded-3xl bg-slate-950 border border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-6 mb-8">
              <div>
                <div className="flex items-center gap-2 text-emerald-400 text-xs font-bold uppercase tracking-wider mb-1">
                  <MapPin size={14} />
                  <span>
                    {report.postcode}
                    {report.location?.adminDistrict ? ` • ${report.location.adminDistrict}` : ''}
                    {report.location?.region ? ` (${report.location.region})` : ''}
                  </span>
                </div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-white">
                  Suggested Survey: {report.recommendation?.recommendedServiceName}
                </h2>
                <p className="text-sm text-slate-300 mt-1 max-w-2xl">
                  {report.recommendation?.reason}
                </p>
              </div>
              <Button
                to={report.recommendation?.quotePath || `/request-quote?postcode=${encodeURIComponent(report.postcode)}`}
                variant="gold"
                size="md"
                icon={ArrowRight}
                iconPosition="right"
              >
                Request Survey Quote
              </Button>
            </div>

            {/* Loaded Provider Sections */}
            {report.sections?.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {report.sections.map((sec) => (
                  <div key={sec.key} className="p-6 rounded-2xl bg-slate-950 border border-slate-800 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <h3 className="text-lg font-bold text-white">{sec.title}</h3>
                        <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-slate-900 border border-slate-700 text-slate-300">
                          Data as of: {sec.dataAsOf || 'N/A'}
                        </span>
                      </div>
                      <p className="text-sm text-slate-300 mb-4">{sec.summary}</p>

                      {Array.isArray(sec.items) && sec.items.length > 0 && (
                        <ul className="space-y-2 mb-4 text-xs text-slate-300">
                          {sec.items.slice(0, 5).map((item, idx) => (
                            <li key={idx} className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800">
                              {Object.entries(item)
                                .filter(([, v]) => v !== null && v !== '')
                                .map(([k, v]) => `${k}: ${v}`)
                                .join(' • ')}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                      <span>{sec.licence || 'Open Government Licence'}</span>
                      <a
                        href={sec.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-emerald-400 font-semibold hover:underline"
                      >
                        <span>{sec.sourceName}</span>
                        <ExternalLink size={12} />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-6 rounded-2xl bg-slate-950 border border-slate-800 flex items-center gap-3 text-slate-300 text-sm">
                <AlertTriangle size={18} className="text-amber-400 shrink-0" />
                <span>No public-sector datasets returned records for this postcode right now. You can still request a tailored quote above.</span>
              </div>
            )}
          </Container>
        </section>
      )}
    </div>
  );
}
export default PropertyIntelligencePage;
