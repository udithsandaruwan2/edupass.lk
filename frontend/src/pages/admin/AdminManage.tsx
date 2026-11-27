import React, { useState } from 'react';
import { Link } from 'react-router';
import { BadgeCheck, Ban, Eye, Pencil, Plus, Sparkles, Trash2, UserCheck } from 'lucide-react';
import { categoryIcon, CATEGORY_ICONS } from '../../components/icons';
import { StatusBadge } from '../../components/StatusBadge';
import { Button } from '../../components/ui/Button';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { ConfirmDialog, Modal } from '../../components/ui/Dialog';
import { Input, Select, Textarea } from '../../components/ui/Field';
import { Avatar, Card, EmptyState, Notice, ProgressBar } from '../../components/ui/Primitives';
import { Tabs } from '../../components/ui/Tabs';
import { useData } from '../../contexts/DataContext';
import { useToast } from '../../contexts/ToastContext';
import { useCatalog, isUpcoming } from '../../hooks/useCatalog';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { PageHeader } from '../../layouts/DashboardLayout';
import type { Category, Organiser, Seminar, Student } from '../../types';
import { seminarStats } from '../../utils/analytics';
import { formatDate, formatShortDate } from '../../utils/date';
import { formatLKR, formatNumber, slugify } from '../../utils/format';
import { makeId } from '../../utils/random';
import { required, runValidators } from '../../utils/validation';
import { useAdminCategories, useAdminOrganisations, useAdminSeminars, useAdminUsers } from './useAdminApi';
import {
  createAdminCategory,
  deleteAdminCategory,
  getAdminOrganisation,
  getAdminUser,
  patchAdminOrganisation,
  patchAdminUser,
  patchAdminSeminar,
  updateAdminCategory,
  type ApiAdminCategory,
  type ApiAdminOrg,
  type ApiAdminOrgDetail,
  type ApiAdminSeminar,
  type ApiAdminUser,
  type ApiAdminUserDetail,
} from '../../api/admin';
import { ApiError } from '../../api/client';

