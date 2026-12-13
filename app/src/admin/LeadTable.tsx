import { LEAD_STATUS_LABELS, LEAD_TYPE_LABELS, isFollowUpDue } from './outreachContract'
import type { Lead } from './outreachContract'

interface LeadTableProps {
  leads: readonly Lead[]
  today: string
  selectedId: string | null
  onSelect: (id: string) => void
}

const dash = (value: string) => value || '—'

const LeadTable = ({ leads, today, selectedId, onSelect }: LeadTableProps) => {
  if (leads.length === 0) {
    return <p className="admin-empty">No leads match.</p>
  }
  return (
    <div className="admin-table-wrap">
      <table className="admin-table">
        <caption className="admin-sr-only">Leads</caption>
        <thead>
          <tr>
            <th scope="col">Organization</th>
            <th scope="col">Type</th>
            <th scope="col">Contact</th>
            <th scope="col">Country</th>
            <th scope="col">Status</th>
            <th scope="col">Last contacted</th>
            <th scope="col">Next follow-up</th>
          </tr>
        </thead>
        <tbody>
          {leads.map((lead) => {
            const due = isFollowUpDue(lead, today)
            const selected = lead.id === selectedId
            const className = ['admin-row', due ? 'admin-row--due' : '', selected ? 'admin-row--selected' : '']
              .filter(Boolean)
              .join(' ')
            return (
              <tr key={lead.id} className={className} data-due={due ? 'true' : undefined} onClick={() => onSelect(lead.id)}>
                <th scope="row">
                  <button
                    type="button"
                    className="admin-row__open"
                    aria-current={selected ? 'true' : undefined}
                    onClick={(e) => {
                      e.stopPropagation()
                      onSelect(lead.id)
                    }}
                  >
                    {lead.organization}
                  </button>
                </th>
                <td>{LEAD_TYPE_LABELS[lead.type] ?? lead.type}</td>
                <td>{dash(lead.contactName)}</td>
                <td>{dash(lead.country)}</td>
                <td>
                  <span className={`admin-status admin-status--${lead.status}`}>{LEAD_STATUS_LABELS[lead.status] ?? lead.status}</span>
                </td>
                <td>{dash(lead.lastContactedAt)}</td>
                <td>
                  {dash(lead.nextFollowUpAt)}
                  {due ? <span className="admin-due-badge"> Due</span> : null}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export default LeadTable
