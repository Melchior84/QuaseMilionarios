export type UserRole = 'USER' | 'ORGANIZER' | 'ADMIN' | 'AUDITOR';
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
export type PaymentStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'REJECTED'
  | 'EXPIRED'
  | 'REFUNDED';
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

export interface PoolGroupItem {
  id: string;
  name: string;
  description?: string | null;
  active: boolean;
  createdAt?: string;
  _count?: {
    members: number;
    pools: number;
  };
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
  groups?: Array<{ id: string; name: string }>;
}

export interface TrustedDomain {
  id: string;
  domain: string;
  description?: string | null;
  active: boolean;
  createdAt: string;
  groups?: Array<{ id: string; name: string }>;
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
  groups?: Array<{ id: string; name: string }>;
}

export type PoolDrawStatus = 'SCHEDULED' | 'AWAITING_RESULT' | 'FINISHED';
export type DrawPrizeDestination = 'WALLET' | 'REINVEST';

export interface PoolDraw {
  id: string;
  poolId: string;
  sequence: number;
  drawReference: string;
  drawAt?: string | null;
  estimatedPrize?: number | null;
  status: PoolDrawStatus;
  drawnNumbers?: string | null;
  drawnNumbersList: string[];
  wonPrizeAmount: number;
  prizeDestination: DrawPrizeDestination;
  resultNotes?: string | null;
  resultRecordedAt?: string | null;
  gamesCount: number;
  ticketsCount: number;
  gamesCost?: number | null;
  bestHitsCount?: number | null;
}

export interface PoolGame {
  id: string;
  poolId: string;
  drawId?: string | null;
  label: string;
  numbers: string;
  numbersList?: string[];
  matchedNumbers?: string[];
  hitsCount?: number;
  combinationsCount?: number;
  gameCost?: number | null;
  createdAt: string;
  groups?: Array<{ id: string; name: string }>;
}

export interface PoolTicket {
  id: string;
  poolId: string;
  drawId?: string | null;
  title: string;
  fileUrl: string;
  mimeType: string;
  createdAt: string;
  groups?: Array<{ id: string; name: string }>;
}

export interface PrizeCreditSource {
  sourcePoolId: string;
  poolName: string;
  lotteryType: string;
  drawReference: string;
  creditKind?: 'PRIZE' | 'REFUND' | 'MIXED';
  prizeShare: number;
  refundCreditAmount?: number;
  usedAmount: number;
  availableAmount: number;
}

export interface AvailablePrizeCredits {
  totalAvailable: number;
  sources: PrizeCreditSource[];
}

export interface PrizeCreditUsageItem {
  id: string;
  sourcePoolId: string;
  amount: number;
  isCrossOrganizer?: boolean;
  settledAt?: string | null;
  sourcePool?: {
    id: string;
    name: string;
    lotteryType: string;
    drawReference: string;
    createdBy?: {
      id: string;
      name: string;
      displayName?: string | null;
    };
  };
}

export interface PoolParticipation {
  id: string;
  poolId: string;
  userId: string;
  quotas: number;
  totalAmount: number;
  prizeCreditUsed?: number;
  pixAmountDue?: number;
  refundedAt?: string | null;
  refundReason?: string | null;
  refundCreditAmount?: number;
  canWithdrawByRegret?: boolean;
  regretDeadlineAt?: string | null;
  prizeCreditUsages?: PrizeCreditUsageItem[];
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
    createdBy?: {
      id: string;
      name: string;
      displayName?: string | null;
    };
  };
}

