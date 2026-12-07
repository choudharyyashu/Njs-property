import React, { useEffect } from 'react';

/**
 * Injects page-specific JSON-LD structured data scripts into document.head
 * so both live navigation and prerendered HTML include valid schema.org markup.
 */
export function StructuredData({ schemas = [] }) {
  useEffect(() => {
    const created = [];
    for (const schema of schemas) {
      if (!schema) continue;
      const script = document.createElement('script');
      script.type = 'application/ld+json';
      script.setAttribute('data-njs-seo', 'true');
      script.textContent = JSON.stringify(schema);
      document.head.appendChild(script);
      created.push(script);
    }
    return () => {
      for (const el of created) {
        if (el.parentNode) el.parentNode.removeChild(el);
      }
    };
  }, [schemas]);

  return null;
}
