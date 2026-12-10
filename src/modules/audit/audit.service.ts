import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PaginatedResult, paginate } from '../../common/dto/pagination.dto';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditQueryDto } from './dto/audit-query.dto';

export interface LogActionInput {
  /** Actor. May be null (system action); the row survives if the user is later removed (ON DELETE SET NULL). */
  userId: number | null;
  /** e.g. 'INQUIRY_REPLY', 'REVIEW_DELETE' (max 50 chars) */
  action: string;
  /** Affected table / entity, e.g. 'inquiries', 'reviews' (stored in audit_logs.table_name) */
  entityType: string;
  /** Affected record id (stored in audit_logs.record_id) */
  entityId?: string | number | null;
  /** Small, NON-personal context. Never put emails, messages, or tokens here. */
  details?: Prisma.InputJsonValue;
  ipAddress?: string | null;
}

const AUDIT_INCLUDE = {
  user: { select: { userId: true, name: true, role: { select: { roleName: true } } } },
} satisfies Prisma.AuditLogInclude;

type AuditRow = Prisma.AuditLogGetPayload<{ include: typeof AUDIT_INCLUDE }>;

function toAuditResponse(row: AuditRow) {
  return {
    id: row.logId.toString(), // BIGINT -> string (JSON cannot carry BigInt)
    action: row.action,
    entityType: row.tableName,
    entityId: row.recordId,
    details: row.details,
    ipAddress: row.ipAddress,
    actor: row.user ? { id: row.user.userId, name: row.user.name, role: row.user.role.roleName } : null,
    createdAt: row.createdAt,
  };
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Safe insert: an audit failure is logged server-side but never breaks the action being audited.
   * Call it AFTER the main operation succeeds.
   */
  async logAction(input: LogActionInput): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          userId: input.userId,
          action: input.action.slice(0, 50),
          tableName: input.entityType.slice(0, 50),
          recordId: input.entityId === undefined || input.entityId === null ? null : String(input.entityId).slice(0, 45),
          ipAddress: input.ipAddress ? input.ipAddress.slice(0, 45) : null,
          details: input.details,
        },
      });
    } catch (error) {
      this.logger.error(
        `Failed to write audit log (${input.action} on ${input.entityType})`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  async findAll(query: AuditQueryDto): Promise<PaginatedResult<ReturnType<typeof toAuditResponse>>> {
    const where: Prisma.AuditLogWhereInput = {};
    if (query.entityType) where.tableName = query.entityType;
    if (query.action) where.action = query.action;
    if (query.userId !== undefined) where.userId = query.userId;

    const [total, rows] = await this.prisma.$transaction([
      this.prisma.auditLog.count({ where }),
      this.prisma.auditLog.findMany({
        where,
        include: AUDIT_INCLUDE,
        orderBy: [{ createdAt: 'desc' }, { logId: 'desc' }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
    ]);
    return paginate(rows.map(toAuditResponse), total, query.page, query.limit);
  }
}
