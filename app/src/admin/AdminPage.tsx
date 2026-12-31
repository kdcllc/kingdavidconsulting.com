import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { LEAD_STATUSES, LEAD_STATUS_LABELS, LEAD_TYPES, LEAD_TYPE_LABELS } from './outreachContract';
import type { Lead, LeadInput, LeadStatus, LeadType } from './outreachContract';
import { LOGIN_URL, LOGOUT_URL, NotAuthorizedError, SignedOutError, createOutreachClient, fetchCurrentUser } from './api';
import type { CurrentUser, OutreachClient } from './api';
import { leadsToCsv } from './csv';
import { emptyLeadInput, leadToInput, todayLocal } from './adminUtils';
import Dashboard from './Dashboard';
import LeadTable from './LeadTable';
import LeadForm from './LeadForm';
import LeadDetail from './LeadDetail';
import ImportPanel from './ImportPanel';
import WaitlistPanel from './WaitlistPanel';
import { createWaitlistClient } from './waitlistApi';
import type { WaitlistClient } from './waitlistApi';
import AnalyticsPanel from './AnalyticsPanel';
import { createAnalyticsClient } from './analyticsApi';
import type { AnalyticsClient } from './analyticsApi';
import './admin.css';

export interface AdminPageProps {
  /** Injected in tests; defaults to a client using the global fetch. */
  client?: OutreachClient;
  /** Today's local date (YYYY-MM-DD); defaults to the browser's local date. */
  today?: string;
  /** Injected in tests; defaults to a client using the global fetch. */
  waitlistClient?: WaitlistClient;
  /** Injected in tests; defaults to a client using the global fetch. */
  analyticsClient?: AnalyticsClient;
}

/** Byte-order mark so spreadsheet apps read the export as UTF-8. */
const CSV_BOM = '\uFEFF';

type LeadsState = 'loading' | 'ready' | 'error';
/** Sign-in problems replace the whole page. `unconfirmed`: signed out again right after a sign-in redirect. */
type AuthProblem = 'forbidden' | 'signed_out' | 'unconfirmed';
const TABS = [
  { id: 'leads', label: 'Outreach leads' },
  { id: 'waitlist', label: 'Waitlist' },
  { id: 'analytics', label: 'Analytics' },
] as const;
type TabId = (typeof TABS)[number]['id'];

type Panel = { kind: 'none' } | { kind: 'detail'; id: string } | { kind: 'add' } | { kind: 'edit'; id: string };

const authProblemFor = (err: unknown): AuthProblem | null => {
  if (err instanceof SignedOutError) return err.redirected ? 'signed_out' : 'unconfirmed';
  if (err instanceof NotAuthorizedError) return 'forbidden';
  return null;
};

