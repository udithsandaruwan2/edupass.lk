import { CounterTender } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsEmail,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class CreateCounterStudentDto {
  @IsString()
  organisationId!: string;

  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(2)
  name!: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  school?: string;

  @IsOptional()
  @IsString()
  stream?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  examYear?: number;
}

export class EnrolCounterStudentDto {
  @IsString()
  organisationId!: string;

  @IsString()
  batchId!: string;
}

export class TuitionSaleLineDto {
  @IsString()
  feePlanId!: string;

  /** When set, pay against this enrolment; otherwise enrol first via enrol endpoint. */
  @IsString()
  enrollmentId!: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  amountLkr?: number;
}

export class SeminarSaleLineDto {
  @IsString()
  ticketTypeId!: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  qty!: number;
}

export class CreateCounterSaleDto {
  @IsString()
  organisationId!: string;

  @IsString()
  studentUserId!: string;

  /** Client-generated id for idempotent retries. */
  @IsString()
  @MinLength(8)
  clientSaleId!: string;

  @IsEnum(CounterTender)
  tender!: CounterTender;

  @IsOptional()
  @IsString()
  slipReference?: string;

  @IsOptional()
  @IsString()
  note?: string;

  /** Optional mobile for SMS e-receipt (FEAT-042). */
  @IsOptional()
  @IsString()
  smsTo?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => TuitionSaleLineDto)
  tuition?: TuitionSaleLineDto;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => SeminarSaleLineDto)
  seminars?: SeminarSaleLineDto[];
}

export class VoidCounterSaleDto {
  @IsString()
  organisationId!: string;

  @IsString()
  @MinLength(3)
  reason!: string;
}
