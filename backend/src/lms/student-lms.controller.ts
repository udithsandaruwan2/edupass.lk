import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import {
  CurrentUser,
  type AuthUser,
} from '../common/decorators/current-user.decorator';
import {
  CreatePostDto,
  CreateSubmissionDto,
  CreateThreadDto,
  JoinBatchDto,
  QuizAttemptDto,
  SetProgressDto,
} from './dto/lms.dto';
import { LmsCommunityService } from './lms-community.service';
import { LmsStudentService } from './lms-student.service';
import { StorageService } from './storage.service';

@Controller('student/lms')
@UseGuards(JwtAuthGuard)
export class StudentLmsController {
  constructor(
    private readonly lms: LmsStudentService,
    private readonly community: LmsCommunityService,
    private readonly storage: StorageService,
  ) {}

  @Post('uploads')
  async upload(@Req() req: FastifyRequest) {
    const multipart = req as FastifyRequest & {
      file: () => Promise<
        | { toBuffer: () => Promise<Buffer>; filename: string }
        | undefined
      >;
    };
    const file = await multipart.file();
    if (!file) throw new BadRequestException('file field required');
    const buffer = await file.toBuffer();
    return this.storage.saveBuffer(buffer, file.filename);
  }

  @Get('dashboard')
  dashboard(@CurrentUser() user: AuthUser) {
    return this.lms.dashboard(user.userId);
  }

  @Get('batches')
  batches(@CurrentUser() user: AuthUser) {
    return this.lms.listBatchesForStudent(user.userId);
  }

  @Get('batches/:id')
  course(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.lms.getCourse(user.userId, id);
  }

  @Post('join')
  join(@CurrentUser() user: AuthUser, @Body() dto: JoinBatchDto) {
    return this.lms.joinWithCode(user.userId, dto);
  }

  @Get('modules')
  modules(@CurrentUser() user: AuthUser, @Query('batchId') batchId?: string) {
    return this.lms.listModulesForStudent(user.userId, batchId);
  }

  @Get('sessions')
  sessions(@CurrentUser() user: AuthUser, @Query('batchId') batchId: string) {
    return this.lms.listSessionsForStudent(user.userId, batchId);
  }

  @Patch('materials/:id/progress')
  progress(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: SetProgressDto,
  ) {
    return this.lms.setMaterialProgress(user.userId, id, dto.completed);
  }

  @Post('submissions')
  submit(@CurrentUser() user: AuthUser, @Body() dto: CreateSubmissionDto) {
    return this.lms.submitAssignment(user.userId, dto);
  }

  @Get('grades')
  grades(@CurrentUser() user: AuthUser) {
    return this.lms.listGradesForStudent(user.userId);
  }

  @Get('quizzes/:id')
  quiz(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.lms.getQuiz(user.userId, id);
  }

  @Post('quizzes/:id/attempts')
  attempt(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: QuizAttemptDto,
  ) {
    return this.lms.attemptQuiz(user.userId, id, dto);
  }

  @Get('batches/:id/threads')
  threads(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.community.listThreads(
      { kind: 'student', userId: user.userId },
      id,
    );
  }

  @Post('batches/:id/threads')
  createThread(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: CreateThreadDto,
  ) {
    return this.community.createThread(
      { kind: 'student', userId: user.userId },
      id,
      dto,
    );
  }

  @Get('threads/:id')
  thread(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.community.getThread(
      { kind: 'student', userId: user.userId },
      id,
    );
  }

  @Post('threads/:id/posts')
  reply(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: CreatePostDto,
  ) {
    return this.community.reply(
      { kind: 'student', userId: user.userId },
      id,
      dto,
    );
  }
}
