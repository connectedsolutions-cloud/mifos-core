/**
 * Loan application requests use `amount` for two different inputs.
 * A flat charge sends money. A percentage charge sends the rate.
 * Loan responses put the calculated money in `amount` and keep the rate in
 * `amountOrPercentage` or `percentage`.
 */

export function isPercentageLoanCharge(charge: any): boolean {
  const calculationType = charge?.chargeCalculationType;
  const typeId = typeof calculationType === 'number' ? calculationType : calculationType?.id;
  return typeof typeId === 'number' && typeId > 1;
}

export function loanChargeInputAmount(charge: any): any {
  if (!isPercentageLoanCharge(charge)) {
    return charge?.amount;
  }
  if (hasChargeInput(charge?.amountOrPercentage)) {
    return charge.amountOrPercentage;
  }
  if (hasChargeInput(charge?.percentage)) {
    return charge.percentage;
  }
  return charge?.amount;
}

export function withLoanChargeInputAmount(charge: any, inputAmount: any): any {
  if (isPercentageLoanCharge(charge)) {
    return {
      ...charge,
      amountOrPercentage: inputAmount,
      percentage: inputAmount
    };
  }
  return {
    ...charge,
    amount: inputAmount
  };
}

export function mapLoanCollateralForRequest(collateral: any): {
  id?: any;
  clientCollateralId: any;
  quantity: any;
  valuationId?: any;
} {
  const clientCollateralId = collateral?.clientCollateralId ?? collateral?.type?.collateralId;
  const quantity = collateral?.quantity ?? collateral?.value;
  const mapped: { id?: any; clientCollateralId: any; quantity: any; valuationId?: any } = {
    clientCollateralId,
    quantity
  };
  if (collateral?.id != null && collateral?.clientCollateralId != null) {
    mapped.id = collateral.id;
  }
  if (collateral?.valuationId != null) {
    mapped.valuationId = collateral.valuationId;
  }
  return mapped;
}

function hasChargeInput(value: any): boolean {
  return value !== null && value !== undefined && value !== '';
}
