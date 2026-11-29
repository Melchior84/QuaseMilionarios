export type UserRole = 'USER' | 'ADMIN' | 'AUDITOR';
export type ApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type AuditAction = 'CREATE' | 'UPDATE' | 'DELETE';
export type PoolStatus = 'OPEN' | 'CLOSED' | 'FINISHED' | 'CANCELLED';
export type EffectivePoolStatus =
  | 'OPEN'
  | 'VALIDATING_PARTICIPANTS'
  | 'AWAITING_DRAW'
  | 'AWAITING_RESULT'
  | 'FINISHED'
  | 'CANCELLED';
export type PaymentStatus = 'PENDING' | 'CONFIRMED' | 'REJECTED' | 'EXPIRED';
export type ThemePreference = 'DARK' | 'LIGHT';
export type FeedbackCategory =
  | 'FEEDBACK'
  | 'BUG'
  | 'IMPROVEMENT'
  | 'REQUEST'
  | 'OTHER';
export type FeedbackStatus = 'OPEN' | 'IN_REVIEW' | 'RESOLVED' | 'CLOSED';

export interface FeedbackMessageItem {
  id: string;
  feedbackId: string;
  authorId: string;
  content: string;
  editedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  author?: {
    id: string;
    name: string;
    displayName?: string | null;
    role: UserRole;
  };
}

export interface UserFeedbackItem {
  id: string;
  userId: string;
  category: FeedbackCategory;
  subject: string;
  message: string;
  status: FeedbackStatus;
  adminReply?: string | null;
  repliedById?: string | null;
  repliedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  user?: {
    id: string;
    name: string;
    displayName?: string | null;
    email: string;
  };
  repliedBy?: {
    id: string;
    name: string;
    displayName?: string | null;
  } | null;
  messages?: FeedbackMessageItem[];
}

export interface AppUser {
  id: string;
  authUserId: string;
  name: string;
  displayName?: string | null;
  email: string;
  cpf?: string | null;
  whatsappPhone?: string | null;
  pixKey?: string | null;
  role: UserRole;
  isAuditor?: boolean;
  approvalStatus: ApprovalStatus;
  themePreference?: ThemePreference;
  receiveEmails?: boolean;
  mustChangePassword?: boolean;
  approvedAt?: string | null;
  createdAt: string;
}

export interface TrustedDomain {
  id: string;
  domain: string;
  description?: string | null;
  active: boolean;
  createdAt: string;
}

export interface LotteryGameType {
  id: string;
  name: string;
  betPrice: number;
  minNumbers: number;
  maxNumbers: number;
  drawnNumbersCount: number;
  numberRangeMin: number;
  numberRangeMax: number;
  description?: string | null;
  active: boolean;
  createdAt: string;
}

export interface PoolGame {
  id: string;
  poolId: string;
  label: string;
  numbers: string;
  numbersList?: string[];
  matchedNumbers?: string[];
  hitsCount?: number;
  combinationsCount?: number;
  gameCost?: number | null;
  createdAt: string;
}

export interface PoolTicket {
  id: string;
  poolId: string;
  title: string;
  fileUrl: string;
  mimeType: string;
  createdAt: string;
}

export interface PoolParticipation {
  id: string;
  poolId: string;
  userId: string;
  quotas: number;
  totalAmount: number;
  receiptUrl?: string | null;
  notes?: string | null;
  paymentStatus: PaymentStatus;
  confirmedAt?: string | null;
  createdAt: string;
  user?: {
    id: string;
    name: string;
    displayName?: string | null;
    email?: string;
    whatsappPhone?: string | null;
  };
  confirmedBy?: {
    id: string;
    name: string;
    displayName?: string | null;
  } | null;
  pool?: {
    id: string;
    name: string;
    lotteryType: string;
    drawReference: string;
    quotaPrice: number;
    joinDeadlineAt?: string;
    paymentConfirmationDeadlineAt?: string;
  };
}

export interface PoolSummary {
  id: string;
  name: string;
  lotteryType: string;
  drawReference: string;
  drawAt: string;
  joinDeadlineAt: string;
  allowMultipleQuotas: boolean;
  paymentConfirmationDeadlineAt: string;
  isJoinOpen: boolean;
  isPaymentConfirmationOpen?: boolean;
  prizeAmount: number;
  wonPrizeAmount?: number | null;
  quotaPrice: number;
  hasServiceFee?: boolean;
  serviceFee?: number;
  showServiceFeeToParticipants?: boolean;
  effectiveQuotaPrice?: number;
  pixPayload: string;
  pixReceiverName?: string | null;
  description?: string | null;
  closingNotes?: string | null;
  status: PoolStatus;
  effectiveStatus: EffectivePoolStatus;
  createdAt: string;
  createdBy: {
    id: string;
    name: string;
    email: string;
  };
  stats: {
    confirmedParticipantsCount: number;
    confirmedEntriesCount: number;
    confirmedQuotas: number;
    totalRaised: number;
    totalQuotasAmount?: number;
    totalServiceFee?: number;
    pendingPaymentsCount?: number;
    gamesCount?: number;
    ticketsCount?: number;
  };
  myParticipations: PoolParticipation[];
}

export interface PrizeDistributionItem {
  userId: string;
  displayName: string;
  pixKey?: string | null;
  quotas: number;
  percentage: number;
  prizeShare: number;
  prizePaid: boolean;
  prizePaidAt?: string | null;
}

export interface PoolDetail extends PoolSummary {
  lotteryTypeConfig?: {
    id: string;
    name: string;
    betPrice: number;
    minNumbers: number;
    maxNumbers: number;
    drawnNumbersCount: number;
    numberRangeMin: number;
    numberRangeMax: number;
  } | null;
  drawnNumbers?: string | null;
  drawnNumbersList?: string[];
  resultNotes?: string | null;
  wonPrizeAmount?: number | null;
  prizePerQuota?: number | null;
  myConfirmedQuotas?: number;
  myPrizeShare?: number | null;
  myPrizePaid?: boolean;
  myPrizePaidAt?: string | null;
  prizeDistribution?: PrizeDistributionItem[];
  resultRecordedAt?: string | null;
  bestHitsCount?: number | null;
  totalGamesCost?: number | null;
  games: PoolGame[];
  tickets: PoolTicket[];
  confirmedParticipants: PoolParticipation[];
  allParticipations?: PoolParticipation[];
}

export interface AuditLogEntry {
  id: string;
  tableName: string;
  recordId?: string | null;
  action: AuditAction;
  actorId?: string | null;
  actorName?: string | null;
  actorEmail?: string | null;
  previousData?: Record<string, unknown> | null;
  newData?: Record<string, unknown> | null;
  changedFields?: Record<
    string,
    { anterior: unknown; novo: unknown }
  > | null;
  createdAt: string;
}

export interface AuditLogsResponse {
  items: AuditLogEntry[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  tables: string[];
}
