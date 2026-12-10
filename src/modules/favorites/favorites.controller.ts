import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseIntPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { CreateFavoriteDto } from './dto/create-favorite.dto';
import { FavoritesService } from './favorites.service';

@ApiTags('Favorites')
@ApiBearerAuth()
@Controller('favorites')
export class FavoritesController {
  constructor(private readonly favoritesService: FavoritesService) {}

  @Get()
  @ApiOperation({ summary: 'List my saved destinations (newest first)' })
  findAll(@CurrentUser('userId') userId: number) {
    return this.favoritesService.findAll(userId);
  }

  @Post()
  @ApiOperation({ summary: 'Save a destination to my favorites' })
  create(@CurrentUser('userId') userId: number, @Body() dto: CreateFavoriteDto) {
    return this.favoritesService.create(userId, dto);
  }

  @Delete(':destinationId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove a destination from my favorites' })
  remove(
    @CurrentUser('userId') userId: number,
    @Param('destinationId', ParseIntPipe) destinationId: number,
  ): Promise<void> {
    return this.favoritesService.remove(userId, destinationId);
  }
}
