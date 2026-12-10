import { Module } from '@nestjs/common';
import { MunicipalitiesController, ProvincesController } from './locations.controller';
import { LocationsService } from './locations.service';

@Module({
  controllers: [ProvincesController, MunicipalitiesController],
  providers: [LocationsService],
  exports: [LocationsService],
})
export class LocationsModule {}
