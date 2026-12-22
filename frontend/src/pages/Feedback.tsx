import React, { useMemo, useState } from 'react';
import { ExternalLink, MessageSquareHeart, Send, Star, ThumbsUp } from 'lucide-react';
import { useHMS } from '../store/HMSContext';
import { FeedbackEntry } from '../types';
import { formatDateReadable, resolveDoctorIdForUser } from '../utils';
import { SectionHeader } from '../shared/UI';

export const FeedbackView: React.FC = () => {
  const { currentUser, doctors, feedback, settings, addFeedback, notify } = useHMS();
  const [doctorId, setDoctorId] = useState(doctors[0]?.id || '');
  const [rating, setRating] = useState(5);
  const [category, setCategory] = useState<FeedbackEntry['category']>('Consultation');
  const [comment, setComment] = useState('');
  const [filterDoc, setFilterDoc] = useState('All');

  const isDoctor = currentUser?.role === 'doctor';
  const myDocId = isDoctor ? resolveDoctorIdForUser(currentUser, doctors) : undefined;
  const scopedFeedback = useMemo(
    () => (isDoctor ? feedback.filter((f) => f.doctorId === myDocId) : feedback),
    [feedback, isDoctor, myDocId]
  );

  const avgRating = useMemo(() => {
    if (!scopedFeedback.length) return 5.0;
    return scopedFeedback.reduce((s, f) => s + f.rating, 0) / scopedFeedback.length;
  }, [scopedFeedback]);

  const ratingCounts = useMemo(() => {
    const map: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    scopedFeedback.forEach((f) => {
      map[f.rating] = (map[f.rating] || 0) + 1;
    });
    return map;
  }, [scopedFeedback]);

  const visible = scopedFeedback.filter((f) => isDoctor || filterDoc === 'All' || f.doctorId === filterDoc);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const doc = doctors.find((d) => d.id === doctorId) || doctors[0];
    if (!doc || !comment.trim()) return;
    addFeedback({
      patientName: currentUser?.name || 'Anonymous Patient',
      patientEmail: currentUser?.email || 'patient@example.com',
      doctorId: doc.id,
      doctorName: doc.name,
      rating,
      category,
      comment: comment.trim(),
      googleReviewClicked: rating >= 4,
      source: 'Patient Portal',
    });
    setComment('');
    setRating(5);
  };

  return (
    <div>
      <SectionHeader
        badge="FEEDBACK & GOOGLE REVIEWS"
        title="Patient Experience & Post-Visit Review Loop"
        description="Collect honest ratings inside the portal and automatically route happy patients (4–5 stars) to leave a public Google Review."
        actions={
          <a
            href={settings.googleReviewUrl}
            target="_blank"
            rel="noreferrer"
            onClick={() => notify('Opening Google Review link', 'Exact link sent by n8n post-visit workflow.', 'info')}
            className="btn-secondary"
          >
            <Star className="h-4 w-4 text-amber-500" />
            Google Review Link
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left: Rating Breakdown + Submit Feedback Form */}
        <div className="space-y-6">
          <div className="card p-5">
            <div className="flex items-center gap-4">
              <div className="text-center">
                <p className="text-4xl font-extrabold text-slate-900 dark:text-white">{avgRating.toFixed(1)}</p>
                <div className="mt-1 flex justify-center gap-0.5 text-amber-400">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star key={s} className={`h-3.5 w-3.5 ${s <= Math.round(avgRating) ? 'fill-current' : 'text-slate-300'}`} />
                  ))}
                </div>
                <p className="mt-1 text-[11px] font-medium text-slate-500">{scopedFeedback.length} reviews</p>
              </div>
              <div className="flex-1 space-y-1.5">
                {[5, 4, 3, 2, 1].map((star) => {
                  const pct = scopedFeedback.length ? Math.round((ratingCounts[star] / scopedFeedback.length) * 100) : 0;
                  return (
                    <div key={star} className="flex items-center gap-2 text-xs">
                      <span className="w-4 font-semibold text-slate-600 dark:text-slate-300">{star}</span>
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div className="h-full rounded-full bg-amber-400" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="w-8 text-right text-[11px] text-slate-400">{pct}%</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="card p-5 space-y-4">
            <div className="flex items-center gap-2">
              <MessageSquareHeart className="h-5 w-5 text-brand-600 dark:text-brand-400" />
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Share Your Feedback</h2>
            </div>

            <div>
              <label className="label">Doctor / Specialist</label>
              <select className="input" value={doctorId} onChange={(e) => setDoctorId(e.target.value)}>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.specialty})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="label">Your Rating</label>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setRating(s)}
                    className={`rounded-lg p-1.5 transition ${
                      s <= rating ? 'bg-amber-50 text-amber-500 dark:bg-amber-900/30' : 'text-slate-300 hover:text-amber-400'
                    }`}
                    aria-label={`Rate ${s} stars`}
                  >
                    <Star className={`h-6 w-6 ${s <= rating ? 'fill-current' : ''}`} />
                  </button>
                ))}
                <span className="ml-1 text-xs font-semibold text-slate-500">{rating}/5</span>
              </div>
            </div>

            <div>
              <label className="label">Category</label>
              <select className="input" value={category} onChange={(e) => setCategory(e.target.value as FeedbackEntry['category'])}>
                <option>Consultation</option>
                <option>Booking Experience</option>
                <option>Reports & Lab</option>
                <option>Wait Time</option>
                <option>Cleanliness</option>
              </select>
            </div>

            <div>
              <label className="label">Comments *</label>
              <textarea
                className="input min-h-[90px]"
                placeholder="Tell us what went well or how we can improve..."
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                required
              />
            </div>

            <button type="submit" className="btn-primary w-full">
              <Send className="h-4 w-4" />
              Submit Feedback
            </button>
            <p className="text-[11px] text-slate-400">
              Smart routing: Ratings of 4–5★ trigger a polite Google Review prompt; 1–3★ notify clinic management privately.
            </p>
          </form>
        </div>

        {/* Right: Reviews Feed */}
        <div className="space-y-4 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {isDoctor ? `Patient Reviews for ${currentUser?.name}` : 'Recent Patient Reviews'}
            </h2>
            {!isDoctor && (
              <select
                className="input w-auto py-2 text-xs"
                value={filterDoc}
                onChange={(e) => setFilterDoc(e.target.value)}
              >
                <option value="All">All Doctors</option>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="space-y-3.5">
            {visible.map((item) => (
              <div key={item.id} className="card p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-bold text-slate-900 dark:text-white">{item.patientName}</p>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {item.category}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      For <strong className="text-brand-700 dark:text-brand-400">{item.doctorName}</strong> • {formatDateReadable(item.createdAt)} • {item.source}
                    </p>
                  </div>
                  <div className="flex items-center gap-0.5 rounded-full bg-amber-50 px-2.5 py-1 text-amber-500 dark:bg-amber-900/30">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star key={s} className={`h-3.5 w-3.5 ${s <= item.rating ? 'fill-current' : 'opacity-30'}`} />
                    ))}
                  </div>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">{item.comment}</p>
                {item.googleReviewClicked && (
                  <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
                    <ThumbsUp className="h-3 w-3" />
                    Shared via Google Review workflow
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
