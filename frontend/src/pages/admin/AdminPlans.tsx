import React, { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import {
  createAdminPlan,
  deleteAdminPlan,
  listAdminPlans,
  updateAdminPlan,
  type ApiPlan,
  type ApiPlanInput,
} from '../../api/billing';
import { ApiError } from '../../api/client';
import { Badge, Card, CardHeader, EmptyState, Notice } from '../../components/ui/Primitives';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog, Modal } from '../../components/ui/Dialog';
import { Input, Select, Switch, Textarea } from '../../components/ui/Field';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { PageHeader } from '../../layouts/DashboardLayout';
import { formatLKR } from '../../utils/format';

type PlanForm = {
  code: string;
  name: string;
  description: string;
  priceLkr: string;
  billingPeriod: 'MONTHLY' | 'YEARLY';
  maxBatches: string;
  maxStudents: string;
  maxStaff: string;
  maxSeminarsPerMonth: string;
  ticketCommissionPercent: string;
  sortOrder: string;
  instituteEnabled: boolean;
  seminarsEnabled: boolean;
  isPublic: boolean;
  active: boolean;
};

const EMPTY_FORM: PlanForm = {
  code: '',
  name: '',
  description: '',
  priceLkr: '0',
  billingPeriod: 'MONTHLY',
  maxBatches: '',
  maxStudents: '',
  maxStaff: '',
  maxSeminarsPerMonth: '',
  ticketCommissionPercent: '',
  sortOrder: '0',
  instituteEnabled: true,
  seminarsEnabled: true,
  isPublic: true,
  active: true,
};

const numOrBlank = (n: number | null) => (n == null ? '' : String(n));

const toForm = (p: ApiPlan): PlanForm => ({
  code: p.code,
  name: p.name,
  description: p.description ?? '',
  priceLkr: String(p.priceLkr),
  billingPeriod: p.billingPeriod,
  maxBatches: numOrBlank(p.maxBatches),
  maxStudents: numOrBlank(p.maxStudents),
  maxStaff: numOrBlank(p.maxStaff),
  maxSeminarsPerMonth: numOrBlank(p.maxSeminarsPerMonth),
  ticketCommissionPercent: numOrBlank(p.ticketCommissionPercent),
  sortOrder: String(p.sortOrder),
  instituteEnabled: p.instituteEnabled,
  seminarsEnabled: p.seminarsEnabled,
  isPublic: p.isPublic,
  active: p.active,
});

/** Blank = unlimited / global default (null on the API). */
const nullableNumber = (v: string) => (v.trim() === '' ? null : Number(v));

const isWhole = (v: string) => /^\d+$/.test(v.trim());

function validate(f: PlanForm, creating: boolean) {
  const errs: Record<string, string> = {};
  if (creating && !/^[a-z0-9][a-z0-9-]*$/.test(f.code)) errs.code = 'Lowercase letters, digits and dashes';
  if (!f.name.trim()) errs.name = 'Required';
  if (!isWhole(f.priceLkr)) errs.priceLkr = 'Whole number, 0 or more';
  if (!isWhole(f.sortOrder)) errs.sortOrder = 'Whole number';
  for (const k of ['maxBatches', 'maxStudents', 'maxStaff', 'maxSeminarsPerMonth'] as const) {
    if (f[k].trim() !== '' && !isWhole(f[k])) errs[k] = 'Whole number or blank for unlimited';
  }
  const c = f.ticketCommissionPercent.trim();
  if (c !== '' && !(Number(c) >= 0 && Number(c) <= 100)) errs.ticketCommissionPercent = 'Between 0 and 100, or blank';
  return errs;
}

function toBody(f: PlanForm): ApiPlanInput {
  return {
    name: f.name.trim(),
    description: f.description.trim(),
    priceLkr: Number(f.priceLkr),
    billingPeriod: f.billingPeriod,
    maxBatches: nullableNumber(f.maxBatches),
    maxStudents: nullableNumber(f.maxStudents),
    maxStaff: nullableNumber(f.maxStaff),
    maxSeminarsPerMonth: nullableNumber(f.maxSeminarsPerMonth),
    ticketCommissionPercent: nullableNumber(f.ticketCommissionPercent),
    sortOrder: Number(f.sortOrder),
    instituteEnabled: f.instituteEnabled,
    seminarsEnabled: f.seminarsEnabled,
    isPublic: f.isPublic,
    active: f.active,
  };
}

