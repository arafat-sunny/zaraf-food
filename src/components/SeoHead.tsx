import { useEffect } from 'react';

interface SeoHeadProps {
  title: string;
  description: string;
  structuredData?: Record<string, unknown>;
}

export function SeoHead({ title, description, structuredData }: SeoHeadProps) {
  useEffect(() => {
    document.title = title;
    const setMeta = (selector: string, attr: string, value: string) => {
      let el = document.querySelector(selector);
      if (!el) {
        el = document.createElement('meta');
        if (selector.includes('property=')) {
          el.setAttribute('property', selector.match(/property="([^"]+)"/)?.[1] || '');
        } else if (selector.includes('name=')) {
          el.setAttribute('name', selector.match(/name="([^"]+)"/)?.[1] || '');
        }
        document.head.appendChild(el);
      }
      el.setAttribute(attr, value);
    };

    setMeta('meta[name="description"]', 'content', description);
    setMeta('meta[property="og:title"]', 'content', title);
    setMeta('meta[property="og:description"]', 'content', description);
    setMeta('meta[name="twitter:title"]', 'content', title);
    setMeta('meta[name="twitter:description"]', 'content', description);

    const existingCanon = document.querySelector('link[rel="canonical"]');
    const canonicalHref = window.location.origin + window.location.pathname;
    if (existingCanon) {
      existingCanon.setAttribute('href', canonicalHref);
    } else {
      const link = document.createElement('link');
      link.setAttribute('rel', 'canonical');
      link.setAttribute('href', canonicalHref);
      document.head.appendChild(link);
    }

    const scriptId = 'zaraf-dynamic-jsonld';
    const prevScript = document.getElementById(scriptId);
    if (prevScript) prevScript.remove();
    if (structuredData) {
      const s = document.createElement('script');
      s.id = scriptId;
      s.type = 'application/ld+json';
      s.text = JSON.stringify(structuredData);
      document.head.appendChild(s);
    }
  }, [description, structuredData, title]);

  return null;
}
