import { useState, useEffect } from 'react';

export interface ContentImageItem {
  id: string;
  src: string;
  alt: string;
}

export interface ContentVideoItem {
  id: string;
  url: string;
  title?: string;
  orientation?: 'landscape' | 'portrait';
}

export interface ContentData {
  heroTitle?: string;
  heroSubtitle?: string;
  heroImageUrl?: string;
  aboutTitle?: string;
  aboutText?: string;
  aboutImageUrl?: string;
  galleryImages?: ContentImageItem[];
  experienceImages?: ContentImageItem[];
  videoLinks?: ContentVideoItem[];
  [key: string]: unknown;
}

export function useContent() {
  const [content, setContent] = useState<ContentData>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch('/api/store/content');
        if (res.ok) {
          const data = await res.json();
          if (data) setContent(data);
        }
      } catch (err) {
        console.warn('Content load failed:', err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  return { content, loading };
}
