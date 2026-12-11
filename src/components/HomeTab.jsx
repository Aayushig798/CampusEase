import React from 'react';
import { Compass, HeartHandshake, Lock, CalendarCheck, ArrowRight } from 'lucide-react';

export default function HomeTab({
  onGetHelpNow,
  onFindDepartment,
  onOpenDepartments,
  booking,
  onOpenWhileWaiting
}) {
  return (
    <section className="stack-lg" aria-labelledby="home-heading">
      <div className="card stack-md">
        <div className="stack-sm">
          <span className="badge badge-low" style={{ alignSelf: 'flex-start' }}>
            Hi Riya · 2nd Year
          </span>
          <h1 id="home-heading" className="page-title">
            What&apos;s going on today?
          </h1>
          <p className="muted" style={{ margin: 0 }}>
            Support made easy, even while you wait. You don&apos;t need to know which of the 12 university departments
            handles what—start where you are.
          </p>
        </div>

        <div className="stack-sm">
          <button type="button" className="btn btn-primary btn-lg btn-full" onClick={onGetHelpNow}>
            <HeartHandshake size={20} aria-hidden="true" />
            Get help now (0-wait tools)
          </button>

          <button type="button" className="btn btn-soft btn-lg btn-full" onClick={onFindDepartment}>
            <Compass size={20} aria-hidden="true" />
            Find the right department
          </button>

          <button type="button" className="btn btn-secondary btn-full" onClick={onOpenDepartments}>
            Browse all 12 departments
          </button>
        </div>
      </div>

      {booking && (
        <div className="card-soft stack-sm" aria-label="Active booking shortcut">
          <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
            <div className="row-wrap">
              <CalendarCheck size={20} aria-hidden="true" />
              <strong>Booked: {booking.departmentName}</strong>
            </div>
            <span className="badge badge-low">{booking.slot}</span>
          </div>
          <p className="muted" style={{ margin: 0 }}>
            With {booking.advisorName}. Check in while you wait or view earlier cancellation openings.
          </p>
          <div>
            <button type="button" className="btn btn-secondary" onClick={onOpenWhileWaiting}>
              Open &ldquo;While you wait&rdquo; <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      <div className="card-soft stack-sm" role="note" aria-label="Privacy note">
        <div className="row-wrap">
          <Lock size={18} aria-hidden="true" />
          <strong>Your privacy comes first</strong>
        </div>
        <p className="muted" style={{ margin: 0 }}>
          Nothing you type here is logged or saved to disk. Everything stays only in memory during this session, and any
          advisor summary is shared only if you tick the consent box. CampusEase AI is a guide, not a counsellor.
        </p>
      </div>
    </section>
  );
}
