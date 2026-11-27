import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ReceiptText, Wallet } from 'lucide-react';
import {
  downloadStudentReceiptPdf,
  getStudentReceipt,
  listStudentReceipts,
  type ApiStudentReceipt,
} from '../../api/counter';
import {
  getStudentTuitionBalance,
  uploadStudentTuitionSlip,
  type ApiStudentTuitionBalance,
} from '../../api/tuition';
import { ApiError } from '../../api/client';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Field';
import { Card, CardHeader, EmptyState, Notice } from '../../components/ui/Primitives';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { PageHeader } from '../../layouts/DashboardLayout';
import { formatLKR } from '../../utils/format';

function invoiceStatusLabel(status: string, remainingLkr: number, amountLkr: number) {
  if (status === 'PAID') return 'Paid';
  if (status === 'OPEN' && remainingLkr < amountLkr) return 'Partial';
  if (status === 'OPEN') return 'Awaiting payment';
  return status;
}

/** FEAT-039 — Payments & receipts hub (tuition + counter desk). */
export const StudentTuitionPage: React.FC = () => {
  useDocumentTitle('Payments & receipts');
  const { user, usingMocks } = useAuth();
  const toast = useToast();
  const [balance, setBalance] = useState<ApiStudentTuitionBalance | null>(null);
  const [receipts, setReceipts] = useState<ApiStudentReceipt[]>([]);
  const [slipByInvoice, setSlipByInvoice] = useState<Record<string, string>>({});

  const refresh = () => {
    if (usingMocks || !user?.accessToken) return;
    void getStudentTuitionBalance(user.accessToken)
      .then(setBalance)
      .catch(() => setBalance(null));
    void listStudentReceipts(user.accessToken)
      .then(setReceipts)
      .catch(() => setReceipts([]));
  };

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usingMocks, user?.accessToken]);

  if (usingMocks) {
    return (
      <>
        <PageHeader title="Payments & receipts" description="Class fees and desk receipts." />
        <Notice tone="info">Turn off mocks to see live balances and receipts.</Notice>
      </>
    );
  }

  const upload = async (invoiceId: string) => {
    if (!user?.accessToken) return;
    const slipReference = (slipByInvoice[invoiceId] ?? '').trim();
    if (slipReference.length < 3) {
      toast('Enter a bank slip reference', { tone: 'error' });
      return;
    }
    try {
      await uploadStudentTuitionSlip(user.accessToken, { invoiceId, slipReference });
      toast('Tuition slip uploaded — awaiting institute review', { tone: 'success' });
      setSlipByInvoice((prev) => ({ ...prev, [invoiceId]: '' }));
      refresh();
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Upload failed', { tone: 'error' });
    }
  };

  return (
    <>
      <PageHeader
        title="Payments & receipts"
        description="Class fees, counter desk receipts, and slip status — one place."
      />

      <Card className="mb-6">
        <CardHeader
          title="Outstanding class fees"
          description={balance ? formatLKR(balance.outstandingLkr) : '…'}
        />
      </Card>

      <section className="mb-8" aria-labelledby="tuition-invoices">
        <h2 id="tuition-invoices" className="mb-3 text-lg font-semibold text-fg">
          Class fee invoices
        </h2>
        {!balance || balance.invoices.length === 0 ? (
          <EmptyState
            icon={<Wallet className="size-5" aria-hidden="true" />}
            title="No class fee invoices"
            description="When your institute issues a tuition invoice, it appears here."
          />
        ) : (
          <ul className="space-y-3">
            {balance.invoices.map((inv) => (
              <li key={inv.id}>
                <Card className="px-5 py-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-fg">{inv.title}</p>
                      <p className="text-sm text-muted">
                        {invoiceStatusLabel(inv.status, inv.remainingLkr, inv.amountLkr)}
                        {' · '}
                        remaining {formatLKR(inv.remainingLkr)} of {formatLKR(inv.amountLkr)}
                      </p>
                    </div>
                    <span className="rounded-md bg-surface-2 px-2 py-1 text-xs font-medium text-muted">
                      {invoiceStatusLabel(inv.status, inv.remainingLkr, inv.amountLkr)}
                    </span>
                  </div>
                  {inv.status === 'OPEN' ? (
                    <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end">
                      <Input
                        label="Bank slip reference"
                        value={slipByInvoice[inv.id] ?? ''}
                        onValueChange={(v) =>
                          setSlipByInvoice((prev) => ({ ...prev, [inv.id]: v }))
                        }
                        className="flex-1"
                      />
                      <Button onClick={() => void upload(inv.id)}>Upload tuition slip</Button>
                    </div>
                  ) : null}
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="desk-receipts">
        <h2 id="desk-receipts" className="mb-3 text-lg font-semibold text-fg">
          Desk receipts
        </h2>
        {receipts.length === 0 ? (
          <EmptyState
            icon={<ReceiptText className="size-5" aria-hidden="true" />}
            title="No desk receipts yet"
            description="Cash or slip payments taken at the institute counter show up here with a receipt number."
          />
        ) : (
          <ul className="space-y-2">
            {receipts.map((r) => (
              <li key={r.id}>
                <Link
                  to={`/student/payments/receipts/${r.id}`}
                  className="flex items-center justify-between gap-3 rounded-md border border-line bg-surface px-4 py-3 hover:bg-surface-2"
                >
                  <div>
                    <p className="font-medium text-fg">{r.receiptNumber}</p>
                    <p className="text-xs text-muted">
                      {r.organisationName ?? 'Institute'} · {r.displayStatus ?? r.status} ·{' '}
                      {new Date(r.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <p className="font-semibold text-fg">{formatLKR(r.totalLkr)}</p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
};

export const StudentReceiptDetailPage: React.FC = () => {
  useDocumentTitle('Receipt');
  const { receiptId } = useParams<{ receiptId: string }>();
  const { user, usingMocks } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [receipt, setReceipt] = useState<ApiStudentReceipt | null>(null);
  const [missing, setMissing] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);

  useEffect(() => {
    if (usingMocks || !user?.accessToken || !receiptId) return;
    void getStudentReceipt(user.accessToken, receiptId)
      .then((r) => {
        setReceipt(r);
        setMissing(false);
      })
      .catch(() => {
        setReceipt(null);
        setMissing(true);
      });
  }, [usingMocks, user?.accessToken, receiptId]);

  if (usingMocks) {
    return <Notice tone="info">Turn off mocks to view receipts.</Notice>;
  }

  if (missing || !receiptId) {
    return (
      <>
        <PageHeader title="Receipt" back={{ to: '/student/payments', label: 'Payments' }} />
        <EmptyState
          icon={<ReceiptText className="size-5" />}
          title="Receipt not found"
          description="It may have been voided or belongs to another account."
          action={
            <Button type="button" size="sm" onClick={() => navigate('/student/payments')}>
              Back to payments
            </Button>
          }
        />
      </>
    );
  }

  if (!receipt) {
    return (
      <>
        <PageHeader title="Receipt" back={{ to: '/student/payments', label: 'Payments' }} />
        <p className="text-sm text-muted">Loading…</p>
      </>
    );
  }

  const downloadPdf = async () => {
    if (!user?.accessToken || !receiptId) return;
    setPdfBusy(true);
    try {
      await downloadStudentReceiptPdf(
        user.accessToken,
        receiptId,
        receipt.receiptNumber,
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
        title={receipt.receiptNumber}
        description={receipt.organisationName ?? 'Desk receipt'}
        back={{ to: '/student/payments', label: 'Payments' }}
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
      <Card className="mx-auto max-w-lg p-6 print:border-0">
        <p className="text-sm text-muted">{new Date(receipt.createdAt).toLocaleString()}</p>
        <p className="mt-2 text-sm font-medium text-fg">
          {receipt.displayStatus ?? receipt.status}
        </p>
        <ul className="mt-6 space-y-2 border-t border-line pt-4">
          {receipt.lines.map((l) => (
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
          <span>{formatLKR(receipt.totalLkr)}</span>
        </div>
        <p className="mt-3 text-sm text-muted">
          Tender: {receipt.tender}
          {receipt.slipReference ? ` · ${receipt.slipReference}` : ''}
        </p>
      </Card>
    </>
  );
};
