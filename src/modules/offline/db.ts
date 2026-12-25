// src/modules/offline/db.ts
'use client';

import Dexie, { type EntityTable } from 'dexie';

export type WorkspaceMode = 'SANDBOX' | 'AUTHENTICATED';

export interface LocalWorkspaceMeta {
  id: 'active_workspace';
  mode: WorkspaceMode;
  businessType?: 'AGENCY' | 'BUSINESS';
  organizationId: string;
  organizationName: string;
  planTier: 'FREE' | 'PRO';
  lastSyncedAt: string | null;
  lockedSiteId?: string | null;
  signingKey?: CryptoKey; // private key, cannot be exported
  gracePeriodMins?: number; // copied from organization settings at pairing
}

export interface LocalEmployee {
  id: string;
  organizationId: string;
  employeeCode: string;
  firstName: string;
  lastName: string;
  pin?: string | null; // demo samples only
  pinHash?: string | null;
  faceDescriptor?: number[] | null; // Reserved for future PRO face recognition
  sssNo?: string | null;
  philhealthNo?: string | null;
  pagibigNo?: string | null;
  tin?: string | null;
  isActive: boolean;
  dateHired?: string | null;
  employmentStatus: string;
  restDays: string;
}

export interface LocalClientCompany {
  id: string;
  organizationId: string;
  name: string;
  address?: string | null;
  tin?: string | null;
  isActive: boolean;
}

export interface LocalClientSite {
  id: string;
  organizationId: string;
  companyId: string;
  siteName: string;
  requiredStaffPerShift: number;
  requiresReliever: boolean;
  isActive: boolean;
  dailyRate: string;
  ecolaDaily: string;
  isMinimumWage: boolean;
}

export interface LocalDtrEntry {
  id: string;
  organizationId: string;
  employeeId: string;
  siteId: string;
  shiftStart: string; // ISO string
  shiftEnd: string;   // ISO string
  isRestDay: boolean;
  breakMinutes: number;
  otStatus: 'APPROVED' | 'PENDING' | 'REJECTED';
  appliedDailyRate: string;
  appliedEcolaDaily: string;
  status: 'DRAFT' | 'APPROVED';
  source: 'ADMIN' | 'GUARD_PORTAL' | 'KIOSK_PORTAL' | 'SANDBOX';
  gpsLat?: number | null;
  gpsLng?: number | null;
  selfieDataUrl?: string | null;
  isQuarantined?: boolean;
  scheduledStart?: string | null;
  actualTimeIn?: string | null;
  minutesLate?: number;
  graceMinutes?: number;
}

export interface LocalLeaveEntry {
  id: string;
  organizationId: string;
  employeeId: string;
  leaveType: string;
  paid: boolean;
  startDate: string;
  endDate: string;
}

export interface OutboxMutation {
  id: string;
  sequence: number;
  organizationId: string;
  entityType: 'EMPLOYEE' | 'SITE' | 'DTR_ENTRY' | 'LEAVE_ENTRY' | 'GUARD_PUNCH';
  operation: 'CREATE' | 'UPDATE' | 'DELETE';
  recordId: string;
  payload: Record<string, unknown>;
  prevHash: string;
  payloadHash: string;
  chainHash: string;
  hmacSignature: string;
  status: 'PENDING' | 'SYNCED' | 'QUARANTINED';
  createdAt: string;
}

class PhPayrollOfflineDB extends Dexie {
  workspaceMeta!: EntityTable<LocalWorkspaceMeta, 'id'>;
  companies!: EntityTable<LocalClientCompany, 'id'>;
  sites!: EntityTable<LocalClientSite, 'id'>;
  employees!: EntityTable<LocalEmployee, 'id'>;
  dtrEntries!: EntityTable<LocalDtrEntry, 'id'>;
  leaveEntries!: EntityTable<LocalLeaveEntry, 'id'>;
  outbox!: EntityTable<OutboxMutation, 'id'>;

  constructor() {
    super('phpayroll_local_v1');

    this.version(1).stores({
      workspaceMeta: 'id, mode, organizationId',
      companies: 'id, organizationId, isActive',
      sites: 'id, organizationId, companyId, isActive',
      employees: 'id, organizationId, employeeCode, isActive',
      dtrEntries: 'id, organizationId, employeeId, siteId, shiftStart, status, isQuarantined',
      leaveEntries: 'id, organizationId, employeeId, startDate',
      outbox: 'id, sequence, organizationId, entityType, recordId, status, createdAt',
    });
  }
}

export const offlineDb = new PhPayrollOfflineDB();
