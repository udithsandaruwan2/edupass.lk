import { Injectable, Logger } from '@nestjs/common';

export type SmsSendResult = {
  ok: boolean;
  provider: string;
  skipped?: boolean;
  detail?: string;
};

/**
 * SMS e-receipt adapter (FEAT-042).
 * SMS_PROVIDER=noop|log|http (default noop).
 * http posts JSON { to, body } to SMS_WEBHOOK_URL.
 */
@Injectable()
export class SmsService {
  private readonly logger = new Logger(SmsService.name);

  async send(to: string, body: string): Promise<SmsSendResult> {
    const phone = to.trim();
    if (!phone) {
      return { ok: true, provider: 'noop', skipped: true, detail: 'empty to' };
    }
    const provider = (process.env.SMS_PROVIDER ?? 'noop').toLowerCase();
    if (provider === 'noop') {
      this.logger.debug(`SMS noop → ${phone}: ${body.slice(0, 80)}`);
      return { ok: true, provider: 'noop', skipped: true };
    }
    if (provider === 'log') {
      this.logger.log(`[sms:log] to=${phone} body=${body}`);
      return { ok: true, provider: 'log' };
    }
    if (provider === 'http') {
      const url = process.env.SMS_WEBHOOK_URL?.trim();
      if (!url) {
        this.logger.warn('SMS_PROVIDER=http but SMS_WEBHOOK_URL unset');
        return {
          ok: false,
          provider: 'http',
          detail: 'SMS_WEBHOOK_URL missing',
        };
      }
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            ...(process.env.SMS_WEBHOOK_TOKEN
              ? { authorization: `Bearer ${process.env.SMS_WEBHOOK_TOKEN}` }
              : {}),
          },
          body: JSON.stringify({ to: phone, body }),
        });
        if (!res.ok) {
          const text = await res.text().catch(() => '');
          this.logger.warn(`SMS http ${res.status}: ${text.slice(0, 200)}`);
          return {
            ok: false,
            provider: 'http',
            detail: `HTTP ${res.status}`,
          };
        }
        return { ok: true, provider: 'http' };
      } catch (err) {
        this.logger.warn(
          `SMS http failed: ${err instanceof Error ? err.message : String(err)}`,
        );
        return { ok: false, provider: 'http', detail: 'fetch failed' };
      }
    }
    this.logger.warn(`Unknown SMS_PROVIDER=${provider}`);
    return { ok: false, provider, detail: 'unknown provider' };
  }

  /** Short e-receipt; never throws. */
  counterReceiptSms(opts: {
    to?: string | null;
    orgName: string;
    receiptNumber: string;
    totalLkr: number;
    tender: string;
  }): void {
    const to = opts.to?.trim();
    if (!to) return;
    const body = `${opts.orgName}: receipt ${opts.receiptNumber}. LKR ${opts.totalLkr} (${opts.tender}). EduPass`;
    void this.send(to, body);
  }
}
