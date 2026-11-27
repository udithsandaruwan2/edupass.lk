import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import {
  CurrentUser,
  type AuthUser,
} from '../common/decorators/current-user.decorator';
import { CalendarService } from './calendar.service';
import {
  CreateCalendarEventDto,
  UpdateCalendarEventDto,
} from './dto/calendar.dto';

@Controller('calendar')
export class CalendarController {
  constructor(private readonly calendar: CalendarService) {}

  @Get('events')
  @UseGuards(JwtAuthGuard)
  listEvents(
    @CurrentUser() user: AuthUser,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    const now = new Date();
    const fromDate = from
      ? new Date(from)
      : new Date(now.getFullYear(), now.getMonth(), 1);
    const toDate = to
      ? new Date(to)
      : new Date(now.getFullYear(), now.getMonth() + 2, 0, 23, 59, 59);
    return this.calendar.listEvents(user.userId, fromDate, toDate);
  }

  @Post('events')
  @UseGuards(JwtAuthGuard)
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateCalendarEventDto) {
    return this.calendar.createEvent(user.userId, dto);
  }

  @Patch('events/:id')
  @UseGuards(JwtAuthGuard)
  update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateCalendarEventDto,
  ) {
    return this.calendar.updateEvent(user.userId, id, dto);
  }

  @Delete('events/:id')
  @UseGuards(JwtAuthGuard)
  remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.calendar.deleteEvent(user.userId, id);
  }

  @Get('feed-token')
  @UseGuards(JwtAuthGuard)
  feedToken(@CurrentUser() user: AuthUser) {
    return this.calendar.getOrCreateFeedToken(user.userId);
  }

  @Post('feed-token/rotate')
  @UseGuards(JwtAuthGuard)
  rotate(@CurrentUser() user: AuthUser) {
    return this.calendar.rotateFeedToken(user.userId);
  }

  /** Public ICS subscribe endpoint — authenticated by secret token. */
  @Get('ics/:token')
  async ics(@Param('token') token: string, @Res() res: FastifyReply) {
    const body = await this.calendar.buildIcsForToken(token);
    res
      .header('Content-Type', 'text/calendar; charset=utf-8')
      .header('Content-Disposition', 'attachment; filename="edupass.ics"')
      .send(body);
  }
}
