import {
  Controller,
  Get,
  Header,
  NotFoundException,
  Param,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import {
  CurrentUser,
  type AuthUser,
} from '../common/decorators/current-user.decorator';
import { CounterService } from './counter.service';

/** Student-facing counter receipts (FEAT-039). */
@Controller('student/receipts')
@UseGuards(JwtAuthGuard)
export class StudentReceiptsController {
  constructor(private readonly counter: CounterService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.counter.listReceiptsForStudent(user.userId);
  }

  @Get(':id/pdf')
  @Header('Content-Type', 'application/pdf')
  async pdf(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    const row = await this.counter.receiptPdfForStudent(user.userId, id);
    if (!row) throw new NotFoundException('Receipt not found');
    return new StreamableFile(row.buffer, {
      type: 'application/pdf',
      disposition: `attachment; filename="${row.filename}"`,
    });
  }

  @Get(':id')
  async get(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    const row = await this.counter.getReceiptForStudent(user.userId, id);
    if (!row) throw new NotFoundException('Receipt not found');
    return row;
  }
}
