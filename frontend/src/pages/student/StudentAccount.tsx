import React, { useState } from 'react';
import { Bell, Heart, History, LifeBuoy, Save, ShoppingCart, User } from 'lucide-react';
import { Link } from 'react-router';
import { ProfileSection, ProfileShell } from '../../components/ProfileShell';
import { SettingsHub, type SettingsLink } from '../../components/SettingsHub';
import { StatusBadge } from '../../components/StatusBadge';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/Dialog';
import { Input, Select, Switch, Textarea } from '../../components/ui/Field';
import { Card, CardHeader, EmptyState, Notice } from '../../components/ui/Primitives';
import { changePasswordRequest, updateProfileRequest } from '../../api/auth';
import { ApiError } from '../../api/client';
import { useAuth } from '../../contexts/AuthContext';
import { useData } from '../../contexts/DataContext';
import { useTheme } from '../../contexts/ThemeContext';
import { useToast } from '../../contexts/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { usePersistentState } from '../../hooks/usePersistentState';
import { PageHeader } from '../../layouts/DashboardLayout';
import { FaqList } from '../public/InfoPages';
import { formatDate, formatDateTime } from '../../utils/date';
import { makeId } from '../../utils/random';
import { email, minLength, password, phone, required, runValidators } from '../../utils/validation';
import { useStudent } from './useStudent';

const STUDENT_SETTINGS_LINKS: SettingsLink[] = [
  { to: '/student/profile', title: 'Profile', description: 'Name, school, stream, and contact details', icon: User },
  { to: '/student/history', title: 'History', description: 'Bookings, tickets attended, and payments', icon: History },
  { to: '/student/saved', title: 'Saved seminars', description: 'Seminars you bookmarked while browsing', icon: Heart },
  { to: '/cart', title: 'Cart & checkout', description: 'Tickets waiting to pay', icon: ShoppingCart },
  { to: '/student/notifications', title: 'Notifications', description: 'Reminders and booking updates', icon: Bell },
  { to: '/student/support', title: 'Help & support', description: 'FAQs and contact EduPass', icon: LifeBuoy },
];

