import { LEAD_STATUSES, LEAD_STATUS_LABELS, isFollowUpDue } from './outreachContract';
import type { Lead, LeadStatus } from './outreachContract';

interface DashboardProps {
  leads: readonly Lead[];
  /** Today's local date, YYYY-MM-DD. */
  today: string;
}

const Dashboard = ({ leads, today }: DashboardProps) => {
  const counts = Object.fromEntries(LEAD_STATUSES.map((s) => [s, 0])) as Record<LeadStatus, number>;
  let due = 0;
  for (const lead of leads) {
    if (Object.hasOwn(counts, lead.status)) counts[lead.status] += 1;
    if (isFollowUpDue(lead, today)) due += 1;
  }

  return (
    <section className="admin-dashboard" aria-labelledby="admin-dashboard-title">
      <h2 id="admin-dashboard-title" className="admin-sr-only">
        Overview
      </h2>
      <ul role="list" className="admin-stats">
        <li className={`admin-stat admin-stat--due${due > 0 ? ' admin-stat--alert' : ''}`} data-stat="due">
          <span className="admin-stat__value">{due}</span>
          <span className="admin-stat__label">Follow-ups due</span>
        </li>
        <li className="admin-stat" data-stat="total">
          <span className="admin-stat__value">{leads.length}</span>
          <span className="admin-stat__label">All leads</span>
        </li>
        {LEAD_STATUSES.map((status) => (
          <li key={status} className="admin-stat" data-stat={status}>
            <span className="admin-stat__value">{counts[status]}</span>
            <span className="admin-stat__label">{LEAD_STATUS_LABELS[status]}</span>
          </li>
        ))}
      </ul>
    </section>
  );
};

export default Dashboard;