export const UserManagementPage: React.FC = () => {
  useDocumentTitle('User management');
  const apiUsers = useAdminUsers();
  const toast = useToast();
  const [kind, setKind] = useState('');
  const [detail, setDetail] = useState<ApiAdminUserDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [suspendTarget, setSuspendTarget] = useState<ApiAdminUser | null>(null);

  if (!apiUsers.usingMocks) {
    const rows = kind ? apiUsers.rows.filter((u) => (u.kind ?? 'USER') === kind) : apiUsers.rows;
    const open = (u: ApiAdminUser) => {
      if (!apiUsers.enabled) return;
      setLoadingDetail(true);
      void getAdminUser(apiUsers.token, u.id)
        .then(setDetail)
        .catch((err) => toast(err instanceof ApiError ? err.message : 'Failed to load user', { tone: 'error' }))
        .finally(() => setLoadingDetail(false));
    };
    const columns: Column<ApiAdminUser>[] = [
      {
        key: 'name',
        header: 'User',
        sortValue: (u) => u.name,
        render: (u) => (
          <div className="flex items-center gap-3">
            <Avatar name={u.name} size="sm" />
            <div className="min-w-0">
              <p className="font-semibold text-fg">
                {u.name}
                {u.suspended && <span className="ml-2 text-xs font-semibold text-danger">Suspended</span>}
              </p>
              <p className="truncate text-xs text-muted">{u.email}</p>
            </div>
          </div>
        ),
      },
      {
        key: 'kind',
        header: 'Kind',
        sortValue: (u) => u.kind ?? '',
        render: (u) => u.kind ?? u.globalRole,
        hideBelow: 'md',
      },
      {
        key: 'org',
        header: 'Org / school',
        sortValue: (u) => u.memberships?.[0]?.organisationName ?? u.student?.school ?? '',
        render: (u) =>
          u.memberships?.[0]?.organisationName ??
          u.student?.school ??
          '—',
        hideBelow: 'lg',
      },
      {
        key: 'counts',
        header: 'Orders / tickets',
        align: 'right',
        sortValue: (u) => u.orderCount ?? 0,
        render: (u) => `${u.orderCount ?? 0} / ${u.ticketCount ?? 0}`,
        hideBelow: 'sm',
      },
      {
        key: 'joined',
        header: 'Joined',
        sortValue: (u) => u.createdAt,
        render: (u) => formatDate(u.createdAt),
        hideBelow: 'lg',
      },
      {
        key: 'actions',
        header: 'Actions',
        align: 'right',
        render: (u) => (
          <div className="flex justify-end gap-1">
            <Button variant="ghost" size="sm" onClick={() => open(u)} aria-label={`View ${u.name}`}>
              <Eye className="size-4" aria-hidden="true" />
            </Button>
            {!u.isPlatformAdmin && (
              <Button variant="ghost" size="sm" onClick={() => setSuspendTarget(u)} aria-label={`${u.suspended ? 'Reactivate' : 'Suspend'} ${u.name}`}>
                {u.suspended ? <UserCheck className="size-4" aria-hidden="true" /> : <Ban className="size-4" aria-hidden="true" />}
              </Button>
            )}
          </div>
        ),
      },
    ];
    return (
      <>
        <PageHeader title="User management" description={`${formatNumber(apiUsers.rows.length)} accounts`} />
        <Card>
          {apiUsers.loading ? (
            <p className="p-5 text-sm text-muted">Loading…</p>
          ) : (
            <DataTable
              rows={rows}
              columns={columns}
              rowKey={(u) => u.id}
              caption="Users"
              searchText={(u) => `${u.name} ${u.email} ${u.memberships?.map((m) => m.organisationName).join(' ') ?? ''} ${u.student?.school ?? ''}`}
              searchPlaceholder="Name, email or school"
              initialSort={{ key: 'joined', dir: 'desc' }}
              exportName="edupass-users"
              onRowClick={open}
              toolbar={
                <Select
                  label="Kind"
                  hideLabel
                  value={kind}
                  onValueChange={setKind}
                  options={[
                    { value: '', label: 'All kinds' },
                    { value: 'STUDENT', label: 'Students' },
                    { value: 'STAFF', label: 'Staff / organisers' },
                    { value: 'ADMIN', label: 'Admins' },
                  ]}
                  className="w-48"
                />
              }
            />
          )}
        </Card>
        <ConfirmDialog
          open={Boolean(suspendTarget)}
          title={suspendTarget?.suspended ? 'Reactivate this account?' : 'Suspend this account?'}
          description={
            suspendTarget?.suspended
              ? `${suspendTarget?.name} will be able to sign in again.`
              : `${suspendTarget?.name} is signed out immediately and cannot log in. Existing tickets stay valid.`
          }
          confirmLabel={suspendTarget?.suspended ? 'Reactivate' : 'Suspend'}
          tone={suspendTarget?.suspended ? 'primary' : 'danger'}
          onCancel={() => setSuspendTarget(null)}
          onConfirm={() => {
            const target = suspendTarget;
            setSuspendTarget(null);
            if (!target || !apiUsers.enabled) return;
            void patchAdminUser(apiUsers.token, target.id, { suspended: !target.suspended })
              .then(() => {
                apiUsers.reload();
                toast(target.suspended ? 'Account reactivated' : 'Account suspended', { tone: 'info' });
              })
              .catch((err) => toast(err instanceof ApiError ? err.message : 'Update failed', { tone: 'error' }));
          }}
        />
        <Modal
          open={Boolean(detail) || loadingDetail}
          onClose={() => setDetail(null)}
          title={detail?.name ?? 'User'}
          description={detail?.email}
          placement="right"
        >
          {loadingDetail && !detail ? (
            <p className="text-sm text-muted">Loading…</p>
          ) : detail ? (
            <div className="space-y-5 text-sm">
              <dl className="grid grid-cols-2 gap-3">
                {[
                  ['Kind', detail.kind],
                  ['Role', detail.globalRole],
                  ['Joined', formatDate(detail.createdAt)],
                  ['School', detail.student?.school ?? '—'],
                  ['District', detail.student?.district ?? '—'],
                  ['Stream', detail.student?.stream ?? '—'],
                  ['Exam year', detail.student?.examYear != null ? String(detail.student.examYear) : '—'],
                ].map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-xs text-muted">{k}</dt>
                    <dd className="font-semibold text-fg">{v}</dd>
                  </div>
                ))}
              </dl>
              {detail.memberships.length > 0 && (
                <div>
                  <p className="mb-2 font-semibold text-fg">Memberships</p>
                  <ul className="divide-y divide-line rounded-md border border-line">
                    {detail.memberships.map((m) => (
                      <li key={`${m.organisationId}-${m.role}`} className="flex justify-between gap-2 p-3">
                        <span>
                          {m.organisationName}{' '}
                          <Link to={`/organisers/${m.organisationSlug}`} className="text-brand hover:underline">
                            view
                          </Link>
                        </span>
                        <span className="text-xs text-muted">{m.role}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div>
                <p className="mb-2 font-semibold text-fg">Recent orders ({detail.orders.length})</p>
                <ul className="divide-y divide-line rounded-md border border-line">
                  {detail.orders.slice(0, 8).map((o) => (
                    <li key={o.id} className="flex items-center justify-between gap-2 p-3">
                      <span className="min-w-0 truncate">
                        {o.organisationName} · {o.source === 'ADMIN_COMP' ? 'Comp' : formatLKR(o.totalLkr)}
                      </span>
                      <StatusBadge status={o.status === 'PAID' ? 'paid' : 'pending'} />
                    </li>
                  ))}
                  {detail.orders.length === 0 && <li className="p-3 text-muted">No orders.</li>}
                </ul>
              </div>
              <div>
                <p className="mb-2 font-semibold text-fg">Tickets ({detail.tickets.length})</p>
                <ul className="divide-y divide-line rounded-md border border-line">
                  {detail.tickets.slice(0, 8).map((t) => (
                    <li key={t.id} className="flex items-center justify-between gap-2 p-3">
                      <span className="min-w-0 truncate font-mono text-xs">
                        {t.code} · {t.seminarTitle}
                        {t.source === 'ADMIN_COMP' ? ' · Comp' : ''}
                      </span>
                      <StatusBadge status={t.status === 'VALID' ? 'valid' : t.status === 'CHECKED_IN' ? 'checked_in' : 'cancelled'} />
                    </li>
                  ))}
                  {detail.tickets.length === 0 && <li className="p-3 text-muted">No tickets.</li>}
                </ul>
              </div>
            </div>
          ) : null}
        </Modal>
      </>
    );
  }

  const c = useCatalog();
  const { patch } = useData();
  const [tab, setTab] = useState<'all' | 'active' | 'suspended'>('all');
  const [district, setDistrict] = useState('');
  const [viewing, setViewing] = useState<Student | null>(null);
  const [toggling, setToggling] = useState<Student | null>(null);
  const bookings = (s: Student) => c.orders.filter((o) => o.studentId === s.id && o.status === 'paid').length;
  const rows = c.students.filter((s) => (tab === 'all' || s.status === tab) && (!district || s.district === district));

  const columns: Column<Student>[] = [
    { key: 'name', header: 'Student', sortValue: (s) => s.name, exportValue: (s) => s.name, render: (s) => <div className="flex items-center gap-3"><Avatar name={s.name} size="sm" /><div className="min-w-0"><p className="font-semibold text-fg">{s.name}</p><p className="truncate text-xs text-muted">{s.email}</p></div></div> },
    { key: 'school', header: 'School', sortValue: (s) => s.school, render: (s) => s.school, hideBelow: 'lg' },
    { key: 'district', header: 'District', sortValue: (s) => s.district, render: (s) => s.district, hideBelow: 'md' },
    { key: 'bookings', header: 'Bookings', align: 'right', sortValue: bookings, render: bookings, hideBelow: 'sm' },
    { key: 'joined', header: 'Joined', sortValue: (s) => s.joinedAt, render: (s) => formatDate(s.joinedAt), hideBelow: 'lg' },
    { key: 'status', header: 'Status', sortValue: (s) => s.status, render: (s) => <StatusBadge status={s.status} /> },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (s) => (
        <div className="flex justify-end gap-1">
          <Button variant="ghost" size="sm" onClick={() => setViewing(s)} aria-label={`View ${s.name}`}><Eye className="size-4" aria-hidden="true" /></Button>
          <Button variant="ghost" size="sm" onClick={() => setToggling(s)} aria-label={`${s.status === 'active' ? 'Suspend' : 'Reactivate'} ${s.name}`}>
            {s.status === 'active' ? <Ban className="size-4" aria-hidden="true" /> : <UserCheck className="size-4" aria-hidden="true" />}
          </Button>
        </div>
      ),
    },
  ];
  const studentOrders = viewing ? c.orders.filter((o) => o.studentId === viewing.id) : [];

  return (
    <>
      <PageHeader title="User management" description={`${formatNumber(c.students.length)} student accounts`} />
      <Card>
        <Tabs label="Filter users" value={tab} onChange={setTab} className="px-3" tabs={[{ id: 'all', label: 'All', count: c.students.length }, { id: 'active', label: 'Active', count: c.students.filter((s) => s.status === 'active').length }, { id: 'suspended', label: 'Suspended', count: c.students.filter((s) => s.status === 'suspended').length }]} />
        <DataTable
          key={tab}
          rows={rows}
          columns={columns}
          rowKey={(s) => s.id}
          caption="Students"
          searchText={(s) => `${s.name} ${s.email} ${s.school}`}
          searchPlaceholder="Name, email or school"
          initialSort={{ key: 'joined', dir: 'desc' }}
          exportName="edupass-students"
          toolbar={<Select label="District" hideLabel value={district} onValueChange={setDistrict} options={[{ value: '', label: 'All districts' }, ...[...new Set(c.students.map((s) => s.district))].sort().map((d) => ({ value: d, label: d }))]} className="w-44" />}
        />
      </Card>
      <Modal open={Boolean(viewing)} onClose={() => setViewing(null)} title={viewing?.name ?? ''} description={viewing?.email} placement="right">
        {viewing && (
          <div className="space-y-5 text-sm">
            <dl className="grid grid-cols-2 gap-3">
              {[['Phone', viewing.phone], ['School', viewing.school], ['District', viewing.district], ['Stream', viewing.stream], ['Exam year', String(viewing.examYear)], ['Joined', formatDate(viewing.joinedAt)]].map(([k, v]) => (
                <div key={k}><dt className="text-xs text-muted">{k}</dt><dd className="font-semibold text-fg">{v}</dd></div>
              ))}
            </dl>
            <div>
              <p className="mb-2 font-semibold text-fg">Orders ({studentOrders.length})</p>
              <ul className="divide-y divide-line rounded-md border border-line">
                {studentOrders.slice(0, 8).map((o) => (
                  <li key={o.id} className="flex items-center justify-between gap-2 p-3">
                    <span className="min-w-0 truncate">{c.seminarById.get(o.lines[0]!.seminarId)?.title}</span>
                    <StatusBadge status={o.status} />
                  </li>
                ))}
                {studentOrders.length === 0 && <li className="p-3 text-muted">No orders.</li>}
              </ul>
            </div>
          </div>
        )}
      </Modal>
      <ConfirmDialog
        open={Boolean(toggling)}
        title={toggling?.status === 'active' ? 'Suspend this student?' : 'Reactivate this student?'}
        description={toggling?.status === 'active' ? `${toggling?.name} won't be able to book new tickets. Existing tickets stay valid.` : `${toggling?.name} will be able to book again.`}
        confirmLabel={toggling?.status === 'active' ? 'Suspend' : 'Reactivate'}
        tone={toggling?.status === 'active' ? 'danger' : 'primary'}
        onCancel={() => setToggling(null)}
        onConfirm={() => {
          if (toggling) patch('students', toggling.id, { status: toggling.status === 'active' ? 'suspended' : 'active' });
          toast(toggling?.status === 'active' ? 'Student suspended' : 'Student reactivated', { tone: 'info' });
          setToggling(null);
        }}
      />
    </>
  );
};

export const OrganiserManagementPage: React.FC = () => {
  useDocumentTitle('Organiser management');
  const apiOrgs = useAdminOrganisations();
  const toast = useToast();
  const [status, setStatus] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [detail, setDetail] = useState<ApiAdminOrgDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  if (!apiOrgs.usingMocks) {
    const rows = apiOrgs.rows.filter(
      (o) => (!status || o.status === status) && (!typeFilter || o.type === typeFilter),
    );
    const open = (o: ApiAdminOrg) => {
      if (!apiOrgs.enabled) return;
      setLoadingDetail(true);
      void getAdminOrganisation(apiOrgs.token, o.id)
        .then(setDetail)
        .catch((err) => toast(err instanceof ApiError ? err.message : 'Failed to load organisation', { tone: 'error' }))
        .finally(() => setLoadingDetail(false));
    };
    const setOrgStatus = (id: string, next: string) => {
      void patchAdminOrganisation(apiOrgs.token, id, { status: next })
        .then(() => {
          apiOrgs.reload();
          if (detail?.id === id) {
            void getAdminOrganisation(apiOrgs.token, id).then(setDetail);
          }
          toast(`Organisation marked ${next.toLowerCase()}`);
        })
        .catch((err) => toast(err instanceof ApiError ? err.message : 'Update failed', { tone: 'error' }));
    };
    const columns: Column<ApiAdminOrg>[] = [
      {
        key: 'name',
        header: 'Organiser',
        sortValue: (o) => o.name,
        render: (o) => (
          <div className="flex items-center gap-3">
            <Avatar name={o.name} size="sm" />
            <div>
              <p className="font-semibold text-fg">{o.name}</p>
              <p className="text-xs text-muted">{o.ownerEmail ?? o.slug}</p>
            </div>
          </div>
        ),
      },
      { key: 'type', header: 'Type', sortValue: (o) => o.type, render: (o) => o.type, hideBelow: 'lg' },
      { key: 'plan', header: 'Plan', sortValue: (o) => o.planCode ?? '', render: (o) => o.planCode ?? '—', hideBelow: 'md' },
      { key: 'seminars', header: 'Seminars', align: 'right', sortValue: (o) => o.seminarCount ?? 0, render: (o) => o.seminarCount ?? 0, hideBelow: 'sm' },
      { key: 'joined', header: 'Joined', sortValue: (o) => o.createdAt, render: (o) => formatDate(o.createdAt), hideBelow: 'lg' },
      { key: 'status', header: 'Status', sortValue: (o) => o.status, render: (o) => <StatusBadge status={o.status === 'ACTIVE' ? 'active' : o.status === 'SUSPENDED' ? 'suspended' : 'pending'} /> },
      {
        key: 'actions',
        header: 'Actions',
        align: 'right',
        render: (o) => (
          <Button variant="ghost" size="sm" onClick={() => open(o)} aria-label={`View ${o.name}`}>
            <Eye className="size-4" aria-hidden="true" />
          </Button>
        ),
      },
    ];
    return (
      <>
        <PageHeader title="Organiser management" description={`${formatNumber(apiOrgs.rows.length)} organisations`} />
        <Card>
          {apiOrgs.loading ? (
            <p className="p-5 text-sm text-muted">Loading…</p>
          ) : (
            <DataTable
              rows={rows}
              columns={columns}
              rowKey={(o) => o.id}
              caption="Organisers"
              searchText={(o) => `${o.name} ${o.slug} ${o.ownerEmail ?? ''} ${o.ownerName ?? ''}`}
              searchPlaceholder="Name, slug or owner email"
              initialSort={{ key: 'joined', dir: 'desc' }}
              exportName="edupass-organisers"
              onRowClick={open}
              toolbar={
                <>
                  <Select
                    label="Status"
                    hideLabel
                    value={status}
                    onValueChange={setStatus}
                    options={[
                      { value: '', label: 'All statuses' },
                      { value: 'ACTIVE', label: 'Active' },
                      { value: 'PENDING', label: 'Pending' },
                      { value: 'SUSPENDED', label: 'Suspended' },
                    ]}
                    className="w-40"
                  />
                  <Select
                    label="Type"
                    hideLabel
                    value={typeFilter}
                    onValueChange={setTypeFilter}
                    options={[
                      { value: '', label: 'All types' },
                      { value: 'INSTITUTE', label: 'Institute' },
                      { value: 'INDIVIDUAL_LECTURER', label: 'Lecturer' },
                    ]}
                    className="w-44"
                  />
                </>
              }
            />
          )}
        </Card>
        <Modal
          open={Boolean(detail) || loadingDetail}
          onClose={() => setDetail(null)}
          title={detail?.name ?? 'Organisation'}
          description={detail?.slug}
          placement="right"
        >
          {loadingDetail && !detail ? (
            <p className="text-sm text-muted">Loading…</p>
          ) : detail ? (
            <div className="space-y-5 text-sm">
              <dl className="grid grid-cols-2 gap-3">
                {[
                  ['Type', detail.type],
                  ['Status', detail.status],
                  ['Plan', detail.plan?.name ?? '—'],
                  ['Joined', formatDate(detail.createdAt)],
                ].map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-xs text-muted">{k}</dt>
                    <dd className="font-semibold text-fg">{v}</dd>
                  </div>
                ))}
              </dl>
              <div className="flex flex-wrap gap-2">
                <Button to={`/organisers/${detail.slug}`} variant="secondary" size="sm">
                  Public page
                </Button>
                {detail.status === 'ACTIVE' && (
                  <Button size="sm" variant="ghost" onClick={() => setOrgStatus(detail.id, 'SUSPENDED')}>
                    Suspend
                  </Button>
                )}
                {detail.status !== 'ACTIVE' && (
                  <Button size="sm" onClick={() => setOrgStatus(detail.id, 'ACTIVE')}>
                    Activate
                  </Button>
                )}
              </div>
              {detail.bankAccount && (
                <div>
                  <p className="mb-2 font-semibold text-fg">Bank account</p>
                  <p className="text-muted">
                    {detail.bankAccount.bankName} · {detail.bankAccount.accountName} · {detail.bankAccount.accountNumber} ({detail.bankAccount.branch})
                  </p>
                </div>
              )}
              <div>
                <p className="mb-2 font-semibold text-fg">Staff ({detail.staff.length})</p>
                <ul className="divide-y divide-line rounded-md border border-line">
                  {detail.staff.map((s) => (
                    <li key={s.userId} className="flex justify-between p-3">
                      <span>
                        {s.name} <span className="text-muted">({s.email})</span>
                      </span>
                      <span className="text-xs text-muted">{s.role}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="mb-2 font-semibold text-fg">Seminars</p>
                <ul className="divide-y divide-line rounded-md border border-line">
                  {detail.seminars.slice(0, 8).map((s) => (
                    <li key={s.id} className="flex justify-between gap-2 p-3">
                      <span className="truncate">{s.title}</span>
                      <StatusBadge status={s.status === 'PUBLISHED' ? 'published' : 'draft'} />
                    </li>
                  ))}
                  {detail.seminars.length === 0 && <li className="p-3 text-muted">No seminars.</li>}
                </ul>
              </div>
            </div>
          ) : null}
        </Modal>
      </>
    );
  }

  const c = useCatalog();
  const { patch, notify } = useData();
  const [mockStatus, setMockStatus] = useState('');
  const [action, setAction] = useState<{ org: Organiser; kind: 'approve' | 'suspend' | 'reactivate' } | null>(null);
  const mockRows = c.organisers.filter((o) => !mockStatus || o.status === mockStatus);
  const count = (o: Organiser) => c.seminars.filter((s) => s.organiserId === o.id).length;

  const columns: Column<Organiser>[] = [
    { key: 'name', header: 'Organiser', sortValue: (o) => o.name, render: (o) => <div className="flex items-center gap-3"><Avatar name={o.name} size="sm" /><div><p className="flex items-center gap-1.5 font-semibold text-fg">{o.name}{o.verified && <BadgeCheck className="size-4 text-success" aria-label="Verified" />}</p><p className="text-xs text-muted">{o.email}</p></div></div> },
    { key: 'type', header: 'Type', sortValue: (o) => o.type, render: (o) => o.type, hideBelow: 'lg' },
    { key: 'city', header: 'City', sortValue: (o) => o.city, render: (o) => o.city, hideBelow: 'md' },
    { key: 'seminars', header: 'Seminars', align: 'right', sortValue: count, render: count, hideBelow: 'sm' },
    { key: 'joined', header: 'Joined', sortValue: (o) => o.joinedAt, render: (o) => formatDate(o.joinedAt), hideBelow: 'lg' },
    { key: 'status', header: 'Status', sortValue: (o) => o.status, render: (o) => <StatusBadge status={o.status} /> },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (o) => (
        <div className="flex justify-end gap-1">
          {o.status === 'pending' && <Button size="sm" onClick={() => setAction({ org: o, kind: 'approve' })}>Approve</Button>}
          {o.status === 'active' && <Button variant="ghost" size="sm" onClick={() => setAction({ org: o, kind: 'suspend' })}>Suspend</Button>}
          {o.status === 'suspended' && <Button variant="ghost" size="sm" onClick={() => setAction({ org: o, kind: 'reactivate' })}>Reactivate</Button>}
          {o.status !== 'pending' && <Button to={`/organisers/${o.slug}`} variant="ghost" size="sm" aria-label={`Public page for ${o.name}`}><Eye className="size-4" aria-hidden="true" /></Button>}
        </div>
      ),
    },
  ];

  const run = () => {
    if (!action) return;
    const { org, kind } = action;
    if (kind === 'approve') {
      patch('organisers', org.id, { status: 'active', verified: true });
      notify('organiser', 'Organiser account approved', `${org.name} can now publish seminars.`, '/organiser/seminars');
      toast(`${org.name} approved`);
    } else {
      patch('organisers', org.id, { status: kind === 'suspend' ? 'suspended' : 'active' });
      toast(kind === 'suspend' ? `${org.name} suspended` : `${org.name} reactivated`, { tone: 'info' });
    }
    setAction(null);
  };

  return (
    <>
      <PageHeader title="Organiser management" description="Review new organisers and manage existing ones." />
      <Card>
        <DataTable
          rows={mockRows}
          columns={columns}
          rowKey={(o) => o.id}
          caption="Organisers"
          searchText={(o) => `${o.name} ${o.email} ${o.city}`}
          initialSort={{ key: 'status', dir: 'asc' }}
          exportName="edupass-organisers"
          toolbar={<Select label="Status" hideLabel value={mockStatus} onValueChange={setMockStatus} options={[{ value: '', label: 'All statuses' }, { value: 'pending', label: 'Pending' }, { value: 'active', label: 'Active' }, { value: 'suspended', label: 'Suspended' }]} className="w-40" />}
        />
      </Card>
      {action && (
        <ConfirmDialog
          open
          title={action.kind === 'approve' ? `Approve ${action.org.name}?` : action.kind === 'suspend' ? `Suspend ${action.org.name}?` : `Reactivate ${action.org.name}?`}
          description={action.kind === 'approve' ? 'They will be marked as reviewed and can publish seminars.' : action.kind === 'suspend' ? 'Their public page is hidden. Existing tickets stay valid.' : 'Their public page becomes visible again.'}
          confirmLabel={action.kind === 'approve' ? 'Approve' : action.kind === 'suspend' ? 'Suspend' : 'Reactivate'}
          tone={action.kind === 'suspend' ? 'danger' : 'primary'}
          onCancel={() => setAction(null)}
          onConfirm={run}
        />
      )}
    </>
  );
};

export const AdminSeminarsPage: React.FC = () => {
  useDocumentTitle('Seminar management');
  const apiSeminars = useAdminSeminars();
  const toast = useToast();
  const [status, setStatus] = useState('');
  const [hiding, setHiding] = useState<ApiAdminSeminar | null>(null);

  if (!apiSeminars.usingMocks) {
    const rows = status ? apiSeminars.rows.filter((s) => s.status === status) : apiSeminars.rows;
    const patch = (id: string, body: { status?: string; featured?: boolean }, ok: string) => {
      void patchAdminSeminar(apiSeminars.token, id, body)
        .then(() => {
          apiSeminars.reload();
          toast(ok);
        })
        .catch((err) => toast(err instanceof ApiError ? err.message : 'Update failed', { tone: 'error' }));
    };
    const columns: Column<ApiAdminSeminar>[] = [
      {
        key: 'title',
        header: 'Seminar',
        sortValue: (s) => s.title,
        render: (s) => (
          <div>
            <p className="font-semibold text-fg">{s.title}</p>
            <p className="text-xs text-muted">{s.organisationName}</p>
          </div>
        ),
      },
      { key: 'date', header: 'Date', sortValue: (s) => s.startsAt, render: (s) => formatShortDate(s.startsAt), hideBelow: 'md' },
      { key: 'status', header: 'Status', sortValue: (s) => s.status, render: (s) => <StatusBadge status={s.status === 'PUBLISHED' ? 'published' : s.status === 'DRAFT' ? 'draft' : 'cancelled'} /> },
      {
        key: 'featured',
        header: 'Featured',
        align: 'right',
        render: (s) => (
          <Button
            variant={s.featured ? 'primary' : 'ghost'}
            size="sm"
            aria-pressed={Boolean(s.featured)}
            disabled={s.status !== 'PUBLISHED'}
            onClick={() => patch(s.id, { featured: !s.featured }, s.featured ? 'Removed from featured' : 'Marked as featured')}
          >
            <Sparkles className="size-4" aria-hidden="true" />
          </Button>
        ),
      },
      {
        key: 'actions',
        header: 'Actions',
        align: 'right',
        render: (s) => (
          <div className="flex justify-end gap-1">
            {s.status === 'PUBLISHED' && (
              <Button to={`/seminars/${s.slug}`} variant="ghost" size="sm" aria-label={`Open ${s.title}`}>
                <Eye className="size-4" aria-hidden="true" />
              </Button>
            )}
            {s.status === 'PUBLISHED' && (
              <Button variant="ghost" size="sm" onClick={() => setHiding(s)}>
                Unlist
              </Button>
            )}
            {s.status === 'DRAFT' && (
              <Button size="sm" onClick={() => patch(s.id, { status: 'PUBLISHED' }, 'Seminar published')}>
                Publish
              </Button>
            )}
          </div>
        ),
      },
    ];
    return (
      <>
        <PageHeader title="Seminar management" description={`${formatNumber(apiSeminars.rows.length)} seminars`} />
        <Card>
          {apiSeminars.loading ? (
            <p className="p-5 text-sm text-muted">Loading…</p>
          ) : (
            <DataTable
              rows={rows}
              columns={columns}
              rowKey={(s) => s.id}
              caption="All seminars"
              searchText={(s) => `${s.title} ${s.slug} ${s.organisationName ?? ''}`}
              searchPlaceholder="Title, slug or organiser"
              initialSort={{ key: 'date', dir: 'asc' }}
              exportName="edupass-all-seminars"
              toolbar={
                <Select
                  label="Status"
                  hideLabel
                  value={status}
                  onValueChange={setStatus}
                  options={[
                    { value: '', label: 'All statuses' },
                    { value: 'PUBLISHED', label: 'Published' },
                    { value: 'DRAFT', label: 'Draft' },
                    { value: 'CANCELLED', label: 'Cancelled' },
                  ]}
                  className="w-40"
                />
              }
            />
          )}
        </Card>
        <ConfirmDialog
          open={Boolean(hiding)}
          title="Unlist this seminar?"
          description={`${hiding?.title ?? ''} will be moved back to draft and hidden from the public site. Existing tickets stay valid.`}
          confirmLabel="Unlist"
          onCancel={() => setHiding(null)}
          onConfirm={() => {
            if (hiding) patch(hiding.id, { status: 'DRAFT', featured: false }, 'Seminar unlisted');
            setHiding(null);
          }}
        />
      </>
    );
  }

  const c = useCatalog();
  const { patch } = useData();
  const [mockStatus, setMockStatus] = useState('');
  const [organiser, setOrganiser] = useState('');
  const [hidingMock, setHidingMock] = useState<Seminar | null>(null);
  const mockRows = c.seminars.filter((s) => (!mockStatus || s.status === mockStatus) && (!organiser || s.organiserId === organiser));

  const columns: Column<Seminar>[] = [
    { key: 'title', header: 'Seminar', sortValue: (s) => s.title, render: (s) => <div><p className="font-semibold text-fg">{s.title}</p><p className="text-xs text-muted">{c.organiserById.get(s.organiserId)?.name}</p></div> },
    { key: 'date', header: 'Date', sortValue: (s) => s.startsAt, render: (s) => formatShortDate(s.startsAt), hideBelow: 'md' },
    { key: 'status', header: 'Status', sortValue: (s) => s.status, render: (s) => <StatusBadge status={s.status === 'published' && !isUpcoming(s) ? 'completed' : s.status} /> },
    { key: 'fill', header: 'Sold', sortValue: (s) => seminarStats(s, c.orders).fill, hideBelow: 'sm', render: (s) => { const st = seminarStats(s, c.orders); return <div className="w-28"><p className="mb-1 text-xs text-muted">{st.fill}%</p><ProgressBar value={st.sold} max={st.capacity} label="Seats sold" /></div>; } },
    { key: 'rev', header: 'Revenue', align: 'right', sortValue: (s) => seminarStats(s, c.orders).revenue, render: (s) => formatLKR(seminarStats(s, c.orders).revenue), hideBelow: 'lg' },
    {
      key: 'featured',
      header: 'Featured',
      align: 'right',
      render: (s) => (
        <Button
          variant={s.featured ? 'primary' : 'ghost'}
          size="sm"
          aria-pressed={s.featured}
          disabled={s.status !== 'published'}
          onClick={() => { patch('seminars', s.id, { featured: !s.featured }); toast(s.featured ? 'Removed from featured' : 'Marked as featured', { tone: 'info' }); }}
        >
          <Sparkles className="size-4" aria-hidden="true" />
          <span className="sr-only">{s.featured ? 'Unfeature' : 'Feature'} {s.title}</span>
        </Button>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (s) => (
        <div className="flex justify-end gap-1">
          {s.status === 'published' && <Button to={`/seminars/${s.slug}`} variant="ghost" size="sm" aria-label={`Open ${s.title}`}><Eye className="size-4" aria-hidden="true" /></Button>}
          {s.status === 'published' && isUpcoming(s) && <Button variant="ghost" size="sm" onClick={() => setHidingMock(s)}>Unlist</Button>}
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader title="Seminar management" description="Every seminar on the platform, across all organisers." />
      <Card>
        <DataTable
          rows={mockRows}
          columns={columns}
          rowKey={(s) => s.id}
          caption="All seminars"
          searchText={(s) => `${s.title} ${s.subject} ${s.venue}`}
          initialSort={{ key: 'date', dir: 'asc' }}
          exportName="edupass-all-seminars"
          toolbar={
            <>
              <Select label="Status" hideLabel value={mockStatus} onValueChange={setMockStatus} options={[{ value: '', label: 'All statuses' }, { value: 'published', label: 'Published' }, { value: 'draft', label: 'Draft' }, { value: 'cancelled', label: 'Cancelled' }]} className="w-40" />
              <Select label="Organiser" hideLabel value={organiser} onValueChange={setOrganiser} options={[{ value: '', label: 'All organisers' }, ...c.organisers.map((o) => ({ value: o.id, label: o.name }))]} className="w-48" />
            </>
          }
        />
      </Card>
      <ConfirmDialog
        open={Boolean(hidingMock)}
        title="Unlist this seminar?"
        description={`${hidingMock?.title ?? ''} will be moved back to draft and hidden from the public site. Existing tickets stay valid.`}
        confirmLabel="Unlist"
        onCancel={() => setHidingMock(null)}
        onConfirm={() => { if (hidingMock) patch('seminars', hidingMock.id, { status: 'draft', featured: false }); setHidingMock(null); toast('Seminar unlisted', { tone: 'info' }); }}
      />
    </>
  );
};

export const CategoryManagementPage: React.FC = () => {
  useDocumentTitle('Category management');
  const apiCats = useAdminCategories();
  const toast = useToast();
  const [editing, setEditing] = useState<ApiAdminCategory | 'new' | null>(null);
  const [v, setV] = useState({ name: '', description: '', icon: 'BookOpen' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [deleting, setDeleting] = useState<ApiAdminCategory | null>(null);

  if (!apiCats.usingMocks) {
    const open = (cat: ApiAdminCategory | 'new') => {
      setEditing(cat);
      setErrors({});
      setV(
        cat === 'new'
          ? { name: '', description: '', icon: 'BookOpen' }
          : {
              name: cat.name,
              description: cat.description ?? '',
              icon: cat.icon ?? 'BookOpen',
            },
      );
    };
    const save = () => {
      const errs = runValidators(v, {
        name: [required('Name')],
        description: [required('Description')],
      }) as Record<string, string>;
      setErrors(errs);
      if (Object.keys(errs).length || !editing || !apiCats.enabled) return;
      const slug = slugify(v.name);
      const body = {
        slug,
        name: v.name.trim(),
        description: v.description.trim(),
        icon: v.icon,
      };
      const req =
        editing === 'new'
          ? createAdminCategory(apiCats.token, body)
          : updateAdminCategory(apiCats.token, editing.id, {
              ...body,
              slug: editing.slug,
            });
      void req
        .then(() => {
          apiCats.reload();
          toast(editing === 'new' ? 'Category created' : 'Category updated');
          setEditing(null);
        })
        .catch((err) => toast(err instanceof ApiError ? err.message : 'Save failed', { tone: 'error' }));
    };
    return (
      <>
        <PageHeader
          title="Category management"
          description="Categories organise seminars on the public site."
          actions={
            <Button onClick={() => open('new')}>
              <Plus className="size-4" aria-hidden="true" />
              New category
            </Button>
          }
        />
        {apiCats.loading ? (
          <p className="text-sm text-muted">Loading…</p>
        ) : apiCats.rows.length === 0 ? (
          <EmptyState icon={<Plus className="size-5" aria-hidden="true" />} title="No categories" description="Add a category to organise seminars." />
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {apiCats.rows.map((cat) => {
              const Icon = categoryIcon(cat.icon ?? 'BookOpen');
              return (
                <li key={cat.id}>
                  <Card className="flex h-full flex-col p-5">
                    <div className="flex items-start justify-between gap-3">
                      <span className="flex size-10 items-center justify-center rounded-md bg-brand/10 text-brand">
                        <Icon className="size-5" aria-hidden="true" />
                      </span>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="sm" onClick={() => open(cat)} aria-label={`Edit ${cat.name}`}>
                          <Pencil className="size-4" aria-hidden="true" />
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => setDeleting(cat)} aria-label={`Delete ${cat.name}`}>
                          <Trash2 className="size-4" aria-hidden="true" />
                        </Button>
                      </div>
                    </div>
                    <p className="mt-3 font-semibold text-fg">{cat.name}</p>
                    <p className="mt-1 flex-1 text-sm text-muted">{cat.description || 'No description'}</p>
                    <p className="mt-3 text-xs font-semibold text-muted">
                      <Link to={`/categories/${cat.slug}`} className="text-brand hover:underline">
                        /categories/{cat.slug}
                      </Link>
                    </p>
                  </Card>
                </li>
              );
            })}
          </ul>
        )}
        <Modal
          open={editing !== null}
          onClose={() => setEditing(null)}
          title={editing === 'new' ? 'New category' : 'Edit category'}
          footer={
            <>
              <Button variant="secondary" onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button onClick={save}>Save</Button>
            </>
          }
        >
          <div className="grid gap-4">
            <Input label="Name" required value={v.name} onValueChange={(x) => setV({ ...v, name: x })} error={errors.name} />
            <Textarea label="Description" required rows={3} value={v.description} onValueChange={(x) => setV({ ...v, description: x })} error={errors.description} />
            <Select label="Icon" value={v.icon} onValueChange={(x) => setV({ ...v, icon: x })} options={Object.keys(CATEGORY_ICONS).map((k) => ({ value: k, label: k }))} />
            {editing !== 'new' && <Notice>Renaming keeps the existing URL so shared links still work.</Notice>}
          </div>
        </Modal>
        <ConfirmDialog
          open={Boolean(deleting)}
          title="Delete category?"
          description={`${deleting?.name ?? ''} will be removed.`}
          confirmLabel="Delete"
          onCancel={() => setDeleting(null)}
          onConfirm={() => {
            if (deleting && apiCats.enabled) {
              void deleteAdminCategory(apiCats.token, deleting.id)
                .then(() => {
                  apiCats.reload();
                  toast('Category deleted', { tone: 'info' });
                })
                .catch((err) => toast(err instanceof ApiError ? err.message : 'Delete failed', { tone: 'error' }));
            }
            setDeleting(null);
          }}
        />
      </>
    );
  }

  const c = useCatalog();
  const { upsert, remove } = useData();
  const [mockEditing, setMockEditing] = useState<Category | 'new' | null>(null);
  const [mockV, setMockV] = useState({ name: '', description: '', icon: 'BookOpen' });
  const [mockErrors, setMockErrors] = useState<Record<string, string>>({});
  const [mockDeleting, setMockDeleting] = useState<Category | null>(null);
  const usage = (cat: Category) => c.seminars.filter((s) => s.categoryId === cat.id).length;

  const open = (cat: Category | 'new') => {
    setMockEditing(cat);
    setMockErrors({});
    setMockV(cat === 'new' ? { name: '', description: '', icon: 'BookOpen' } : { name: cat.name, description: cat.description, icon: cat.icon });
  };
  const save = () => {
    const errs = runValidators(mockV, { name: [required('Name')], description: [required('Description')] }) as Record<string, string>;
    if (c.categories.some((x) => x.name.toLowerCase() === mockV.name.trim().toLowerCase() && (mockEditing === 'new' || x.id !== mockEditing?.id))) errs.name = 'A category with this name exists';
    setMockErrors(errs);
    if (Object.keys(errs).length || !mockEditing) return;
    upsert('categories', mockEditing === 'new' ? { id: makeId('cat').toLowerCase(), slug: slugify(mockV.name), name: mockV.name.trim(), description: mockV.description.trim(), icon: mockV.icon } : { ...mockEditing, name: mockV.name.trim(), description: mockV.description.trim(), icon: mockV.icon });
    toast(mockEditing === 'new' ? 'Category created' : 'Category updated');
    setMockEditing(null);
  };

  return (
    <>
      <PageHeader title="Category management" description="Categories organise seminars on the public site." actions={<Button onClick={() => open('new')}><Plus className="size-4" aria-hidden="true" />New category</Button>} />
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {c.categories.map((cat) => {
          const Icon = categoryIcon(cat.icon);
          return (
            <li key={cat.id}>
              <Card className="flex h-full flex-col p-5">
                <div className="flex items-start justify-between gap-3">
                  <span className="flex size-10 items-center justify-center rounded-md bg-brand/10 text-brand"><Icon className="size-5" aria-hidden="true" /></span>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="sm" onClick={() => open(cat)} aria-label={`Edit ${cat.name}`}><Pencil className="size-4" aria-hidden="true" /></Button>
                    <Button variant="ghost" size="sm" onClick={() => setMockDeleting(cat)} disabled={usage(cat) > 0} title={usage(cat) > 0 ? 'In use by seminars' : undefined} aria-label={`Delete ${cat.name}`}><Trash2 className="size-4" aria-hidden="true" /></Button>
                  </div>
                </div>
                <p className="mt-3 font-semibold text-fg">{cat.name}</p>
                <p className="mt-1 flex-1 text-sm text-muted">{cat.description}</p>
                <p className="mt-3 text-xs font-semibold text-muted">{usage(cat)} seminars · <Link to={`/categories/${cat.slug}`} className="text-brand hover:underline">/categories/{cat.slug}</Link></p>
              </Card>
            </li>
          );
        })}
      </ul>
      <Modal open={mockEditing !== null} onClose={() => setMockEditing(null)} title={mockEditing === 'new' ? 'New category' : 'Edit category'} footer={<><Button variant="secondary" onClick={() => setMockEditing(null)}>Cancel</Button><Button onClick={save}>Save</Button></>}>
        <div className="grid gap-4">
          <Input label="Name" required value={mockV.name} onValueChange={(x) => setMockV({ ...mockV, name: x })} error={mockErrors.name} />
          <Textarea label="Description" required rows={3} value={mockV.description} onValueChange={(x) => setMockV({ ...mockV, description: x })} error={mockErrors.description} />
          <Select label="Icon" value={mockV.icon} onValueChange={(x) => setMockV({ ...mockV, icon: x })} options={Object.keys(CATEGORY_ICONS).map((k) => ({ value: k, label: k }))} />
          {mockEditing !== 'new' && <Notice>Renaming keeps the existing URL so shared links still work.</Notice>}
        </div>
      </Modal>
      <ConfirmDialog open={Boolean(mockDeleting)} title="Delete category?" description={`${mockDeleting?.name ?? ''} will be removed.`} confirmLabel="Delete" onCancel={() => setMockDeleting(null)} onConfirm={() => { if (mockDeleting) remove('categories', mockDeleting.id); setMockDeleting(null); toast('Category deleted', { tone: 'info' }); }} />
    </>
  );
};
