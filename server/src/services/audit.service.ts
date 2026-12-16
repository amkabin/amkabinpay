import { prisma } from '../lib/prisma.js';

export async function audit(adminId: string | undefined, action: string, entityType: string, entityId?: string, details?: unknown) {
  await prisma.auditLog.create({
    data: {
      adminId,
      action,
      entityType,
      entityId,
      details: details === undefined ? undefined : (details as object),
    },
  });
}

export async function listAuditLogs(page = 1, pageSize = 20) {
  const [logs, total] = await prisma.$transaction([
    prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, skip: (page - 1) * pageSize, take: pageSize }),
    prisma.auditLog.count(),
  ]);
  return { logs, total, page, pageSize };
}
