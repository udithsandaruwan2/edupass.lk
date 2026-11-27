import React, { useEffect, useState } from 'react';
import {
  BadgePercent,
  Bell,
  ClipboardList,
  ExternalLink,
  FileBarChart,
  FileText,
  Gauge,
  Pencil,
  ReceiptText,
  Save,
  Star,
  Tags,
  Trash2,
  TrendingUp,
  User,
  UserCog,
  UserPlus,
  Users,
  UsersRound,
  Warehouse,
} from 'lucide-react';
import {
  createOrganiserLecturer,
  deleteOrganiserLecturer,
  updateOrganiserLecturer,
} from '../../api/lecturers';
import { ApiError } from '../../api/client';
import {
  getOrganisationBankAccount,
  upsertOrganisationBankAccount,
} from '../../api/organisations';
import { ProfileSection, ProfileShell } from '../../components/ProfileShell';
import { SettingsHub, type SettingsLink } from '../../components/SettingsHub';
import { StatusBadge } from '../../components/StatusBadge';
import { Button } from '../../components/ui/Button';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { ConfirmDialog, Modal } from '../../components/ui/Dialog';
import { Input, Select, Textarea } from '../../components/ui/Field';
import { Avatar, Badge, Card, CardHeader, Notice } from '../../components/ui/Primitives';
import { hasEntitlement, useAuth } from '../../contexts/AuthContext';
import { useData } from '../../contexts/DataContext';
import { useToast } from '../../contexts/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { usePersistentState } from '../../hooks/usePersistentState';
import { PageHeader } from '../../layouts/DashboardLayout';
import { AccountSettingsPage } from '../student/StudentAccount';
import type { Lecturer, Organiser } from '../../types';
import { formatDate } from '../../utils/date';
import { makeId } from '../../utils/random';
import { email, phone, required, runValidators } from '../../utils/validation';
import { useOrganiser } from './useOrganiser';

const ORGANISER_ACCOUNT_LINKS: SettingsLink[] = [
  { to: '/organiser/profile', title: 'Organiser profile', description: 'Public page, staff snapshot, and about text', icon: User },
  { to: '/organiser/notifications', title: 'Notifications', description: 'Booking and seminar alerts', icon: Bell },
  { to: '/organiser/lecturers', title: 'Lecturers', description: 'Speakers linked to your seminars', icon: Users },
];

const ORGANISER_SALES_LINKS: SettingsLink[] = [
  { to: '/organiser/tickets', title: 'Ticket types & pricing', description: 'Price tiers for each seminar', icon: Tags },
  { to: '/organiser/availability', title: 'Ticket availability', description: 'Inventory and sold counts', icon: Warehouse },
  { to: '/organiser/attendees', title: 'Attendees', description: 'Who is coming to each event', icon: UsersRound },
  { to: '/organiser/revenue', title: 'Revenue analytics', description: 'Earnings by seminar', icon: TrendingUp },
  { to: '/organiser/reports', title: 'Sales reports', description: 'Exportable booking reports', icon: FileBarChart },
  { to: '/organiser/performance', title: 'Event performance', description: 'Fill rate and conversion', icon: Gauge },
];

const ORGANISER_INSTITUTE_LINKS: SettingsLink[] = [
  { to: '/organiser/classes', title: 'Classes & LMS', description: 'Batches, modules, materials and sessions', icon: FileText },
  { to: '/organiser/roster', title: 'Roster', description: 'Students enrolled in classes', icon: UsersRound },
  { to: '/organiser/class-attendance', title: 'Class attendance', description: 'Mark class sessions', icon: ClipboardList },
  { to: '/organiser/fees', title: 'Class fees', description: 'Tuition invoices and payments', icon: ReceiptText },
  { to: '/organiser/staff', title: 'Staff', description: 'Cashiers, scanners, lecturers', icon: UserCog },
  { to: '/organiser/plan', title: 'Plan & usage', description: 'Subscription and quotas', icon: BadgePercent },
];

