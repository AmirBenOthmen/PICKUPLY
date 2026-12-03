import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AuditModule } from './common/audit/audit.module.js';
import { AuthCoreModule } from './common/auth/auth-core.module.js';
import { AllExceptionsFilter } from './common/http/exception.filter.js';
import { ConfigModule, ENV } from './config/config.module.js';
import type { Env } from './config/env.js';
import { AdminModule } from './modules/admin/admin.module.js';
import { AnalyticsModule } from './modules/analytics/analytics.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { CatalogModule } from './modules/catalog/catalog.module.js';
import { EmployeesModule } from './modules/employees/employees.module.js';
import { EngagementModule } from './modules/engagement/engagement.module.js';
import { HealthModule } from './modules/health/health.module.js';
import { MailModule } from './modules/mail/mail.module.js';
import { MeModule } from './modules/me/me.module.js';
import { MenuModule } from './modules/menu/menu.module.js';
import { NotificationsModule } from './modules/notifications/notifications.module.js';
import { OrdersModule } from './modules/orders/orders.module.js';
import { PromotionsModule } from './modules/promotions/promotions.module.js';
import { RealtimeModule } from './modules/realtime/realtime.module.js';
import { TrackingPageModule } from './modules/tracking-page/tracking-page.module.js';
import { SubscriptionsModule } from './modules/subscriptions/subscriptions.module.js';
import { UploadsModule } from './modules/uploads/uploads.module.js';
import { RestaurantsModule } from './modules/restaurants/restaurants.module.js';
import { PrismaModule } from './prisma/prisma.module.js';

@Module({
  imports: [
    ConfigModule,
    PrismaModule,
    AuditModule,
    MailModule,
    AuthCoreModule,
    // Default rate limit: 120 requests / minute / IP. Credential routes are stricter.
    // Disabled in automated tests, which log in many times from one address.
    ThrottlerModule.forRootAsync({
      inject: [ENV],
      useFactory: (env: Env) => ({
        throttlers: [{ ttl: 60_000, limit: 120 }],
        skipIf: () => env.NODE_ENV === 'test',
      }),
    }),
    HealthModule,
    AuthModule,
    MeModule,
    CatalogModule,
    RestaurantsModule,
    MenuModule,
    EmployeesModule,
    NotificationsModule,
    RealtimeModule,
    OrdersModule,
    AdminModule,
    EngagementModule,
    AnalyticsModule,
    PromotionsModule,
    SubscriptionsModule,
    UploadsModule,
    TrackingPageModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule {}
