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
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator';
import { StaffOnly } from '../../common/decorators/staff-only.decorator';
import { CreateMunicipalityDto, MunicipalityQueryDto, UpdateMunicipalityDto } from './dto/municipality.dto';
import { CreateProvinceDto, UpdateProvinceDto } from './dto/province.dto';
import { LocationsService } from './locations.service';

@ApiTags('Locations')
@Controller('provinces')
export class ProvincesController {
  constructor(private readonly locationsService: LocationsService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'List the Caraga provinces (alphabetical)' })
  findAll() {
    return this.locationsService.findAllProvinces();
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'Get one province with its municipalities' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.locationsService.findProvince(id);
  }

  @StaffOnly()
  @Post()
  @ApiOperation({ summary: 'Create a province (Staff / Admin)' })
  create(@Body() dto: CreateProvinceDto) {
    return this.locationsService.createProvince(dto);
  }

  @StaffOnly()
  @Patch(':id')
  @ApiOperation({ summary: 'Update a province (Staff / Admin)' })
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateProvinceDto) {
    return this.locationsService.updateProvince(id, dto);
  }

  @StaffOnly()
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a province; 409 if municipalities still reference it (Staff / Admin)' })
  remove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.locationsService.removeProvince(id);
  }
}

@ApiTags('Locations')
@Controller('municipalities')
export class MunicipalitiesController {
  constructor(private readonly locationsService: LocationsService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'List municipalities, optionally filtered by ?provinceId=' })
  findAll(@Query() query: MunicipalityQueryDto) {
    return this.locationsService.findAllMunicipalities(query);
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'Get one municipality with its parent province' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.locationsService.findMunicipality(id);
  }

  @StaffOnly()
  @Post()
  @ApiOperation({ summary: 'Create a municipality (Staff / Admin)' })
  create(@Body() dto: CreateMunicipalityDto) {
    return this.locationsService.createMunicipality(dto);
  }

  @StaffOnly()
  @Patch(':id')
  @ApiOperation({ summary: 'Update a municipality (Staff / Admin)' })
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateMunicipalityDto) {
    return this.locationsService.updateMunicipality(id, dto);
  }

  @StaffOnly()
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a municipality; 409 if destinations still reference it (Staff / Admin)' })
  remove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.locationsService.removeMunicipality(id);
  }
}
