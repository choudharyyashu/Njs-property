import { useEffect } from 'react';

const SITE_ORIGIN = 'https://njspropertygroup.com';

function upsertMeta(attr, key, content) {
  let el = document.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

/**
 * Updates document title, meta description, canonical URL, and Open Graph / Twitter tags.
 * @param {string} title - Page title (without "| NJS Property Group" suffix)
 * @param {string} description - Meta description
 * @param {object} [options]
 * @param {string} [options.canonicalPath] - Optional path override for canonical URL
 */
export function useDocumentTitle(title, description, options = {}) {
  useEffect(() => {
    const fullTitle = title ? `${title} | NJS Property Group` : 'NJS Property Group';
    if (title) {
      document.title = fullTitle;
      upsertMeta('property', 'og:title', fullTitle);
      upsertMeta('name', 'twitter:title', fullTitle);
    }

    if (description) {
      upsertMeta('name', 'description', description);
      upsertMeta('property', 'og:description', description);
      upsertMeta('name', 'twitter:description', description);
    }

    const path =
      options.canonicalPath ||
      (typeof window !== 'undefined' ? window.location.pathname : '/');
    const normalizedPath = path === '/' ? '/' : path.replace(/\/+$/, '');
    const canonicalUrl = `${SITE_ORIGIN}${normalizedPath}`;

    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', canonicalUrl);
    upsertMeta('property', 'og:url', canonicalUrl);
  }, [title, description, options.canonicalPath]);
}
