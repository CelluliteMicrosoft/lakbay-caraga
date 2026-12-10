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
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { ROLE_NAMES } from '../../common/constants/app.constants';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { OptionalJwtAuthGuard } from '../../common/guards/optional-jwt-auth.guard';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { CreateReviewDto } from './dto/create-review.dto';
import { ReviewQueryDto } from './dto/review-query.dto';
import { UpdateReviewDto } from './dto/update-review.dto';
import { ReviewsService } from './reviews.service';

@ApiTags('Reviews')
@Controller('reviews')
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Public()
  @UseGuards(OptionalJwtAuthGuard)
  @ApiBearerAuth() // optional: with a token, your own reviews are flagged isMine
  @Get()
  @ApiOperation({ summary: 'List reviews (newest first), filtered by ?destinationId= or ?tourPackageId=' })
  findAll(@Query() query: ReviewQueryDto, @CurrentUser() user: AuthenticatedUser | undefined) {
    return this.reviewsService.findAll(query, user?.userId);
  }

  @ApiBearerAuth()
  @Roles(ROLE_NAMES.USER)
  @Post()
  @ApiOperation({ summary: 'Review a destination, or a tour package you completed (Registered User)' })
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateReviewDto) {
    return this.reviewsService.create(user, dto);
  }

  @ApiBearerAuth()
  @Roles(ROLE_NAMES.USER)
  @Patch(':id')
  @ApiOperation({ summary: 'Edit my review (Registered User, owner only)' })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateReviewDto,
  ) {
    return this.reviewsService.update(user, id, dto);
  }

  @ApiBearerAuth()
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete my review, or any review as Staff / Admin moderation (audited)' })
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseIntPipe) id: number,
    @Req() req: Request,
  ): Promise<void> {
    return this.reviewsService.remove(user, id, req.ip);
  }
}
