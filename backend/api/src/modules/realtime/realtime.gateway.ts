import { Inject, Logger } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  type OnGatewayConnection,
  type OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
} from '@nestjs/websockets';
import { type ApiErrorCode, REALTIME_NAMESPACE, RealtimeEvent } from '@pickuply/shared-types';
import type { Namespace, Socket } from 'socket.io';
import { z } from 'zod';
import { AccessService } from '../../common/auth/access.service.js';
import type { AuthUser } from '../../common/auth/auth-user.js';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard.js';
import { Permission } from '../../common/auth/permissions.js';
import { ENV } from '../../config/config.module.js';
import type { Env } from '../../config/env.js';
import { verifyTrackingToken } from '../../domain/tracking-token.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { RealtimeService, rooms } from './realtime.service.js';

type Ack = { ok: true; [key: string]: unknown } | { ok: false; code: ApiErrorCode };
interface ClientData {
  /** Resolves once handshake authentication finished (null = anonymous). */
  auth?: Promise<AuthUser | null>;
}

const joinBranch = z.object({ branchId: z.uuid() });
const trackOrder = z.object({ token: z.string().min(20).max(300) });

/**
 * Socket.IO gateway (namespace /realtime).
 * - Authenticated clients (handshake `auth.token` = access token) join their `user:` room.
 * - Staff join `branch:` rooms after a server-side permission check.
 * - Anyone holding a valid tracking token can follow that single order (public tracking page).
 * Clients must resync over REST after reconnecting; events may be missed while offline.
 */
@WebSocketGateway({ namespace: REALTIME_NAMESPACE, maxHttpBufferSize: 10_000 })
export class RealtimeGateway implements OnGatewayInit<Namespace>, OnGatewayConnection<Socket> {
  private readonly logger = new Logger(RealtimeGateway.name);

  constructor(
    private readonly realtime: RealtimeService,
    private readonly auth: JwtAuthGuard,
    private readonly access: AccessService,
    private readonly prisma: PrismaService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  afterInit(server: Namespace): void {
    this.realtime.attach(server);
  }

  /**
   * Authentication is async, but clients may send messages right after `connect`.
   * The promise is stored on the socket and every handler awaits it, so no message is
   * evaluated before the identity is known.
   */
  async handleConnection(client: Socket): Promise<void> {
    const data = client.data as ClientData;
    data.auth = this.identify(client);
    await data.auth;
  }

  private async identify(client: Socket): Promise<AuthUser | null> {
    const token: unknown = (client.handshake.auth as Record<string, unknown> | undefined)?.token;
    if (typeof token !== 'string' || token.length === 0) return null;
    const user = await this.auth.authenticate(token);
    if (!user) {
      client.emit('error', { code: 'UNAUTHENTICATED' });
      client.disconnect(true);
      return null;
    }
    await client.join(rooms.user(user.id));
    return user;
  }

  @SubscribeMessage(RealtimeEvent.JOIN_BRANCH)
  async onJoinBranch(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: unknown,
  ): Promise<Ack> {
    const user = await (client.data as ClientData).auth;
    const parsed = joinBranch.safeParse(body);
    if (!user) return { ok: false, code: 'UNAUTHENTICATED' };
    if (!parsed.success) return { ok: false, code: 'VALIDATION_FAILED' };
    try {
      await this.access.forBranch(user, parsed.data.branchId, Permission.ORDER_VIEW);
    } catch {
      return { ok: false, code: 'FORBIDDEN' };
    }
    await client.join(rooms.branch(parsed.data.branchId));
    return { ok: true };
  }

  @SubscribeMessage(RealtimeEvent.TRACK_ORDER)
  async onTrack(@ConnectedSocket() client: Socket, @MessageBody() body: unknown): Promise<Ack> {
    const parsed = trackOrder.safeParse(body);
    if (!parsed.success) return { ok: false, code: 'VALIDATION_FAILED' };
    const trackingId = verifyTrackingToken(parsed.data.token, this.env.TRACKING_TOKEN_SECRET);
    if (!trackingId) return { ok: false, code: 'INVALID_TRACKING_TOKEN' };
    const order = await this.prisma.order.findUnique({ where: { trackingId } });
    if (!order || order.trackingRevokedAt) return { ok: false, code: 'INVALID_TRACKING_TOKEN' };
    await client.join(rooms.order(order.id));
    this.logger.debug(`socket ${client.id} tracking order ${order.id}`);
    return { ok: true, order: RealtimeService.payload(order) };
  }
}
