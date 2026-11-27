import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsEmail,
  IsString,
  Max,
  Min,
  MinLength,
} from 'class-validator';
import { BillingPeriod, OrgStatus, SubscriptionStatus } from '@prisma/client';

export class UpsertPlanDto {
  @IsString()
  @MinLength(1)
  code!: string;

  @IsString()
  @MinLength(1)
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsInt()
  @Min(0)
  priceLkr!: number;

  @IsOptional()
  @IsEnum(BillingPeriod)
  billingPeriod?: BillingPeriod;

  @IsOptional()
  @IsInt()
  @Min(0)
  maxBatches?: number | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  maxStudents?: number | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  maxStaff?: number | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  maxSeminarsPerMonth?: number | null;

  @IsOptional()
  @IsBoolean()
  instituteEnabled?: boolean;

  @IsOptional()
  @IsBoolean()
  seminarsEnabled?: boolean;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  ticketCommissionPercent?: number | null;

  @IsOptional()
  @IsBoolean()
  isPublic?: boolean;

  @IsOptional()
  @IsInt()
  sortOrder?: number;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

/** PATCH body: every field optional (UpsertPlanDto requires code/name/price). */
export class UpdatePlanDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  code?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  name?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  priceLkr?: number;

  @IsOptional()
  @IsEnum(BillingPeriod)
  billingPeriod?: BillingPeriod;

  @IsOptional()
  @IsInt()
  @Min(0)
  maxBatches?: number | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  maxStudents?: number | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  maxStaff?: number | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  maxSeminarsPerMonth?: number | null;

  @IsOptional()
  @IsBoolean()
  instituteEnabled?: boolean;

  @IsOptional()
  @IsBoolean()
  seminarsEnabled?: boolean;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  ticketCommissionPercent?: number | null;

  @IsOptional()
  @IsBoolean()
  isPublic?: boolean;

  @IsOptional()
  @IsInt()
  sortOrder?: number;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class UpdateSettingsDto {
  @IsOptional()
  @IsNumber()
  @Min(0)
  ticketCommissionPercent?: number;

  @IsOptional()
  @IsBoolean()
  payhereEnabled?: boolean;

  @IsOptional()
  @IsString()
  @MinLength(1)
  platformName?: string;

  @IsOptional()
  @IsEmail()
  supportEmail?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(50)
  maxTicketsPerOrder?: number;

  @IsOptional()
  @IsBoolean()
  requireOrganiserApproval?: boolean;

  @IsOptional()
  @IsBoolean()
  maintenanceMode?: boolean;
}

export class AssignSubscriptionDto {
  @IsString()
  planId!: string;

  @IsOptional()
  @IsEnum(SubscriptionStatus)
  status?: SubscriptionStatus;
}

export class PatchUserDto {
  @IsBoolean()
  suspended!: boolean;
}

export class PatchOrganisationDto {
  @IsOptional()
  @IsEnum(OrgStatus)
  status?: OrgStatus;
}

export class UpgradeDto {
  @IsString()
  organisationId!: string;

  @IsString()
  planCode!: string;
}

export class PlatformSlipDto {
  @IsString()
  organisationId!: string;

  @IsString()
  invoiceId!: string;

  @IsString()
  @MinLength(3)
  slipReference!: string;

  @IsOptional()
  @IsString()
  note?: string;
}

export class CreateBatchDto {
  @IsString()
  organisationId!: string;

  @IsString()
  @MinLength(1)
  name!: string;

  @IsOptional()
  @IsString()
  programme?: string;

  @IsOptional()
  @IsString()
  description?: string;
}

export class CreateEnrollmentDto {
  @IsString()
  organisationId!: string;

  @IsString()
  @MinLength(1)
  displayName!: string;

  @IsOptional()
  @IsString()
  batchId?: string;

  @IsOptional()
  @IsString()
  studentUserId?: string;
}
