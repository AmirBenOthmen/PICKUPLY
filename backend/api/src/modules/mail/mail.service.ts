import { Inject, Injectable, Logger } from '@nestjs/common';
import nodemailer, { type Transporter } from 'nodemailer';
import { ENV } from '../../config/config.module.js';
import type { Env } from '../../config/env.js';

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
}

/**
 * Outgoing email (password reset codes, staff invitations).
 * - SMTP_URL set: delivered through SMTP (any provider: smtps://user:pass@host:465).
 * - test: captured in `outbox`.
 * - development without SMTP: written to the log so codes can be used locally.
 * - production without SMTP: not sent, warning logged (configure SMTP_URL).
 * Failures never break the business operation and never log recipient addresses.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private transporter: Transporter | null = null;
  readonly outbox: MailMessage[] = [];

  constructor(@Inject(ENV) private readonly env: Env) {}

  get configured(): boolean {
    return Boolean(this.env.SMTP_URL);
  }

  async send(message: MailMessage): Promise<void> {
    if (this.env.NODE_ENV === 'test') {
      this.outbox.push(message);
      return;
    }
    if (!this.env.SMTP_URL) {
      if (this.env.NODE_ENV === 'production')
        this.logger.warn(`SMTP not configured: "${message.subject}" was not sent`);
      else
        this.logger.log(
          `[dev email] to=${message.to} subject="${message.subject}"\n${message.text}`,
        );
      return;
    }
    this.transporter ??= nodemailer.createTransport(this.env.SMTP_URL);
    try {
      await this.transporter.sendMail({
        from: this.env.MAIL_FROM,
        to: message.to,
        subject: message.subject,
        text: message.text,
      });
    } catch (error) {
      this.logger.error(
        `Email "${message.subject}" failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}
