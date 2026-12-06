import {
  Controller,
  Get,
  Header,
  Headers,
  HttpException,
  Inject,
  Param,
  Query,
  Res,
} from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { TrackingView } from '@pickuply/shared-types';
import { orderNumberSchema } from '@pickuply/validation';
import type { Response } from 'express';
import QRCode from 'qrcode';
import { Public } from '../../common/auth/decorators.js';
import { ENV } from '../../config/config.module.js';
import type { Env } from '../../config/env.js';
import { OrdersService } from '../orders/orders.service.js';
import {
  pickLang,
  PRINT_SCRIPT,
  renderInvalidPage,
  renderTablePage,
  renderTablePoster,
  renderTrackingPage,
  TRACK_SCRIPT,
} from './render.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isNotFound = (e: unknown) => e instanceof HttpException && e.getStatus() === 404;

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
    @Query('b') tableBranch: string | undefined,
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
      const tableUrl =
        typeof tableBranch === 'string' && UUID.test(tableBranch) ? `/b/${tableBranch}` : undefined;
      res.send(renderTrackingPage(data, token, lang, 'pickuply', tableUrl));
    } catch (e) {
      if (!isNotFound(e)) throw e;
      res.status(404).send(renderInvalidPage(lang));
    }
  }

  /**
   * Table QR code: the customer types the number printed on the ticket and is redirected to the
   * tracking page of today's order with that number at this branch (D-068).
   */
  @Get('b/:bid')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  async table(
    @Param('bid') bid: string,
    @Query('n') n: unknown,
    @Headers('accept-language') acceptLanguage: string | undefined,
    @Res() res: Response,
  ) {
    const lang = pickLang(acceptLanguage);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.type('html');
    if (!UUID.test(bid)) return res.status(404).send(renderInvalidPage(lang));
    let branch;
    try {
      branch = await this.orders.branchPublic(bid);
    } catch (e) {
      if (!isNotFound(e)) throw e;
      return res.status(404).send(renderInvalidPage(lang));
    }
    if (n === undefined) return res.send(renderTablePage(branch, lang));
    // ?n=1&n=2 arrives as an array: treat anything but a single string as invalid.
    const typed = typeof n === 'string' ? n.slice(0, 10) : '';
    const parsed = orderNumberSchema.safeParse(typed);
    if (!parsed.success) {
      return res
        .status(400)
        .send(renderTablePage(branch, lang, { number: typed, error: 'badNumber' }));
    }
    try {
      const { token } = await this.orders.trackingByNumber(bid, parsed.data);
      res.redirect(303, `/t/${encodeURIComponent(token)}?b=${bid}`);
      return;
    } catch (e) {
      if (!isNotFound(e)) throw e;
      return res
        .status(404)
        .send(renderTablePage(branch, lang, { number: parsed.data, error: 'notFound' }));
    }
  }

  /** Printable poster with the table QR code (linked from the dashboard). */
  @Get('b/:bid/poster')
  async poster(
    @Param('bid') bid: string,
    @Headers('accept-language') acceptLanguage: string | undefined,
    @Res() res: Response,
  ) {
    const lang = pickLang(acceptLanguage);
    res.type('html');
    if (!UUID.test(bid)) return res.status(404).send(renderInvalidPage(lang));
    try {
      const branch = await this.orders.branchPublic(bid);
      const url = `${this.env.PUBLIC_API_URL.replace(/\/$/, '')}/b/${branch.id}`;
      const svg = await QRCode.toString(url, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' });
      return res.send(renderTablePoster(branch, lang, svg, url));
    } catch (e) {
      if (!isNotFound(e)) throw e;
      return res.status(404).send(renderInvalidPage(lang));
    }
  }

  @Get('t-assets/print.js')
  @Header('Content-Type', 'application/javascript; charset=utf-8')
  @Header('Cache-Control', 'public, max-age=3600')
  printScript() {
    return PRINT_SCRIPT;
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
