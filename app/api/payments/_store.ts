export type PaymentState = {
    status: "created" | "pending" | "approved" | "rejected" | "cancelled";
    updatedAt: number;
    paymentId?: string | number;
    tenantSlug?: string;
    raw?: any;
};

const g = globalThis as any;

if (!g.__timeflowPayments) {
    g.__timeflowPayments = new Map<string, PaymentState>();
}

export const paymentsStore: Map<string, PaymentState> = g.__timeflowPayments;

export function setPaymentState(draftId: string, next: Partial<PaymentState>) {
    const prev: PaymentState = paymentsStore.get(draftId) || { status: "created", updatedAt: Date.now() };
    const merged: PaymentState = { ...prev, ...next, updatedAt: Date.now() };
    paymentsStore.set(draftId, merged);
    return merged;
}

export function getPaymentState(draftId: string) {
    return paymentsStore.get(draftId) || null;
}