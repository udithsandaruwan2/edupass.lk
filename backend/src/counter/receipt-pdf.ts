/**
 * Minimal single-page PDF (no deps) for counter receipts (FR-C33).
 * Latin-1 / WinAnsi-safe text only.
 */

function escapePdf(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .replace(/[^\x20-\x7E]/g, '?');
}

export type ReceiptPdfInput = {
  orgName: string;
  receiptNumber: string;
  studentName: string;
  studentEmail?: string | null;
  cashierName?: string | null;
  tender: string;
  status: string;
  createdAt: string;
  lines: { description: string; qty: number; amountLkr: number }[];
  totalLkr: number;
};

export function buildReceiptPdf(input: ReceiptPdfInput): Buffer {
  const rows: string[] = [
    input.orgName,
    `Receipt ${input.receiptNumber}`,
    input.createdAt,
    '',
    input.studentName,
    ...(input.studentEmail ? [input.studentEmail] : []),
    '',
    ...input.lines.map(
      (l) =>
        `${l.description}${l.qty > 1 ? ` x${l.qty}` : ''}: LKR ${l.amountLkr}`,
    ),
    '',
    `Total: LKR ${input.totalLkr}`,
    `Tender: ${input.tender}  Status: ${input.status}`,
    ...(input.cashierName ? [`Cashier: ${input.cashierName}`] : []),
    '',
    'EduPass',
  ];

  let y = 780;
  const contentParts: string[] = ['BT', '/F1 11 Tf', '14 TL', `50 ${y} Td`];
  for (let i = 0; i < rows.length; i++) {
    const line = escapePdf(rows[i] ?? '');
    if (i === 0) {
      contentParts.push('/F1 16 Tf', `(${line}) Tj`, '/F1 11 Tf', 'T*');
    } else {
      contentParts.push(`(${line}) Tj`, 'T*');
    }
  }
  contentParts.push('ET');
  const stream = contentParts.join('\n');
  const streamBytes = Buffer.byteLength(stream, 'utf8');

  const objects: string[] = [];
  objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  objects.push(
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
  );
  objects.push(
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
  );
  objects.push(
    `4 0 obj\n<< /Length ${streamBytes} >>\nstream\n${stream}\nendstream\nendobj\n`,
  );
  objects.push(
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  );

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }
  const xrefStart = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\n`;
  pdf += `startxref\n${xrefStart}\n%%EOF`;
  return Buffer.from(pdf, 'utf8');
}
