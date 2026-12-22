import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Expand, X } from 'lucide-react';

interface GalleryItem {
  id: string;
  src: string;
  category: 'Reception' | 'Consultation' | 'Therapy';
  title: string;
  subtitle: string;
}

const GALLERY_ITEMS: GalleryItem[] = [
  {
    id: 'g-1',
    src: '/gallery/clinic-reception.jpg',
    category: 'Reception',
    title: 'Welcome Lounge & Reception',
    subtitle: 'Clean, calm waiting area with quick token check-in & front desk guidance.',
  },
  {
    id: 'g-2',
    src: '/gallery/consultation-room.jpg',
    category: 'Consultation',
    title: 'Doctor Consultation Chamber',
    subtitle: 'Private, hygienic consultation rooms for General Medicine & follow-up care.',
  },
  {
    id: 'g-3',
    src: '/gallery/therapy-wing.jpg',
    category: 'Therapy',
    title: 'Neurotherapy & Physiotherapy Wing',
    subtitle: 'Non-surgical recovery space for knee, back, joint, nerve pain & rehabilitation.',
  },
];

const CATEGORIES = ['All', 'Reception', 'Consultation', 'Therapy'] as const;

export const ClinicGallery: React.FC<{
  compact?: boolean;
  onBookClick?: () => void;
}> = ({ compact = false, onBookClick }) => {
  const [filter, setFilter] = useState<(typeof CATEGORIES)[number]>('All');
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const visible = filter === 'All' ? GALLERY_ITEMS : GALLERY_ITEMS.filter((i) => i.category === filter);

  useEffect(() => {
    if (activeIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveIndex(null);
      if (e.key === 'ArrowRight') setActiveIndex((i) => (i === null ? null : (i + 1) % visible.length));
      if (e.key === 'ArrowLeft')
        setActiveIndex((i) => (i === null ? null : (i - 1 + visible.length) % visible.length));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeIndex, visible.length]);

  const activeItem = activeIndex !== null ? visible[activeIndex] : null;

  return (
    <section className={compact ? 'mt-8' : 'mt-12 w-full max-w-6xl mx-auto px-4 sm:px-6'}>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="text-left">
          <span className="inline-flex rounded-full bg-brand-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
            Inside Our Clinic
          </span>
          <h2 className="mt-1.5 text-lg font-extrabold tracking-tight text-slate-900 sm:text-xl dark:text-white">
            Clinic Tour &amp; Facilities
          </h2>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setFilter(cat);
                setActiveIndex(null);
              }}
              className={`rounded-full px-3 py-1.5 text-[11px] font-semibold transition ${
                filter === cat
                  ? 'bg-brand-600 text-white shadow-sm'
                  : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700 dark:hover:bg-slate-800'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((item, idx) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setActiveIndex(idx)}
            className="group relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-slate-200/80 bg-slate-900 text-left shadow-sm transition hover:border-brand-400 hover:shadow-lg dark:border-slate-800 dark:hover:border-brand-700"
          >
            <img
              src={item.src}
              alt={item.title}
              loading="lazy"
              className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/25 to-transparent" />
            <span className="absolute left-3 top-3 rounded-full bg-slate-950/60 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur-sm">
              {item.category}
            </span>
            <span className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-slate-950/60 text-white opacity-0 backdrop-blur-sm transition group-hover:opacity-100">
              <Expand className="h-4 w-4" />
            </span>
            <div className="absolute inset-x-0 bottom-0 p-4">
              <p className="text-sm font-bold text-white">{item.title}</p>
              <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-200/90">{item.subtitle}</p>
            </div>
          </button>
        ))}
      </div>

      {/* Interactive Lightbox Modal */}
      {activeItem && activeIndex !== null && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          onClick={() => setActiveIndex(null)}
        >
          <div
            className="relative w-full max-w-4xl overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setActiveIndex(null)}
              className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-slate-950/70 text-white transition hover:bg-slate-800"
              aria-label="Close preview"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="relative aspect-[16/9] bg-black">
              <img
                src={activeItem.src}
                alt={activeItem.title}
                className="h-full w-full object-cover"
              />
              {visible.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => setActiveIndex((activeIndex - 1 + visible.length) % visible.length)}
                    className="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-slate-950/70 text-white transition hover:bg-brand-600"
                    aria-label="Previous image"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveIndex((activeIndex + 1) % visible.length)}
                    className="absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-slate-950/70 text-white transition hover:bg-brand-600"
                    aria-label="Next image"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              )}
            </div>

            <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-brand-400">
                  {activeItem.category} • {activeIndex + 1} / {visible.length}
                </p>
                <h3 className="text-base font-bold text-white">{activeItem.title}</h3>
                <p className="mt-0.5 text-xs text-slate-300">{activeItem.subtitle}</p>
              </div>
              {onBookClick && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveIndex(null);
                    onBookClick();
                  }}
                  className="btn-primary shrink-0 px-4 py-2 text-xs"
                >
                  Book Visit
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
