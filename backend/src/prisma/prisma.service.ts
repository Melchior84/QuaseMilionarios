import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { AuditAction, PrismaClient } from '@prisma/client';
import { AuditContext } from '../audit/audit-context';

const MODEL_TO_TABLE: Record<string, string> = {
  AppUser: 'app_users',
  TrustedDomain: 'trusted_domains',
  LotteryGameType: 'lottery_game_types',
  Pool: 'pools',
  PoolDraw: 'pool_draws',
  PoolParticipation: 'pool_participations',
  PoolGame: 'pool_games',
  PoolTicket: 'pool_tickets',
  SiteConfig: 'site_configs',
  UserFeedback: 'user_feedbacks',
  FeedbackMessage: 'feedback_messages',
  PrizeCreditUsage: 'prize_credit_usages',
  PrizeWithdrawalRequest: 'prize_withdrawal_requests',
  DrawResult: 'draw_results',
  PoolGroup: 'pool_groups',
  UserGroup: 'user_groups',
  PoolAllowedGroup: 'pool_allowed_groups',
  SubscriptionPlan: 'subscription_plans',
  UserSubscription: 'user_subscriptions',
  SubscriptionInvoice: 'subscription_invoices',
};

const MODEL_TO_DELEGATE: Record<string, string> = {
  AppUser: 'appUser',
  TrustedDomain: 'trustedDomain',
  LotteryGameType: 'lotteryGameType',
  Pool: 'pool',
  PoolDraw: 'poolDraw',
  PoolParticipation: 'poolParticipation',
  PoolGame: 'poolGame',
  PoolTicket: 'poolTicket',
  SiteConfig: 'siteConfig',
  UserFeedback: 'userFeedback',
  FeedbackMessage: 'feedbackMessage',
  PrizeCreditUsage: 'prizeCreditUsage',
  PrizeWithdrawalRequest: 'prizeWithdrawalRequest',
  DrawResult: 'drawResult',
  PoolGroup: 'poolGroup',
  UserGroup: 'userGroup',
  PoolAllowedGroup: 'poolAllowedGroup',
  SubscriptionPlan: 'subscriptionPlan',
  UserSubscription: 'userSubscription',
  SubscriptionInvoice: 'subscriptionInvoice',
};

function maskCpf(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 2) return '***';
  return `***.***.***-${digits.slice(-2)}`;
}

function maskPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 4) return '****';
  return `(**) *****-${digits.slice(-4)}`;
}

function maskPixKey(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.length <= 4) return '****';
  return `***${trimmed.slice(-4)}`;
}

function sanitizeAuditObject(obj: Record<string, any>): Record<string, any> {
  const out: Record<string, any> = {};
  for (const [key, val] of Object.entries(obj)) {
    if (key === 'passwordHash' || key === 'tokenHash') {
      out[key] = '[REDACTED]';
    } else if (key === 'cpf' && typeof val === 'string' && val.trim()) {
      out[key] = maskCpf(val);
    } else if (
      key === 'whatsappPhone' &&
      typeof val === 'string' &&
      val.trim()
    ) {
      out[key] = maskPhone(val);
    } else if (key === 'pixKey' && typeof val === 'string' && val.trim()) {
      out[key] = maskPixKey(val);
    } else {
      out[key] = val;
    }
  }
  return out;
}

function toPlainJson(value: unknown): Record<string, any> | null {
  if (!value || typeof value !== 'object') return null;
  const plain = JSON.parse(
    JSON.stringify(value, (_key, v) =>
      typeof v === 'bigint' ? v.toString() : v,
    ),
  );
  return plain && typeof plain === 'object' ? sanitizeAuditObject(plain) : null;
}

