import { TRIAL_CONFIG, type PlanId } from "@pelican/shared";

export type PaymentIntent = {
  provider: "mock" | "razorpay";
  plan: PlanId;
  amountInr: number;
  trialDays: number;
  mocked: boolean;
};

export interface PaymentProvider {
  startTrial(input: { userId: string; plan: PlanId }): Promise<PaymentIntent>;
}

export class MockPaymentProvider implements PaymentProvider {
  async startTrial(input: { userId: string; plan: PlanId }): Promise<PaymentIntent> {
    return {
      provider: "mock",
      plan: input.plan,
      amountInr: TRIAL_CONFIG.priceInr,
      trialDays: TRIAL_CONFIG.days,
      mocked: true,
    };
  }
}

export class RazorpayPaymentProvider implements PaymentProvider {
  constructor(
    private readonly keyId = process.env.RAZORPAY_KEY_ID,
    private readonly keySecret = process.env.RAZORPAY_KEY_SECRET,
  ) {}

  async startTrial(input: { userId: string; plan: PlanId }): Promise<PaymentIntent> {
    if (!this.keyId || !this.keySecret) {
      return new MockPaymentProvider().startTrial(input);
    }
    // Payments stay mocked for this build. Keys are read so a later adapter can
    // create a real Razorpay order without changing call sites.
    return {
      provider: "razorpay",
      plan: input.plan,
      amountInr: TRIAL_CONFIG.priceInr,
      trialDays: TRIAL_CONFIG.days,
      mocked: true,
    };
  }
}

export function paymentProvider(): PaymentProvider {
  if (process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) {
    return new RazorpayPaymentProvider();
  }
  return new MockPaymentProvider();
}
