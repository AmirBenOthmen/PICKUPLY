import { Module } from '@nestjs/common';
import { OrdersModule } from '../orders/orders.module.js';
import { TrackingPageController } from './tracking-page.controller.js';

@Module({ imports: [OrdersModule], controllers: [TrackingPageController] })
export class TrackingPageModule {}