const EMPTY_LECTURER = { name: '', title: '', subjects: '', email: '', bio: '' };

export const LecturerManagementPage: React.FC = () => {
  useDocumentTitle('Lecturers');
  const { id, lecturers, seminars, usingApi, refreshOrganiserData } = useOrganiser();
  const { user, usingMocks } = useAuth();
  const { upsert, remove } = useData();
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<Lecturer | 'new' | null>(null);
  const [v, setV] = useState(EMPTY_LECTURER);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [removing, setRemoving] = useState<Lecturer | null>(null);
  const count = (l: Lecturer) => seminars.filter((s) => s.lecturerId === l.id).length;

  const open = (l: Lecturer | 'new') => {
    setEditing(l);
    setErrors({});
    setV(l === 'new' ? EMPTY_LECTURER : { name: l.name, title: l.title, subjects: l.subjects.join(', '), email: '', bio: l.bio });
  };

  const save = () => {
    const errs: Record<string, string> = runValidators(v, { name: [required('Name')], subjects: [required('At least one subject')] });
    if (editing === 'new') {
      const e = required('Email')(v.email) ?? email(v.email);
      if (e) errs.email = e;
    }
    setErrors(errs);
    if (Object.keys(errs).length || !editing) return;
    const subjects = v.subjects.split(',').map((s) => s.trim()).filter(Boolean);
    void (async () => {
      if (usingApi && user?.accessToken && user.organisationId) {
        setSaving(true);
        try {
          if (editing === 'new') {
            await createOrganiserLecturer(user.accessToken, {
              organisationId: user.organisationId,
              name: v.name.trim(),
              title: v.title.trim() || undefined,
              subjects,
              bio: v.bio.trim() || undefined,
              email: v.email.trim(),
            });
            toast('Invitation sent', { description: `Invite emailed to ${v.email}.` });
          } else {
            await updateOrganiserLecturer(user.accessToken, editing.id, user.organisationId, {
              name: v.name.trim(),
              title: v.title.trim() || undefined,
              subjects,
              bio: v.bio.trim() || undefined,
            });
            toast('Lecturer updated');
          }
          refreshOrganiserData();
          setEditing(null);
        } catch (err) {
          toast(err instanceof ApiError ? err.message : 'Could not save lecturer', { tone: 'error' });
        } finally {
          setSaving(false);
        }
        return;
      }
      const base: Lecturer = editing === 'new'
        ? { id: makeId('lec').toLowerCase(), organiserId: id, rating: 0, studentsTaught: 0, yearsTeaching: 0, qualifications: [], status: 'invited', name: '', title: '', subjects: [], bio: '' }
        : editing;
      upsert('lecturers', { ...base, name: v.name.trim(), title: v.title.trim(), subjects, bio: v.bio.trim() || base.bio });
      toast(editing === 'new' ? 'Invitation sent (demo)' : 'Lecturer updated', {
        description: editing === 'new' ? `No email was sent to ${v.email}.` : undefined,
      });
      setEditing(null);
    })();
  };

  const columns: Column<Lecturer>[] = [
    { key: 'name', header: 'Lecturer', sortValue: (l) => l.name, render: (l) => <div className="flex items-center gap-3"><Avatar name={l.name} size="sm" /><div><p className="font-semibold text-fg">{l.name}</p><p className="text-xs text-muted">{l.title}</p></div></div> },
    { key: 'subjects', header: 'Subjects', sortValue: (l) => l.subjects.join(), render: (l) => <div className="flex flex-wrap gap-1">{l.subjects.map((s) => <Badge key={s} tone="neutral">{s}</Badge>)}</div>, hideBelow: 'md' },
    { key: 'rating', header: 'Rating', align: 'right', sortValue: (l) => l.rating, render: (l) => (l.rating ? <span className="inline-flex items-center gap-1"><Star className="size-3.5 fill-current text-warning" aria-hidden="true" />{l.rating}</span> : '—'), hideBelow: 'sm' },
    { key: 'seminars', header: 'Seminars', align: 'right', sortValue: count, render: count, hideBelow: 'sm' },
    { key: 'status', header: 'Status', sortValue: (l) => l.status, render: (l) => <StatusBadge status={l.status} /> },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (l) => (
        <div className="flex justify-end gap-1">
          <Button variant="ghost" size="sm" onClick={() => open(l)} aria-label={`Edit ${l.name}`}><Pencil className="size-4" aria-hidden="true" /></Button>
          <Button variant="ghost" size="sm" onClick={() => setRemoving(l)} disabled={count(l) > 0} title={count(l) > 0 ? 'Assigned to seminars' : undefined} aria-label={`Remove ${l.name}`}><Trash2 className="size-4" aria-hidden="true" /></Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader title="Lecturer management" description="Lecturers who can be assigned to your seminars." actions={<Button onClick={() => open('new')}><UserPlus className="size-4" aria-hidden="true" />Invite lecturer</Button>} />
      <Card>
        <DataTable rows={lecturers} columns={columns} rowKey={(l) => l.id} caption="Lecturers" searchText={(l) => `${l.name} ${l.subjects.join(' ')}`} initialSort={{ key: 'name', dir: 'asc' }} emptyTitle="No lecturers yet" emptyDescription="Invite a lecturer to assign them to seminars." />
      </Card>
      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? 'Invite a lecturer' : 'Edit lecturer'}
        footer={<><Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button><Button onClick={save} disabled={saving}>{editing === 'new' ? (usingMocks ? 'Send invite (demo)' : 'Send invite') : 'Save'}</Button></>}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Full name" required value={v.name} onValueChange={(x) => setV({ ...v, name: x })} error={errors.name} />
          <Input label="Qualification / title" value={v.title} onValueChange={(x) => setV({ ...v, title: x })} placeholder="BSc (Hons)" />
          <Input label="Subjects" required value={v.subjects} onValueChange={(x) => setV({ ...v, subjects: x })} error={errors.subjects} hint="Separate with commas" className="sm:col-span-2" />
          {editing === 'new' && <Input label="Email for the invitation" required type="email" value={v.email} onValueChange={(x) => setV({ ...v, email: x })} error={errors.email} className="sm:col-span-2" />}
          <Textarea label="Short bio" value={v.bio} onValueChange={(x) => setV({ ...v, bio: x })} rows={3} className="sm:col-span-2" />
        </div>
      </Modal>
      <ConfirmDialog
        open={Boolean(removing)}
        title="Remove lecturer?"
        description={`${removing?.name ?? ''} will no longer be available for your seminars.`}
        confirmLabel="Remove"
        onCancel={() => setRemoving(null)}
        onConfirm={() => {
          void (async () => {
            if (!removing) return;
            if (usingApi && user?.accessToken && user.organisationId) {
              try {
                await deleteOrganiserLecturer(user.accessToken, removing.id, user.organisationId);
                refreshOrganiserData();
                toast('Lecturer removed', { tone: 'info' });
              } catch (err) {
                toast(err instanceof ApiError ? err.message : 'Could not remove lecturer', { tone: 'error' });
              }
            } else {
              remove('lecturers', removing.id);
              toast('Lecturer removed', { tone: 'info' });
            }
            setRemoving(null);
          })();
        }}
      />
    </>
  );
};

