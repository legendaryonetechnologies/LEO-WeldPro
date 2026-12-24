import type { BillingLineItem, Estimate, EstimateLineItem, MaterialStock, PurchaseBillingRecord, StockStatus } from '@/types/models';

/** Currency-safe rounding to 2 decimal places */
export function roundINR(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/** Calculate totals for an Estimate */
export interface FinancialTotals {
  materialCost: number;
  labourCost: number;
  finishCost: number;
  transportCost: number;
  lineSubtotal: number;
  discount: number;
  taxableAmount: number;
  taxAmount: number;
  grandTotal: number;
}

export function calculateEstimateTotals(
  est: Pick<
    Estimate,
    'materialQty' | 'quantity' | 'rate' | 'labourHours' | 'labourRate' | 'finishCost' | 'transport' | 'discount' | 'taxRate' | 'lineItems'
  >
): FinancialTotals {
  let materialCost = roundINR(Math.max(0, est.materialQty) * Math.max(0, est.quantity) * Math.max(0, est.rate));
  let labourCost = roundINR(Math.max(0, est.labourHours) * Math.max(0, est.labourRate));
  let finishCost = roundINR(Math.max(0, est.finishCost));
  let transportCost = roundINR(Math.max(0, est.transport));

  // If explicit lineItems exist and user edited them, keep them authoritative only when non-empty
  if (est.lineItems && est.lineItems.length > 0) {
    const sumByCat = (cat: EstimateLineItem['category']) =>
      roundINR(
        est.lineItems
          .filter((l) => l.category === cat)
          .reduce((acc, l) => acc + Math.max(0, l.qty) * Math.max(0, l.rate), 0)
      );
    const otherCost = sumByCat('Other');
    const lm = sumByCat('Material');
    const ll = sumByCat('Labour');
    const lf = sumByCat('Finish');
    const lt = sumByCat('Transport');
    const lineSum = roundINR(lm + ll + lf + lt + otherCost);
    if (lineSum > 0) {
      materialCost = lm;
      labourCost = ll;
      finishCost = roundINR(lf + otherCost);
      transportCost = lt;
    }
  }

  const lineSubtotal = roundINR(materialCost + labourCost + finishCost + transportCost);
  const discount = roundINR(Math.min(lineSubtotal, Math.max(0, est.discount)));
  const taxableAmount = roundINR(Math.max(0, lineSubtotal - discount));
  const taxRate = Math.max(0, Math.min(100, est.taxRate));
  const taxAmount = roundINR((taxableAmount * taxRate) / 100);
  const grandTotal = roundINR(taxableAmount + taxAmount);

  return {
    materialCost,
    labourCost,
    finishCost,
    transportCost,
    lineSubtotal,
    discount,
    taxableAmount,
    taxAmount,
    grandTotal,
  };
}

/** Calculate totals for a Purchase or Client Invoice record */
export interface BillingTotals {
  lineSubtotal: number;
  discount: number;
  taxableAmount: number;
  taxAmount: number;
  payable: number;
  paidTotal: number;
  refundedTotal: number;
  netPaid: number;
  balance: number;
}

export function calculateLineItemsSubtotal(items: BillingLineItem[]): number {
  return roundINR(items.reduce((acc, item) => acc + Math.max(0, item.qty) * Math.max(0, item.rate), 0));
}

export function calculateBillingTotals(
  rec: Pick<PurchaseBillingRecord, 'lineItems' | 'purchaseCost' | 'discount' | 'taxRate' | 'deposit' | 'paid' | 'payments' | 'status'>
): BillingTotals {
  const fromLines = rec.lineItems.length > 0 ? calculateLineItemsSubtotal(rec.lineItems) : 0;
  const lineSubtotal = fromLines > 0 ? fromLines : roundINR(Math.max(0, rec.purchaseCost));
  const discount = roundINR(Math.min(lineSubtotal, Math.max(0, rec.discount)));
  const taxableAmount = roundINR(Math.max(0, lineSubtotal - discount));
  const taxAmount = roundINR((taxableAmount * Math.max(0, Math.min(100, rec.taxRate))) / 100);
  const payable = roundINR(taxableAmount + taxAmount);

  let paidTotal = 0;
  let refundedTotal = 0;
  if (rec.payments && rec.payments.length > 0) {
    for (const p of rec.payments) {
      if (p.type === 'Refund') {
        refundedTotal += Math.max(0, p.amount);
      } else {
        paidTotal += Math.max(0, p.amount);
      }
    }
  } else {
    paidTotal = roundINR(Math.max(0, rec.deposit) + Math.max(0, rec.paid));
  }

  paidTotal = roundINR(paidTotal);
  refundedTotal = roundINR(refundedTotal);
  const netPaid = roundINR(Math.max(0, paidTotal - refundedTotal));
  const balance = rec.status === 'Voided' ? 0 : roundINR(Math.max(0, payable - netPaid));

  return {
    lineSubtotal,
    discount,
    taxableAmount,
    taxAmount,
    payable,
    paidTotal,
    refundedTotal,
    netPaid,
    balance,
  };
}

/** Derive stock status from available / reserved / reorder threshold */
export function deriveStockStatus(item: Pick<MaterialStock, 'available' | 'reserved' | 'minReorder'>): StockStatus {
  if (item.available <= 0 && item.reserved <= 0) return 'Depleted';
  if (item.available <= 0 && item.reserved > 0) return 'Reserved';
  if (item.available <= item.minReorder) return 'Low Stock';
  return 'In Stock';
}

/** Compute volume/envelope area in square meters (rough visual indicator only, NOT engineering calc) */
export function computeEnvelopeAreaSqM(length: number, width: number, unit: string): number {
  const factor: Record<string, number> = {
    mm: 0.001,
    cm: 0.01,
    m: 1,
    ft: 0.3048,
    in: 0.0254,
  };
  const f = factor[unit] ?? 0.001;
  return roundINR(Math.max(0, length * f) * Math.max(0, width * f));
}

/** Generate next human-readable refId */
export function generateNextRefId(prefix: string, existingRefs: string[], year = new Date().getFullYear()): string {
  const pattern = new RegExp(`^${prefix}-${year}-(\\d+)$`);
  let max = 0;
  for (const r of existingRefs) {
    const m = r.match(pattern);
    if (m) {
      const n = parseInt(m[1], 10);
      if (n > max) max = n;
    }
  }
  return `${prefix}-${year}-${String(max + 1).padStart(3, '0')}`;
}
