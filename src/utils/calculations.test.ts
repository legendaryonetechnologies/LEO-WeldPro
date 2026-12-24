import { describe, expect, it } from 'vitest';
import {
  calculateBillingTotals,
  calculateEstimateTotals,
  computeEnvelopeAreaSqM,
  deriveStockStatus,
  generateNextRefId,
  roundINR,
} from './calculations';

describe('LEO WeldPro financial & stock calculations', () => {
  it('calculates estimate totals with discount and INR tax accurately', () => {
    const totals = calculateEstimateTotals({
      materialQty: 420,
      quantity: 2,
      rate: 84,
      labourHours: 48,
      labourRate: 380,
      finishCost: 12500,
      transport: 4800,
      discount: 2000,
      taxRate: 18,
      lineItems: [],
    });

    expect(totals.materialCost).toBe(70560);
    expect(totals.labourCost).toBe(18240);
    expect(totals.lineSubtotal).toBe(106100);
    expect(totals.taxableAmount).toBe(104100);
    expect(totals.taxAmount).toBe(18738);
    expect(totals.grandTotal).toBe(122838);
  });

  it('prevents double counting and respects refunds in billing totals', () => {
    const totals = calculateBillingTotals({
      lineItems: [],
      purchaseCost: 100000,
      discount: 0,
      taxRate: 18,
      deposit: 30000,
      paid: 30000,
      status: 'Partial',
      payments: [
        { id: 'p1', amount: 30000, mode: 'Bank Transfer (Demo)', reference: 'R1', note: '', date: '2026-12-01', type: 'Deposit' },
        { id: 'p2', amount: 50000, mode: 'UPI (Demo)', reference: 'R2', note: '', date: '2026-12-05', type: 'Payment' },
        { id: 'p3', amount: 10000, mode: 'Bank Transfer (Demo)', reference: 'R3', note: '', date: '2026-12-06', type: 'Refund' },
      ],
    });

    expect(totals.payable).toBe(118000);
    expect(totals.paidTotal).toBe(80000);
    expect(totals.refundedTotal).toBe(10000);
    expect(totals.netPaid).toBe(70000);
    expect(totals.balance).toBe(48000);
  });

  it('zeroes balance for voided invoices', () => {
    const totals = calculateBillingTotals({
      lineItems: [],
      purchaseCost: 50000,
      discount: 0,
      taxRate: 18,
      deposit: 0,
      paid: 0,
      payments: [],
      status: 'Voided',
    });
    expect(totals.balance).toBe(0);
  });

  it('derives accurate stock statuses', () => {
    expect(deriveStockStatus({ available: 0, reserved: 0, minReorder: 50 })).toBe('Depleted');
    expect(deriveStockStatus({ available: 0, reserved: 100, minReorder: 50 })).toBe('Reserved');
    expect(deriveStockStatus({ available: 40, reserved: 0, minReorder: 50 })).toBe('Low Stock');
    expect(deriveStockStatus({ available: 200, reserved: 20, minReorder: 50 })).toBe('In Stock');
  });

  it('generates sequential human-readable reference IDs', () => {
    expect(generateNextRefId('JOB', ['JOB-2026-001', 'JOB-2026-009'], 2026)).toBe('JOB-2026-010');
    expect(generateNextRefId('EST', [], 2026)).toBe('EST-2026-001');
  });

  it('rounds INR safely and computes envelope indicator area', () => {
    expect(roundINR(10.005)).toBe(10.01);
    expect(computeEnvelopeAreaSqM(6000, 2000, 'mm')).toBe(12);
  });
});