export const OrganiserProfileSettingsPage: React.FC = () => {
  useDocumentTitle('Organiser profile');
  const { organiser, seminars, lecturers } = useOrganiser();
  const { patch } = useData();
  const toast = useToast();
  const [v, setV] = useState({ name: organiser?.name ?? '', type: organiser?.type ?? 'Institute', city: organiser?.city ?? '', about: organiser?.about ?? '', email: organiser?.email ?? '', phone: organiser?.phone ?? '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  if (!organiser) return null;
  const set = (k: keyof typeof v) => (x: string) => setV({ ...v, [k]: x });
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const errs = runValidators(v, { name: [required('Name')], city: [required('City')], email: [required('Email'), email], phone: [phone] });
    setErrors(errs as Record<string, string>);
    if (Object.keys(errs).length) return;
    patch('organisers', organiser.id, { ...v, type: v.type as Organiser['type'] });
    toast('Organiser profile saved');
  };
  const recentSeminars = seminars.slice(0, 8);
  return (
    <ProfileShell
      name={v.name || organiser.name}
      subtitle={organiser.slug}
      avatarName={v.name || organiser.name}
      badge={<StatusBadge status={organiser.status === 'pending' ? 'pending' : organiser.status} />}
      meta={[
        { label: 'Type', value: v.type },
        { label: 'Status', value: organiser.status },
        { label: 'City', value: v.city || '—' },
        { label: 'Joined', value: organiser.joinedAt ? formatDate(organiser.joinedAt) : '—' },
      ]}
      actions={
        <>
          {organiser.status === 'active' && (
            <Button to={`/organisers/${organiser.slug}`} variant="secondary" size="sm">
              <ExternalLink className="size-4" aria-hidden="true" /> Public page
            </Button>
          )}
          <Button to="/organiser/calendar" variant="secondary" size="sm">Calendar</Button>
          <Button to="/organiser/seminars" variant="secondary" size="sm">Seminars</Button>
          <Button to="/organiser/settings" variant="ghost" size="sm">Settings</Button>
        </>
      }
    >
      {!organiser.verified && (
        <Notice tone="warning">Your profile is awaiting admin review and is not public yet.</Notice>
      )}
      <div className="grid gap-6 lg:grid-cols-2">
        <ProfileSection title={`Staff (${lecturers.length})`}>
          <ul className="divide-y divide-line rounded-md border border-line">
            {lecturers.length === 0 && <li className="p-3 text-sm text-muted">No lecturers yet.</li>}
            {lecturers.slice(0, 6).map((l) => (
              <li key={l.id} className="flex items-center justify-between gap-3 p-3 text-sm">
                <span className="min-w-0 truncate">
                  <span className="font-medium text-fg">{l.name}</span>
                  {l.title && <span className="text-muted"> · {l.title}</span>}
                </span>
                <span className="shrink-0 text-xs uppercase tracking-wide text-muted">{l.status}</span>
              </li>
            ))}
          </ul>
          {lecturers.length > 0 && (
            <div className="mt-3">
              <Button to="/organiser/lecturers" variant="ghost" size="sm">Manage staff</Button>
            </div>
          )}
        </ProfileSection>
        <ProfileSection title="Seminars">
          <ul className="divide-y divide-line rounded-md border border-line">
            {recentSeminars.length === 0 && <li className="p-3 text-sm text-muted">No seminars.</li>}
            {recentSeminars.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 p-3 text-sm">
                <span className="min-w-0 truncate font-medium text-fg">{s.title}</span>
                <StatusBadge status={s.status === 'published' ? 'published' : 'draft'} />
              </li>
            ))}
          </ul>
          {seminars.length > 0 && (
            <div className="mt-3">
              <Button to="/organiser/seminars" variant="ghost" size="sm">All seminars</Button>
            </div>
          )}
        </ProfileSection>
      </div>
      <ProfileSection title="Public details" description="Shown on your public organiser page.">
        <form onSubmit={save} noValidate className="grid gap-4 sm:grid-cols-2">
          <Input label="Organisation name" required value={v.name} onValueChange={set('name')} error={errors.name} className="sm:col-span-2" />
          <Select label="Type" value={v.type} onValueChange={set('type')} options={['Institute', 'Independent lecturer', 'School society'].map((x) => ({ value: x, label: x }))} />
          <Input label="City" required value={v.city} onValueChange={set('city')} error={errors.city} />
          <Textarea label="About" value={v.about} onValueChange={set('about')} rows={4} className="sm:col-span-2" />
          <Input label="Public email" required type="email" value={v.email} onValueChange={set('email')} error={errors.email} />
          <Input label="Phone" type="tel" value={v.phone} onValueChange={set('phone')} error={errors.phone} />
          <div className="flex justify-end sm:col-span-2">
            <Button type="submit"><Save className="size-4" aria-hidden="true" />Save profile</Button>
          </div>
        </form>
      </ProfileSection>
    </ProfileShell>
  );
};

