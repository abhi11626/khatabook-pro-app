import { calculateMonthlySalary } from '../salaryCalculator';

const base = (overrides: Partial<Parameters<typeof calculateMonthlySalary>[0]> = {}) => ({
  baseSalary: 15000,
  absentDays: 0,
  halfDays: 0,
  goodsCostTotal: 0,
  currentMonthAdvance: 0,
  carryForwardBalance: 0,
  carryForwardDeductionNow: 0,
  ...overrides,
});

describe('calculateMonthlySalary', () => {
  it('pays a four-day bonus for zero offs', () => {
    const result = calculateMonthlySalary(base());
    expect(result.unusedOffs).toBe(4);
    expect(result.unusedOffBonus).toBe(2000);
    expect(result.offDeduction).toBe(0);
    expect(result.earnedSalary).toBe(17000);
  });

  it('pays the unused two-day bonus for two offs', () => {
    const result = calculateMonthlySalary(base({ absentDays: 2 }));
    expect(result.unusedOffs).toBe(2);
    expect(result.unusedOffBonus).toBe(1000);
    expect(result.offDeduction).toBe(0);
    expect(result.earnedSalary).toBe(16000);
  });

  it('pays a half-day unused-off bonus for three absent and one half day', () => {
    const result = calculateMonthlySalary(base({ absentDays: 3, halfDays: 1 }));
    expect(result.unusedOffs).toBe(0.5);
    expect(result.unusedOffBonus).toBe(250);
    expect(result.offDeduction).toBe(0);
    expect(result.earnedSalary).toBe(15250);
  });

  it('pays no bonus or deduction at exactly four offs', () => {
    const result = calculateMonthlySalary(base({ absentDays: 4 }));
    expect(result.unusedOffBonus).toBe(0);
    expect(result.offDeduction).toBe(0);
    expect(result.earnedSalary).toBe(15000);
  });

  it('deducts half a day for four and a half offs', () => {
    const result = calculateMonthlySalary(base({ absentDays: 4, halfDays: 1 }));
    expect(result.chargeableExcessOffs).toBe(0.5);
    expect(result.unusedOffBonus).toBe(0);
    expect(result.offDeduction).toBe(250);
    expect(result.earnedSalary).toBe(14750);
  });

  it('deducts one day for five offs', () => {
    const result = calculateMonthlySalary(base({ absentDays: 5 }));
    expect(result.chargeableExcessOffs).toBe(1);
    expect(result.unusedOffBonus).toBe(0);
    expect(result.offDeduction).toBe(500);
    expect(result.earnedSalary).toBe(14500);
  });

  it('recovers carry-forward partially and clamps excessive recovery', () => {
    const partial = calculateMonthlySalary(base({ carryForwardBalance: 4000, carryForwardDeductionNow: 1000 }));
    expect(partial.carryForwardDeducted).toBe(1000);
    expect(partial.nextMonthCarryForward).toBe(3000);
    const clamped = calculateMonthlySalary(base({ carryForwardBalance: 4000, carryForwardDeductionNow: 5000 }));
    expect(clamped.carryForwardDeducted).toBe(4000);
    expect(clamped.nextMonthCarryForward).toBe(0);
  });
});
