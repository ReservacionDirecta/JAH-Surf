import { useEffect, useState } from 'react';
import type { ContentData, ContentVideoItem } from '../hooks/useContent';

export type MediaOrientation = 'landscape' | 'portrait' | 'square';

export interface MediaImage {
  id: string;
  src: string;
  alt: string;
  orientation?: MediaOrientation;
}

const orientationCache = new Map<string, MediaOrientation>();

export function classifyAspectRatio(width: number, height: number): MediaOrientation {
  if (!width || !height) return 'square';
  const ratio = width / height;
  if (ratio > 1.15) return 'landscape';
  if (ratio < 0.85) return 'portrait';
  return 'square';
}

export function useIsMobileViewport(breakpoint = 768): boolean {
  const getMatches = () => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia(`(max-width: ${breakpoint - 1}px)`).matches;
  };

  const [isMobile, setIsMobile] = useState<boolean>(getMatches);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia(`(max-width: ${breakpoint - 1}px)`);
    const onChange = () => setIsMobile(mq.matches);
    onChange();
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    }
    mq.addListener(onChange);
    return () => mq.removeListener(onChange);
  }, [breakpoint]);

  return isMobile;
}

export function collectAvailableImages(
  content: ContentData,
  fallbackImages: string[],
  lang: 'es' | 'en'
): MediaImage[] {
  const seen = new Set<string>();
  const result: MediaImage[] = [];

  const pushUnique = (id: string, src?: string, alt?: string) => {
    const cleanSrc = typeof src === 'string' ? src.trim() : '';
    if (!cleanSrc || seen.has(cleanSrc)) return;
    seen.add(cleanSrc);
    const defaultAlt = lang === 'es' ? 'Surf en San Bartolo - JAH SURF Perú' : 'Surfing in San Bartolo - JAH SURF Peru';
    result.push({
      id,
      src: cleanSrc,
      alt: alt?.trim() || defaultAlt,
    });
  };

  (content.galleryImages || []).forEach((img, idx) => {
    pushUnique(img.id || `gallery-${idx}`, img.src, img.alt);
  });

  (content.experienceImages || []).forEach((img, idx) => {
    pushUnique(img.id || `exp-${idx}`, img.src, img.alt);
  });

  pushUnique('hero-main', content.heroImageUrl, content.heroTitle || 'JAH SURF Perú');
  pushUnique('about-main', content.aboutImageUrl, content.aboutTitle || 'JAH SURF Perú');

  if (result.length === 0) {
    fallbackImages.forEach((src, idx) => {
      pushUnique(`fallback-${idx}`, src);
    });
  }

  return result;
}

export function useImageOrientations(images: MediaImage[]): Record<string, MediaOrientation> {
  const [orientations, setOrientations] = useState<Record<string, MediaOrientation>>(() => {
    const initial: Record<string, MediaOrientation> = {};
    images.forEach((img) => {
      const cached = orientationCache.get(img.src);
      if (cached) initial[img.src] = cached;
    });
    return initial;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || images.length === 0) return;
    let active = true;

    const toProbe = images.filter((img) => !orientationCache.has(img.src));
    if (toProbe.length === 0) {
      setOrientations((prev) => {
        const next: Record<string, MediaOrientation> = { ...prev };
        let changed = false;
        images.forEach((img) => {
          const cached = orientationCache.get(img.src);
          if (cached && next[img.src] !== cached) {
            next[img.src] = cached;
            changed = true;
          }
        });
        return changed ? next : prev;
      });
      return;
    }

    toProbe.forEach((img) => {
      const probe = new Image();
      probe.onload = () => {
        const orientation = classifyAspectRatio(probe.naturalWidth, probe.naturalHeight);
        orientationCache.set(img.src, orientation);
        if (!active) return;
        setOrientations((prev) =>
          prev[img.src] === orientation ? prev : { ...prev, [img.src]: orientation }
        );
      };
      probe.src = img.src;
    });

    return () => {
      active = false;
    };
  }, [images]);

  return orientations;
}

export function prioritizeImagesByViewport(
  images: MediaImage[],
  orientations: Record<string, MediaOrientation>,
  isMobile: boolean
): MediaImage[] {
  const rank = (orientation?: MediaOrientation): number => {
    if (isMobile) {
      if (orientation === 'portrait') return 0;
      if (orientation === 'square') return 1;
      if (!orientation) return 2;
      return 3;
    }
    if (orientation === 'landscape') return 0;
    if (orientation === 'square') return 1;
    if (!orientation) return 2;
    return 3;
  };

  return images
    .map((img, index) => ({
      img: { ...img, orientation: orientations[img.src] },
      index,
      score: rank(orientations[img.src]),
    }))
    .sort((a, b) => a.score - b.score || a.index - b.index)
    .map(({ img }) => img);
}

export function getPreferredVideo(
  videoLinks: ContentVideoItem[] | undefined,
  isMobile: boolean
): ContentVideoItem | undefined {
  const valid = (videoLinks || []).filter((v) => v?.url?.trim());
  if (valid.length === 0) return undefined;

  const preferredOrientation = isMobile ? 'portrait' : 'landscape';
  return (
    valid.find((v) => v.orientation === preferredOrientation) ||
    valid[0]
  );
}
