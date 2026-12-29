import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  entitlementsFor,
  hasFeature,
  type EntitlementSnapshot,
  type FeatureKey,
  type PlanId,
} from "@pelican/shared";
import { fetchBillingMe } from "./api";
import { readLocalBilling, writeLocalBilling } from "./storage";

type EntitlementContextValue = {
  snapshot: EntitlementSnapshot;
  ready: boolean;
  refresh: () => Promise<void>;
  setLocalPlan: (plan: PlanId, status?: "trial" | "active") => Promise<void>;
  can: (feature: FeatureKey) => boolean;
};

const EntitlementContext = createContext<EntitlementContextValue | null>(null);

export function EntitlementProvider({ children }: { children: ReactNode }) {
  const [snapshot, setSnapshot] = useState<EntitlementSnapshot>(
    entitlementsFor(null, "none"),
  );
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    const remote = await fetchBillingMe();
    if (remote) {
      const next = entitlementsFor(
        remote.plan,
        remote.status === "trial" ||
          remote.status === "active" ||
          remote.status === "expired"
          ? remote.status
          : "none",
      );
      setSnapshot(next);
      await writeLocalBilling({
        plan: next.plan,
        status: next.status,
      });
      setReady(true);
      return;
    }
    const local = await readLocalBilling();
    setSnapshot(entitlementsFor(local.plan, local.status));
    setReady(true);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const remote = await fetchBillingMe();
      if (cancelled) {
        return;
      }
      if (remote) {
        const next = entitlementsFor(
          remote.plan,
          remote.status === "trial" ||
            remote.status === "active" ||
            remote.status === "expired"
            ? remote.status
            : "none",
        );
        setSnapshot(next);
        await writeLocalBilling({
          plan: next.plan,
          status: next.status,
        });
        setReady(true);
        return;
      }
      const local = await readLocalBilling();
      if (!cancelled) {
        setSnapshot(entitlementsFor(local.plan, local.status));
        setReady(true);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const setLocalPlan = useCallback(
    async (plan: PlanId, status: "trial" | "active" = "trial") => {
      await writeLocalBilling({ plan, status });
      setSnapshot(entitlementsFor(plan, status));
    },
    [],
  );

  const value = useMemo<EntitlementContextValue>(
    () => ({
      snapshot,
      ready,
      refresh,
      setLocalPlan,
      can: (feature) => hasFeature(snapshot, feature),
    }),
    [refresh, ready, setLocalPlan, snapshot],
  );

  return (
    <EntitlementContext.Provider value={value}>
      {children}
    </EntitlementContext.Provider>
  );
}

export function useEntitlement() {
  const value = useContext(EntitlementContext);
  if (!value) {
    return {
      snapshot: entitlementsFor(null, "none"),
      ready: true,
      refresh: async () => undefined,
      setLocalPlan: async () => undefined,
      can: () => false,
    };
  }
  return value;
}
