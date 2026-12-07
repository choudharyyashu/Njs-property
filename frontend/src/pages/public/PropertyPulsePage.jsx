import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Newspaper, ExternalLink, ArrowRight, Home, Calendar } from 'lucide-react';
import { Container } from '../../components/common/Container';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { publicApi } from '../../api/publicApi';

const CATEGORIES = [
  { id: 'ALL', label: 'All Updates' },
  { id: 'MARKET', label: 'UK Market & HPI' },
  { id: 'REGULATIONS', label: 'Building Regulations' },
  { id: 'MORTGAGES', label: 'Mortgages' },
  { id: 'ENERGY', label: 'Energy Efficiency' },
  { id: 'ADVICE', label: 'NJS Commentary & Advice' },
];

export function PropertyPulsePage() {
  useDocumentTitle(
    'Property Pulse — UK Housing News & NJS Commentary',
    'Curated UK property market updates from official public sources alongside original NJS Property Group commentary.'
  );

  const [category, setCategory] = useState('ALL');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    publicApi
      .getPropertyPulse({ category, limit: 24 })
      .then((res) => {
        if (!mounted) return;
        setItems(res?.data?.data || res?.data || []);
      })
      .catch(() => {
        if (mounted) setItems([]);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [category]);

  return (
    <div className="property-pulse-page luxury-site-canvas text-white">
      <section className="bg-gradient-to-b from-slate-950 via-[#0B1F4D] to-slate-900 pt-24 pb-14 border-b border-slate-800">
        <Container>
          <nav aria-label="Breadcrumb" className="mb-6 flex items-center gap-2 text-xs font-semibold text-slate-400">
            <Link to="/" className="hover:text-white transition-colors flex items-center gap-1">
              <Home size={13} />
              <span>Home</span>
            </Link>
            <span>/</span>
            <span className="text-emerald-400">Property Pulse</span>
          </nav>

          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold mb-4">
              <Newspaper size={14} />
              <span>UK Property Market &amp; Regulatory Updates</span>
            </div>
            <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white mb-4">
              Property Pulse
            </h1>
            <p className="text-base text-slate-300 leading-relaxed">
              Verified UK housing headlines from official public-sector feeds alongside original NJS Property Group commentary.
            </p>
          </div>

          <div className="flex flex-wrap gap-2 mt-8">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`px-4 py-2 rounded-xl text-xs font-bold border transition ${
                  category === cat.id
                    ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                    : 'bg-slate-900/80 text-slate-200 border-slate-700 hover:border-slate-500'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </Container>
      </section>

      <section className="section py-14 bg-slate-900/60">
        <Container>
          {loading ? (
            <p className="text-sm text-slate-400">Loading latest Property Pulse updates...</p>
          ) : items.length === 0 ? (
            <div className="p-6 rounded-2xl bg-slate-950 border border-slate-800 text-sm text-slate-300">
              No published Property Pulse items in this category yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {items.map((item) => (
                <article
                  key={item.id}
                  className="p-6 rounded-2xl bg-slate-950 border border-slate-800 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-wider mb-2">
                      <span className="text-emerald-400">
                        {item.kind === 'NJS_COMMENTARY' ? 'NJS Commentary' : item.sourceName || 'Official Feed'}
                      </span>
                      <span className="text-slate-400 flex items-center gap-1">
                        <Calendar size={12} />
                        {new Date(item.publishedAt).toLocaleDateString('en-GB')}
                      </span>
                    </div>
                    <h2 className="text-lg font-bold text-white mb-2 leading-snug">{item.title}</h2>
                    <p className="text-xs text-slate-300 leading-relaxed mb-4">{item.excerpt}</p>
                  </div>

                  <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-xs font-bold">
                    <span className="px-2 py-0.5 rounded bg-slate-900 text-slate-300">{item.category}</span>
                    {item.kind === 'NJS_COMMENTARY' && item.slug ? (
                      <Link to={`/property-pulse/${item.slug}`} className="inline-flex items-center gap-1 text-emerald-400 hover:underline">
                        <span>Read NJS Commentary</span>
                        <ArrowRight size={12} />
                      </Link>
                    ) : (
                      <a
                        href={item.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-emerald-400 hover:underline"
                      >
                        <span>Read Original Source</span>
                        <ExternalLink size={12} />
                      </a>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </Container>
      </section>
    </div>
  );
}
export default PropertyPulsePage;
