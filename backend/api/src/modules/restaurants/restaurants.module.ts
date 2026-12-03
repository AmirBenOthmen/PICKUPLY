import { Module } from '@nestjs/common';
import { PlanLimitsService } from './plan-limits.service.js';
import { RestaurantsController } from './restaurants.controller.js';
import { RestaurantsService } from './restaurants.service.js';

@Module({
  controllers: [RestaurantsController],
  providers: [RestaurantsService, PlanLimitsService],
  exports: [PlanLimitsService],
})
export class RestaurantsModule {}
