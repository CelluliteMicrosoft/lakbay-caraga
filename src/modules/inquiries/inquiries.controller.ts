import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Request } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { StaffOnly } from '../../common/decorators/staff-only.decorator';
import { OptionalJwtAuthGuard } from '../../common/guards/optional-jwt-auth.guard';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { CreateInquiryDto } from './dto/create-inquiry.dto';
import { InquiryQueryDto } from './dto/inquiry-query.dto';
import { ReplyInquiryDto } from './dto/reply-inquiry.dto';
import { InquiriesService } from './inquiries.service';

@ApiTags('Inquiries')
@Controller('inquiries')
export class InquiriesController {
  constructor(private readonly inquiriesService: InquiriesService) {}

  @Public()
  @UseGuards(OptionalJwtAuthGuard)
  @Throttle({ default: { limit: 5, ttl: 60_000 } }) // spam protection: 5 submissions per minute per IP
  @ApiBearerAuth() // optional: send a token to link the inquiry to your account
  @Post()
  @ApiOperation({ summary: 'Submit an inquiry (guest, or logged in to link it to your account)' })
  create(@CurrentUser() user: AuthenticatedUser | undefined, @Body() dto: CreateInquiryDto) {
    return this.inquiriesService.create(user, dto);
  }

  // NOTE: 'me' must stay above ':id'.
  @ApiBearerAuth()
  @Get('me')
  @ApiOperation({ summary: 'My inquiries, newest first' })
  findMine(@CurrentUser('userId') userId: number) {
    return this.inquiriesService.findMine(userId);
  }

  @StaffOnly()
  @Get()
  @ApiOperation({ summary: 'All inquiries: filter by status, destinationId, q (Staff / Admin)' })
  findAll(@Query() query: InquiryQueryDto) {
    return this.inquiriesService.findAll(query);
  }

  @StaffOnly()
  @Get(':id')
  @ApiOperation({ summary: 'One inquiry in full (Staff / Admin)' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.inquiriesService.findOne(id);
  }

  @StaffOnly()
  @Patch(':id/reply')
  @ApiOperation({ summary: 'Record a staff reply and mark the inquiry Answered (or Closed)' })
  reply(
    @CurrentUser() staff: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReplyInquiryDto,
    @Req() req: Request,
  ) {
    return this.inquiriesService.reply(staff, id, dto, req.ip);
  }
}
