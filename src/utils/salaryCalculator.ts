export interface SalaryCalcInput {
  baseSalary: number;
  absentDays: number;
  halfDays: number;
  goodsCostTotal: number;
  currentMonthAdvance: number;
  carryForwardBalance: number;
  carryForwardDeductionNow: number;
}

export function calculateMonthlySalary(params: SalaryCalcInput) {
  const totalOffs = params.absentDays + params.halfDays * 0.5;
  const allottedOffs = 4;
  const perDayRate = params.baseSalary / 30;

  const unusedOffs = Math.max(0, allottedOffs - totalOffs);
  const chargeableExcessOffs = Math.max(0, totalOffs - allottedOffs);

  const unusedOffBonus = Math.round(unusedOffs * perDayRate);
  const offDeduction = Math.round(chargeableExcessOffs * perDayRate);

  const earnedSalary = params.baseSalary + unusedOffBonus - offDeduction;
  const preLoanPayable =
    earnedSalary - params.goodsCostTotal - params.currentMonthAdvance;

  const clampedCarryForwardDeduction = Math.max(
    0,
    Math.min(params.carryForwardDeductionNow, params.carryForwardBalance),
  );
  const finalPayout = preLoanPayable - clampedCarryForwardDeduction;
  const nextMonthCarryForward =
    params.carryForwardBalance - clampedCarryForwardDeduction;

  return {
    totalOffs,
    unusedOffs,
    unusedOffBonus,
    chargeableExcessOffs,
    offDeduction,
    earnedSalary,
    preLoanPayable,
    carryForwardDeducted: clampedCarryForwardDeduction,
    finalPayout,
    nextMonthCarryForward,
  };
}
