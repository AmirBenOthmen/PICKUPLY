import {
  Controller,
  Get,
  Header,
  Headers,
  HttpException,
  Inject,
  Param,
  Res,
} from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { TrackingView } from '@pickuply/shared-types';
import type { Response } from 'express';
import { Public } from '../../common/auth/decorators.js';
import { ENV } from '../../config/config.module.js';
import type { Env } from '../../config/env.js';
import { OrdersService } from '../orders/orders.service.js';
import { pickLang, renderInvalidPage, renderTrackingPage, TRACK_SCRIPT } from './render.js';

const CUSTOMER_APP_ID = 'tn.pickuply.customer';

/** Public, mobile-friendly tracking page opened when a QR code is scanned without the app. */
@ApiExcludeController()
@Public()
@Controller()
export class TrackingPageController {
  constructor(
    private readonly orders: OrdersService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  @Get('t/:token')
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  async page(
    @Param('token') token: string,
    @Headers('accept-language') acceptLanguage: string | undefined,
    @Res() res: Response,
  ) {
    const lang = pickLang(acceptLanguage);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.type('html');
    try {
      // Same JSON shape the API returns to clients (dates as ISO strings).
      const data = JSON.parse(
        JSON.stringify(await this.orders.track(token.slice(0, 300))),
      ) as TrackingView;
      res.send(renderTrackingPage(data, token, lang, 'pickuply'));
    } catch (e) {
      if (!(e instanceof HttpException) || e.getStatus() !== 404) throw e;
      res.status(404).send(renderInvalidPage(lang));
    }
  }

  @Get('t-assets/track.js')
  @Header('Content-Type', 'application/javascript; charset=utf-8')
  @Header('Cache-Control', 'public, max-age=3600')
  script() {
    return TRACK_SCRIPT;
  }

  /** iOS Universal Links — served only when APPLE_TEAM_ID is configured. */
  @Get('.well-known/apple-app-site-association')
  aasa(@Res() res: Response) {
    if (!this.env.APPLE_TEAM_ID) return res.status(404).end();
    return res.json({
      applinks: {
        details: [
          {
            appIDs: [`${this.env.APPLE_TEAM_ID}.${CUSTOMER_APP_ID}`],
            components: [{ '/': '/t/*' }],
          },
        ],
      },
    });
  }

  /** Android App Links — served only when ANDROID_CERT_SHA256 is configured. */
  @Get('.well-known/assetlinks.json')
  assetLinks(@Res() res: Response) {
    if (!this.env.ANDROID_CERT_SHA256) return res.status(404).end();
    return res.json([
      {
        relation: ['delegate_permission/common.handle_all_urls'],
        target: {
          namespace: 'android_app',
          package_name: CUSTOMER_APP_ID,
          sha256_cert_fingerprints: this.env.ANDROID_CERT_SHA256.split(','),
        },
      },
    ]);
  }
}
