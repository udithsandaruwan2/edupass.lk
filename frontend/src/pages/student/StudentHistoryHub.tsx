import React, { useMemo } from 'react';
import {
  Bell,
  CalendarCheck,
  ClipboardList,
  CreditCard,
  Heart,
  History,
  ShoppingCart,
} from 'lucide-react';
import { SettingsHub, type SettingsLink } from '../../components/SettingsHub';
import { Card, CardHeader, Notice } from '../../components/ui/Primitives';
import { useAuth } from '../../contexts/AuthContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { PageHeader } from '../../layouts/DashboardLayout';
import { formatDate } from '../../utils/date';
import { formatLKR } from '../../utils/format';
import { useStudent } from './useStudent';

const HISTORY_LINKS: SettingsLink[] = [
  { to: '/student/bookings', title: 'My bookings', description: 'Ticket orders and receipts', icon: ClipboardList },
  { to: '/student/transactions', title: 'Transactions', description: 'Payment totals by order', icon: CreditCard },
  { to: '/student/upcoming', title: 'Upcoming seminars', description: 'Events you still have tickets for', icon: CalendarCheck },
  { to: '/student/past', title: 'Past seminars', description: 'Events you already attended', icon: CalendarCheck },
  { to: '/student/orders', title: 'Full order list', description: 'Complete booking history table', icon: History },
  { to: '/student/saved', title: 'Saved seminars', description: 'Bookmarks from the catalogue', icon: Heart },
  { to: '/student/notifications', title: 'Activity', description: 'Reminders and updates', icon: Bell },
  { to: '/cart', title: 'Cart & checkout', description: 'Tickets waiting to pay', icon: ShoppingCart },
];

export const StudentHistoryHub: React.FC = () => {
  useDocumentTitle('History');
  const { orders, tickets } = useStudent();
  const paid = orders.filter((o) => o.status === 'paid').length;
  const upcoming = tickets.filter((t) => t.upcoming && t.status === 'valid').length;
  return (
    <>
      <PageHeader
        title="History"
        description="Everything you have booked, paid, and attended — separate from day-to-day tickets and learning."
      />
      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card className="p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">Orders</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-fg">{orders.length}</p>
          <p className="text-xs text-muted">{paid} paid</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">Upcoming tickets</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-fg">{upcoming}</p>
          <p className="text-xs text-muted">Valid &amp; not yet started</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">All tickets</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-fg">{tickets.length}</p>
          <p className="text-xs text-muted">Including past and cancelled</p>
        </Card>
      </div>
      <SettingsHub links={HISTORY_LINKS} title="Browse history" />
    </>
  );
};

/** Lightweight payment/order totals view for Settings → History. */
export const StudentTransactionsPage: React.FC = () => {
  useDocumentTitle('Transactions');
  const { usingMocks } = useAuth();
  const { orders } = useStudent();
  const rows = useMemo(
    () =>
      [...orders].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [orders],
  );

  if (usingMocks && rows.length === 0) {
    return (
      <>
        <PageHeader title="Transactions" />
        <Notice>No mock payment rows yet. Complete a checkout to see transactions here.</Notice>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Transactions" description="Payments from seminar ticket checkouts." />
      <Card>
        <CardHeader title="Payments" description={`${rows.length} order(s)`} />
        <ul className="divide-y divide-line">
          {rows.map((o) => (
            <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
              <div>
                <p className="font-mono text-xs font-semibold text-fg">{o.id}</p>
                <p className="text-xs text-muted">{formatDate(o.createdAt)} · {o.status}</p>
              </div>
              <p className="font-semibold tabular-nums text-fg">{formatLKR(o.total)}</p>
            </li>
          ))}
          {rows.length === 0 && <li className="px-5 py-6 text-center text-sm text-muted">No transactions yet.</li>}
        </ul>
      </Card>
    </>
  );
};