const limit = (n: number | null) => (n == null ? '∞' : n);

export const AdminPlansPage: React.FC = () => {
  useDocumentTitle('Subscription plans');
  const { user, usingMocks } = useAuth();
  const toast = useToast();
  const token = user?.accessToken;
  const enabled = !usingMocks && Boolean(token);
  const [plans, setPlans] = useState<ApiPlan[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<ApiPlan | 'new' | null>(null);
  const [form, setForm] = useState<PlanForm>(EMPTY_FORM);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [deleting, setDeleting] = useState<ApiPlan | null>(null);

  const reload = useCallback(() => {
    if (!enabled || !token) return;
    void listAdminPlans(token)
      .then((rows) => {
        setError(null);
        setPlans(rows);
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Could not load plans'));
  }, [enabled, token]);

  useEffect(() => {
    reload();
  }, [reload]);

  const fail = (err: unknown, fallback: string) =>
    toast(err instanceof ApiError ? err.message : fallback, { tone: 'error' });

  const open = (plan: ApiPlan | 'new') => {
    setEditing(plan);
    setErrors({});
    setForm(plan === 'new' ? { ...EMPTY_FORM, sortOrder: String(plans.length + 1) } : toForm(plan));
  };

  const save = () => {
    const errs = validate(form, editing === 'new');
    setErrors(errs);
    if (Object.keys(errs).length || !editing || !token) return;
    const body = toBody(form);
    const req =
      editing === 'new'
        ? createAdminPlan(token, { ...body, code: form.code, name: form.name.trim(), priceLkr: Number(form.priceLkr) })
        : updateAdminPlan(token, editing.id, body);
    void req
      .then(() => {
        toast(editing === 'new' ? 'Plan created' : 'Plan updated', {
          description: 'Limits apply to institutes immediately; existing invoices keep their amount.',
        });
        setEditing(null);
        reload();
      })
      .catch((err) => fail(err, 'Could not save plan'));
  };

  const toggleActive = (plan: ApiPlan) => {
    if (!token) return;
    void updateAdminPlan(token, plan.id, { active: !plan.active })
      .then(() => {
        toast(plan.active ? 'Plan deactivated' : 'Plan activated', { tone: 'info' });
        reload();
      })
      .catch((err) => fail(err, 'Could not update plan'));
  };

  const set = <K extends keyof PlanForm>(key: K, value: PlanForm[K]) => setForm((f) => ({ ...f, [key]: value }));

  return (
    <>
      <PageHeader
        title="Subscription plans"
        description="Create plans, set price, limits and ticket commission, and control which plans institutes can choose."
        actions={
          enabled ? (
            <Button onClick={() => open('new')}>
              <Plus className="size-4" aria-hidden="true" />
              New plan
            </Button>
          ) : undefined
        }
      />
      {usingMocks && (
        <Notice tone="warning" className="mb-6">
          Set <code>VITE_USE_MOCKS=false</code> and sign in as platform admin to manage plans from Nest.
        </Notice>
      )}
      {error && <Notice tone="danger" className="mb-6">{error}</Notice>}
      {enabled && !error && plans.length === 0 && (
        <EmptyState icon={<Plus className="size-5" aria-hidden="true" />} title="No plans" description="Create the first subscription plan." />
      )}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {plans.map((p) => (
          <Card key={p.id} className={`flex flex-col p-5 ${p.active ? '' : 'opacity-70'}`}>
            <CardHeader
              title={p.name}
              description={p.code}
              actions={
                <div className="flex flex-wrap items-center justify-end gap-1">
                  {!p.active && <Badge>Inactive</Badge>}
                  {!p.isPublic && <Badge>Hidden</Badge>}
                </div>
              }
            />
            {p.description && <p className="mt-2 text-sm text-muted">{p.description}</p>}
            <dl className="mt-3 flex-1 space-y-1 text-sm text-muted">
              <Row label="Price" value={`${formatLKR(p.priceLkr)} / ${p.billingPeriod === 'YEARLY' ? 'year' : 'month'}`} />
              <Row label="Max batches" value={limit(p.maxBatches)} />
              <Row label="Max students" value={limit(p.maxStudents)} />
              <Row label="Max staff" value={limit(p.maxStaff)} />
              <Row label="Seminars / month" value={limit(p.maxSeminarsPerMonth)} />
              <Row label="Ticket %" value={p.ticketCommissionPercent == null ? 'Global default' : `${p.ticketCommissionPercent}%`} />
              <Row label="Modules" value={[p.instituteEnabled && 'Institute', p.seminarsEnabled && 'Seminars'].filter(Boolean).join(' + ') || 'None'} />
            </dl>
            <div className="mt-4 flex gap-2">
              <Button variant="secondary" size="sm" onClick={() => open(p)}>
                <Pencil className="size-4" aria-hidden="true" />
                Edit
              </Button>
              <Button variant="ghost" size="sm" onClick={() => toggleActive(p)}>
                {p.active ? 'Deactivate' : 'Activate'}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setDeleting(p)} aria-label={`Delete ${p.name}`}>
                <Trash2 className="size-4" aria-hidden="true" />
              </Button>
            </div>
          </Card>
        ))}
      </div>

      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? 'New plan' : 'Edit plan'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
            <Button onClick={save}>Save</Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Name" required value={form.name} onValueChange={(x) => set('name', x)} error={errors.name} />
          <Input
            label="Code"
            required
            value={form.code}
            onValueChange={(x) => set('code', x)}
            error={errors.code}
            disabled={editing !== 'new'}
            hint={editing === 'new' ? 'Permanent identifier, e.g. gold' : 'Code cannot change after creation'}
          />
          <Textarea label="Description" rows={2} value={form.description} onValueChange={(x) => set('description', x)} className="sm:col-span-2" />
          <Input label="Price (LKR)" type="number" min={0} value={form.priceLkr} onValueChange={(x) => set('priceLkr', x)} error={errors.priceLkr} />
          <Select
            label="Billing period"
            value={form.billingPeriod}
            onValueChange={(x) => set('billingPeriod', x as PlanForm['billingPeriod'])}
            options={[
              { value: 'MONTHLY', label: 'Monthly' },
              { value: 'YEARLY', label: 'Yearly' },
            ]}
          />
          <Input label="Max batches" type="number" min={0} value={form.maxBatches} onValueChange={(x) => set('maxBatches', x)} error={errors.maxBatches} hint="Blank = unlimited" />
          <Input label="Max students" type="number" min={0} value={form.maxStudents} onValueChange={(x) => set('maxStudents', x)} error={errors.maxStudents} hint="Blank = unlimited" />
          <Input label="Max staff" type="number" min={0} value={form.maxStaff} onValueChange={(x) => set('maxStaff', x)} error={errors.maxStaff} hint="Blank = unlimited" />
          <Input label="Seminars per month" type="number" min={0} value={form.maxSeminarsPerMonth} onValueChange={(x) => set('maxSeminarsPerMonth', x)} error={errors.maxSeminarsPerMonth} hint="Blank = unlimited" />
          <Input label="Ticket commission (%)" type="number" min={0} max={100} step={0.5} value={form.ticketCommissionPercent} onValueChange={(x) => set('ticketCommissionPercent', x)} error={errors.ticketCommissionPercent} hint="Blank = global default" />
          <Input label="Sort order" type="number" value={form.sortOrder} onValueChange={(x) => set('sortOrder', x)} error={errors.sortOrder} />
          <div className="divide-y divide-line sm:col-span-2">
            <Switch label="Institute module" description="Batches, students, attendance, tuition" checked={form.instituteEnabled} onChange={(x) => set('instituteEnabled', x)} />
            <Switch label="Seminars module" description="Publish and sell seminar tickets" checked={form.seminarsEnabled} onChange={(x) => set('seminarsEnabled', x)} />
            <Switch label="Visible to institutes" description="Hidden plans can still be assigned by an admin" checked={form.isPublic} onChange={(x) => set('isPublic', x)} />
            <Switch label="Active" description="Inactive plans cannot be purchased" checked={form.active} onChange={(x) => set('active', x)} />
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete plan?"
        description={`${deleting?.name ?? ''} will be removed. Plans with subscribers or invoices cannot be deleted — deactivate them instead.`}
        confirmLabel="Delete"
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          const plan = deleting;
          setDeleting(null);
          if (!plan || !token) return;
          void deleteAdminPlan(token, plan.id)
            .then(() => {
              toast('Plan deleted', { tone: 'info' });
              reload();
            })
            .catch((err) => fail(err, 'Could not delete plan'));
        }}
      />
    </>
  );
};

const Row: React.FC<{ label: string; value: React.ReactNode }> = ({ label, value }) => (
  <div className="flex justify-between gap-2">
    <dt>{label}</dt>
    <dd className="text-fg">{value}</dd>
  </div>
);
