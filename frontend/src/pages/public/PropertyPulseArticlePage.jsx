import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, User, Home } from 'lucide-react';
import { Container } from '../../components/common/Container';
import { Button } from '../../components/common/Button';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { publicApi } from '../../api/publicApi';

export function PropertyPulseArticlePage() {
  const { slug } = useParams();
  const [article, setArticle] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    publicApi
      .getPropertyPulseBySlug(slug)
      .then((res) => {
        if (!mounted) return;
        setArticle(res?.data?.data || res?.data || null);
      })
      .catch(() => {
        if (mounted) setArticle(null);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [slug]);

  useDocumentTitle(
    article ? article.title : 'NJS Commentary — Property Pulse',
    article ? article.excerpt : 'Original UK property and surveying commentary from NJS Property Group.'
  );

  return (
    <div className="property-pulse-article luxury-site-canvas text-white">
      <section className="bg-gradient-to-b from-slate-950 via-[#0B1F4D] to-slate-900 pt-24 pb-14 border-b border-slate-800">
        <Container>
          <nav aria-label="Breadcrumb" className="mb-6 flex items-center gap-2 text-xs font-semibold text-slate-400">
            <Link to="/" className="hover:text-white transition-colors flex items-center gap-1">
              <Home size={13} />
              <span>Home</span>
            </Link>
            <span>/</span>
            <Link to="/property-pulse" className="hover:text-white transition-colors">
              Property Pulse
            </Link>
            <span>/</span>
            <span className="text-emerald-400">Commentary</span>
          </nav>

          {loading ? (
            <h1 className="text-2xl font-bold text-white">Loading article...</h1>
          ) : !article ? (
            <div>
              <h1 className="text-3xl font-black text-white mb-4">Article Not Found</h1>
              <Button to="/property-pulse" variant="secondary" size="md" icon={ArrowLeft}>
                Back to Property Pulse
              </Button>
            </div>
          ) : (
            <div className="max-w-3xl">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                NJS Property Group Commentary &bull; {article.category}
              </span>
              <h1 className="text-3xl sm:text-4xl font-black text-white mt-2 mb-4">{article.title}</h1>
              <div className="flex flex-wrap gap-4 text-xs text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <User size={13} className="text-emerald-400" />
                  {article.author || 'NJS Property Group'}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Calendar size={13} className="text-emerald-400" />
                  {new Date(article.publishedAt).toLocaleDateString('en-GB')}
                </span>
              </div>
            </div>
          )}
        </Container>
      </section>

      {article && (
        <section className="section py-14 bg-slate-900/60">
          <Container>
            <div className="max-w-3xl p-6 sm:p-8 rounded-3xl bg-slate-950 border border-slate-800 space-y-4">
              <p className="text-sm sm:text-base text-slate-200 leading-relaxed whitespace-pre-line">
                {article.body || article.excerpt}
              </p>
              <div className="pt-6 border-t border-slate-800 flex flex-wrap items-center justify-between gap-4">
                <Link to="/property-pulse" className="inline-flex items-center gap-2 text-sm font-bold text-emerald-400 hover:underline">
                  <ArrowLeft size={14} />
                  <span>All Property Pulse Updates</span>
                </Link>
                <Button to="/request-quote" variant="gold" size="sm">
                  Request a Survey Quote
                </Button>
              </div>
            </div>
          </Container>
        </section>
      )}
    </div>
  );
}
export default PropertyPulseArticlePage;
