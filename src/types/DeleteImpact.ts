export type WalletDeleteImpact = {
    paymentMethods: number;
    incomes: number;
    expenses: number;
    recurring: number;
    transfers: number;
};

export type CategoryDeleteImpact = {
    expenses: number;
    recurring: number;
};
