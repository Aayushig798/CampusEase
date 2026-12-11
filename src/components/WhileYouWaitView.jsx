import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  CalendarClock,
  CheckCircle2,
  HeartHandshake,
  Sparkles
} from 'lucide-react';
import { MAX_INPUT_CHARS, postCheckin } from '../api.js';

export default function WhileYouWaitView({
  dept,
  booking,
  setBooking,
  urgency,
  onBack,
  onOpenImmediateHelp,
  onCrisisDetected,
  onDebugCheckin
}) {
  const [checkinMood, setCheckinMood] = useState(null);
  const [checkinNote, setCheckinNote] = useState('');
  const [checkinReply, setCheckinReply] = useState(null);
  const [loading, setLoading] = useState(false);
  const [cancelledSlotAccepted, setCancelledSlotAccepted] = useState(false);
  const [cancelledSlotDeclined, setCancelledSlotDeclined] = useState(false);

  const earlierSlot = dept?.slots?.cancelledEarlierSlot || 'Tomorrow, 9:15 AM (newly opened cancellation slot)';

  async function handleCheckin(mood) {
    setCheckinMood(mood);
    setLoading(true);
    try {
      const data = await postCheckin({
        mood,
        departmentName: booking?.departmentName || dept?.name,
        note: checkinNote
      });
      onDebugCheckin(data);
      if (data.crisis) {
        onCrisisDetected();
        return;
      }
      setCheckinReply(data);
      if (mood === 'Heavier' && booking) {
        setBooking((prev) =>
          prev
            ? {
                ...prev,
                escalated: true,
                slot: earlierSlot
              }
            : prev
        );
      }
    } catch {
      setCheckinReply({
        mood,
        escalated: mood === 'Heavier',
        reply:
          mood === 'Heavier'
            ? "Thank you for telling us things feel heavier. We've moved your appointment earlier and alerted your advisor."
            : 'Thank you for checking in. Your appointment stays reserved and 0-wait tools are open anytime.',
        suggestedAction: ''
      });
    } finally {
      setLoading(false);
    }
  }

  function acceptCancelledSlot() {
    setCancelledSlotAccepted(true);
    if (booking) {
      setBooking((prev) => (prev ? { ...prev, slot: earlierSlot } : prev));
    }
  }

  const greatestNeedActive = urgency === 'high' || checkinMood === 'Heavier' || booking?.escalated;

  return (
    <section className="stack-lg" aria-labelledby="wait-heading">
      <div>
        <button type="button" className="btn btn-secondary" onClick={onBack}>
          <ArrowLeft size={18} aria-hidden="true" />
          Back to Home
        </button>
      </div>

      <div className="stack-sm">
        <span className="badge badge-low" style={{ alignSelf: 'flex-start' }}>
          While you wait
        </span>
        <h1 id="wait-heading" className="page-title">
          Support made easy, even while you wait
        </h1>
        {booking && (
          <p className="muted" style={{ margin: 0 }}>
            Current booking: <strong>{booking.departmentName}</strong> with {booking.advisorName} —{' '}
            <strong>{booking.slot}</strong>
          </p>
        )}
      </div>

      {/* Day 2 Check-in */}
      <div className="card stack-md" aria-labelledby="day2-heading">
        <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
          <h2 id="day2-heading" className="section-title">
            Day 2 check-in
          </h2>
          <span className="badge badge-low">Quick &amp; optional</span>
        </div>
        <p style={{ margin: 0 }}>
          How are things feeling today while you wait for your session?
        </p>

        <div>
          <label htmlFor="checkin-note" className="field-label">
            Optional short note for your check-in
          </label>
          <input
            id="checkin-note"
            type="text"
            className="text-input"
            maxLength={MAX_INPUT_CHARS}
            value={checkinNote}
            onChange={(e) => setCheckinNote(e.target.value)}
            placeholder="E.g., Still struggling to sleep before Friday's exam..."
          />
        </div>

        <div className="row-wrap" role="group" aria-label="Day 2 check-in mood">
          {['Better', 'Same', 'Heavier'].map((mood) => (
            <button
              key={mood}
              type="button"
              className="choice-card"
              disabled={loading}
              aria-pressed={checkinMood === mood}
              onClick={() => handleCheckin(mood)}
            >
              {mood}
            </button>
          ))}
        </div>

        {loading && (
          <p className="muted" style={{ margin: 0 }}>
            <Sparkles size={16} aria-hidden="true" /> Preparing a gentle reply...
          </p>
        )}

        {checkinReply && (
          <div className="card-soft stack-sm" aria-live="polite">
            <p style={{ margin: 0 }}>{checkinReply.reply}</p>
            {checkinReply.suggestedAction && (
              <p className="muted" style={{ margin: 0, fontSize: '0.9rem' }}>
                {checkinReply.suggestedAction}
              </p>
            )}
          </div>
        )}

        {checkinReply?.escalated && (
          <div
            className="card-soft stack-sm"
            style={{ borderColor: 'var(--crisis-border)', borderWidth: '1.5px' }}
            role="status"
          >
            <div className="row-wrap">
              <AlertTriangle size={20} aria-hidden="true" />
              <strong>Escalated — Priority Support Activated</strong>
            </div>
            <p style={{ margin: 0 }}>
              Your booking has been moved earlier to <strong>{earlierSlot}</strong> and{' '}
              <strong>{booking?.advisorName || 'your advisor'}</strong> has been alerted so you are seen sooner.
            </p>
          </div>
        )}
      </div>

      {/* Slot Just Opened card */}
      <div className="card stack-md" aria-labelledby="cancelled-slot-heading">
        <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
          <div className="row-wrap">
            <Bell size={20} aria-hidden="true" />
            <h2 id="cancelled-slot-heading" className="section-title">
              A slot just opened
            </h2>
          </div>
          <span className={`badge ${greatestNeedActive ? 'badge-high' : 'badge-medium'}`}>
            {greatestNeedActive ? 'Priority: Greatest need match' : 'Cancellation queue'}
          </span>
        </div>

        <p style={{ margin: 0 }}>
          Someone cancelled an earlier appointment with <strong>{dept?.name || 'your matched team'}</strong>:{' '}
          <strong>{earlierSlot}</strong>. Cancelled slots are offered first to students with the greatest need.
        </p>

        {cancelledSlotAccepted ? (
          <div className="card-soft row-wrap" role="status">
            <CheckCircle2 size={20} aria-hidden="true" />
            <span>
              Earlier slot claimed: <strong>{earlierSlot}</strong>. Your previous slot was released for another student.
            </span>
          </div>
        ) : cancelledSlotDeclined ? (
          <p className="muted" style={{ margin: 0 }}>
            No problem—you kept your existing slot, and this opening was passed to the next student in need.
          </p>
        ) : (
          <div className="row-wrap">
            <button type="button" className="btn btn-primary" onClick={acceptCancelledSlot}>
              Take this earlier slot
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setCancelledSlotDeclined(true)}
            >
              Keep my current slot
            </button>
          </div>
        )}
      </div>

      {/* Day 7 Soft Reminder */}
      <div className="card stack-sm" aria-labelledby="day7-heading">
        <div className="row-wrap">
          <CalendarClock size={20} aria-hidden="true" />
          <h2 id="day7-heading" className="section-title">
            Day 7 soft reminder
          </h2>
        </div>
        <p className="muted" style={{ margin: 0 }}>
          Just a gentle nudge: your advisor already has your &ldquo;Tell your story once&rdquo; note (shared with your
          consent). You don&apos;t need to prepare a speech—just bring yourself.
        </p>
        <div>
          <button type="button" className="btn btn-soft" onClick={onOpenImmediateHelp}>
            <HeartHandshake size={18} aria-hidden="true" />
            Open 0-wait tools anytime
          </button>
        </div>
      </div>
    </section>
  );
}
