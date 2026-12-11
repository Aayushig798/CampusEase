import React from 'react';
import { Compass, HeartHandshake, CalendarCheck, ArrowRight } from 'lucide-react';

export default function HomeTab({
  onGetHelpNow,
  onFindDepartment,
  onOpenDepartments,
  booking,
  onOpenWhileWaiting
}) {
  return (
    <section className="home-center stack-lg" aria-labelledby="home-heading">
      <div className="card stack-md home-card">
        <div className="stack-sm home-card-header">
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
        <div className="card-soft stack-sm home-card" aria-label="Active booking shortcut">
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
    </section>
  );
}
