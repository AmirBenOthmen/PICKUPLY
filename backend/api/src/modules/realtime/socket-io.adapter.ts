import type { INestApplicationContext } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import type { Server, ServerOptions } from 'socket.io';

/** Socket.IO adapter applying the same CORS allow-list as the REST API. */
export class PickuplyIoAdapter extends IoAdapter {
  constructor(
    app: INestApplicationContext,
    private readonly origins: string[],
  ) {
    super(app);
  }

  override createIOServer(port: number, options?: ServerOptions): Server {
    const merged = {
      ...options,
      cors: { origin: this.origins.length > 0 ? this.origins : false },
      serveClient: false,
    } as ServerOptions;
    return super.createIOServer(port, merged);
  }
}
