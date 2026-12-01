export type DistributionMode = 'percent' | 'fixed';

export type DocumentStatus = 'draft' | 'signed';

export type RemainderRule = '' | 'proportional_heirs' | 'reserve_regulatory' | 'charity_goodwill';

export type LegacyLifecycleStage =
  | 'ACTIVE'
  | 'PRESENCE_CHECK'
  | 'WAITING_EVIDENCE'
  | 'VERIFIED_EVENT'
  | 'INHERITANCE_PROCESS'
  | 'PARTIAL_COMPLETION'
  | 'FINAL_RECONCILIATION'
  | 'CLOSED';

export interface BeneficiaryEntry {
  id: string;
  fullName: string;
  zionAccountId: string;
  email: string;
  phone: string;
  roleNote: string;
  atShare: string;
  acShare: string;
  backupFullName: string;
  backupContact: string;
}

export interface AssetCategoryBreakdown {
  freeAssets: number;
  nodes: number;
  staking: number;
  investProjects: number;
  restrictedAssets: number;
  total: number;
}

export interface EricAdamAssetAnalysis {
  syncedAt: string;
  altynToken: AssetCategoryBreakdown;
  altynCoin: AssetCategoryBreakdown;
}

export interface DigitalLegacyFormState {
  // Block 0: System-generated Document Metadata (read-only)
  documentNumber: string;
  versionNumber: number;
  createdDate: string;

  // Block 1: Testator (manual, starts empty)
  ownerFullName: string;
  ownerZionId: string;
  ownerEmail: string;
  ownerPhone: string;
  personalMessage: string;

  // Block 2: Assets & Scope
  distributionMode: DistributionMode;
  atCustomCap: string;
  acCustomCap: string;
  includeFutureAccruals: boolean;
  preserveObligationsRule: boolean;

  // Block 3: Beneficiaries, Backup Beneficiaries & Remainder Rule
  beneficiaries: BeneficiaryEntry[];
  remainderRule: RemainderRule;
  confirmExceptionsRule20: boolean;

  // Block 4: 180-Day Presence Check, ERIC/ADAM Roles & Node Mode
  ericExtraContactNote: string;
  confirmActivationRule: boolean;

  // Block 5: Electronic Signature (manual, starts empty)
  signatureFullName: string;
  signatureKey: string;
  confirmSmartContractAudit: boolean;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  stage: string;
  actor: string;
  action: string;
  operationId?: string;
}

export interface SignedReceipt {
  signedAt: string;
  documentCode: string;
  versionLabel: string;
  signatureHash: string;
  assetSnapshot: EricAdamAssetAnalysis;
  snapshot: DigitalLegacyFormState;
}

export type ValidationErrors = Record<string, string>;

export function formatRussianTimestamp(date: Date = new Date()): string {
  return date.toLocaleString('ru-RU', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDocumentCode(versionNumber: number, date: Date = new Date()): string {
  const year = date.getFullYear();
  return `DL2-${year}-001 · v${versionNumber}.0`;
}

export function createInitialEricAdamAnalysis(now: Date = new Date()): EricAdamAssetAnalysis {
  return {
    syncedAt: formatRussianTimestamp(now),
    altynToken: {
      freeAssets: 460.0,
      nodes: 720.0,
      staking: 480.0,
      investProjects: 340.0,
      restrictedAssets: 60.0,
      total: 2060.0,
    },
    altynCoin: {
      freeAssets: 125.5,
      nodes: 195.0,
      staking: 145.0,
      investProjects: 154.5,
      restrictedAssets: 30.0,
      total: 650.0,
    },
  };
}

export function createEmptyBeneficiary(): BeneficiaryEntry {
  return {
    id: `ben-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    fullName: '',
    zionAccountId: '',
    email: '',
    phone: '',
    roleNote: '',
    atShare: '',
    acShare: '',
    backupFullName: '',
    backupContact: '',
  };
}

export function createEmptyLegacyFormState(
  versionNumber: number = 1,
  now: Date = new Date()
): DigitalLegacyFormState {
  return {
    documentNumber: formatDocumentCode(versionNumber, now),
    versionNumber,
    createdDate: formatRussianTimestamp(now),
    ownerFullName: '',
    ownerZionId: '',
    ownerEmail: '',
    ownerPhone: '',
    personalMessage: '',
    distributionMode: 'percent',
    atCustomCap: '',
    acCustomCap: '',
    includeFutureAccruals: false,
    preserveObligationsRule: false,
    beneficiaries: [createEmptyBeneficiary()],
    remainderRule: '',
    confirmExceptionsRule20: false,
    ericExtraContactNote: '',
    confirmActivationRule: false,
    signatureFullName: '',
    signatureKey: '',
    confirmSmartContractAudit: false,
  };
}