function computeChangedFields(
  prev: Record<string, any> | null,
  next: Record<string, any> | null,
): Record<string, { anterior: any; novo: any }> | null {
  if (!prev || !next) return null;
  const diff: Record<string, { anterior: any; novo: any }> = {};
  const keys = new Set([...Object.keys(prev), ...Object.keys(next)]);
  for (const key of keys) {
    if (key === 'updatedAt') continue;
    const a = prev[key] ?? null;
    const b = next[key] ?? null;
    if (JSON.stringify(a) !== JSON.stringify(b)) {
      diff[key] = { anterior: a, novo: b };
    }
  }
  return Object.keys(diff).length > 0 ? diff : null;
}

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(PrismaService.name);

  constructor() {
    super();

    const baseClient = this;
    const writeLog = async (entry: {
      tableName: string;
      recordId?: string | null;
      action: AuditAction;
      previousData?: Record<string, any> | null;
      newData?: Record<string, any> | null;
      changedFields?: Record<string, { anterior: any; novo: any }> | null;
    }) => {
      try {
        const actor = AuditContext.getActor();
        await baseClient.auditLog.create({
          data: {
            tableName: entry.tableName,
            recordId: entry.recordId ? String(entry.recordId) : null,
            action: entry.action,
            actorId: actor?.id ?? null,
            actorName: actor?.name ?? 'Sistema',
            actorEmail: actor?.email ?? null,
            previousData: entry.previousData ?? undefined,
            newData: entry.newData ?? undefined,
            changedFields: entry.changedFields ?? undefined,
          },
        });
      } catch (err: any) {
        baseClient.logger.warn(
          `Falha ao gravar AuditLog (${entry.tableName}/${entry.action}): ${err?.message || err}`,
        );
      }
    };

    const extended = baseClient.$extends({
      query: {
        $allModels: {
          async $allOperations({ model, operation, args, query }) {
            if (
              !model ||
              model === 'AuditLog' ||
              model === 'EmailVerificationToken' ||
              model === 'PasswordResetToken'
            ) {
              return query(args);
            }

            const tableName = MODEL_TO_TABLE[model] || model;
            const delegateName = MODEL_TO_DELEGATE[model];
            const delegate = delegateName
              ? (baseClient as any)[delegateName]
              : null;

            if (operation === 'create') {
              const result: any = await query(args);
              const nextPlain = toPlainJson(result);
              await writeLog({
                tableName,
                recordId: nextPlain?.id ?? null,
                action: AuditAction.CREATE,
                previousData: null,
                newData: nextPlain,
                changedFields: null,
              });
              return result;
            }

            if (operation === 'createMany') {
              const result: any = await query(args);
              if ((result?.count ?? 0) > 0) {
                const rawData = (args as any)?.data;
                const items = Array.isArray(rawData)
                  ? rawData
                  : rawData
                    ? [rawData]
                    : [];
                for (const item of items) {
                  const nextPlain = toPlainJson(item);
                  await writeLog({
                    tableName,
                    recordId: nextPlain?.id ?? null,
                    action: AuditAction.CREATE,
                    previousData: null,
                    newData: nextPlain,
                    changedFields: null,
                  });
                }
              }
              return result;
            }

            if (operation === 'update') {
              let prevPlain: Record<string, any> | null = null;
              if (delegate && (args as any)?.where) {
                const prev = await delegate
                  .findUnique({ where: (args as any).where })
                  .catch(() => null);
                prevPlain = toPlainJson(prev);
              }
              const result: any = await query(args);
              const nextPlain = toPlainJson(result);
              const changedFields = computeChangedFields(prevPlain, nextPlain);
              if (changedFields || !prevPlain) {
                await writeLog({
                  tableName,
                  recordId: nextPlain?.id ?? prevPlain?.id ?? null,
                  action: AuditAction.UPDATE,
                  previousData: prevPlain,
                  newData: nextPlain,
                  changedFields,
                });
              }
              return result;
            }

            if (operation === 'upsert') {
              let prevPlain: Record<string, any> | null = null;
              if (delegate && (args as any)?.where) {
                const prev = await delegate
                  .findUnique({ where: (args as any).where })
                  .catch(() => null);
                prevPlain = toPlainJson(prev);
              }
              const result: any = await query(args);
              const nextPlain = toPlainJson(result);
              await writeLog({
                tableName,
                recordId: nextPlain?.id ?? prevPlain?.id ?? null,
                action: prevPlain ? AuditAction.UPDATE : AuditAction.CREATE,
                previousData: prevPlain,
                newData: nextPlain,
                changedFields: prevPlain
                  ? computeChangedFields(prevPlain, nextPlain)
                  : null,
              });
              return result;
            }

            if (operation === 'delete') {
              let prevPlain: Record<string, any> | null = null;
              if (delegate && (args as any)?.where) {
                const prev = await delegate
                  .findUnique({ where: (args as any).where })
                  .catch(() => null);
                prevPlain = toPlainJson(prev);
              }
              const result: any = await query(args);
              const deletedPlain = prevPlain || toPlainJson(result);
              await writeLog({
                tableName,
                recordId: deletedPlain?.id ?? null,
                action: AuditAction.DELETE,
                previousData: deletedPlain,
                newData: null,
                changedFields: null,
              });
              return result;
            }

            if (operation === 'updateMany') {
              let prevRows: any[] = [];
              if (delegate && (args as any)?.where) {
                prevRows = await delegate
                  .findMany({ where: (args as any).where })
                  .catch(() => []);
              }
              const result: any = await query(args);
              const patchData = toPlainJson((args as any)?.data) || {};
              for (const row of prevRows) {
                const prevPlain = toPlainJson(row);
                const nextPlain = prevPlain ? { ...prevPlain, ...patchData } : patchData;
                const changedFields = computeChangedFields(prevPlain, nextPlain);
                if (changedFields) {
                  await writeLog({
                    tableName,
                    recordId: prevPlain?.id ?? null,
                    action: AuditAction.UPDATE,
                    previousData: prevPlain,
                    newData: nextPlain,
                    changedFields,
                  });
                }
              }
              return result;
            }

            if (operation === 'deleteMany') {
              let prevRows: any[] = [];
              if (delegate) {
                prevRows = await delegate
                  .findMany({ where: (args as any)?.where })
                  .catch(() => []);
              }
              const result: any = await query(args);
              for (const row of prevRows) {
                const prevPlain = toPlainJson(row);
                await writeLog({
                  tableName,
                  recordId: prevPlain?.id ?? null,
                  action: AuditAction.DELETE,
                  previousData: prevPlain,
                  newData: null,
                  changedFields: null,
                });
              }
              return result;
            }

            return query(args);
          },
        },
      },
    });

    return new Proxy(this, {
      get(target, prop, receiver) {
        if (prop === '$transaction') {
          return (...args: any[]) => (extended as any).$transaction(...args);
        }
        if (
          typeof prop === 'string' &&
          Object.values(MODEL_TO_DELEGATE).includes(prop)
        ) {
          return (extended as any)[prop];
        }
        return Reflect.get(target, prop, receiver);
      },
    });
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
