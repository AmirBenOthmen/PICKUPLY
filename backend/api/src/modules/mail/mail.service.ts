import { Inject, Injectable, Logger } from '@nestjs/common';
import { ENV } from '../../config/config.module.js';
import type { Env } from '../../config/env.js';

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
}

/**
 * Outgoing email. Real delivery requires SMTP configuration (SMTP_URL), which is an external
 * service the project owner must provide. Until then, messages are written to the log in
 * development and test, and dropped with a warning in production.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  constructor(@Inject(ENV) private readonly env: Env) {}

  get configured(): boolean {
    return Boolean(this.env.SMTP_URL);
  }

  /** Messages captured in test mode (for e2e assertions). */
  readonly outbox: MailMessage[] = [];

  async send(message: MailMessage): Promise<void> {
    if (this.env.NODE_ENV === 'test') {
      this.outbox.push(message);
      return;
    }
    if (!this.configured) {
      if (this.env.NODE_ENV === 'production') {
        this.logger.warn(`SMTP not configured: email "${message.subject}" was not sent`);
      } else {
        this.logger.log(
          `[dev email] to=${message.to} subject="${message.subject}"\n${message.text}`,
        );
      }
      return;
    }
    // SMTP transport is wired in the production phase (see docs/architecture/decisions.md).
    this.logger.warn(`SMTP transport not implemented yet: "${message.subject}" not sent`);
    await Promise.resolve();
  }
}
