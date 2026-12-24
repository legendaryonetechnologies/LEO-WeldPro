import { create } from 'zustand';
import { createSeedState, SCHEMA_VERSION } from '@/data/seedData';
import type {
  ActivityEntry,
  AppSettings,
  Branch,
  Client,
  Estimate,
  FabricationStage,
  FabricationTask,
  HandoverStatus,
  JobMeasurement,
  JobStage,
  LedgerMovementType,
  MaterialStock,
  ModuleKey,
  PaymentEntry,
  PurchaseBillingRecord,
  QualityRecord,
  StaffMember,
  StockLedgerEntry,
  Supplier,
  UserRole,
  WeldProState,
  Workstation,
} from '@/types/models';
import {
  calculateBillingTotals,
  calculateEstimateTotals,
  deriveStockStatus,
  generateNextRefId,
  roundINR,
} from '@/utils/calculations';
import { createId } from '@/utils/formatters';

const STORAGE_KEY = 'leo_weldpro_state_v1';

interface ActionResult<T = void> {
  ok: boolean;
  error?: string;
  data?: T;
}

function loadInitialState(): WeldProState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedState();
    const parsed = JSON.parse(raw) as Partial<WeldProState>;
    if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== SCHEMA_VERSION) {
      return createSeedState();
    }
    const seed = createSeedState();
    return {
      ...seed,
      ...parsed,
      settings: {
        ...seed.settings,
        ...(parsed.settings ?? {}),
        refPrefixes: {
          ...seed.settings.refPrefixes,
          ...(parsed.settings?.refPrefixes ?? {}),
        },
        notifications: {
          ...seed.settings.notifications,
          ...(parsed.settings?.notifications ?? {}),
        },
        permissions: parsed.settings?.permissions ?? seed.settings.permissions,
      },
    };
  } catch {
    return createSeedState();
  }
}

