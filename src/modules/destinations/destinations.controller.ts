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
import { DestinationsService } from './destinations.service';
import { CreateDestinationDto, ReplaceCategoriesDto } from './dto/create-destination.dto';
import { DestinationQueryDto } from './dto/destination-query.dto';
import { CreateFeeDto, UpdateFeeDto } from './dto/fee.dto';
import { CreateHighlightTipDto } from './dto/highlight-tip.dto';
import { ReplaceOpeningHoursDto } from './dto/opening-hours.dto';
import { UpdateDestinationDto } from './dto/update-destination.dto';

@ApiTags('Destinations')
@Controller('destinations')
export class DestinationsController {
  constructor(private readonly destinationsService: DestinationsService) {}

  // ------------------------------------------------------------ browse / detail

  @Public()
  @Get()
  @ApiOperation({ summary: 'Browse active destinations: search, filter, sort, paginate' })
  findAll(@Query() query: DestinationQueryDto) {
    return this.destinationsService.findAll(query);
  }

  @Public()
  @Get(':slugOrId')
  @ApiOperation({ summary: 'Destination details by slug (or numeric id) with fees, hours, tips, and rating summary' })
  findOne(@Param('slugOrId') slugOrId: string) {
    return this.destinationsService.findOne(slugOrId);
  }

  // ------------------------------------------------------------ staff: core CRUD

  @StaffOnly()
  @Post()
  @ApiOperation({ summary: 'Create a destination with optional categories, fees, hours, and tips in one transaction' })
  create(@Body() dto: CreateDestinationDto) {
    return this.destinationsService.create(dto);
  }

  @StaffOnly()
  @Patch(':id')
  @ApiOperation({ summary: 'Update core fields or daily capacity (status: "active" restores a soft-deleted one)' })
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateDestinationDto) {
    return this.destinationsService.update(id, dto);
  }

  @StaffOnly()
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Soft delete: sets status = 'inactive'" })
  remove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.destinationsService.remove(id);
  }

  @StaffOnly()
  @Put(':id/categories')
  @ApiOperation({ summary: "Replace the destination's category set" })
  replaceCategories(@Param('id', ParseIntPipe) id: number, @Body() dto: ReplaceCategoriesDto) {
    return this.destinationsService.replaceCategories(id, dto);
  }

  // ------------------------------------------------------------ fees

  @Public()
  @Get(':id/fees')
  @ApiOperation({ summary: 'List entrance and rental fees' })
  listFees(@Param('id', ParseIntPipe) id: number) {
    return this.destinationsService.listFees(id);
  }

  @StaffOnly()
  @Post(':id/fees')
  @ApiOperation({ summary: 'Add a fee row' })
  createFee(@Param('id', ParseIntPipe) id: number, @Body() dto: CreateFeeDto) {
    return this.destinationsService.createFee(id, dto);
  }

  @StaffOnly()
  @Patch(':id/fees/:feeId')
  @ApiOperation({ summary: 'Update a fee row' })
  updateFee(
    @Param('id', ParseIntPipe) id: number,
    @Param('feeId', ParseIntPipe) feeId: number,
    @Body() dto: UpdateFeeDto,
  ) {
    return this.destinationsService.updateFee(id, feeId, dto);
  }

  @StaffOnly()
  @Delete(':id/fees/:feeId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a fee row' })
  removeFee(@Param('id', ParseIntPipe) id: number, @Param('feeId', ParseIntPipe) feeId: number): Promise<void> {
    return this.destinationsService.removeFee(id, feeId);
  }

  // ------------------------------------------------------------ opening hours

  @Public()
  @Get(':id/hours')
  @ApiOperation({ summary: 'List operating hours rows' })
  listHours(@Param('id', ParseIntPipe) id: number) {
    return this.destinationsService.listHours(id);
  }

  @StaffOnly()
  @Put(':id/hours')
  @ApiOperation({ summary: 'Replace all operating hours rows' })
  replaceHours(@Param('id', ParseIntPipe) id: number, @Body() dto: ReplaceOpeningHoursDto) {
    return this.destinationsService.replaceHours(id, dto);
  }

  // ------------------------------------------------------------ highlights & tips

  @Public()
  @Get(':id/highlights')
  @ApiOperation({ summary: 'List highlights and tips' })
  listHighlights(@Param('id', ParseIntPipe) id: number) {
    return this.destinationsService.listHighlights(id);
  }

  @StaffOnly()
  @Post(':id/highlights')
  @ApiOperation({ summary: 'Add a highlight or tip row' })
  createHighlight(@Param('id', ParseIntPipe) id: number, @Body() dto: CreateHighlightTipDto) {
    return this.destinationsService.createHighlight(id, dto);
  }

  @StaffOnly()
  @Delete(':id/highlights/:tipId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a highlight or tip row' })
  removeHighlight(
    @Param('id', ParseIntPipe) id: number,
    @Param('tipId', ParseIntPipe) tipId: number,
  ): Promise<void> {
    return this.destinationsService.removeHighlight(id, tipId);
  }
}
