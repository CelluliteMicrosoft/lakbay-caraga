import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator';
import { StaffOnly } from '../../common/decorators/staff-only.decorator';
import { CreateTourPackageDto, ReplacePackageDestinationsDto } from './dto/create-tour-package.dto';
import { CreateTourScheduleDto } from './dto/create-tour-schedule.dto';
import { AvailabilityQueryDto, TourPackageQueryDto } from './dto/tour-package-query.dto';
import { UpdateTourPackageDto } from './dto/update-tour-package.dto';
import { TourPackagesService } from './tour-packages.service';

@ApiTags('Tour Packages')
@Controller('tour-packages')
export class TourPackagesController {
  constructor(private readonly tourPackagesService: TourPackagesService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Browse active tour packages: search, tourType, maxBudget, provinceId, pagination' })
  findAll(@Query() query: TourPackageQueryDto) {
    return this.tourPackagesService.findAll(query);
  }

  @Public()
  @Get(':slugOrId')
  @ApiOperation({ summary: 'Tour package detail by slug (or numeric id): itinerary, pricing tiers, inclusions, rating' })
  findOne(@Param('slugOrId') slugOrId: string) {
    return this.tourPackagesService.findOne(slugOrId);
  }

  @Public()
  @Get(':id/availability')
  @ApiOperation({ summary: 'Remaining guest slots for a package on ?visitDate=YYYY-MM-DD' })
  availability(@Param('id', ParseIntPipe) id: number, @Query() query: AvailabilityQueryDto) {
    return this.tourPackagesService.getAvailability(id, query);
  }

  @Public()
  @Get(':id/schedules')
  @ApiOperation({ summary: 'Upcoming scheduled departures (what Joiners join) with remaining slots' })
  listSchedules(@Param('id', ParseIntPipe) id: number) {
    return this.tourPackagesService.listSchedules(id);
  }

  @StaffOnly()
  @Post(':id/schedules')
  @ApiOperation({ summary: 'Create a scheduled departure for a package' })
  createSchedule(@Param('id', ParseIntPipe) id: number, @Body() dto: CreateTourScheduleDto) {
    return this.tourPackagesService.createSchedule(id, dto);
  }

  @StaffOnly()
  @Post()
  @ApiOperation({ summary: 'Create a tour package with its ordered stops (and inclusions) in one transaction' })
  create(@Body() dto: CreateTourPackageDto) {
    return this.tourPackagesService.create(dto);
  }

  @StaffOnly()
  @Patch(':id')
  @ApiOperation({ summary: 'Update metadata, pricing, group-size capacity, or inclusions (status: "active" restores)' })
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateTourPackageDto) {
    return this.tourPackagesService.update(id, dto);
  }

  @StaffOnly()
  @Put(':id/destinations')
  @ApiOperation({ summary: 'Atomically replace the ordered itinerary stops' })
  replaceDestinations(@Param('id', ParseIntPipe) id: number, @Body() dto: ReplacePackageDestinationsDto) {
    return this.tourPackagesService.replaceDestinations(id, dto);
  }

  @StaffOnly()
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Soft delete: sets status = 'inactive'" })
  remove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.tourPackagesService.remove(id);
  }
}
