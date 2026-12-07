import React, { useEffect, useState } from 'react';
import { Star, ExternalLink, ShieldCheck } from 'lucide-react';
import { Container } from '../common/Container';
import { publicApi } from '../../api/publicApi';
import { siteConfig } from '../../config/siteConfig';

export function ReviewsSection() {
  const [tpConfig, setTpConfig] = useState({
    url: siteConfig.trustpilotUrl || 'https://www.trustpilot.com/review/njspropertygroup.com',
    rating: null,
    reviewCount: null,
    lastUpdated: null,
  });

  useEffect(() => {
    let mounted = true;
    publicApi
      .getTrustpilotConfig()
      .then((res) => {
        if (!mounted) return;
        const data = res?.data?.data || res?.data;
        if (data?.url) {
          setTpConfig(data);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <section className="section reviews-section" aria-label="Trustpilot Reviews">
      <Container>
        <div className="trustpilot-hero-card">
          <div className="trustpilot-brand-col">
            <div className="trustpilot-stars-row">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="tp-star-box">
                  <Star size={18} className="fill-white text-white" />
                </div>
              ))}
            </div>
            {tpConfig.rating ? (
              <>
                <div className="tp-score-text">
                  <strong>Rated {tpConfig.rating} / 5</strong> on Trustpilot
                </div>
                <span className="tp-count-label">
                  {tpConfig.reviewCount ? `Based on ${tpConfig.reviewCount} verified reviews` : 'Verified client feedback'}
                  {tpConfig.lastUpdated ? ` • Updated ${tpConfig.lastUpdated}` : ''}
                </span>
              </>
            ) : (
              <>
                <div className="tp-score-text">
                  <strong>Independent Client Reviews</strong>
                </div>
                <span className="tp-count-label">Read or leave verified feedback on our official Trustpilot profile.</span>
              </>
            )}
          </div>

          <div className="trustpilot-metrics-col">
            <a
              href={tpConfig.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-700 text-white font-semibold text-sm hover:bg-emerald-800 transition"
            >
              <span>Review us on Trustpilot</span>
              <ExternalLink size={15} />
            </a>
            <div className="flex items-center gap-1.5 text-xs text-slate-200 mt-2">
              <ShieldCheck size={14} className="text-emerald-300" />
              <span>RICS Home Survey Standard Aligned</span>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
