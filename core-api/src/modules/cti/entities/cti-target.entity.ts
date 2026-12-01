import { ApiProperty } from "@nestjs/swagger";
import { Column, Entity, Index } from "typeorm";
import { BaseEntity } from "@/common/entities/base.entity";

@Entity("cti_targets")
@Index("IDX_cti_targets_workspace", ["workspaceId"])
@Index("IDX_cti_targets_workspace_type", ["workspaceId", "type"])
@Index("IDX_cti_targets_next_scan", ["isEnabled", "scanStatus", "nextScanAt"])
export class CtiTarget extends BaseEntity {
  @ApiProperty()
  @Column({ type: "uuid" })
  workspaceId: string;

  @ApiProperty({ description: "Target value (domain, email, IP, etc.)" })
  @Column()
  value: string;

  @ApiProperty({ description: "Target type (DOMAIN, EMAIL, IP, etc.)" })
  @Column()
  type: string;

  @ApiProperty({ nullable: true, description: "Human-friendly display name" })
  @Column({ nullable: true })
  label: string;

  @ApiProperty({ default: "MANUAL" })
  @Column({ default: "MANUAL" })
  source: string;

  @ApiProperty({ default: "disabled" })
  @Column({ default: "disabled" })
  scanSchedule: string;

  @ApiProperty({ nullable: true })
  @Column({ type: "timestamptz", nullable: true })
  lastScanAt: Date;

  @ApiProperty({ nullable: true, description: "Pre-computed next scan time" })
  @Column({ type: "timestamptz", nullable: true })
  nextScanAt: Date;

  @ApiProperty({ default: true })
  @Column({ default: true })
  isEnabled: boolean;

  @ApiProperty({ default: {} })
  @Column({ type: "jsonb", default: "{}" })
  metadata: Record<string, any>;

  @ApiProperty({
    default: "idle",
    description: "Current scan status: idle, pending, scanning, completed, failed",
  })
  @Column({ default: "idle" })
  scanStatus: string;

  @ApiProperty({
    nullable: true,
    description: "Current or last job ID for progress tracking",
  })
  @Column({ type: "uuid", nullable: true })
  currentJobId: string;

  // ── Scheduler enhancements ──────────────────────────────────────────────

  @ApiProperty({ default: 5, description: "Scan priority (1=lowest, 10=highest)" })
  @Column({ type: "int", default: 5 })
  scanPriority: number;

  @ApiProperty({ default: 0, description: "Number of consecutive failed scans" })
  @Column({ type: "int", default: 0 })
  consecutiveFailures: number;

  @ApiProperty({ default: 3, description: "Max retries before pausing scheduled scans" })
  @Column({ type: "int", default: 3 })
  maxRetries: number;

  @ApiProperty({ nullable: true, description: "Last scan error message" })
  @Column({ type: "text", nullable: true })
  lastError: string;

  @ApiProperty({ nullable: true, description: "Timestamp when current scan started" })
  @Column({ type: "timestamptz", nullable: true })
  scanStartedAt: Date;

  @ApiProperty({ default: 0, description: "Average scan duration in milliseconds" })
  @Column({ type: "int", default: 0 })
  avgScanDurationMs: number;

  @ApiProperty({ default: 0, description: "Total number of completed scans" })
  @Column({ type: "int", default: 0 })
  totalScanCount: number;

  @ApiProperty({ default: 0, description: "Number of successful scans" })
  @Column({ type: "int", default: 0 })
  successfulScanCount: number;
}