export interface PoolSummary {
  id: string;
  name: string;
  lotteryType: string;
  drawReference: string;
  drawAt: string;
  plannedDrawsCount?: number;
  completedDrawsCount?: number;
  reinvestedPrizeTotal?: number;
  activeDraw?: {
    id: string;
    sequence: number;
    drawReference: string;
    drawAt?: string | null;
    estimatedPrize?: number | null;
    status: PoolDrawStatus;
  } | null;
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
  groupId?: string | null;
  group?: { id: string; name: string } | null;
  groups?: Array<{ id: string; name: string }>;
  createdAt: string;
  createdBy: {
    id: string;
    name: string;
    displayName?: string | null;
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
  creditUsedAmount?: number;
  remainingPrizeToPay?: number;
  creditUsedTargets?: Array<{
    usageId?: string;
    poolId: string;
    poolName: string;
    drawReference: string;
    amount: number;
    paymentStatus: PaymentStatus;
    isCrossOrganizer?: boolean;
    targetOrganizerId?: string;
    targetOrganizerName?: string;
    targetOrganizerPixKey?: string | null;
    settledAt?: string | null;
  }>;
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
  myPrizeCreditUsed?: number;
  myRemainingPrizeShare?: number | null;
  myPrizePaid?: boolean;
  myPrizePaidAt?: string | null;
  myRegretCount?: number;
  isBlockedByRegretLimit?: boolean;
  prizeDistribution?: PrizeDistributionItem[];
  resultRecordedAt?: string | null;
  bestHitsCount?: number | null;
  totalGamesCost?: number | null;
  walletPrizeTotal?: number;
  draws?: PoolDraw[];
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
  groups?: Array<{ id: string; name: string }>;
}

export interface AuditLogsResponse {
  items: AuditLogEntry[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  tables: string[];
}

export type WithdrawalStatus = 'PENDING' | 'PAID' | 'CANCELLED';

export type WalletStatementType =
  | 'PRIZE_EARNED'
  | 'REFUND_CREDIT'
  | 'CREDIT_USED'
  | 'CREDIT_REFUNDED'
  | 'WITHDRAWAL_REQUESTED'
  | 'PRIZE_PAID';

export interface WalletStatementEntry {
  id: string;
  type: WalletStatementType;
  amount: number;
  direction: 'CREDIT' | 'DEBIT' | 'NEUTRAL';
  title: string;
  subtitle: string;
  statusLabel?: string;
  poolId?: string;
  poolName?: string;
  createdAt: string;
  groups?: Array<{ id: string; name: string }>;
}

export interface PrizeWithdrawalRequestItem {
  id: string;
  userId?: string;
  sourcePoolId: string;
  amount: number;
  pixKey: string;
  notes?: string | null;
  adminNotes?: string | null;
  status: WithdrawalStatus;
  processedAt?: string | null;
  createdAt: string;
  user?: {
    id: string;
    name: string;
    displayName?: string | null;
    email: string;
    whatsappPhone?: string | null;
    pixKey?: string | null;
  };
  sourcePool: {
    id: string;
    name: string;
    lotteryType: string;
    drawReference: string;
    createdBy?: {
      id: string;
      name: string;
      displayName?: string | null;
    };
  };
  processedBy?: {
    id: string;
    name: string;
    displayName?: string | null;
  } | null;
}

export interface MyWalletResponse {
  pixKey: string | null;
  summary: {
    totalAvailable: number;
    totalEarned: number;
    totalRefundedCredits?: number;
    totalUsedInCredits: number;
    totalPendingWithdrawal: number;
    totalWithdrawn: number;
  };
  availableSources: Array<
    PrizeCreditSource & { pendingWithdrawalAmount?: number }
  >;
  withdrawalRequests: PrizeWithdrawalRequestItem[];
  statement: WalletStatementEntry[];
}

export interface OrganizerContact {
  id: string;
  name: string;
  displayName?: string | null;
  email: string;
  whatsappPhone?: string | null;
  pixKey?: string | null;
}

export interface OrganizerSettlementItem {
  id: string;
  amount: number;
  createdAt: string;
  settledAt?: string | null;
  settledBy?: {
    id: string;
    name: string;
    displayName?: string | null;
  } | null;
  participationStatus: PaymentStatus;
  participant: {
    id: string;
    name: string;
    displayName?: string | null;
    email: string;
  };
  fromOrganizer: OrganizerContact;
  toOrganizer: OrganizerContact;
  sourcePool: {
    id: string;
    name: string;
    lotteryType: string;
    drawReference: string;
    createdBy?: {
      id: string;
      name: string;
      displayName?: string | null;
    };
  };
  targetPool: {
    id: string;
    name: string;
    lotteryType: string;
    drawReference: string;
  };
}

export interface OrganizerSettlementPair {
  fromOrganizer: OrganizerContact;
  toOrganizer: OrganizerContact;
  totalPendingAmount: number;
  itemsCount: number;
}

export interface OrganizerSettlementsResponse {
  totalPendingCount: number;
  totalPendingAmount: number;
  pendingPairs: OrganizerSettlementPair[];
  items: OrganizerSettlementItem[];
}

export interface DrawResultLinkedPool {
  id: string;
  name: string;
  drawReference: string;
  status: PoolStatus;
  wonPrizeAmount?: number | null;
  gamesCount: number;
  bestHitsCount: number;
  organizer?: {
    id: string;
    name: string;
    displayName?: string | null;
  } | null;
  userParticipates?: boolean;
  myConfirmedQuotas?: number;
}

export interface DrawResultItem {
  id: string;
  lotteryType: string;
  drawReference: string;
  drawKey: string;
  drawDate?: string | null;
  drawnNumbers: string;
  drawnNumbersList: string[];
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
  recordedBy?: {
    id: string;
    name: string;
    displayName?: string | null;
  } | null;
  linkedPools: DrawResultLinkedPool[];
  userParticipatesInAnyPool?: boolean;
}

export type SubscriptionTier = 'PARTICIPANT' | 'ORGANIZER';
export type BillingInterval = 'MONTHLY' | 'ANNUAL';
export type SubscriptionStatus =
  | 'TRIAL'
  | 'ACTIVE'
  | 'PAST_DUE'
  | 'CANCELLED'
  | 'EXPIRED'
  | 'EXEMPT';
export type InvoiceStatus =
  | 'PENDING'
  | 'PAID'
  | 'FAILED'
  | 'REFUNDED'
  | 'CANCELLED';

export interface SubscriptionPlanItem {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  tier: SubscriptionTier;
  interval: BillingInterval;
  priceCents: number;
  durationDays: number;
  active: boolean;
  sortOrder: number;
}

export interface BillingPublicPlansResponse {
  monetizationEnabled: boolean;
  freeTrialDays: number;
  freeModeNotice?: string | null;
  plans: SubscriptionPlanItem[];
}

export interface SubscriptionInvoiceItem {
  id: string;
  subscriptionId: string;
  userId: string;
  amountCents: number;
  status: InvoiceStatus;
  paymentMethod?: string | null;
  provider: string;
  checkoutUrl?: string | null;
  pixCopyPaste?: string | null;
  dueAt?: string | null;
  paidAt?: string | null;
  createdAt: string;
}

export interface UserSubscriptionItem {
  id: string;
  userId: string;
  planId?: string | null;
  tier: SubscriptionTier;
  status: SubscriptionStatus;
  currentPeriodStart?: string | null;
  currentPeriodEnd?: string | null;
  cancelAtPeriodEnd: boolean;
  provider?: string | null;
  exemptReason?: string | null;
  createdAt: string;
  updatedAt: string;
  plan?: SubscriptionPlanItem | null;
  user?: {
    id: string;
    name: string;
    displayName?: string | null;
    email: string;
    role: UserRole;
  };
}

export interface MyBillingStatusResponse {
  monetizationEnabled: boolean;
  freeTrialDays: number;
  freeModeNotice?: string | null;
  accessSource: 'FREE_MODE' | 'ROLE' | 'EXEMPT' | 'ACTIVE' | 'TRIAL' | 'NONE';
  hasParticipantAccess: boolean;
  hasOrganizerAccess: boolean;
  subscription?: UserSubscriptionItem | null;
  invoices: SubscriptionInvoiceItem[];
  plans: SubscriptionPlanItem[];
}

export interface AdminBillingOverviewResponse {
  config: {
    monetizationEnabled: boolean;
    freeTrialDays: number;
    freeModeNotice?: string | null;
  };
  plans: SubscriptionPlanItem[];
  stats: {
    activeCount: number;
    exemptCount: number;
    trialCount: number;
    totalRecords: number;
    estimatedMrrCents: number;
  };
  subscriptions: UserSubscriptionItem[];
}
