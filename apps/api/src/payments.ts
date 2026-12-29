import DodoPayments from "dodopayments";
import { TRIAL_CONFIG, type PlanId } from "@pelican/shared";

export type PaymentIntent = {
  provider: "mock" | "dodo";
  plan: PlanId;
  amountInr: number;
  trialDays: number;
  mocked: boolean;
  checkoutUrl?: string | null;
};

export type CheckoutCustomer = {
  userId: string;
  email: string;
  name?: string | null;
};

export interface PaymentProvider {
  startTrial(input: { userId: string; plan: PlanId }): Promise<PaymentIntent>;
  createCheckout?(input: {
    customer: CheckoutCustomer;
    plan: PlanId;
    returnUrl: string;
    cancelUrl: string;
  }): Promise<{ checkoutUrl: string; sessionId: string }>;
  createPortal?(input: {
    customerId: string;
    returnUrl: string;
  }): Promise<{ url: string }>;
}

export class MockPaymentProvider implements PaymentProvider {
  async startTrial(input: { userId: string; plan: PlanId }): Promise<PaymentIntent> {
    return {
      provider: "mock",
      plan: input.plan,
      amountInr: TRIAL_CONFIG.priceInr,
      trialDays: TRIAL_CONFIG.days,
      mocked: true,
      checkoutUrl: null,
    };
  }
}

const PRODUCT_ENV: Record<PlanId, string> = {
  plus: "DODO_PRODUCT_PLUS",
  pro: "DODO_PRODUCT_PRO",
  premium: "DODO_PRODUCT_PREMIUM",
};

export function dodoProductId(plan: PlanId): string | null {
  const value = process.env[PRODUCT_ENV[plan]]?.trim();
  return value || null;
}

export function dodoEnvironment(): "test_mode" | "live_mode" {
  return process.env.DODO_PAYMENTS_ENVIRONMENT === "live_mode" ? "live_mode" : "test_mode";
}

export function dodoWebhookSecret(): string | null {
  const value =
    process.env.DODO_PAYMENTS_WEBHOOK_SECRET?.trim() ||
    process.env.DODO_PAYMENTS_WEBHOOK_KEY?.trim();
  return value || null;
}

export function createDodoClient(): DodoPayments | null {
  const apiKey = process.env.DODO_PAYMENTS_API_KEY?.trim();
  if (!apiKey) {
    return null;
  }
  return new DodoPayments({
    bearerToken: apiKey,
    environment: dodoEnvironment(),
    webhookKey: dodoWebhookSecret(),
  });
}

export class DodoPaymentProvider implements PaymentProvider {
  constructor(private readonly client: DodoPayments) {}

  async startTrial(input: { userId: string; plan: PlanId }): Promise<PaymentIntent> {
    return {
      provider: "dodo",
      plan: input.plan,
      amountInr: TRIAL_CONFIG.priceInr,
      trialDays: TRIAL_CONFIG.days,
      mocked: false,
    };
  }

  async createCheckout(input: {
    customer: CheckoutCustomer;
    plan: PlanId;
    returnUrl: string;
    cancelUrl: string;
  }): Promise<{ checkoutUrl: string; sessionId: string }> {
    const productId = dodoProductId(input.plan);
    if (!productId) {
      throw new Error(`Missing Dodo product id for ${input.plan}`);
    }
    const session = await this.client.checkoutSessions.create({
      product_cart: [{ product_id: productId, quantity: 1 }],
      customer: {
        email: input.customer.email,
        name: input.customer.name ?? undefined,
      },
      subscription_data: {
        trial_period_days: TRIAL_CONFIG.days,
      },
      billing_currency: "INR",
      billing_address: {
        country: "IN",
        zipcode: "110001",
      },
      allowed_payment_method_types: ["upi_intent", "credit", "debit", "apple_pay"],
      metadata: {
        userId: input.customer.userId,
        plan: input.plan,
      },
      return_url: input.returnUrl,
      cancel_url: input.cancelUrl,
    });
    if (!session.checkout_url) {
      throw new Error("Dodo checkout session did not return a checkout_url");
    }
    return { checkoutUrl: session.checkout_url, sessionId: session.session_id };
  }

  async createPortal(input: {
    customerId: string;
    returnUrl: string;
  }): Promise<{ url: string }> {
    const session = await this.client.customers.customerPortal.create(input.customerId, {
      return_url: input.returnUrl,
    });
    return { url: session.link };
  }

  async findCustomerIdByEmail(email: string): Promise<string | null> {
    const page = await this.client.customers.list({ email, page_size: 1 });
    return page.items[0]?.customer_id ?? null;
  }
}

export function paymentProvider(): PaymentProvider {
  const client = createDodoClient();
  if (client) {
    return new DodoPaymentProvider(client);
  }
  return new MockPaymentProvider();
}

export function dodoProvider(): DodoPaymentProvider | null {
  const provider = paymentProvider();
  return provider instanceof DodoPaymentProvider ? provider : null;
}
