export type UserRole = 'USER' | 'ADMIN';
export type ApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type PoolStatus = 'OPEN' | 'CLOSED' | 'FINISHED' | 'CANCELLED';
export type PaymentStatus = 'PENDING' | 'CONFIRMED' | 'REJECTED';

export interface AppUser {
  id: string;
  authUserId: string;
  name: string;
  email: string;
  role: UserRole;
  approvalStatus: ApprovalStatus;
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

export interface PoolGame {
  id: string;
  poolId: string;
  label: string;
  numbers: string;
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
    email: string;
  };
  confirmedBy?: {
    id: string;
    name: string;
  } | null;
  pool?: {
    id: string;
    name: string;
    lotteryType: string;
    drawReference: string;
    quotaPrice: number;
  };
}

export interface PoolSummary {
  id: string;
  name: string;
  lotteryType: string;
  drawReference: string;
  drawAt: string;
  prizeAmount: number;
  quotaPrice: number;
  pixPayload: string;
  pixReceiverName?: string | null;
  description?: string | null;
  status: PoolStatus;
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
    pendingPaymentsCount?: number;
    gamesCount?: number;
    ticketsCount?: number;
  };
  myParticipations: PoolParticipation[];
}

export interface PoolDetail extends PoolSummary {
  games: PoolGame[];
  tickets: PoolTicket[];
  confirmedParticipants: PoolParticipation[];
  allParticipations?: PoolParticipation[];
}