function saveState(state: WeldProState): void {
  try {
    const snapshot: WeldProState = {
      schemaVersion: state.schemaVersion,
      activeRole: state.activeRole,
      activeBranchId: state.activeBranchId,
      settings: state.settings,
      branches: state.branches,
      staff: state.staff,
      clients: state.clients,
      suppliers: state.suppliers,
      workstations: state.workstations,
      jobs: state.jobs,
      estimates: state.estimates,
      materials: state.materials,
      stockLedger: state.stockLedger,
      fabricationTasks: state.fabricationTasks,
      qualityRecords: state.qualityRecords,
      billingRecords: state.billingRecords,
      activityLog: state.activityLog,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore quota errors gracefully in demo mode
  }
}

function getActorName(state: WeldProState): string {
  const match = state.staff.find((s) => s.role === state.activeRole && s.active);
  return match?.name ?? state.activeRole;
}

function makeActivity(
  state: WeldProState,
  entityType: ModuleKey | 'system',
  entityId: string,
  refId: string,
  action: string,
  summary: string
): ActivityEntry {
  return {
    id: createId('act'),
    entityType,
    entityId,
    refId,
    action,
    summary,
    actorRole: state.activeRole,
    actorName: getActorName(state),
    timestamp: new Date().toISOString(),
  };
}

export interface WeldProStore extends WeldProState {
  // Global session & settings
  setActiveRole: (role: UserRole) => void;
  setActiveBranch: (branchId: string) => void;
  updateSettings: (patch: Partial<AppSettings>) => void;
  toggleTheme: () => void;

  // Reference master data
  addClient: (client: Omit<Client, 'id'>) => ActionResult<Client>;
  addSupplier: (supplier: Omit<Supplier, 'id'>) => ActionResult<Supplier>;
  addStaff: (member: Omit<StaffMember, 'id'>) => ActionResult<StaffMember>;
  addBranch: (branch: Omit<Branch, 'id'>) => ActionResult<Branch>;
  addWorkstation: (ws: Omit<Workstation, 'id'>) => ActionResult<Workstation>;

  // 01 Jobs & Measurements
  createJob: (
    payload: Omit<JobMeasurement, 'id' | 'refId' | 'version' | 'revisions' | 'archived' | 'createdAt' | 'updatedAt' | 'createdBy' | 'reservedMaterialIds'>
  ) => ActionResult<JobMeasurement>;
  updateJob: (id: string, patch: Partial<JobMeasurement>, revisionNote?: string) => ActionResult;
  advanceJobStage: (id: string, stage: JobStage, note?: string) => ActionResult;
  archiveJob: (id: string, archived: boolean) => ActionResult;
  duplicateJob: (id: string) => ActionResult<JobMeasurement>;

  // 02 Estimate Builder
  createEstimate: (payload: Omit<Estimate, 'id' | 'refId' | 'archived' | 'createdAt' | 'updatedAt'>) => ActionResult<Estimate>;
  updateEstimate: (id: string, patch: Partial<Estimate>) => ActionResult;
  approveEstimate: (id: string) => ActionResult;
  archiveEstimate: (id: string, archived: boolean) => ActionResult;
  duplicateEstimate: (id: string) => ActionResult<Estimate>;

  // 03 Material Stock
  createMaterial: (payload: Omit<MaterialStock, 'id' | 'refId' | 'status' | 'archived' | 'createdAt' | 'updatedAt'>) => ActionResult<MaterialStock>;
  updateMaterial: (id: string, patch: Partial<MaterialStock>) => ActionResult;
  recordStockMovement: (input: {
    materialId: string;
    type: LedgerMovementType;
    qty: number;
    jobId?: string;
    note: string;
  }) => ActionResult;
  archiveMaterial: (id: string, archived: boolean) => ActionResult;

  // 04 Fabrication Queue
  createFabricationTask: (payload: Omit<FabricationTask, 'id' | 'refId' | 'archived' | 'createdAt' | 'updatedAt'>) => ActionResult<FabricationTask>;
  updateFabricationTask: (id: string, patch: Partial<FabricationTask>) => ActionResult;
  moveFabricationStage: (id: string, stage: FabricationStage, note?: string) => ActionResult;
  archiveFabricationTask: (id: string, archived: boolean) => ActionResult;

  // 05 Quality & Installation
  createQualityRecord: (payload: Omit<QualityRecord, 'id' | 'refId' | 'archived' | 'createdAt' | 'updatedAt'>) => ActionResult<QualityRecord>;
  updateQualityRecord: (id: string, patch: Partial<QualityRecord>) => ActionResult;
  updateHandoverStatus: (id: string, status: HandoverStatus, note?: string) => ActionResult;
  archiveQualityRecord: (id: string, archived: boolean) => ActionResult;

  // 06 Purchases & Billing
  createBillingRecord: (
    payload: Omit<PurchaseBillingRecord, 'id' | 'refId' | 'balance' | 'archived' | 'createdAt' | 'updatedAt'>
  ) => ActionResult<PurchaseBillingRecord>;
  createInvoiceFromEstimate: (estimateId: string) => ActionResult<PurchaseBillingRecord>;
  updateBillingRecord: (id: string, patch: Partial<PurchaseBillingRecord>) => ActionResult;
  recordBillingPayment: (billingId: string, entry: Omit<PaymentEntry, 'id'>) => ActionResult;
  voidBillingRecord: (id: string, reason: string) => ActionResult;
  archiveBillingRecord: (id: string, archived: boolean) => ActionResult;

  // Backup / Reset
  restoreFromBackup: (data: WeldProState) => ActionResult;
  resetDemoData: () => void;
}

const initialState = loadInitialState();

export const useWeldProStore = create<WeldProStore>((set, get) => {
  const commit = (updater: (s: WeldProState) => Partial<WeldProState>) => {
    set((current) => {
      const patch = updater(current);
      const next = { ...current, ...patch };
      saveState(next);
      return patch;
    });
  };

  return {
    ...initialState,

    setActiveRole: (role) => {
      commit((s) => ({
        activeRole: role,
        activityLog: [
          makeActivity({ ...s, activeRole: role }, 'system', role, 'ROLE', 'Switched Role', `Active demo persona switched to ${role}`),
          ...s.activityLog,
        ].slice(0, 200),
      }));
    },

    setActiveBranch: (branchId) => {
      commit(() => ({ activeBranchId: branchId }));
    },

    updateSettings: (patch) => {
      commit((s) => ({
        settings: { ...s.settings, ...patch },
        activityLog: [
          makeActivity(s, 'settings', 'settings', 'CONFIG', 'Settings Updated', 'Workshop settings updated locally'),
          ...s.activityLog,
        ].slice(0, 200),
      }));
    },

    toggleTheme: () => {
      commit((s) => ({
        settings: {
          ...s.settings,
          theme: s.settings.theme === 'dark' ? 'light' : 'dark',
        },
      }));
    },

    addClient: (client) => {
      const created: Client = { ...client, id: createId('cl') };
      commit((s) => ({
        clients: [created, ...s.clients],
        activityLog: [makeActivity(s, 'jobs', created.id, created.code, 'Client Added', `Added client ${created.name}`), ...s.activityLog].slice(0, 200),
      }));
      return { ok: true, data: created };
    },

    addSupplier: (supplier) => {
      const created: Supplier = { ...supplier, id: createId('sup') };
      commit((s) => ({
        suppliers: [created, ...s.suppliers],
        activityLog: [makeActivity(s, 'billing', created.id, created.code, 'Supplier Added', `Added supplier ${created.name}`), ...s.activityLog].slice(0, 200),
      }));
      return { ok: true, data: created };
    },

    addStaff: (member) => {
      const created: StaffMember = { ...member, id: createId('st') };
      commit((s) => ({
        staff: [...s.staff, created],
        activityLog: [makeActivity(s, 'settings', created.id, 'STAFF', 'Staff Added', `Added staff member ${created.name}`), ...s.activityLog].slice(0, 200),
      }));
      return { ok: true, data: created };
    },

    addBranch: (branch) => {
      const created: Branch = { ...branch, id: createId('br') };
      commit((s) => ({
        branches: [...s.branches, created],
        activityLog: [makeActivity(s, 'settings', created.id, created.code, 'Branch Added', `Added branch ${created.name}`), ...s.activityLog].slice(0, 200),
      }));
      return { ok: true, data: created };
    },

    addWorkstation: (ws) => {
      const created: Workstation = { ...ws, id: createId('ws') };
      commit((s) => ({
        workstations: [...s.workstations, created],
        activityLog: [makeActivity(s, 'fabrication', created.id, created.code, 'Workstation Added', `Added workstation ${created.name}`), ...s.activityLog].slice(0, 200),
      }));
      return { ok: true, data: created };
    },

    createJob: (payload) => {
      const s = get();
      if (!payload.jobName.trim()) return { ok: false, error: 'Job name is required.' };
      if (!payload.clientId) return { ok: false, error: 'Client is required.' };
      if (payload.length < 0 || payload.width < 0 || payload.height < 0) {
        return { ok: false, error: 'Dimensions must be nonnegative.' };
      }
      const now = new Date().toISOString();
      const refId = generateNextRefId(s.settings.refPrefixes.job, s.jobs.map((j) => j.refId));
      const actor = getActorName(s);
      const created: JobMeasurement = {
        ...payload,
        id: createId('job'),
        refId,
        version: 1,
        reservedMaterialIds: [],
        revisions: [
          {
            version: 1,
            note: 'Initial measurement recorded',
            length: payload.length,
            width: payload.width,
            height: payload.height,
            unit: payload.unit,
            updatedBy: actor,
            timestamp: now,
          },
        ],
        archived: false,
        createdAt: now,
        updatedAt: now,
        createdBy: actor,
      };
      commit((curr) => ({
        jobs: [created, ...curr.jobs],
        activityLog: [makeActivity(curr, 'jobs', created.id, created.refId, 'Created', `Created job ${created.jobName}`), ...curr.activityLog].slice(0, 200),
      }));
      return { ok: true, data: created };
    },

    updateJob: (id, patch, revisionNote) => {
      const s = get();
      const existing = s.jobs.find((j) => j.id === id);
      if (!existing) return { ok: false, error: 'Job not found.' };
      if ((patch.length !== undefined && patch.length < 0) || (patch.width !== undefined && patch.width < 0) || (patch.height !== undefined && patch.height < 0)) {
        return { ok: false, error: 'Dimensions cannot be negative.' };
      }
      const now = new Date().toISOString();
      const dimsChanged =
        (patch.length !== undefined && patch.length !== existing.length) ||
        (patch.width !== undefined && patch.width !== existing.width) ||
        (patch.height !== undefined && patch.height !== existing.height) ||
        (patch.unit !== undefined && patch.unit !== existing.unit);

      const nextVersion = dimsChanged ? existing.version + 1 : existing.version;
      const nextRevisions = dimsChanged
        ? [
            ...existing.revisions,
            {
              version: nextVersion,
              note: revisionNote?.trim() || 'Dimension revision recorded',
              length: patch.length ?? existing.length,
              width: patch.width ?? existing.width,
              height: patch.height ?? existing.height,
              unit: patch.unit ?? existing.unit,
              updatedBy: getActorName(s),
              timestamp: now,
            },
          ]
        : existing.revisions;

      commit((curr) => ({
        jobs: curr.jobs.map((j) =>
          j.id === id ? { ...j, ...patch, version: nextVersion, revisions: nextRevisions, updatedAt: now } : j
        ),
        activityLog: [
          makeActivity(
            curr,
            'jobs',
            id,
            existing.refId,
            dimsChanged ? `Revised v${nextVersion}` : 'Updated',
            dimsChanged ? `Updated measurements (v${nextVersion}) on ${existing.refId}` : `Updated details on ${existing.refId}`
          ),
          ...curr.activityLog,
        ].slice(0, 200),
      }));
      return { ok: true };
    },

    advanceJobStage: (id, stage, note) => {
      const s = get();
      const existing = s.jobs.find((j) => j.id === id);
      if (!existing) return { ok: false, error: 'Job not found.' };
      const now = new Date().toISOString();
      commit((curr) => ({
        jobs: curr.jobs.map((j) => (j.id === id ? { ...j, stage, updatedAt: now } : j)),
        activityLog: [
          makeActivity(curr, 'jobs', id, existing.refId, `Stage → ${stage}`, note || `${existing.refId} moved from ${existing.stage} to ${stage}`),
          ...curr.activityLog,
        ].slice(0, 200),
      }));
      return { ok: true };
    },

    archiveJob: (id, archived) => {
      const s = get();
      const existing = s.jobs.find((j) => j.id === id);
      if (!existing) return { ok: false, error: 'Job not found.' };
      commit((curr) => ({
        jobs: curr.jobs.map((j) => (j.id === id ? { ...j, archived, updatedAt: new Date().toISOString() } : j)),
        activityLog: [makeActivity(curr, 'jobs', id, existing.refId, archived ? 'Archived' : 'Restored', `${archived ? 'Archived' : 'Restored'} job ${existing.refId}`), ...curr.activityLog].slice(0, 200),
      }));
      return { ok: true };
    },

    duplicateJob: (id) => {
      const s = get();
      const existing = s.jobs.find((j) => j.id === id);
      if (!existing) return { ok: false, error: 'Job not found.' };
      return get().createJob({
        jobName: `${existing.jobName} (Copy)`,
        clientId: existing.clientId,
        itemType: existing.itemType,
        length: existing.length,
        width: existing.width,
        height: existing.height,
        unit: existing.unit,
        drawingNote: existing.drawingNote,
        installationSite: existing.installationSite,
        branchId: existing.branchId,
        stage: 'Draft',
        priority: existing.priority,
        dueDate: existing.dueDate,
        targetQty: existing.targetQty,
        acceptedQty: 0,
        rejectedQty: 0,
        heldQty: 0,
        attachments: [],
      });
    },

    createEstimate: (payload) => {
      const s = get();
      if (!payload.jobId) return { ok: false, error: 'Linked job is required.' };
      if (payload.materialQty < 0 || payload.quantity < 0 || payload.rate < 0 || payload.labourHours < 0) {
        return { ok: false, error: 'Numeric estimate values cannot be negative.' };
      }
      const now = new Date().toISOString();
      const refId = generateNextRefId(s.settings.refPrefixes.estimate, s.estimates.map((e) => e.refId));
      const created: Estimate = {
        ...payload,
        id: createId('est'),
        refId,
        archived: false,
        createdAt: now,
        updatedAt: now,
      };
      commit((curr) => ({
        estimates: [created, ...curr.estimates],
        jobs: curr.jobs.map((j) =>
          j.id === payload.jobId && (j.stage === 'Draft' || j.stage === 'Measured' || j.stage === 'Spec Approved')
            ? { ...j, stage: 'Quoted', updatedAt: now }
            : j
        ),
        activityLog: [makeActivity(curr, 'estimates', created.id, created.refId, 'Created', `Created estimate ${created.refId}`), ...curr.activityLog].slice(0, 200),
      }));
      return { ok: true, data: created };
    },

    updateEstimate: (id, patch) => {
      const s = get();
      const existing = s.estimates.find((e) => e.id === id);
      if (!existing) return { ok: false, error: 'Estimate not found.' };
      if (existing.status === 'Approved' && patch.status !== 'Superseded' && patch.status !== 'Rejected') {
        // Keep historical snapshot intact
      }
      commit((curr) => ({
        estimates: curr.estimates.map((e) => (e.id === id ? { ...e, ...patch, updatedAt: new Date().toISOString() } : e)),
        activityLog: [makeActivity(curr, 'estimates', id, existing.refId, 'Updated', `Updated estimate ${existing.refId}`), ...curr.activityLog].slice(0, 200),
      }));
      return { ok: true };
    },

    approveEstimate: (id) => {
      const s = get();
      const existing = s.estimates.find((e) => e.id === id);
      if (!existing) return { ok: false, error: 'Estimate not found.' };
      const totals = calculateEstimateTotals(existing);
      const now = new Date().toISOString();
      const actor = getActorName(s);
      commit((curr) => ({
        estimates: curr.estimates.map((e) => {
          if (e.id === id) {
            return {
              ...e,
              status: 'Approved',
              approvedSnapshot: {
                subtotal: totals.lineSubtotal,
                taxAmount: totals.taxAmount,
                total: totals.grandTotal,
                approvedAt: now,
                approvedBy: actor,
              },
              updatedAt: now,
            };
          }
          if (e.jobId === existing.jobId && e.status === 'Approved') {
            return { ...e, status: 'Superseded', updatedAt: now };
          }
          return e;
        }),
        jobs: curr.jobs.map((j) =>
          j.id === existing.jobId && ['Draft', 'Measured', 'Spec Approved', 'Quoted'].includes(j.stage)
            ? { ...j, stage: 'Approved', updatedAt: now }
            : j
        ),
        activityLog: [
          makeActivity(curr, 'estimates', id, existing.refId, 'Approved', `Approved ${existing.refId} (snapshot ₹${totals.grandTotal.toLocaleString('en-IN')}); job moved to Approved`),
          ...curr.activityLog,
        ].slice(0, 200),
      }));
      return { ok: true };
    },

    archiveEstimate: (id, archived) => {
      const s = get();
      const existing = s.estimates.find((e) => e.id === id);
      if (!existing) return { ok: false, error: 'Estimate not found.' };
      commit((curr) => ({
        estimates: curr.estimates.map((e) => (e.id === id ? { ...e, archived, updatedAt: new Date().toISOString() } : e)),
        activityLog: [makeActivity(curr, 'estimates', id, existing.refId, archived ? 'Archived' : 'Restored', `${archived ? 'Archived' : 'Restored'} ${existing.refId}`), ...curr.activityLog].slice(0, 200),
      }));
      return { ok: true };
    },

    duplicateEstimate: (id) => {
      const s = get();
      const existing = s.estimates.find((e) => e.id === id);
      if (!existing) return { ok: false, error: 'Estimate not found.' };
      return get().createEstimate({
        jobId: existing.jobId,
        materialQty: existing.materialQty,
        materialUnit: existing.materialUnit,
        quantity: existing.quantity,
        rate: existing.rate,
        labourHours: existing.labourHours,
        labourRate: existing.labourRate,
        finish: existing.finish,
        finishCost: existing.finishCost,
        transport: existing.transport,
        discount: existing.discount,
        taxRate: existing.taxRate,
        validUntil: existing.validUntil,
        status: 'Draft',
        notes: existing.notes,
        lineItems: existing.lineItems.map((l) => ({ ...l, id: createId('li') })),
      });
    },

    createMaterial: (payload) => {
      const s = get();
      if (!payload.metalSku.trim()) return { ok: false, error: 'Metal SKU is required.' };
      const duplicate = s.materials.some((m) => m.metalSku.toLowerCase() === payload.metalSku.trim().toLowerCase() && !m.archived);
      if (duplicate) return { ok: false, error: `SKU "${payload.metalSku}" already exists.` };
      if (payload.available < 0 || payload.lengthWeight < 0) {
        return { ok: false, error: 'Quantities cannot be negative.' };
      }
      const now = new Date().toISOString();
      const refId = generateNextRefId(s.settings.refPrefixes.material, s.materials.map((m) => m.refId));
      const status = deriveStockStatus(payload);
      const created: MaterialStock = {
        ...payload,
        id: createId('mat'),
        refId,
        status,
        archived: false,
        createdAt: now,
        updatedAt: now,
      };
      const openingEntry: StockLedgerEntry = {
        id: createId('sl'),
        materialId: created.id,
        type: 'Receipt',
        qty: created.available,
        unit: created.unit,
        batchLot: created.batchLot,
        note: 'Opening balance recorded on item creation',
        timestamp: now,
        actorName: getActorName(s),
        actorRole: s.activeRole,
      };
      commit((curr) => ({
        materials: [created, ...curr.materials],
        stockLedger: [openingEntry, ...curr.stockLedger],
        activityLog: [makeActivity(curr, 'materials', created.id, created.refId, 'Created', `Added material ${created.metalSku}`), ...curr.activityLog].slice(0, 200),
      }));
      return { ok: true, data: created };
    },

    updateMaterial: (id, patch) => {
      const s = get();
      const existing = s.materials.find((m) => m.id === id);
      if (!existing) return { ok: false, error: 'Material not found.' };
      const merged = { ...existing, ...patch };
      merged.status = deriveStockStatus(merged);
      merged.updatedAt = new Date().toISOString();
      commit((curr) => ({
        materials: curr.materials.map((m) => (m.id === id ? merged : m)),
        activityLog: [makeActivity(curr, 'materials', id, existing.refId, 'Updated', `Updated metadata for ${existing.metalSku}`), ...curr.activityLog].slice(0, 200),
      }));
      return { ok: true };
    },

    recordStockMovement: ({ materialId, type, qty, jobId, note }) => {
      const s = get();
      const mat = s.materials.find((m) => m.id === materialId);
      if (!mat) return { ok: false, error: 'Material not found.' };
      if (!Number.isFinite(qty) || qty <= 0) return { ok: false, error: 'Quantity must be greater than zero.' };

      let available = mat.available;
      let reserved = mat.reserved;
      let scrap = mat.scrap;
      let offcutQty = mat.offcutQty;
      let lengthWeight = mat.lengthWeight;

      if (type === 'Receipt') {
        available += qty;
        lengthWeight += qty;
      } else if (type === 'Reserve') {
        if (qty > available) return { ok: false, error: `Insufficient available stock (${available} ${mat.unit} available).` };
        available -= qty;
        reserved += qty;
      } else if (type === 'Release') {
        if (qty > reserved) return { ok: false, error: `Only ${reserved} ${mat.unit} is currently reserved.` };
        reserved -= qty;
        available += qty;
      } else if (type === 'Issue') {
        if (reserved >= qty) {
          reserved -= qty;
        } else {
          const fromAvail = qty - reserved;
          if (fromAvail > available) {
            return { ok: false, error: `Insufficient stock (${available} available, ${reserved} reserved).` };
          }
          reserved = 0;
          available -= fromAvail;
        }
        lengthWeight = Math.max(0, lengthWeight - qty);
      } else if (type === 'Return') {
        available += qty;
        lengthWeight += qty;
      } else if (type === 'Offcut') {
        offcutQty += qty;
      } else if (type === 'Scrap') {
        if (qty > available + offcutQty) {
          return { ok: false, error: `Cannot scrap ${qty} ${mat.unit} (exceeds available + offcuts).` };
        }
        if (offcutQty >= qty) {
          offcutQty -= qty;
        } else {
          const rem = qty - offcutQty;
          offcutQty = 0;
          available = Math.max(0, available - rem);
          lengthWeight = Math.max(0, lengthWeight - rem);
        }
        scrap += qty;
      } else if (type === 'Adjustment') {
        available = Math.max(0, qty);
      }

      const now = new Date().toISOString();
      const updatedMat: MaterialStock = {
        ...mat,
        available: roundINR(available),
        reserved: roundINR(reserved),
        scrap: roundINR(scrap),
        offcutQty: roundINR(offcutQty),
        lengthWeight: roundINR(lengthWeight),
        status: deriveStockStatus({ available, reserved, minReorder: mat.minReorder }),
        updatedAt: now,
      };
      const entry: StockLedgerEntry = {
        id: createId('sl'),
        materialId,
        jobId,
        type,
        qty: roundINR(qty),
        unit: mat.unit,
        batchLot: mat.batchLot,
        note: note.trim() || `${type} recorded`,
        timestamp: now,
        actorName: getActorName(s),
        actorRole: s.activeRole,
      };

      commit((curr) => ({
        materials: curr.materials.map((m) => (m.id === materialId ? updatedMat : m)),
        stockLedger: [entry, ...curr.stockLedger],
        jobs:
          jobId && type === 'Reserve'
            ? curr.jobs.map((j) =>
                j.id === jobId
                  ? {
                      ...j,
                      reservedMaterialIds: Array.from(new Set([...j.reservedMaterialIds, materialId])),
                      stage: j.stage === 'Approved' ? 'Material Reserved' : j.stage,
                      updatedAt: now,
                    }
                  : j
              )
            : curr.jobs,
        activityLog: [
          makeActivity(curr, 'materials', materialId, mat.refId, `${type}`, `${type} ${qty} ${mat.unit} of ${mat.metalSku}${jobId ? ' (linked to job)' : ''}`),
          ...curr.activityLog,
        ].slice(0, 200),
      }));
      return { ok: true };
    },

    archiveMaterial: (id, archived) => {
      const s = get();
      const existing = s.materials.find((m) => m.id === id);
      if (!existing) return { ok: false, error: 'Material not found.' };
      commit((curr) => ({
        materials: curr.materials.map((m) => (m.id === id ? { ...m, archived, updatedAt: new Date().toISOString() } : m)),
        activityLog: [makeActivity(curr, 'materials', id, existing.refId, archived ? 'Archived' : 'Restored', `${archived ? 'Archived' : 'Restored'} ${existing.metalSku}`), ...curr.activityLog].slice(0, 200),
      }));
      return { ok: true };
    },

    createFabricationTask: (payload) => {
      const s = get();
      if (!payload.jobId) return { ok: false, error: 'Job is required.' };
      if (!payload.workerId) return { ok: false, error: 'Assigned worker is required.' };
      if (payload.actualHours < 0 || payload.plannedHours < 0) return { ok: false, error: 'Hours must be nonnegative.' };
      const now = new Date().toISOString();
      const refId = generateNextRefId(s.settings.refPrefixes.fabrication, s.fabricationTasks.map((t) => t.refId));
      const created: FabricationTask = {
        ...payload,
        id: createId('fab'),
        refId,
        archived: false,
        createdAt: now,
        updatedAt: now,
      };
      commit((curr) => ({
        fabricationTasks: [created, ...curr.fabricationTasks],
        jobs: curr.jobs.map((j) =>
          j.id === payload.jobId && ['Approved', 'Material Reserved'].includes(j.stage)
            ? { ...j, stage: 'In Fabrication', updatedAt: now }
            : j
        ),
        activityLog: [makeActivity(curr, 'fabrication', created.id, created.refId, 'Scheduled', `${created.operation} scheduled on ${created.refId}`), ...curr.activityLog].slice(0, 200),
      }));
      return { ok: true, data: created };
    },

    updateFabricationTask: (id, patch) => {
      const s = get();
      const existing = s.fabricationTasks.find((t) => t.id === id);
      if (!existing) return { ok: false, error: 'Task not found.' };
      if (patch.actualHours !== undefined && patch.actualHours < 0) return { ok: false, error: 'Actual hours cannot be negative.' };
      commit((curr) => ({
        fabricationTasks: curr.fabricationTasks.map((t) => (t.id === id ? { ...t, ...patch, updatedAt: new Date().toISOString() } : t)),
        activityLog: [makeActivity(curr, 'fabrication', id, existing.refId, 'Updated', `Updated task ${existing.refId}`), ...curr.activityLog].slice(0, 200),
      }));
      return { ok: true };
    },

    moveFabricationStage: (id, stage, note) => {
      const s = get();
      const existing = s.fabricationTasks.find((t) => t.id === id);
      if (!existing) return { ok: false, error: 'Task not found.' };
      const now = new Date().toISOString();
      commit((curr) => ({
        fabricationTasks: curr.fabricationTasks.map((t) => (t.id === id ? { ...t, stage, updatedAt: now } : t)),
        jobs:
          stage === 'Inspection'
            ? curr.jobs.map((j) => (j.id === existing.jobId && j.stage === 'In Fabrication' ? { ...j, stage: 'Inspection', updatedAt: now } : j))
            : curr.jobs,
        activityLog: [makeActivity(curr, 'fabrication', id, existing.refId, `Stage → ${stage}`, note || `${existing.refId} moved to ${stage}`), ...curr.activityLog].slice(0, 200),
      }));
      return { ok: true };
    },

    archiveFabricationTask: (id, archived) => {
      const s = get();
      const existing = s.fabricationTasks.find((t) => t.id === id);
      if (!existing) return { ok: false, error: 'Task not found.' };
      commit((curr) => ({
        fabricationTasks: curr.fabricationTasks.map((t) => (t.id === id ? { ...t, archived, updatedAt: new Date().toISOString() } : t)),
        activityLog: [makeActivity(curr, 'fabrication', id, existing.refId, archived ? 'Archived' : 'Restored', `${archived ? 'Archived' : 'Restored'} ${existing.refId}`), ...curr.activityLog].slice(0, 200),
      }));
      return { ok: true };
    },

    createQualityRecord: (payload) => {
      const s = get();
      if (!payload.jobId) return { ok: false, error: 'Job is required.' };
      const now = new Date().toISOString();
      const refId = generateNextRefId(s.settings.refPrefixes.quality, s.qualityRecords.map((q) => q.refId));
      const created: QualityRecord = {
        ...payload,
        id: createId('qc'),
        refId,
        archived: false,
        createdAt: now,
        updatedAt: now,
      };
      commit((curr) => ({
        qualityRecords: [created, ...curr.qualityRecords],
        activityLog: [makeActivity(curr, 'quality', created.id, created.refId, 'Created', `Created inspection record ${created.refId}`), ...curr.activityLog].slice(0, 200),
      }));
      return { ok: true, data: created };
    },

    updateQualityRecord: (id, patch) => {
      const s = get();
      const existing = s.qualityRecords.find((q) => q.id === id);
      if (!existing) return { ok: false, error: 'Inspection record not found.' };
      const now = new Date().toISOString();
      const merged = { ...existing, ...patch, updatedAt: now };
      commit((curr) => ({
        qualityRecords: curr.qualityRecords.map((q) => (q.id === id ? merged : q)),
        jobs: curr.jobs.map((j) =>
          j.id === existing.jobId
            ? {
                ...j,
                acceptedQty: merged.acceptedQty,
                rejectedQty: merged.rejectedQty,
                heldQty: merged.heldQty,
                updatedAt: now,
              }
            : j
        ),
        activityLog: [makeActivity(curr, 'quality', id, existing.refId, 'Updated', `Updated inspection record ${existing.refId}`), ...curr.activityLog].slice(0, 200),
      }));
      return { ok: true };
    },

    updateHandoverStatus: (id, status, note) => {
      const s = get();
      const existing = s.qualityRecords.find((q) => q.id === id);
      if (!existing) return { ok: false, error: 'Inspection record not found.' };
      const now = new Date().toISOString();
      commit((curr) => ({
        qualityRecords: curr.qualityRecords.map((q) => (q.id === id ? { ...q, handoverStatus: status, updatedAt: now } : q)),
        jobs: curr.jobs.map((j) => {
          if (j.id !== existing.jobId) return j;
          if (status === 'Cleared for Dispatch' || status === 'Scheduled') {
            return { ...j, stage: 'Ready for Handover', updatedAt: now };
          }
          if (status === 'Handed Over') {
            return { ...j, stage: 'Handed Over', updatedAt: now };
          }
          return j;
        }),
        activityLog: [makeActivity(curr, 'quality', id, existing.refId, `Status → ${status}`, note || `${existing.refId} updated to ${status}`), ...curr.activityLog].slice(0, 200),
      }));
      return { ok: true };
    },

    archiveQualityRecord: (id, archived) => {
      const s = get();
      const existing = s.qualityRecords.find((q) => q.id === id);
      if (!existing) return { ok: false, error: 'Inspection record not found.' };
      commit((curr) => ({
        qualityRecords: curr.qualityRecords.map((q) => (q.id === id ? { ...q, archived, updatedAt: new Date().toISOString() } : q)),
        activityLog: [makeActivity(curr, 'quality', id, existing.refId, archived ? 'Archived' : 'Restored', `${archived ? 'Archived' : 'Restored'} ${existing.refId}`), ...curr.activityLog].slice(0, 200),
      }));
      return { ok: true };
    },

    createBillingRecord: (payload) => {
      const s = get();
      if (!payload.materials.trim()) return { ok: false, error: 'Materials/description is required.' };
      const now = new Date().toISOString();
      const prefix = payload.recordType === 'Client Invoice' ? s.settings.refPrefixes.invoice : s.settings.refPrefixes.purchase;
      const refId = generateNextRefId(prefix, s.billingRecords.map((b) => b.refId));
      const totals = calculateBillingTotals(payload);
      const created: PurchaseBillingRecord = {
        ...payload,
        id: createId('bill'),
        refId,
        clientInvoiceRef: payload.clientInvoiceRef || (payload.recordType === 'Client Invoice' ? refId : ''),
        paid: totals.netPaid,
        balance: totals.balance,
        archived: false,
        createdAt: now,
        updatedAt: now,
      };
      commit((curr) => ({
        billingRecords: [created, ...curr.billingRecords],
        activityLog: [makeActivity(curr, 'billing', created.id, created.refId, 'Created', `Created ${created.recordType} ${created.refId}`), ...curr.activityLog].slice(0, 200),
      }));
      return { ok: true, data: created };
    },

    createInvoiceFromEstimate: (estimateId) => {
      const s = get();
      const est = s.estimates.find((e) => e.id === estimateId);
      if (!est) return { ok: false, error: 'Estimate not found.' };
      const existing = s.billingRecords.find((b) => b.estimateId === estimateId && b.status !== 'Voided' && !b.archived);
      if (existing) return { ok: false, error: `Invoice ${existing.refId} already exists for this estimate.` };
      const job = s.jobs.find((j) => j.id === est.jobId);
      const totals = calculateEstimateTotals(est);
      return get().createBillingRecord({
        recordType: 'Client Invoice',
        clientId: job?.clientId,
        jobId: est.jobId,
        estimateId: est.id,
        materials: `${job?.jobName ?? 'Fabrication Job'} (${est.finish})`,
        lineItems: est.lineItems.map((l) => ({
          id: createId('bl'),
          description: l.description,
          qty: l.qty,
          unit: l.unit,
          rate: l.rate,
        })),
        purchaseCost: totals.lineSubtotal,
        discount: totals.discount,
        taxRate: est.taxRate,
        clientInvoiceRef: '',
        deposit: 0,
        paid: 0,
        dueDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
        status: 'Posted',
        payments: [],
        notes: `Generated from approved estimate ${est.refId}`,
      });
    },

    updateBillingRecord: (id, patch) => {
      const s = get();
      const existing = s.billingRecords.find((b) => b.id === id);
      if (!existing) return { ok: false, error: 'Record not found.' };
      if (existing.status === 'Voided') return { ok: false, error: 'Voided records cannot be edited.' };
      const merged = { ...existing, ...patch, updatedAt: new Date().toISOString() };
      const totals = calculateBillingTotals(merged);
      merged.paid = totals.netPaid;
      merged.balance = totals.balance;
      commit((curr) => ({
        billingRecords: curr.billingRecords.map((b) => (b.id === id ? merged : b)),
        activityLog: [makeActivity(curr, 'billing', id, existing.refId, 'Updated', `Updated ${existing.refId}`), ...curr.activityLog].slice(0, 200),
      }));
      return { ok: true };
    },

    recordBillingPayment: (billingId, entry) => {
      const s = get();
      const existing = s.billingRecords.find((b) => b.id === billingId);
      if (!existing) return { ok: false, error: 'Billing record not found.' };
      if (existing.status === 'Voided') return { ok: false, error: 'Cannot record payment on a voided record.' };
      if (!Number.isFinite(entry.amount) || entry.amount <= 0) return { ok: false, error: 'Amount must be greater than zero.' };

      const currentTotals = calculateBillingTotals(existing);
      if (entry.type !== 'Refund' && entry.amount > currentTotals.balance + 0.01) {
        return { ok: false, error: `Amount exceeds remaining balance (₹${currentTotals.balance.toLocaleString('en-IN')}).` };
      }

      const newPayment: PaymentEntry = { ...entry, id: createId('pay'), amount: roundINR(entry.amount) };
      const nextPayments = [...existing.payments, newPayment];
      const nextTotals = calculateBillingTotals({ ...existing, payments: nextPayments });
      const nextDeposit = entry.type === 'Deposit' ? roundINR(existing.deposit + newPayment.amount) : existing.deposit;
      const nextStatus =
        entry.type === 'Refund' && nextTotals.netPaid === 0
          ? 'Refunded'
          : nextTotals.balance <= 0.01
            ? 'Paid'
            : nextTotals.netPaid > 0
              ? 'Partial'
              : existing.status;

      commit((curr) => ({
        billingRecords: curr.billingRecords.map((b) =>
          b.id === billingId
            ? {
                ...b,
                payments: nextPayments,
                deposit: nextDeposit,
                paid: nextTotals.netPaid,
                balance: nextTotals.balance,
                status: nextStatus,
                updatedAt: new Date().toISOString(),
              }
            : b
        ),
        activityLog: [
          makeActivity(curr, 'billing', billingId, existing.refId, `${entry.type} Recorded`, `Demo ${entry.type.toLowerCase()} ₹${newPayment.amount.toLocaleString('en-IN')} on ${existing.refId}`),
          ...curr.activityLog,
        ].slice(0, 200),
      }));
      return { ok: true };
    },

    voidBillingRecord: (id, reason) => {
      const s = get();
      const existing = s.billingRecords.find((b) => b.id === id);
      if (!existing) return { ok: false, error: 'Record not found.' };
      commit((curr) => ({
        billingRecords: curr.billingRecords.map((b) =>
          b.id === id
            ? { ...b, status: 'Voided', balance: 0, notes: `${b.notes}\n[VOIDED]: ${reason}`.trim(), updatedAt: new Date().toISOString() }
            : b
        ),
        activityLog: [makeActivity(curr, 'billing', id, existing.refId, 'Voided', `Voided ${existing.refId}: ${reason}`), ...curr.activityLog].slice(0, 200),
      }));
      return { ok: true };
    },

    archiveBillingRecord: (id, archived) => {
      const s = get();
      const existing = s.billingRecords.find((b) => b.id === id);
      if (!existing) return { ok: false, error: 'Record not found.' };
      commit((curr) => ({
        billingRecords: curr.billingRecords.map((b) => (b.id === id ? { ...b, archived, updatedAt: new Date().toISOString() } : b)),
        activityLog: [makeActivity(curr, 'billing', id, existing.refId, archived ? 'Archived' : 'Restored', `${archived ? 'Archived' : 'Restored'} ${existing.refId}`), ...curr.activityLog].slice(0, 200),
      }));
      return { ok: true };
    },

    restoreFromBackup: (data) => {
      if (!data || typeof data !== 'object' || !Array.isArray(data.jobs) || !Array.isArray(data.materials)) {
        return { ok: false, error: 'Invalid backup schema: missing required entity arrays.' };
      }
      const next: WeldProState = {
        ...createSeedState(),
        ...data,
        schemaVersion: SCHEMA_VERSION,
      };
      saveState(next);
      set(next);
      return { ok: true };
    },

    resetDemoData: () => {
      const seed = createSeedState();
      saveState(seed);
      set(seed);
    },
  };
});
