import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { StaffRole } from '@prisma/client';
import type { FastifyRequest } from 'fastify';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import {
  CurrentUser,
  type AuthUser,
} from '../common/decorators/current-user.decorator';
import { OrgScopeGuard } from '../common/guards/org-scope.guard';
import {
  RequireStaffRoles,
  StaffRoleGuard,
} from '../common/guards/staff-role.guard';
import { StorageService } from './storage.service';
import {
  CreateAnnouncementDto,
  CreateAssignmentDto,
  CreateMaterialDto,
  CreateModuleDto,
  CreatePostDto,
  CreateQuizDto,
  CreateThreadDto,
  EnrolByEmailDto,
  GradeSubmissionDto,
  ModeratePostDto,
  ModerateThreadDto,
  SetBatchStaffDto,
  UpdateAnnouncementDto,
  UpdateAssignmentDto,
  UpdateBatchDto,
  UpdateMaterialDto,
  UpdateModuleDto,
  UpdateQuizDto,
} from './dto/lms.dto';
import { LmsCommunityService } from './lms-community.service';
import { LmsCourseService } from './lms-course.service';
import { LmsService } from './lms.service';

/**
 * Staff LMS API. Role checks per batch live in LmsAccessService
 * (owner/admin = coordinator, teacher = lecturer, moderator = TA).
 */
@Controller('institute/lms')
@UseGuards(JwtAuthGuard, OrgScopeGuard, StaffRoleGuard)
@RequireStaffRoles(
  StaffRole.OWNER,
  StaffRole.ADMIN,
  StaffRole.TEACHER,
  StaffRole.MODERATOR,
)
export class InstituteLmsController {
  constructor(
    private readonly lms: LmsService,
    private readonly courses: LmsCourseService,
    private readonly community: LmsCommunityService,
    private readonly storage: StorageService,
  ) {}

