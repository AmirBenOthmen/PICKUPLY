import type { INestApplicationContext } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import type { Server, ServerOptions } from 'socket.io';
import { corsOrigin } from '../../config/cors.js';
import type { Env } from '../../config/env.js';

/** Socket.IO adapter applying the same CORS allow-list as the REST API. */
export class PickuplyIoAdapter extends IoAdapter {
  constructor(
    app: INestApplicationContext,
    private readonly env: Pick<Env, 'NODE_ENV' | 'CORS_ORIGINS'>,
  ) {
    super(app);
  }

  override createIOServer(port: number, options?: ServerOptions): Server {
    const merged = {
      ...options,
      cors: { origin: corsOrigin(this.env) },
      serveClient: false,
    } as ServerOptions;
    return super.createIOServer(port, merged);
  }
}
