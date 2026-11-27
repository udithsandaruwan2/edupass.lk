import { buildReceiptPdf } from './receipt-pdf';

describe('buildReceiptPdf', () => {
  it('returns a PDF header and EOF', () => {
    const buf = buildReceiptPdf({
      orgName: 'Test Institute',
      receiptNumber: 'C-20261127-0001',
      studentName: 'Ada Student',
      studentEmail: 'ada@test.lk',
      cashierName: 'Cashier One',
      tender: 'CASH',
      status: 'COMPLETED',
      createdAt: '2026-11-27T12:00:00.000Z',
      lines: [{ description: 'Grade 12 Physics', qty: 1, amountLkr: 5000 }],
      totalLkr: 5000,
    });
    const text = buf.toString('latin1');
    expect(text.startsWith('%PDF-1.4')).toBe(true);
    expect(text.includes('%%EOF')).toBe(true);
    expect(text.includes('C-20261127-0001')).toBe(true);
    expect(buf.byteLength).toBeGreaterThan(200);
  });
});