export const StudentProfilePage: React.FC = () => {
  useDocumentTitle('Profile');
  const { profile, tickets, orders } = useStudent();
  const { patch } = useData();
  const { login, user, usingMocks, refreshMe } = useAuth();
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const [v, setV] = useState({
    name: profile?.name ?? user?.name ?? '',
    email: profile?.email ?? user?.email ?? '',
    phone: profile?.phone ?? '',
    school: profile?.school ?? user?.studentProfile?.school ?? '',
    district: profile?.district ?? user?.studentProfile?.district ?? 'Colombo',
    stream: profile?.stream ?? user?.studentProfile?.stream ?? 'Commerce',
    examYear: String(profile?.examYear ?? user?.studentProfile?.examYear ?? new Date().getFullYear()),
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  if (!profile && !user) return null;
  const displayProfile = profile ?? {
    id: user!.id,
    name: user!.name,
    email: user!.email,
    phone: '',
    school: user!.studentProfile?.school ?? '',
    district: user!.studentProfile?.district ?? 'Colombo',
    stream: user!.studentProfile?.stream ?? 'Commerce',
    examYear: user!.studentProfile?.examYear ?? new Date().getFullYear(),
    status: 'active' as const,
    joinedAt: new Date().toISOString(),
  };
  const set = (k: keyof typeof v) => (x: string) => setV({ ...v, [k]: x });
  const upcomingTickets = tickets.filter((t) => t.upcoming).slice(0, 5);
  const recentOrders = orders.slice(0, 5);

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const errs = runValidators(v, { name: [required('Name')], email: [required('Email'), email], phone: [phone], school: [required('School')] });
    setErrors(errs as Record<string, string>);
    if (Object.keys(errs).length) return;
  void (async () => {
    if (!usingMocks && user?.accessToken) {
      setSaving(true);
      try {
        await updateProfileRequest(user.accessToken, {
          name: v.name.trim(),
          school: v.school.trim(),
          district: v.district,
          stream: v.stream,
          examYear: Number(v.examYear),
        });
        await refreshMe();
        toast('Profile saved');
      } catch (err) {
        toast(err instanceof ApiError ? err.message : 'Could not save profile', { tone: 'error' });
      } finally {
        setSaving(false);
      }
      return;
    }
    patch('students', displayProfile.id, { ...v, examYear: Number(v.examYear) });
    if (user) login({ ...user, name: v.name, email: v.email });
    toast('Profile saved');
  })();
  };

  const upcomingCount = tickets.filter((t) => t.upcoming).length;

  return (
    <ProfileShell
      name={v.name || displayProfile.name}
      subtitle={displayProfile.email}
      avatarName={v.name || displayProfile.name}
      badge={<StatusBadge status={displayProfile.status} />}
      meta={[
        { label: 'School', value: v.school || displayProfile.school || '—' },
        { label: 'District', value: v.district },
        { label: 'Stream', value: v.stream },
        { label: 'Exam year', value: v.examYear || String(displayProfile.examYear) },
      ]}
      actions={
        <>
          <Button to="/student/calendar" variant="secondary" size="sm">Calendar</Button>
          <Button to="/student/tickets" variant="secondary" size="sm">My tickets</Button>
          <Button to="/student/learning" variant="secondary" size="sm">Learning</Button>
          <Button to="/student/settings" variant="ghost" size="sm">Settings</Button>
        </>
      }
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <ProfileSection title={`Upcoming tickets (${upcomingCount})`}>
          {upcomingTickets.length === 0 ? (
            <EmptyState
              icon={<History className="size-5" aria-hidden="true" />}
              title="No upcoming tickets"
              description="Book a seminar and your QR tickets will show here."
              action={<Button to="/seminars" size="sm">Browse seminars</Button>}
              className="py-8"
            />
          ) : (
            <>
              <ul className="divide-y divide-line rounded-md border border-line">
                {upcomingTickets.map((t) => (
                  <li key={t.id}>
                    <Link
                      to={`/student/tickets/${t.id}`}
                      className="flex items-center justify-between gap-3 p-3 text-sm transition-colors hover:bg-surface-2"
                    >
                      <span className="min-w-0 truncate font-medium text-fg">{t.seminar.title}</span>
                      <StatusBadge status={t.status} />
                    </Link>
                  </li>
                ))}
              </ul>
              <div className="mt-3">
                <Button to="/student/tickets" variant="ghost" size="sm">All tickets</Button>
              </div>
            </>
          )}
        </ProfileSection>
        <ProfileSection title={`Recent bookings (${orders.length})`}>
          {recentOrders.length === 0 ? (
            <EmptyState
              icon={<ShoppingCart className="size-5" aria-hidden="true" />}
              title="No bookings yet"
              description="Paid orders and receipts appear in History."
              action={<Button to="/seminars" size="sm">Find a seminar</Button>}
              className="py-8"
            />
          ) : (
            <>
              <ul className="divide-y divide-line rounded-md border border-line">
                {recentOrders.map((o) => (
                  <li key={o.id} className="flex items-center justify-between gap-3 p-3 text-sm">
                    <span className="min-w-0 truncate font-medium text-fg">{formatDate(o.createdAt)}</span>
                    <StatusBadge status={o.status} />
                  </li>
                ))}
              </ul>
              <div className="mt-3">
                <Button to="/student/history" variant="ghost" size="sm">Full history</Button>
              </div>
            </>
          )}
        </ProfileSection>
      </div>
      <ProfileSection title="Edit details" description="Organisers see your name on tickets and attendee lists. Password and notifications are under Settings.">
        <form onSubmit={save} noValidate className="grid gap-4 sm:grid-cols-2">
          <Input label="Full name" required value={v.name} onValueChange={set('name')} error={errors.name} className="sm:col-span-2" />
          <Input label="Email" required type="email" value={v.email} onValueChange={set('email')} error={errors.email} />
          <Input label="Mobile number" type="tel" value={v.phone} onValueChange={set('phone')} error={errors.phone} />
          <Input label="School" required value={v.school} onValueChange={set('school')} error={errors.school} className="sm:col-span-2" />
          <Select label="District" value={v.district} onValueChange={set('district')} options={['Colombo', 'Gampaha', 'Kalutara', 'Kandy', 'Galle', 'Matara', 'Kurunegala', 'Other'].map((d) => ({ value: d, label: d }))} />
          <Select label="Stream" value={v.stream} onValueChange={set('stream')} options={['Commerce', 'Physical Science', 'Biological Science', 'Arts', 'Technology', 'O/L'].map((d) => ({ value: d, label: d }))} />
          <Input label="Exam year" type="number" value={v.examYear} onValueChange={set('examYear')} />
          <div className="flex items-end justify-end sm:col-span-2">
            <Button type="submit" disabled={saving}><Save className="size-4" aria-hidden="true" />{saving ? 'Saving…' : 'Save changes'}</Button>
          </div>
        </form>
      </ProfileSection>
    </ProfileShell>
  );
};

interface Prefs {
  emailBookings: boolean;
  emailReminders: boolean;
  smsReminders: boolean;
  newsletter: boolean;
  language: string;
}

/** Account settings shared by students and organisers (preferences are stored per role). */
export const AccountSettingsPage: React.FC<{ role: 'student' | 'organiser'; embed?: boolean }> = ({
  role,
  embed = false,
}) => {
  useDocumentTitle('Settings');
  const toast = useToast();
  const { theme, setTheme } = useTheme();
  const { logout, usingMocks, user } = useAuth();
  const { resetDemo } = useData();
  const [prefs, setPrefs] = usePersistentState<Prefs>(`edupass-prefs-${role}`, () => ({ emailBookings: true, emailReminders: true, smsReminders: false, newsletter: false, language: 'en' }));
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
  const [pwErrors, setPwErrors] = useState<Record<string, string>>({});
  const [confirm, setConfirm] = useState<null | 'delete' | 'reset'>(null);
  const toggle = (k: keyof Prefs) => (val: boolean) => {
    setPrefs({ ...prefs, [k]: val });
    toast('Preference saved', { tone: 'info' });
  };

  const [pwSaving, setPwSaving] = useState(false);

  const changePassword = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = runValidators(pw, { current: [required('Current password'), minLength('Current password', 8)], next: [password] });
    if (pw.confirm !== pw.next) errs.confirm = 'Passwords do not match';
    setPwErrors(errs);
    if (Object.keys(errs).length) return;
  void (async () => {
    if (!usingMocks && user?.accessToken) {
      setPwSaving(true);
      try {
        await changePasswordRequest(user.accessToken, pw.current, pw.next);
        setPw({ current: '', next: '', confirm: '' });
        toast('Password updated');
      } catch (err) {
        toast(err instanceof ApiError ? err.message : 'Could not update password', { tone: 'error' });
      } finally {
        setPwSaving(false);
      }
      return;
    }
    setPw({ current: '', next: '', confirm: '' });
    toast('Password updated (mock)', { description: 'Nothing is stored in mock mode.' });
  })();
  };

  return (
    <>
      {!embed && role === 'student' && (
        <>
          <PageHeader
            title="Settings"
            description="Notifications, security, and appearance. Edit school and contact details on your profile."
          />
          <SettingsHub links={STUDENT_SETTINGS_LINKS} title="Account pages" />
        </>
      )}
      {!embed && role !== 'student' && <PageHeader title="Account settings" />}
      {embed && (
        <h2 className="mb-3 mt-2 text-sm font-semibold uppercase tracking-wider text-muted">Account</h2>
      )}
      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Notifications" description="Choose how we keep you updated." />
          <div className="divide-y divide-line px-5">
            <Switch label="Booking confirmations by email" checked={prefs.emailBookings} onChange={toggle('emailBookings')} />
            <Switch label="Seminar reminders by email" description="24 hours before each seminar" checked={prefs.emailReminders} onChange={toggle('emailReminders')} />
            <Switch label="SMS reminders" checked={prefs.smsReminders} onChange={toggle('smsReminders')} />
            <Switch label="Weekly new-seminar newsletter" checked={prefs.newsletter} onChange={toggle('newsletter')} />
          </div>
        </Card>
        <Card>
          <CardHeader title="Appearance & language" />
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <Select label="Theme" value={theme} onValueChange={(t) => { setTheme(t as 'light' | 'dark'); toast('Theme updated', { tone: 'info' }); }} options={[{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]} hint="Saved on this device" />
            <Select label="Language" value={prefs.language} onValueChange={(language) => { setPrefs({ ...prefs, language }); toast('Language preference saved', { tone: 'info' }); }} options={[{ value: 'en', label: 'English' }, { value: 'si', label: 'සිංහල (Sinhala)' }, { value: 'ta', label: 'தமிழ் (Tamil)' }]} />
          </div>
        </Card>
        <Card>
          <CardHeader title="Change password" />
          <form onSubmit={changePassword} noValidate className="grid gap-4 p-5">
            <Input label="Current password" type="password" autoComplete="current-password" value={pw.current} onValueChange={(x) => setPw({ ...pw, current: x })} error={pwErrors.current} />
            <Input label="New password" type="password" autoComplete="new-password" value={pw.next} onValueChange={(x) => setPw({ ...pw, next: x })} error={pwErrors.next} hint="8+ characters with a letter and a number" />
            <Input label="Confirm new password" type="password" autoComplete="new-password" value={pw.confirm} onValueChange={(x) => setPw({ ...pw, confirm: x })} error={pwErrors.confirm} />
            <div className="flex justify-end"><Button type="submit" disabled={pwSaving}>{pwSaving ? 'Updating…' : 'Update password'}</Button></div>
          </form>
        </Card>
        <Card>
          <CardHeader title="Account" />
          <div className="space-y-4 p-5">
            {usingMocks ? (
              <Notice>Mock mode stores bookings and cart in this browser only.</Notice>
            ) : (
              <Notice>Your account data is stored securely on EduPass servers.</Notice>
            )}
            <div className="flex flex-wrap gap-2">
              {usingMocks && (
                <Button variant="secondary" onClick={() => setConfirm('reset')}>Reset mock data</Button>
              )}
              <Button variant="danger" onClick={() => setConfirm('delete')}>Sign out &amp; leave</Button>
            </div>
          </div>
        </Card>
      </div>
      <ConfirmDialog
        open={confirm === 'reset'}
        title="Reset mock data?"
        description="Restores the original sample seminars and bookings on this device."
        confirmLabel="Reset data"
        onCancel={() => setConfirm(null)}
        onConfirm={() => { resetDemo(); setConfirm(null); toast('Mock data reset'); }}
      />
      <ConfirmDialog
        open={confirm === 'delete'}
        title="Sign out?"
        description="You will be signed out of this device. Contact support to permanently close an account."
        confirmLabel="Sign out"
        onCancel={() => setConfirm(null)}
        onConfirm={() => { setConfirm(null); logout(); toast('Signed out', { tone: 'info' }); }}
      />
    </>
  );
};

interface SupportRequest {
  id: string;
  subject: string;
  message: string;
  createdAt: string;
  status: 'open';
}

export const SupportPage: React.FC = () => {
  useDocumentTitle('Help & support');
  const { catalog, orders } = useStudent();
  const toast = useToast();
  const [requests, setRequests] = usePersistentState<SupportRequest[]>('edupass-demo-support', () => []);
  const [v, setV] = useState({ subject: '', order: '', message: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs = runValidators(v, { subject: [required('Subject')], message: [required('Message'), minLength('Message', 20)] });
    setErrors(errs as Record<string, string>);
    if (Object.keys(errs).length) return;
    setRequests([{ id: makeId('SUP'), subject: v.subject, message: v.order ? `[${v.order}] ${v.message}` : v.message, createdAt: new Date().toISOString(), status: 'open' }, ...requests]);
    setV({ subject: '', order: '', message: '' });
    toast('Support request recorded', { description: 'Our team will follow up by email.' });
  };
  return (
    <>
      <PageHeader title="Help & support" description="Answers to common questions, or send a request to our team." />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section aria-labelledby="faq-h">
          <h2 id="faq-h" className="mb-3 text-base font-semibold text-fg">Common questions</h2>
          <FaqList items={catalog.faqs.filter((f) => f.group !== 'Organisers')} />
        </section>
        <div className="space-y-6">
          <Card>
            <CardHeader title="Contact support" description="We reply within one working day (simulated)." />
            <form onSubmit={submit} noValidate className="grid gap-4 p-5">
              <Input label="Subject" required value={v.subject} onValueChange={(x) => setV({ ...v, subject: x })} error={errors.subject} />
              <Select label="Related order (optional)" value={v.order} onValueChange={(x) => setV({ ...v, order: x })} options={[{ value: '', label: 'None' }, ...orders.map((o) => ({ value: o.id, label: `${o.id} — ${catalog.seminarById.get(o.lines[0]!.seminarId)?.title ?? ''}` }))]} />
              <Textarea label="Message" required value={v.message} onValueChange={(x) => setV({ ...v, message: x })} error={errors.message} rows={5} />
              <div className="flex justify-end"><Button type="submit"><LifeBuoy className="size-4" aria-hidden="true" />Send request</Button></div>
            </form>
          </Card>
          <Card>
            <CardHeader title="Your requests" />
            {requests.length === 0 ? (
              <p className="p-5 text-sm text-muted">No support requests yet.</p>
            ) : (
              <ul className="divide-y divide-line">
                {requests.map((r) => (
                  <li key={r.id} className="px-5 py-3">
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-semibold text-fg">{r.subject}</p>
                      <StatusBadge status="open" />
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-sm text-muted">{r.message}</p>
                    <p className="mt-1 text-xs text-muted">{r.id} · {formatDateTime(r.createdAt)}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
};
