import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ReceiptText } from 'lucide-react';
import {
  createCounterSale,
  downloadCounterReceiptPdf,
  createCounterStudent,
  enrolCounterStudent,
  getCounterCatalog,
  getCounterDailyReport,
  getCounterSale,
  listCounterSales,
  searchCounterStudents,
  type ApiCounterBatch,
  type ApiCounterDailyReport,
  type ApiCounterFeePlan,
  type ApiCounterSale,
  type ApiCounterSeminar,
  type ApiCounterStudentHit,
} from '../../api/counter';
import { ApiError } from '../../api/client';
import { Button } from '../../components/ui/Button';
import { Input, Select } from '../../components/ui/Field';
import { Card, EmptyState, Notice } from '../../components/ui/Primitives';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { PageHeader } from '../../layouts/DashboardLayout';
import { formatLKR } from '../../utils/format';

function clientSaleId() {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `cs-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

type CartTuition = { feePlanId: string; name: string; amountLkr: number };
type CartSeminar = {
  ticketTypeId: string;
  label: string;
  unitPriceLkr: number;
  qty: number;
  available: number;
};

export const CashierSellPage: React.FC = () => {
  useDocumentTitle('Sell');
  const { user, usingMocks } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const orgId = user?.organisationId;
  const token = user?.accessToken;

  const [q, setQ] = useState('');
  const [hits, setHits] = useState<ApiCounterStudentHit[]>([]);
  const [student, setStudent] = useState<ApiCounterStudentHit | null>(null);
  const [plans, setPlans] = useState<ApiCounterFeePlan[]>([]);
  const [batches, setBatches] = useState<ApiCounterBatch[]>([]);
  const [seminars, setSeminars] = useState<ApiCounterSeminar[]>([]);
  const [batchId, setBatchId] = useState('');
  const [cartTuition, setCartTuition] = useState<CartTuition | null>(null);
  const [cartSeminars, setCartSeminars] = useState<CartSeminar[]>([]);
  const [tender, setTender] = useState<'CASH' | 'BANK_SLIP'>('CASH');
  const [slipReference, setSlipReference] = useState('');
  const [smsTo, setSmsTo] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (usingMocks || !token || !orgId) return;
    void getCounterCatalog(token, orgId)
      .then((c) => {
        setPlans(c.feePlans);
        setBatches(c.batches);
        setSeminars(c.seminars);
        if (c.batches[0]) setBatchId(c.batches[0].id);
      })
      .catch(() => {
        setPlans([]);
        setBatches([]);
        setSeminars([]);
      });
  }, [usingMocks, token, orgId]);

  useEffect(() => {
    if (usingMocks || !token || !orgId || q.trim().length < 2) {
      setHits([]);
      return;
    }
    const t = window.setTimeout(() => {
      void searchCounterStudents(token, orgId, q.trim())
        .then(setHits)
        .catch(() => setHits([]));
    }, 250);
    return () => window.clearTimeout(t);
  }, [q, usingMocks, token, orgId]);

  const cartTotal = useMemo(() => {
    const tuition = cartTuition?.amountLkr ?? 0;
    const tickets = cartSeminars.reduce((n, l) => n + l.unitPriceLkr * l.qty, 0);
    return tuition + tickets;
  }, [cartTuition, cartSeminars]);

  const hasSeminarCart = cartSeminars.length > 0;
  const effectiveTender = hasSeminarCart ? 'CASH' : tender;

  if (usingMocks) {
    return (
      <>
        <PageHeader title="Sell" description="Counter desk — class fees and seminars." />
        <Notice tone="info">Turn off mocks to sell against the API.</Notice>
      </>
    );
  }

  const addTuition = (plan: ApiCounterFeePlan) => {
    setCartTuition({ feePlanId: plan.id, name: plan.name, amountLkr: plan.amountLkr });
  };

  const addTicket = (seminarTitle: string, tt: ApiCounterSeminar['ticketTypes'][0]) => {
    if (tt.available < 1) {
      toast('Sold out', { tone: 'error' });
      return;
    }
    setCartSeminars((prev) => {
      const existing = prev.find((p) => p.ticketTypeId === tt.id);
      if (existing) {
        if (existing.qty >= tt.available) {
          toast('No more seats', { tone: 'error' });
          return prev;
        }
        return prev.map((p) =>
          p.ticketTypeId === tt.id ? { ...p, qty: p.qty + 1 } : p,
        );
      }
      return [
        ...prev,
        {
          ticketTypeId: tt.id,
          label: `${seminarTitle} — ${tt.name}`,
          unitPriceLkr: tt.priceLkr,
          qty: 1,
          available: tt.available,
        },
      ];
    });
    setTender('CASH');
  };

  const ensureEnrolment = async (): Promise<string | null> => {
    if (!token || !orgId || !student) return null;
    if (student.enrollmentId) return student.enrollmentId;
    if (!batchId) {
      toast('Pick a course to enrol this student', { tone: 'error' });
      return null;
    }
    const res = await enrolCounterStudent(token, student.userId, {
      organisationId: orgId,
      batchId,
    });
    setStudent({
      ...student,
      enrollmentId: res.enrollmentId,
      batchId,
      batchName: batches.find((b) => b.id === batchId)?.name ?? null,
      linked: true,
    });
    return res.enrollmentId;
  };

  const postSale = async () => {
    if (!token || !orgId || !student) return;
    if (!cartTuition && cartSeminars.length === 0) {
      toast('Add a fee plan or seminar ticket', { tone: 'error' });
      return;
    }
    setBusy(true);
    try {
      let enrollmentId: string | undefined;
      if (cartTuition) {
        const id = await ensureEnrolment();
        if (!id) return;
        enrollmentId = id;
      }
      if (effectiveTender === 'BANK_SLIP' && slipReference.trim().length < 3) {
        toast('Enter a bank slip reference', { tone: 'error' });
        return;
      }
      const sale = await createCounterSale(token, {
        organisationId: orgId,
        studentUserId: student.userId,
        clientSaleId: clientSaleId(),
        tender: effectiveTender,
        slipReference:
          effectiveTender === 'BANK_SLIP' ? slipReference.trim() : undefined,
        smsTo: smsTo.trim() || undefined,
        tuition: cartTuition && enrollmentId
          ? { feePlanId: cartTuition.feePlanId, enrollmentId }
          : undefined,
        seminars:
          cartSeminars.length > 0
            ? cartSeminars.map((l) => ({ ticketTypeId: l.ticketTypeId, qty: l.qty }))
            : undefined,
      });
      toast(`Receipt ${sale.receiptNumber}`, { tone: 'success' });
      setCartTuition(null);
      setCartSeminars([]);
      navigate(`/cashier/receipt/${sale.id}`);
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Sale failed', { tone: 'error' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title="Sell" description="Pick catalogue items, attach a student, take payment." />

      <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <div className="space-y-6">
          <section>
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Fee plans</h2>
            {plans.length === 0 ? (
              <p className="mt-2 text-sm text-muted">No active fee plans.</p>
            ) : (
              <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                {plans.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => addTuition(p)}
                      className={`w-full rounded-lg border px-4 py-3 text-left transition ${
                        cartTuition?.feePlanId === p.id
                          ? 'border-brand bg-brand/5'
                          : 'border-line bg-surface hover:bg-surface-2'
                      }`}
                    >
                      <p className="font-medium text-fg">{p.name}</p>
                      <p className="mt-1 text-sm text-muted">{formatLKR(p.amountLkr)}</p>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section>
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Seminars</h2>
            {seminars.length === 0 ? (
              <p className="mt-2 text-sm text-muted">No published seminars with upcoming seats.</p>
            ) : (
              <ul className="mt-3 space-y-3">
                {seminars.map((s) => (
                  <li key={s.id} className="rounded-lg border border-line bg-surface p-4">
                    <p className="font-medium text-fg">{s.title}</p>
                    <p className="text-xs text-muted">
                      {s.subject} · {s.venue} · {new Date(s.startsAt).toLocaleString()}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {s.ticketTypes.map((tt) => (
                        <Button
                          key={tt.id}
                          type="button"
                          size="sm"
                          variant="secondary"
                          disabled={tt.available < 1}
                          onClick={() => addTicket(s.title, tt)}
                        >
                          {tt.name} · {formatLKR(tt.priceLkr)}
                          <span className="ml-1 text-muted">({tt.available} left)</span>
                        </Button>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="space-y-4">
          <Card className="p-5">
            <h2 className="text-base font-semibold text-fg">Student</h2>
            <div className="mt-3">
              <Input
                label="Search name or email"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="At least 2 characters"
                autoComplete="off"
              />
            </div>
            {hits.length > 0 && (
              <ul className="mt-3 max-h-40 space-y-1 overflow-y-auto">
                {hits.map((h) => (
                  <li key={`${h.userId}-${h.enrollmentId ?? 'x'}`}>
                    <button
                      type="button"
                      className={`w-full rounded-md px-3 py-2 text-left text-sm ${
                        student?.userId === h.userId
                          ? 'bg-accent/15 text-fg'
                          : 'text-fg hover:bg-surface-2'
                      }`}
                      onClick={() => {
                        setStudent(h);
                        if (h.batchId) setBatchId(h.batchId);
                        if (h.phone?.trim()) setSmsTo(h.phone.trim());
                      }}
                    >
                      <span className="font-medium">{h.name}</span>
                      <span className="mt-0.5 block text-xs text-muted">
                        {h.email ?? 'No email'}
                        {h.batchName ? ` · ${h.batchName}` : ' · not enrolled'}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {student && !student.enrollmentId && cartTuition && (
              <div className="mt-3">
                <Select
                  label="Enrol into course"
                  value={batchId}
                  onValueChange={setBatchId}
                  options={batches.map((b) => ({ value: b.id, label: b.name }))}
                />
              </div>
            )}
            <p className="mt-3 text-sm">
              <Link className="text-brand underline" to="/cashier/students">
                Create a new student
              </Link>
            </p>
          </Card>

          <Card className="p-5">
            <h2 className="text-base font-semibold text-fg">Cart</h2>
            {!cartTuition && cartSeminars.length === 0 ? (
              <p className="mt-3 text-sm text-muted">Tap a fee plan or ticket to add it.</p>
            ) : (
              <ul className="mt-3 space-y-2 text-sm">
                {cartTuition && (
                  <li className="flex items-start justify-between gap-2">
                    <span>{cartTuition.name}</span>
                    <span className="shrink-0 font-medium">{formatLKR(cartTuition.amountLkr)}</span>
                  </li>
                )}
                {cartSeminars.map((l) => (
                  <li key={l.ticketTypeId} className="flex items-start justify-between gap-2">
                    <span>
                      {l.label} ×{l.qty}
                    </span>
                    <span className="shrink-0 font-medium">
                      {formatLKR(l.unitPriceLkr * l.qty)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {(cartTuition || cartSeminars.length > 0) && (
              <button
                type="button"
                className="mt-2 text-xs text-muted underline"
                onClick={() => {
                  setCartTuition(null);
                  setCartSeminars([]);
                }}
              >
                Clear cart
              </button>
            )}

            {!hasSeminarCart && (
              <div className="mt-4 space-y-3">
                <Select
                  label="Tender"
                  value={tender}
                  onValueChange={(v) => setTender(v as 'CASH' | 'BANK_SLIP')}
                  options={[
                    { value: 'CASH', label: 'Cash' },
                    { value: 'BANK_SLIP', label: 'Bank slip' },
                  ]}
                />
                {tender === 'BANK_SLIP' && (
                  <Input
                    label="Slip reference"
                    value={slipReference}
                    onChange={(e) => setSlipReference(e.target.value)}
                  />
                )}
              </div>
            )}
            {hasSeminarCart && (
              <p className="mt-3 text-xs text-muted">Seminar tickets require cash at the counter.</p>
            )}

            <div className="mt-4">
              <Input
                label="SMS receipt (optional)"
                value={smsTo}
                onChange={(e) => setSmsTo(e.target.value)}
                placeholder="07XXXXXXXX"
                autoComplete="tel"
              />
            </div>

            <div className="mt-5 flex items-center justify-between gap-3">
              <p className="text-lg font-semibold text-fg">{formatLKR(cartTotal)}</p>
              <Button
                type="button"
                disabled={busy || !student || cartTotal < 1}
                onClick={() => void postSale()}
              >
                {busy ? 'Posting…' : 'Post sale'}
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </>
  );
};

export const CashierStudentsPage: React.FC = () => {
  useDocumentTitle('Students');
  const { user, usingMocks } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const orgId = user?.organisationId;
  const token = user?.accessToken;

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [batchId, setBatchId] = useState('');
  const [batches, setBatches] = useState<ApiCounterBatch[]>([]);
  const [busy, setBusy] = useState(false);
  const [tempPw, setTempPw] = useState<string | null>(null);

  useEffect(() => {
    if (usingMocks || !token || !orgId) return;
    void getCounterCatalog(token, orgId)
      .then((c) => {
        setBatches(c.batches);
        if (c.batches[0]) setBatchId(c.batches[0].id);
      })
      .catch(() => setBatches([]));
  }, [usingMocks, token, orgId]);

  if (usingMocks) {
    return (
      <>
        <PageHeader title="Students" description="Create or link a student at the desk." />
        <Notice tone="info">Turn off mocks to manage students against the API.</Notice>
      </>
    );
  }

  const submit = async () => {
    if (!token || !orgId) return;
    if (name.trim().length < 2 || !email.trim()) {
      toast('Name and email are required', { tone: 'error' });
      return;
    }
    setBusy(true);
    try {
      const created = await createCounterStudent(token, {
        organisationId: orgId,
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim() || undefined,
      });
      setTempPw(created.temporaryPassword);
      if (batchId) {
        await enrolCounterStudent(token, created.userId, {
          organisationId: orgId,
          batchId,
        });
      }
      toast(created.created ? 'Student created' : 'Existing account linked', { tone: 'success' });
      navigate('/cashier');
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Could not create student', { tone: 'error' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title="Students" description="Create a walk-up student or link an existing EduPass email." />
      <Card className="max-w-lg space-y-3 p-5">
        <Input label="Full name" value={name} onChange={(e) => setName(e.target.value)} />
        <Input label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <Input label="Phone (optional)" value={phone} onChange={(e) => setPhone(e.target.value)} />
        <Select
          label="Enrol into course (optional)"
          value={batchId}
          onValueChange={setBatchId}
          options={[
            { value: '', label: 'Skip for now' },
            ...batches.map((b) => ({ value: b.id, label: b.name })),
          ]}
        />
        {tempPw && (
          <Notice tone="info">
            Temporary password (also emailed): <strong>{tempPw}</strong>
          </Notice>
        )}
        <div className="pt-2">
          <Button type="button" disabled={busy} onClick={() => void submit()}>
            {busy ? 'Saving…' : 'Save student'}
          </Button>
        </div>
      </Card>
    </>
  );
};

export const CashierActivityPage: React.FC = () => {
  useDocumentTitle('Activity');
  const { user, usingMocks } = useAuth();
  const orgId = user?.organisationId;
  const token = user?.accessToken;
  const staffRole = user?.staffRole;
  const [sales, setSales] = useState<ApiCounterSale[]>([]);

  useEffect(() => {
    if (usingMocks || !token || !orgId) return;
    const mine = staffRole === 'CASHIER';
    void listCounterSales(token, orgId, { mine })
      .then(setSales)
      .catch(() => setSales([]));
  }, [usingMocks, token, orgId, staffRole]);

  if (usingMocks) {
    return (
      <>
        <PageHeader title="Activity" description="Recent counter sales." />
        <Notice tone="info">Turn off mocks to load activity.</Notice>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Activity"
        description={
          staffRole === 'CASHIER'
            ? 'Your sales today and earlier.'
            : 'Organisation counter sales.'
        }
      />
      {sales.length === 0 ? (
        <EmptyState
          icon={<ReceiptText className="size-5" />}
          title="No sales yet"
          description="Posted sales will show up here."
        />
      ) : (
        <ul className="space-y-2">
          {sales.map((s) => (
            <li key={s.id}>
              <Link
                to={`/cashier/receipt/${s.id}`}
                className="flex items-center justify-between gap-3 rounded-md border border-line bg-surface px-4 py-3 hover:bg-surface-2"
              >
                <div>
                  <p className="font-medium text-fg">{s.receiptNumber}</p>
                  <p className="text-xs text-muted">
                    {s.studentName ?? 'Student'} · {s.tender} · {s.status}
                  </p>
                </div>
                <p className="font-semibold text-fg">{formatLKR(s.totalLkr)}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
};

export const CashierScanPage: React.FC = () => {
  useDocumentTitle('Scan');
  return (
    <>
      <PageHeader title="Scan" description="Seminar gate check-in." />
      <Card className="p-5">
        <p className="text-sm text-muted">
          Use the shared check-in desk for QR admission after a walk-up seminar sale.
        </p>
        <div className="mt-4">
          <Button to="/organiser/check-in">Open check-in</Button>
        </div>
      </Card>
    </>
  );
};

export const CashierReportPage: React.FC = () => {
  useDocumentTitle('Daily report');
  const { user, usingMocks } = useAuth();
  const orgId = user?.organisationId;
  const token = user?.accessToken;
  const [report, setReport] = useState<ApiCounterDailyReport | null>(null);

  useEffect(() => {
    if (usingMocks || !token || !orgId) return;
    void getCounterDailyReport(token, orgId)
      .then(setReport)
      .catch(() => setReport(null));
  }, [usingMocks, token, orgId]);

  if (usingMocks) {
    return (
      <>
        <PageHeader title="Daily report" />
        <Notice tone="info">Turn off mocks to load the report.</Notice>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Daily report"
        description={report ? `Totals for ${report.day}` : 'Counter totals for today.'}
      />
      {!report ? (
        <EmptyState
          icon={<ReceiptText className="size-5" />}
          title="No report"
          description="Could not load today’s counter totals."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-3">
          <Card className="p-4">
            <p className="text-xs uppercase text-muted">Completed</p>
            <p className="mt-1 text-2xl font-semibold text-fg">
              {formatLKR(report.totalsLkr.completed)}
            </p>
            <p className="text-xs text-muted">{report.counts.completed} sales</p>
          </Card>
          <Card className="p-4">
            <p className="text-xs uppercase text-muted">Pending slips</p>
            <p className="mt-1 text-2xl font-semibold text-fg">
              {formatLKR(report.totalsLkr.pending)}
            </p>
            <p className="text-xs text-muted">{report.counts.pending} sales</p>
          </Card>
          <Card className="p-4">
            <p className="text-xs uppercase text-muted">Voided</p>
            <p className="mt-1 text-2xl font-semibold text-fg">
              {formatLKR(report.totalsLkr.voided)}
            </p>
            <p className="text-xs text-muted">{report.counts.voided} sales</p>
          </Card>
        </div>
      )}
    </>
  );
};

export const CashierReceiptPage: React.FC<{ saleId: string }> = ({ saleId }) => {
  useDocumentTitle('Receipt');
  const { user, usingMocks } = useAuth();
  const toast = useToast();
  const [sale, setSale] = useState<ApiCounterSale | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);

  useEffect(() => {
    if (usingMocks || !user?.accessToken || !user.organisationId) return;
    void getCounterSale(user.accessToken, user.organisationId, saleId)
      .then(setSale)
      .catch(() => setSale(null));
  }, [usingMocks, user?.accessToken, user?.organisationId, saleId]);

  if (usingMocks) {
    return <Notice tone="info">Turn off mocks to view receipts.</Notice>;
  }

  if (!sale) {
    return (
      <>
        <PageHeader title="Receipt" />
        <EmptyState
          icon={<ReceiptText className="size-5" />}
          title="Receipt not found"
          description="It may belong to another organisation."
        />
      </>
    );
  }

  const downloadPdf = async () => {
    if (!user?.accessToken || !user.organisationId) return;
    setPdfBusy(true);
    try {
      await downloadCounterReceiptPdf(
        user.accessToken,
        user.organisationId,
        saleId,
        sale.receiptNumber,
      );
    } catch {
      toast('Could not download PDF', { tone: 'error' });
    } finally {
      setPdfBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title={sale.receiptNumber}
        description={sale.organisationName ?? 'Counter receipt'}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="secondary" onClick={() => void downloadPdf()} disabled={pdfBusy}>
              {pdfBusy ? 'PDF…' : 'Download PDF'}
            </Button>
            <Button type="button" variant="secondary" onClick={() => window.print()}>
              Print
            </Button>
          </div>
        }
      />
      <Card className="mx-auto max-w-lg p-6 print:border-0 print:shadow-none">
        <p className="text-sm text-muted">{new Date(sale.createdAt).toLocaleString()}</p>
        <p className="mt-2 text-lg font-semibold text-fg">{sale.studentName}</p>
        {sale.studentEmail && <p className="text-sm text-muted">{sale.studentEmail}</p>}
        <ul className="mt-6 space-y-2 border-t border-line pt-4">
          {sale.lines.map((l) => (
            <li key={l.id} className="flex justify-between text-sm">
              <span>
                {l.description}
                {l.qty > 1 ? ` ×${l.qty}` : ''}
              </span>
              <span>{formatLKR(l.amountLkr)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex justify-between border-t border-line pt-4 text-base font-semibold">
          <span>Total</span>
          <span>{formatLKR(sale.totalLkr)}</span>
        </div>
        <p className="mt-3 text-sm text-muted">
          Tender: {sale.tender}
          {sale.slipReference ? ` · ${sale.slipReference}` : ''} · {sale.status}
        </p>
        <p className="mt-1 text-xs text-muted">Cashier: {sale.cashierName}</p>
      </Card>
    </>
  );
};
