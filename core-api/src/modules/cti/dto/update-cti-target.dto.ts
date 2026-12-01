import { ApiProperty } from "@nestjs/swagger";
import { IsBoolean, IsInt, IsOptional, IsString, Max, Min } from "class-validator";

export class UpdateCtiTargetDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  label?: string;

  @ApiProperty({
    required: false,
    description: "Scan schedule: every_30m, every_1h, every_3h, every_6h, every_12h, daily, every_3d, weekly, biweekly, monthly, disabled",
  })
  @IsOptional()
  @IsString()
  scanSchedule?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  isEnabled?: boolean;

  @ApiProperty({ required: false, description: "Scan priority 1-10 (higher = scanned first)" })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10)
  scanPriority?: number;

  @ApiProperty({ required: false, description: "Max consecutive failures before pausing (1-10)" })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10)
  maxRetries?: number;
}