export const OrganiserSettingsPage: React.FC = () => {
  const toast = useToast();
  const { user, usingMocks } = useAuth();
  const showInstitute = user?.entitlements ? hasEntitlement(user, 'INSTITUTE') : usingMocks;
  const [payout, setPayout] = usePersistentState('edupass-payout-draft', () => ({ bank: '', branch: '', account: '', holder: '' }));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (usingMocks || !user?.accessToken || !user.organisationId) return;
    let cancelled = false;
    void getOrganisationBankAccount(user.accessToken, user.organisationId)
      .then((account) => {
        if (cancelled || !account) return;
        setPayout({
          bank: account.bankName,
          branch: account.branch ?? '',
          account: account.accountNumber,
          holder: account.accountName,
        });
      })
      .catch(() => {
        /* keep local draft */
      });
    return () => {
      cancelled = true;
    };
  }, [usingMocks, user?.accessToken, user?.organisationId, setPayout]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = runValidators(payout, { bank: [required('Bank')], holder: [required('Account holder')] });
    if (!/^\d{8,16}$/.test(payout.account)) errs.account = 'Enter 8–16 digits';
    setErrors(errs);
    if (Object.keys(errs).length) return;

    if (usingMocks || !user?.accessToken || !user.organisationId) {
      toast('Payout details saved', { description: 'Stored on this device in mock mode.' });
      return;
    }

    setSaving(true);
    try {
      await upsertOrganisationBankAccount(user.accessToken, user.organisationId, {
        bankName: payout.bank.trim(),
        accountName: payout.holder.trim(),
        accountNumber: payout.account.trim(),
        branch: payout.branch.trim() || undefined,
      });
      toast('Payout account saved', {
        description: 'Students will see these bank details after checkout.',
        tone: 'success',
      });
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Could not save bank account', { tone: 'error' });
    } finally {
      setSaving(false);
    }
  };
  return (
    <>
      <PageHeader
        title="Settings"
        description="Organisation account, sales tools, and payouts. Seminars, bookings, and check-in stay in the sidebar."
      />
      <SettingsHub
        links={ORGANISER_ACCOUNT_LINKS}
        title="Account"
        description="How your organisation appears and who teaches."
      />
      <SettingsHub
        links={ORGANISER_SALES_LINKS}
        title="Sales & reporting"
        description="Pricing, attendees, and performance after you publish."
      />
      {showInstitute && (
        <SettingsHub
          links={ORGANISER_INSTITUTE_LINKS}
          title="Institute"
          description="Classes, roster, fees, and staff for campus plans."
        />
      )}
      <AccountSettingsPage role="organiser" embed />
      <Card className="mt-6">
        <CardHeader
          title="Payout account"
          description={
            usingMocks
              ? 'Mock mode stores payout details on this device only.'
              : 'Bank details shown to students for ticket slip transfers.'
          }
        />
        <form onSubmit={(e) => void save(e)} noValidate className="grid gap-4 p-5 sm:grid-cols-2">
          <Input label="Bank" value={payout.bank} onValueChange={(x) => setPayout({ ...payout, bank: x })} error={errors.bank} />
          <Input label="Branch" value={payout.branch} onValueChange={(x) => setPayout({ ...payout, branch: x })} />
          <Input label="Account number" inputMode="numeric" value={payout.account} onValueChange={(x) => setPayout({ ...payout, account: x.replace(/\D/g, '') })} error={errors.account} />
          <Input label="Account holder" value={payout.holder} onValueChange={(x) => setPayout({ ...payout, holder: x })} error={errors.holder} />
          <div className="flex justify-end sm:col-span-2">
            <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save payout details'}</Button>
          </div>
        </form>
      </Card>
    </>
  );
};
