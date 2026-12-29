import * as WebBrowser from "expo-web-browser";
import type { PlanId } from "@pelican/shared";
import {
  createCheckoutRemote,
  createPortalRemote,
  fetchBillingMe,
} from "./api";

const RETURN_URL = "pelican://billing/return";

export async function pollBillingActive(timeoutMs = 15_000): Promise<boolean> {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const me = await fetchBillingMe();
    if (me && (me.status === "trial" || me.status === "active")) {
      return true;
    }
    await new Promise((resolve) => setTimeout(resolve, 1500));
  }
  const me = await fetchBillingMe();
  return Boolean(me && (me.status === "trial" || me.status === "active"));
}

export async function startPlanCheckout(plan: PlanId): Promise<{
  ok: boolean;
  confirming: boolean;
  offline: boolean;
  message: string | null;
}> {
  const checkout = await createCheckoutRemote(plan);
  if (!checkout.ok) {
    return {
      ok: false,
      confirming: false,
      offline: checkout.offline,
      message: checkout.message,
    };
  }
  if (!checkout.checkoutUrl) {
    return {
      ok: checkout.mocked,
      confirming: false,
      offline: false,
      message: checkout.mocked ? null : "Checkout did not return a payment page.",
    };
  }
  try {
    await WebBrowser.openAuthSessionAsync(checkout.checkoutUrl, RETURN_URL);
  } catch {
    return {
      ok: false,
      confirming: false,
      offline: false,
      message: "Checkout closed before payment finished. You can try again.",
    };
  }
  const active = await pollBillingActive();
  return {
    ok: active,
    confirming: true,
    offline: false,
    message: active ? null : "Payment is still confirming. You can restore in a moment.",
  };
}

export async function openManageSubscription(): Promise<boolean> {
  const url = await createPortalRemote();
  if (!url) {
    return false;
  }
  try {
    await WebBrowser.openAuthSessionAsync(url, RETURN_URL);
    return true;
  } catch {
    return false;
  }
}