  /** Multipart file upload (NFR-006: 10MB). Returns path usable as material.filePath. */
  @Post('uploads')
  async upload(
    @Query('organisationId') _organisationId: string,
    @Req() req: FastifyRequest,
  ) {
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

  // ----- Courses -----

  @Get('courses')
  listCourses(
    @CurrentUser() user: AuthUser,
    @Query('organisationId') organisationId: string,
  ) {
    return this.courses.listCourses(user, organisationId);
  }

  @Get('batches/:batchId')
  getCourse(
    @CurrentUser() user: AuthUser,
    @Param('batchId') batchId: string,
    @Query('organisationId') organisationId: string,
  ) {
    return this.courses.getCourse(user, organisationId, batchId);
  }

  @Patch('batches/:batchId')
  updateBatch(
    @CurrentUser() user: AuthUser,
    @Param('batchId') batchId: string,
    @Body() dto: UpdateBatchDto,
  ) {
    return this.courses.updateBatch(user, batchId, dto);
  }

  @Put('batches/:batchId/staff')
  setStaff(
    @CurrentUser() user: AuthUser,
    @Param('batchId') batchId: string,
    @Body() dto: SetBatchStaffDto,
  ) {
    return this.courses.setStaff(user, batchId, dto);
  }

  @Get('batches/:batchId/roster')
  roster(
    @CurrentUser() user: AuthUser,
    @Param('batchId') batchId: string,
    @Query('organisationId') organisationId: string,
  ) {
    return this.courses.roster(user, organisationId, batchId);
  }

  @Post('batches/:batchId/students')
  enrol(
    @CurrentUser() user: AuthUser,
    @Param('batchId') batchId: string,
    @Body() dto: EnrolByEmailDto,
  ) {
    return this.courses.enrolByEmail(user, batchId, dto);
  }

  @Delete('batches/:batchId/students/:enrollmentId')
  removeStudent(
    @CurrentUser() user: AuthUser,
    @Param('batchId') batchId: string,
    @Param('enrollmentId') enrollmentId: string,
    @Query('organisationId') organisationId: string,
  ) {
    return this.courses.removeStudent(
      user,
      organisationId,
      batchId,
      enrollmentId,
    );
  }

  @Get('batches/:batchId/gradebook')
  gradebook(
    @CurrentUser() user: AuthUser,
    @Param('batchId') batchId: string,
    @Query('organisationId') organisationId: string,
  ) {
    return this.courses.gradebook(user, organisationId, batchId);
  }

  // ----- Content -----

  @Get('modules')
  listModules(
    @CurrentUser() user: AuthUser,
    @Query('organisationId') organisationId: string,
    @Query('batchId') batchId: string,
  ) {
    return this.lms.listModulesForStaff(user, organisationId, batchId);
  }

  @Get('modules/:id')
  getModule(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Query('organisationId') organisationId: string,
  ) {
    return this.lms.getModuleForStaff(user, organisationId, id);
  }

  @Post('modules')
  createModule(@CurrentUser() user: AuthUser, @Body() dto: CreateModuleDto) {
    return this.lms.createModule(user, dto);
  }

  @Patch('modules/:id')
  updateModule(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateModuleDto,
  ) {
    return this.lms.updateModule(user, id, dto);
  }

  @Delete('modules/:id')
  deleteModule(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Query('organisationId') organisationId: string,
  ) {
    return this.lms.deleteModule(user, organisationId, id);
  }

  @Post('materials')
  createMaterial(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateMaterialDto,
  ) {
    return this.lms.createMaterial(user, dto);
  }

  @Patch('materials/:id')
  updateMaterial(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateMaterialDto,
  ) {
    return this.lms.updateMaterial(user, id, dto);
  }

  @Delete('materials/:id')
  deleteMaterial(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Query('organisationId') organisationId: string,
  ) {
    return this.lms.deleteMaterial(user, organisationId, id);
  }

  @Post('assignments')
  createAssignment(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateAssignmentDto,
  ) {
    return this.lms.createAssignment(user, dto);
  }

  @Patch('assignments/:id')
  updateAssignment(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateAssignmentDto,
  ) {
    return this.lms.updateAssignment(user, id, dto);
  }

  @Delete('assignments/:id')
  deleteAssignment(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Query('organisationId') organisationId: string,
  ) {
    return this.lms.deleteAssignment(user, organisationId, id);
  }

  @Get('assignments/:id/submissions')
  listSubmissions(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Query('organisationId') organisationId: string,
  ) {
    return this.lms.listSubmissions(user, organisationId, id);
  }

  @Patch('submissions/:id/grade')
  grade(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: GradeSubmissionDto,
  ) {
    return this.lms.gradeSubmission(user, id, dto);
  }

  @Post('quizzes')
  createQuiz(@CurrentUser() user: AuthUser, @Body() dto: CreateQuizDto) {
    return this.lms.createQuiz(user, dto);
  }

  @Patch('quizzes/:id')
  updateQuiz(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateQuizDto,
  ) {
    return this.lms.updateQuiz(user, id, dto);
  }

  @Delete('quizzes/:id')
  deleteQuiz(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Query('organisationId') organisationId: string,
  ) {
    return this.lms.deleteQuiz(user, organisationId, id);
  }

  // ----- Announcements -----

  @Get('batches/:batchId/announcements')
  listAnnouncements(
    @CurrentUser() user: AuthUser,
    @Param('batchId') batchId: string,
    @Query('organisationId') organisationId: string,
  ) {
    return this.community.listAnnouncements(user, organisationId, batchId);
  }

  @Post('batches/:batchId/announcements')
  createAnnouncement(
    @CurrentUser() user: AuthUser,
    @Param('batchId') batchId: string,
    @Body() dto: CreateAnnouncementDto,
  ) {
    return this.community.createAnnouncement(user, batchId, dto);
  }

  @Patch('announcements/:id')
  updateAnnouncement(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateAnnouncementDto,
  ) {
    return this.community.updateAnnouncement(user, id, dto);
  }

  @Delete('announcements/:id')
  deleteAnnouncement(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Query('organisationId') organisationId: string,
  ) {
    return this.community.deleteAnnouncement(user, organisationId, id);
  }

  // ----- Discussions -----

  @Get('batches/:batchId/threads')
  listThreads(
    @CurrentUser() user: AuthUser,
    @Param('batchId') batchId: string,
    @Query('organisationId') organisationId: string,
  ) {
    return this.community.listThreads(
      { kind: 'staff', user, organisationId },
      batchId,
    );
  }

  @Post('batches/:batchId/threads')
  createThread(
    @CurrentUser() user: AuthUser,
    @Param('batchId') batchId: string,
    @Query('organisationId') organisationId: string,
    @Body() dto: CreateThreadDto,
  ) {
    return this.community.createThread(
      { kind: 'staff', user, organisationId },
      batchId,
      dto,
    );
  }

  @Get('threads/:id')
  getThread(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Query('organisationId') organisationId: string,
  ) {
    return this.community.getThread(
      { kind: 'staff', user, organisationId },
      id,
    );
  }

  @Post('threads/:id/posts')
  reply(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Query('organisationId') organisationId: string,
    @Body() dto: CreatePostDto,
  ) {
    return this.community.reply(
      { kind: 'staff', user, organisationId },
      id,
      dto,
    );
  }

  @Patch('threads/:id')
  moderateThread(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: ModerateThreadDto,
  ) {
    return this.community.moderateThread(user, id, dto);
  }

  @Patch('posts/:id')
  moderatePost(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: ModeratePostDto,
  ) {
    return this.community.moderatePost(user, id, dto);
  }
}
