import React, { useEffect, useState } from 'react';
import { ArrowLeft, CalendarCheck, CheckCircle2, Clock, RefreshCw, UserCheck } from 'lucide-react';
import { postSummary } from '../api.js';

export default function BookingView({
  dept,
  talkTiming,
  selectedCards,
  freeText,
  urgency,
  postAudioMood,
  booking,
  onConfirmBooking,
  onOpenWhileWaiting,
  onBack,
  onCrisisDetected,
  onDebugSummary
}) {
  const advisor = dept?.advisors?.[0];
  const isNow = talkTiming === 'Now';
  const slots = isNow ? dept?.slots?.today || [] : dept?.slots?.within48h || [];

  const [selectedSlot, setSelectedSlot] = useState(slots[0] ? '' : '');
  const [summaryText, setSummaryText] = useState('');
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [consentChecked, setConsentChecked] = useState(false);

  async function loadSummary() {
    if (!dept) return;
    setSummaryLoading(true);
    try {
      const data = await postSummary({
        cards: selectedCards,
        text: freeText,
        urgency,
        mood: postAudioMood,
        departmentName: dept.name
      });
      onDebugSummary(data);
      if (data.crisis) {
        onCrisisDetected();
        return;
      }
      setSummaryText(data.summary);
    } catch {
      setSummaryText(
        `The student is seeking support from ${dept.name}. Topics noted: ${
          selectedCards.length ? selectedCards.join(', ') : 'general support'
        }.`
      );
    } finally {
      setSummaryLoading(false);
    }
  }

  useEffect(() => {
    if (!booking && dept) {
      loadSummary();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dept?.id]);

  if (!dept || !advisor) {
    return null;
  }

  if (booking) {
    return (
      <section className="stack-lg" aria-labelledby="booking-confirmed-heading">
        <div className="card stack-md">
          <div className="row-wrap">
            <CheckCircle2 size={28} aria-hidden="true" style={{ color: 'var(--primary)' }} />
            <h1 id="booking-confirmed-heading" className="page-title">
              Appointment confirmed
            </h1>
          </div>

          <div className="card-soft stack-sm">
            <div>
              <strong>Department:</strong> {booking.departmentName}
            </div>
            <div>
              <strong>Advisor:</strong> {booking.advisorName} ({booking.advisorRole})
            </div>
            <div>
              <strong>Time slot:</strong> {booking.slot}
            </div>
            <div>
              <strong>Story summary:</strong> Shared with your explicit consent so you won&apos;t have to repeat yourself.
            </div>
          </div>

          <p className="muted" style={{ margin: 0 }}>
            We&apos;ll check in with you while you wait, and if distress gets heavier or a cancellation opens sooner,
            we&apos;ll offer it to you right away.
          </p>

          <button
            type="button"
            className="btn btn-primary btn-lg btn-full"
            onClick={onOpenWhileWaiting}
          >
            Continue to &ldquo;While you wait&rdquo;
          </button>
        </div>
      </section>
    );
  }

  const canBook = Boolean(selectedSlot) && consentChecked && !summaryLoading;

  return (
    <section className="stack-lg" aria-labelledby="booking-heading">
      <div>
        <button type="button" className="btn btn-secondary" onClick={onBack}>
          <ArrowLeft size={18} aria-hidden="true" />
          Back
        </button>
      </div>

      <div className="stack-sm">
        <span className="badge badge-low" style={{ alignSelf: 'flex-start' }}>
          <Clock size={14} aria-hidden="true" />
          {isNow ? 'Showing today triage slots' : 'Showing slots within 24–48 hours'}
        </span>
        <h1 id="booking-heading" className="page-title">
          Book with {dept.name}
        </h1>
      </div>

      {/* ONE recommended advisor */}
      <div className="card stack-sm" aria-label="Recommended advisor">
        <div className="row-wrap">
          <UserCheck size={20} aria-hidden="true" />
          <h2 className="section-title">Recommended advisor: {advisor.name}</h2>
        </div>
        <p style={{ margin: 0, fontWeight: 700 }}>{advisor.role}</p>
        <p className="muted" style={{ margin: 0 }}>
          {advisor.bio}
        </p>
        <p className="muted" style={{ margin: 0, fontSize: '0.9rem' }}>
          Languages: {advisor.languages.join(', ')} · Location: {dept.contacts.location}
        </p>
      </div>

      {/* 2-3 time slots */}
      <div className="card stack-md">
        <h2 className="section-title">Pick a time slot</h2>
        <div className="stack-sm" role="radiogroup" aria-label="Available appointment slots">
          {slots.map((slot) => (
            <button
              key={slot}
              type="button"
              role="radio"
              aria-checked={selectedSlot === slot}
              className="choice-card"
              aria-pressed={selectedSlot === slot}
              onClick={() => setSelectedSlot(slot)}
            >
              <CalendarCheck size={18} aria-hidden="true" />
              <span>{slot}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Tell your story once summary + consent */}
      <div className="card stack-md">
        <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
          <h2 className="section-title">&ldquo;Tell your story once&rdquo; summary</h2>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={loadSummary}
            disabled={summaryLoading}
          >
            <RefreshCw size={16} aria-hidden="true" />
            Refresh
          </button>
        </div>

        <div className="card-soft" aria-live="polite">
          {summaryLoading ? (
            <p className="muted" style={{ margin: 0 }}>
              Preparing a neutral 3–5 line summary from what you shared...
            </p>
          ) : (
            <p style={{ margin: 0 }}>{summaryText}</p>
          )}
        </div>

        <label className="consent-row">
          <input
            type="checkbox"
            checked={consentChecked}
            onChange={(e) => setConsentChecked(e.target.checked)}
          />
          <span>
            <strong>I consent</strong> to share this summary with {advisor.name} so I don&apos;t have to repeat my
            story at the session.
          </span>
        </label>

        <button
          type="button"
          className="btn btn-primary btn-lg btn-full"
          disabled={!canBook}
          onClick={() =>
            onConfirmBooking({
              departmentId: dept.id,
              departmentName: dept.name,
              advisorName: advisor.name,
              advisorRole: advisor.role,
              slot: selectedSlot,
              summaryShared: true,
              summaryText,
              escalated: false
            })
          }
        >
          Confirm booking
        </button>
        {!canBook && (
          <p className="muted" style={{ margin: 0, fontSize: '0.88rem', textAlign: 'center' }}>
            Pick a slot above and tick the consent box to enable booking.
          </p>
        )}
      </div>
    </section>
  );
}
