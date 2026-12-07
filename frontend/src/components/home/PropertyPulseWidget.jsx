import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Newspaper, ArrowRight, ExternalLink } from 'lucide-react';
import { Container } from '../common/Container';
import { publicApi } from '../../api/publicApi';

export function PropertyPulseWidget() {
  const [items, setItems] = useState([]);

  useEffect(() => {
    let mounted = true;
    publicApi
      .getPropertyPulse({ limit: 3 })
      .then((res) => {
        if (!mounted) return;
        const list = res?.data?.data || res?.data || [];
        setItems(Array.isArray(list) ? list.slice(0, 3) : []);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <section className="section py-14 bg-slate-900/70 border-t border-slate-800" aria-label="Property Pulse Latest Updates">
      <Container>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">Market &amp; Regulatory Updates</span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">Property Pulse</h2>
          </div>
          <Link to="/property-pulse" className="inline-flex items-center gap-1.5 text-sm font-bold text-emerald-400 hover:underline">
            <span>View All Property Pulse</span>
            <ArrowRight size={14} />
          </Link>
        </div>

        {items.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {items.map((item) => (
              <div key={item.id} className="p-5 rounded-2xl bg-slate-950 border border-slate-800 flex flex-col justify-between">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                    {item.kind === 'NJS_COMMENTARY' ? 'NJS Commentary' : item.sourceName}
                  </span>
                  <h3 className="text-base font-bold text-white mt-1 mb-2">{item.title}</h3>
                  <p className="text-xs text-slate-300 leading-relaxed mb-4">{item.excerpt}</p>
                </div>
                {item.kind === 'NJS_COMMENTARY' && item.slug ? (
                  <Link to={`/property-pulse/${item.slug}`} className="inline-flex items-center gap-1 text-xs font-bold text-emerald-400 hover:underline">
                    <span>Read Commentary</span>
                    <ArrowRight size={12} />
                  </Link>
                ) : (
                  <a
                    href={item.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-bold text-emerald-400 hover:underline"
                  >
                    <span>Source Link</span>
                    <ExternalLink size={12} />
                  </a>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-4 text-sm text-slate-300">
            <span className="inline-flex items-center gap-2">
              <Newspaper size={16} className="text-emerald-400" />
              Follow UK housing market releases and NJS Property Group commentary on Property Pulse.
            </span>
            <Link to="/property-intelligence" className="text-xs font-bold text-emerald-400 hover:underline">
              Try Postcode Property Intelligence &rarr;
            </Link>
          </div>
        )}
      </Container>
    </section>
  );
}
