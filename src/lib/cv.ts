import { defaults, type CvContent, type CvVersion, type SiteContent } from '../content/defaults';
import { merge } from './content-merge';

export type CvId = 'general' | 'academic' | 'work';
export const CV_IDS: CvId[] = ['general', 'academic', 'work'];

export interface CvPage {
  id: CvId;
  label: string;
  /** Page address: /cv, /cv/academic, /cv/work */
  href: string;
  /** PDF address: your own file, or the automatic one */
  pdf: string;
  /** Shared details (name, contact…) + this version's wording and sections. */
  cv: CvContent;
  show: boolean;
  download: boolean;
}

/** The CV settings with the built-in content filled in. */
export function cvSettings(content: SiteContent): CvContent {
  return merge(defaults.cv, content.cv ?? {}) as CvContent;
}

/** All three versions, in order: general, academic, work. */
export function cvPages(all: CvContent): CvPage[] {
  if (all.enabled === false) return [];
  const version = (id: CvId): CvVersion => (id === 'general' ? all : (all[id] ?? defaults.cv[id]));
  return CV_IDS.map((id) => {
    const v = version(id);
    const href = id === 'general' ? '/cv' : `/cv/${id}`;
    const auto = id === 'general' ? '/cv.pdf' : `/cv/${id}.pdf`;
    // Older saved settings: "pdfButton: false" turned the general download off.
    const download = v.download !== false && !(id === 'general' && all.pdfButton === false);
    return {
      id,
      label: v.label || { general: 'General CV', academic: 'Academic CV', work: 'Work CV' }[id],
      href,
      pdf: v.pdfUrl?.trim() || auto,
      cv: { ...all, headline: v.headline, about: v.about, sections: v.sections ?? [], pdfUrl: v.pdfUrl },
      show: v.show !== false,
      download,
    };
  });
}

/** The version shown at /cv: the general one, or the first other one that's switched on. */
export const firstShown = (pages: CvPage[]) => pages.find((p) => p.show);
