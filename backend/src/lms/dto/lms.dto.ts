import { BatchStaffRole, MaterialKind } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsEnum,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class CreateModuleDto {
  @IsString()
  organisationId!: string;

  @IsString()
  batchId!: string;

  @IsString()
  @MinLength(1)
  title!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsInt()
  sortOrder?: number;

  @IsOptional()
  @IsBoolean()
  published?: boolean;
}

export class UpdateModuleDto {
  @IsString()
  organisationId!: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  title?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsInt()
  sortOrder?: number;

  @IsOptional()
  @IsBoolean()
  published?: boolean;
}

export class CreateMaterialDto {
  @IsString()
  organisationId!: string;

  @IsString()
  moduleId!: string;

  @IsString()
  @MinLength(1)
  title!: string;

  @IsOptional()
  @IsEnum(MaterialKind)
  kind?: MaterialKind;

  @IsOptional()
  @IsString()
  url?: string;

  @IsOptional()
  @IsString()
  body?: string;

  @IsOptional()
  @IsString()
  filePath?: string;
}

export class UpdateMaterialDto {
  @IsString()
  organisationId!: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  title?: string;

  @IsOptional()
  @IsEnum(MaterialKind)
  kind?: MaterialKind;

  @IsOptional()
  @IsString()
  url?: string;

  @IsOptional()
  @IsString()
  body?: string;

  @IsOptional()
  @IsString()
  filePath?: string;
}

export class CreateAssignmentDto {
  @IsString()
  organisationId!: string;

  @IsString()
  moduleId!: string;

  @IsString()
  @MinLength(1)
  title!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  dueAt?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  maxScore?: number;
}

export class UpdateAssignmentDto {
  @IsString()
  organisationId!: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  title?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  dueAt?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  maxScore?: number;
}

export class CreateSubmissionDto {
  @IsString()
  assignmentId!: string;

  @IsOptional()
  @IsString()
  body?: string;

  @IsOptional()
  @IsString()
  filePath?: string;
}

export class GradeSubmissionDto {
  @IsString()
  organisationId!: string;

  @IsInt()
  @Min(0)
  gradeScore!: number;

  @IsOptional()
  @IsString()
  gradeFeedback?: string;
}

export class OrgScopedDto {
  @IsString()
  organisationId!: string;
}

export class SetProgressDto {
  @IsBoolean()
  completed!: boolean;
}

// ---------- Quizzes ----------

export class QuizQuestionDto {
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  prompt!: string;

  @IsArray()
  @ArrayMinSize(2)
  @ArrayMaxSize(8)
  @IsString({ each: true })
  @MinLength(1, { each: true })
  options!: string[];

  @IsInt()
  @Min(0)
  correctIndex!: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  points?: number;
}

export class CreateQuizDto {
  @IsString()
  organisationId!: string;

  @IsString()
  moduleId!: string;

  @IsString()
  @MinLength(1)
  title!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(300)
  timeLimitMin?: number | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(20)
  maxAttempts?: number;

  @IsOptional()
  @IsBoolean()
  published?: boolean;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => QuizQuestionDto)
  questions!: QuizQuestionDto[];
}

export class UpdateQuizDto {
  @IsString()
  organisationId!: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  title?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(300)
  timeLimitMin?: number | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(20)
  maxAttempts?: number;

  @IsOptional()
  @IsBoolean()
  published?: boolean;

  /** Replaces all questions when present (blocked once attempts exist). */
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => QuizQuestionDto)
  questions?: QuizQuestionDto[];
}

export class QuizAttemptDto {
  /** questionId -> selected option index */
  @IsObject()
  answers!: Record<string, number>;
}

// ---------- Community ----------

export class CreateAnnouncementDto {
  @IsString()
  organisationId!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(160)
  title!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(5000)
  body!: string;

  @IsOptional()
  @IsBoolean()
  pinned?: boolean;
}

export class UpdateAnnouncementDto {
  @IsString()
  organisationId!: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(160)
  title?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(5000)
  body?: string;

  @IsOptional()
  @IsBoolean()
  pinned?: boolean;
}

export class CreateThreadDto {
  @IsString()
  @MinLength(3)
  @MaxLength(160)
  title!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(5000)
  body!: string;
}

export class CreatePostDto {
  @IsString()
  @MinLength(1)
  @MaxLength(5000)
  body!: string;
}

export class ModerateThreadDto {
  @IsString()
  organisationId!: string;

  @IsOptional()
  @IsBoolean()
  pinned?: boolean;

  @IsOptional()
  @IsBoolean()
  locked?: boolean;

  @IsOptional()
  @IsBoolean()
  hidden?: boolean;
}

export class ModeratePostDto {
  @IsString()
  organisationId!: string;

  @IsOptional()
  @IsBoolean()
  hidden?: boolean;

  @IsOptional()
  @IsBoolean()
  isAnswer?: boolean;
}

// ---------- Batch / course admin ----------

export class UpdateBatchDto {
  @IsString()
  organisationId!: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  programme?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @IsOptional()
  @IsBoolean()
  archived?: boolean;

  /** true = generate a new join code, false = disable self-enrolment */
  @IsOptional()
  @IsBoolean()
  joinEnabled?: boolean;
}

export class BatchStaffEntryDto {
  @IsString()
  userId!: string;

  @IsEnum(BatchStaffRole)
  role!: BatchStaffRole;
}

export class SetBatchStaffDto {
  @IsString()
  organisationId!: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BatchStaffEntryDto)
  staff!: BatchStaffEntryDto[];
}

export class EnrolByEmailDto {
  @IsString()
  organisationId!: string;

  @IsEmail()
  email!: string;
}

export class JoinBatchDto {
  @IsString()
  @MinLength(4)
  @MaxLength(24)
  code!: string;
}
