import { Module } from '@nestjs/common';
import { MenuModule } from '../menu/menu.module.js';
import { OrdersController, TrackingController } from './orders.controller.js';
import { OrdersService } from './orders.service.js';
import { StaffOrdersController } from './staff-orders.controller.js';

@Module({
  imports: [MenuModule],
  controllers: [OrdersController, StaffOrdersController, TrackingController],
  providers: [OrdersService],
  exports: [OrdersService],
})
export class OrdersModule {}