const AdminPage = ({
  client: clientProp,
  today: todayProp,
  waitlistClient: waitlistClientProp,
  analyticsClient: analyticsClientProp,
}: AdminPageProps) => {
  const uid = useId();
  const client = useMemo(() => clientProp ?? createOutreachClient(), [clientProp]);
  const waitlistClient = useMemo(() => waitlistClientProp ?? createWaitlistClient(), [waitlistClientProp]);
  const analyticsClient = useMemo(() => analyticsClientProp ?? createAnalyticsClient(), [analyticsClientProp]);
  const today = todayProp ?? todayLocal();
  const [tab, setTab] = useState<TabId>('leads');
  const [leadsState, setLeadsState] = useState<LeadsState>('loading');
  const [authProblem, setAuthProblem] = useState<AuthProblem | null>(null);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [typeFilter, setTypeFilter] = useState<LeadType | ''>('');
  const [statusFilter, setStatusFilter] = useState<LeadStatus | ''>('');
  const [search, setSearch] = useState('');
  const [panel, setPanel] = useState<Panel>({ kind: 'none' });
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    fetchCurrentUser().then((u) => {
      if (active) setUser(u);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    client.listLeads().then(
      (list) => {
        if (!active) return;
        setLeads(list);
        setLeadsState('ready');
      },
      (err: unknown) => {
        if (!active) return;
        const problem = authProblemFor(err);
        if (problem) setAuthProblem(problem);
        else setLeadsState('error');
      },
    );
    return () => {
      active = false;
    };
  }, [client, reloadKey]);

  /** Errors from child actions: switch the page for signed-out/forbidden, otherwise the child shows its own message. */
  const handleError = useCallback((err: unknown) => {
    const problem = authProblemFor(err);
    if (problem) setAuthProblem(problem);
  }, []);

  /** Picks up a lead copied from the waitlist. A loaded list is refreshed in place and kept if the request fails. */
  const refreshLeads = useCallback(() => {
    if (leadsState !== 'ready') setReloadKey((k) => k + 1);
    else client.listLeads().then(setLeads, handleError);
  }, [client, leadsState, handleError]);

  const reload = () => {
    setLeadsState('loading');
    setReloadKey((k) => k + 1);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leads.filter((lead) => {
      if (typeFilter && lead.type !== typeFilter) return false;
      if (statusFilter && lead.status !== statusFilter) return false;
      if (!q) return true;
      return [lead.organization, lead.contactName, lead.email].some((v) => v.toLowerCase().includes(q));
    });
  }, [leads, typeFilter, statusFilter, search]);

  const selectedId = panel.kind === 'detail' || panel.kind === 'edit' ? panel.id : null;
  const selected = selectedId ? (leads.find((l) => l.id === selectedId) ?? null) : null;

  const replaceLead = useCallback((lead: Lead) => {
    setLeads((list) => list.map((l) => (l.id === lead.id ? lead : l)));
  }, []);

  const saveLead = async (input: LeadInput) => {
    if (panel.kind === 'edit') {
      const lead = await client.updateLead(panel.id, input);
      replaceLead(lead);
      setPanel({ kind: 'detail', id: lead.id });
      setNotice(`Saved ${lead.organization}.`);
    } else {
      const lead = await client.createLead(input);
      setLeads((list) => [lead, ...list.filter((l) => l.id !== lead.id)]);
      setPanel({ kind: 'detail', id: lead.id });
      setNotice(`Added ${lead.organization}.`);
    }
  };

  const exportCsv = () => {
    const blob = new Blob([CSV_BOM, leadsToCsv(filtered)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `outreach-leads-${today}.csv`;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  /** Arrow, Home and End keys move between tabs and select the focused one. */
  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const targets: Record<string, number> = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: TABS.length - 1 };
    const target = targets[e.key];
    if (target === undefined) return;
    const next = TABS[(target + TABS.length) % TABS.length];
    if (!next) return;
    e.preventDefault();
    setTab(next.id);
    document.getElementById(`${uid}-tab-${next.id}`)?.focus();
  };

  const header = (
    <header className="admin-header">
      <h1 className="admin-header__title">Outreach</h1>
      <div className="admin-header__user">
        {user && authProblem !== 'unconfirmed' ? <span>Signed in as {user.userDetails}</span> : null}
        <a href={LOGOUT_URL}>Sign out</a>
      </div>
    </header>
  );

  if (authProblem) {
    return (
      <div className="admin-page">
        {header}
        {authProblem === 'forbidden' ? (
          <p className="admin-message" role="alert">
            Your account is not allowed to use the outreach admin. Sign out and sign in with the account that has the admin role.
          </p>
        ) : authProblem === 'signed_out' ? (
          <p className="admin-message" role="status">
            Your session has ended. Taking you to sign in… If nothing happens, <a href={LOGIN_URL}>sign in again</a>.
          </p>
        ) : (
          <p className="admin-message" role="alert">
            Your session could not be confirmed. <a href={LOGIN_URL}>Sign in again</a>.
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="admin-page">
      {header}
      <div className="admin-tabs" role="tablist" aria-label="Admin views">
        {TABS.map((t, index) => (
          <button
            key={t.id}
            id={`${uid}-tab-${t.id}`}
            type="button"
            role="tab"
            className="admin-tab"
            aria-selected={tab === t.id}
            aria-controls={`${uid}-panel-${t.id}`}
            tabIndex={tab === t.id ? 0 : -1}
            onClick={() => setTab(t.id)}
            onKeyDown={(e) => onTabKey(e, index)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Kept mounted while hidden so an open form or import preview survives a tab switch. */}
      <div id={`${uid}-panel-leads`} role="tabpanel" aria-labelledby={`${uid}-tab-leads`} hidden={tab !== 'leads'}>
        {leadsState === 'loading' ? (
          <p className="admin-message" role="status">
            Loading leads…
          </p>
        ) : null}
        {leadsState === 'error' ? (
          <div className="admin-message" role="alert">
            <p>Could not load the leads. Please try again.</p>
            <button type="button" className="admin-button" onClick={reload}>
              Try again
            </button>
          </div>
        ) : null}
        {leadsState === 'ready' ? (
          <>
            <Dashboard leads={leads} today={today} />

            <section className="admin-toolbar" aria-label="Filter leads">
              <div className="admin-field">
                <label htmlFor={`${uid}-type`}>Type</label>
                <select id={`${uid}-type`} value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as LeadType | '')}>
                  <option value="">All types</option>
                  {LEAD_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {LEAD_TYPE_LABELS[t]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="admin-field">
                <label htmlFor={`${uid}-status`}>Status</label>
                <select id={`${uid}-status`} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as LeadStatus | '')}>
                  <option value="">All statuses</option>
                  {LEAD_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {LEAD_STATUS_LABELS[s]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="admin-field admin-field--grow">
                <label htmlFor={`${uid}-search`}>Search</label>
                <input
                  id={`${uid}-search`}
                  type="search"
                  placeholder="Organization, contact or email"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <div className="admin-actions">
                <button
                  type="button"
                  className="admin-button admin-button--primary"
                  onClick={() => {
                    setNotice('');
                    setPanel({ kind: 'add' });
                  }}
                >
                  Add lead
                </button>
                <button type="button" className="admin-button" onClick={exportCsv} disabled={filtered.length === 0}>
                  Export CSV
                </button>
              </div>
            </section>

            <p className="admin-count" role="status">
              Showing {filtered.length} of {leads.length} leads.{notice ? ` ${notice}` : ''}
            </p>

            <div className="admin-layout">
              <LeadTable leads={filtered} today={today} selectedId={selectedId} onSelect={(id) => setPanel({ kind: 'detail', id })} />
              <div className="admin-side">
                {panel.kind === 'add' ? (
                  <LeadForm
                    key="add"
                    mode="add"
                    initial={emptyLeadInput()}
                    onSubmit={saveLead}
                    onCancel={() => setPanel({ kind: 'none' })}
                    onError={handleError}
                  />
                ) : null}
                {panel.kind === 'edit' && selected ? (
                  <LeadForm
                    key={`edit-${selected.id}`}
                    mode="edit"
                    initial={leadToInput(selected)}
                    onSubmit={saveLead}
                    onCancel={() => setPanel({ kind: 'detail', id: selected.id })}
                    onError={handleError}
                  />
                ) : null}
                {panel.kind === 'detail' && selected ? (
                  <LeadDetail
                    key={selected.id}
                    lead={selected}
                    client={client}
                    today={today}
                    onEdit={() => setPanel({ kind: 'edit', id: selected.id })}
                    onClose={() => setPanel({ kind: 'none' })}
                    onDeleted={(id) => {
                      setLeads((list) => list.filter((l) => l.id !== id));
                      setPanel({ kind: 'none' });
                      setNotice(`Deleted ${selected.organization}.`);
                    }}
                    onLeadUpdated={replaceLead}
                    onError={handleError}
                  />
                ) : null}
              </div>
            </div>

            <ImportPanel client={client} onImported={() => setReloadKey((k) => k + 1)} onError={handleError} />
          </>
        ) : null}
      </div>
      <div id={`${uid}-panel-waitlist`} role="tabpanel" aria-labelledby={`${uid}-tab-waitlist`} hidden={tab !== 'waitlist'}>
        {tab === 'waitlist' ? (
          <WaitlistPanel client={waitlistClient} today={today} onAuthError={handleError} onPromoted={refreshLeads} />
        ) : null}
      </div>
      <div id={`${uid}-panel-analytics`} role="tabpanel" aria-labelledby={`${uid}-tab-analytics`} hidden={tab !== 'analytics'}>
        {tab === 'analytics' ? <AnalyticsPanel client={analyticsClient} today={todayProp} onAuthError={handleError} /> : null}
      </div>
    </div>
  );
};

export default AdminPage;
