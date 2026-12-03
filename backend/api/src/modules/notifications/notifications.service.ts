import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
import { ENV } from '../../config/config.module.js';
import type { Env } from '../../config/env.js';
import { PrismaService } from '../../prisma/prisma.service.js';

export interface NotificationInput {
  userId: string;
  type: string;
  title: string;
  body: string;
  data?: Prisma.InputJsonObject;
}

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

/**
 * Stores in-app notifications (notification center) and, when PUSH_ENABLED=true, sends them as
 * Expo push notifications to the user's registered devices. Push failures never break business
 * operations; the database remains the source of truth.
 */
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async notify(input: NotificationInput): Promise<void> {
    await this.prisma.notification.create({
      data: {
        userId: input.userId,
        type: input.type,
        title: input.title,
        body: input.body,
        ...(input.data && { data: input.data }),
      },
    });
    if (this.env.PUSH_ENABLED) void this.push(input);
  }

  private async push(input: NotificationInput): Promise<void> {
    try {
      const devices = await this.prisma.pushDevice.findMany({
        where: { userId: input.userId },
        select: { token: true },
      });
      if (devices.length === 0) return;
      const res = await fetch(EXPO_PUSH_URL, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json',
          ...(this.env.EXPO_ACCESS_TOKEN && {
            authorization: `Bearer ${this.env.EXPO_ACCESS_TOKEN}`,
          }),
        },
        body: JSON.stringify(
          devices.map((d) => ({
            to: d.token,
            title: input.title,
            body: input.body,
            data: input.data ?? {},
            sound: 'default',
            priority: 'high',
          })),
        ),
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) this.logger.warn(`Expo push failed with HTTP ${res.status}`);
    } catch (error) {
      this.logger.warn(
        `Expo push error: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}
