import { Injectable, Logger } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';

export interface AuditEntry {
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  restaurantId?: string | null;
  metadata?: Prisma.InputJsonValue;
  ip?: string | null;
}

/**
 * Append-only audit trail for sensitive operations (auth events, role changes, status
 * changes, admin actions). Failures are logged but never break the business operation.
 */
@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  async record(entry: AuditEntry, tx: Prisma.TransactionClient = this.prisma): Promise<void> {
    try {
      await tx.auditLog.create({
        data: {
          actorId: entry.actorId ?? null,
          action: entry.action,
          entityType: entry.entityType,
          entityId: entry.entityId ?? null,
          restaurantId: entry.restaurantId ?? null,
          ...(entry.metadata === undefined ? {} : { metadata: entry.metadata }),
          ip: entry.ip ?? null,
        },
      });
    } catch (error) {
      this.logger.error(`Failed to write audit log ${entry.action}`, error);
    }
  }
}
