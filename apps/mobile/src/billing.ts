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
}> {
  const checkout = await createCheckoutRemote(plan);
  if (!checkout) {
    return { ok: false, confirming: false };
  }
  if (!checkout.checkoutUrl) {
    return { ok: checkout.mocked, confirming: false };
  }
  try {
    await WebBrowser.openAuthSessionAsync(checkout.checkoutUrl, RETURN_URL);
  } catch {
    return { ok: false, confirming: false };
  }
  const active = await pollBillingActive();
  return { ok: active, confirming: true };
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
