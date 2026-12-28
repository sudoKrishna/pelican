"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import {
  Card,
  GroupedList,
  GroupedListItem,
  PillButton,
  ProgressBar,
  StreakBadge,
} from "@pelican/ui";
import {
  createSampleDashboard,
  getSpotlight,
  type Dashboard,
} from "@pelican/shared";
import { fetchDashboard, toggleMilestoneRemote } from "@/lib/api";
import {
  readLocalDashboard,
  toggleLocalMilestone,
  writeLocalDashboard,
} from "@/lib/fallback";
import { ThemeToggle } from "./theme-toggle";

function formatEyebrow(date: Date) {
  return date
    .toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
    })
    .toUpperCase();
}

export function DashboardScreen() {
  const [dashboard, setDashboard] = useState<Dashboard>(createSampleDashboard);
  const [source, setSource] = useState<"live" | "local">("local");
  const [pendingId, setPendingId] = useState<string | null>(null);
  const eyebrow = useMemo(() => formatEyebrow(new Date()), []);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const remote = await fetchDashboard();
      if (cancelled) {
        return;
      }

      if (remote) {
        setDashboard(remote);
        setSource("live");
        return;
      }

      setDashboard(readLocalDashboard());
      setSource("local");
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const spotlight = getSpotlight(dashboard.milestones);
  const upNext = dashboard.milestones.filter((item) => item.id !== spotlight?.id);

  async function onToggle(id: string) {
    setPendingId(id);
    try {
      if (source === "live") {
        const remote = await toggleMilestoneRemote(id);
        if (remote) {
          setDashboard(remote);
          return;
        }
      }

      const next = toggleLocalMilestone(id);
      setDashboard(next);
      setSource("local");
    } finally {
      setPendingId(null);
    }
  }

  async function onCompleteSpotlight() {
    if (!spotlight || spotlight.status === "DONE") {
      return;
    }
    await onToggle(spotlight.id);
  }

  useEffect(() => {
    if (source === "local") {
      writeLocalDashboard(dashboard);
    }
  }, [dashboard, source]);

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-6 px-4 py-6 sm:px-6 sm:py-10">
      <header className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <Image
            src="/pelican-logo.jpg"
            alt="Pelican"
            width={44}
            height={44}
            className="h-11 w-11 rounded-[12px] object-cover"
            priority
          />
          <div>
            <p className="text-[11px] font-semibold tracking-[0.16em] text-[var(--pelican-secondary)]">
              {eyebrow}
            </p>
            <h1 className="text-[34px] leading-none font-bold tracking-[-0.04em] sm:text-[40px]">
              Today
            </h1>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <StreakBadge count={dashboard.progress.streak.currentStreak} />
          <ThemeToggle />
        </div>
      </header>

      <p className="text-sm text-[var(--pelican-secondary)]">
        {source === "live"
          ? "Synced with the Pelican API."
          : "Local preview — start the API and database to sync live milestones."}
      </p>

      {spotlight ? (
        <Card radius={20} className="p-5 sm:p-6">
          <p className="text-[11px] font-semibold tracking-[0.16em] text-[var(--pelican-secondary)]">
            DAILY SPOTLIGHT
          </p>
          <h2 className="mt-2 text-[28px] leading-tight font-bold tracking-[-0.03em]">
            {spotlight.title}
          </h2>
          <p className="mt-2 max-w-xl text-[15px] leading-6 text-[var(--pelican-secondary)]">
            {spotlight.summary}
          </p>
          <div className="mt-5">
            <div className="mb-2 flex items-center justify-between text-sm">
              <span className="font-medium">
                {dashboard.progress.completed} of {dashboard.progress.total} complete
              </span>
              <span className="text-[var(--pelican-secondary)]">
                {dashboard.progress.percent}%
              </span>
            </div>
            <ProgressBar
              value={dashboard.progress.percent}
              label="Daily milestone progress"
            />
          </div>
          <div className="mt-5">
            <PillButton
              variant={spotlight.status === "DONE" ? "success" : "primary"}
              disabled={pendingId === spotlight.id || spotlight.status === "DONE"}
              onClick={() => void onCompleteSpotlight()}
            >
              {spotlight.status === "DONE" ? "Spotlight complete" : "Mark spotlight done"}
            </PillButton>
          </div>
        </Card>
      ) : null}

      <GroupedList title="Up Next">
        {upNext.map((item, index) => (
          <GroupedListItem
            key={item.id}
            last={index === upNext.length - 1}
            badge={item.sortOrder}
            title={item.title}
            subtitle={item.summary}
            action={
              <PillButton
                variant={item.status === "DONE" ? "success" : "secondary"}
                disabled={pendingId === item.id}
                onClick={() => void onToggle(item.id)}
              >
                {item.status === "DONE" ? "Done" : "Open"}
              </PillButton>
            }
          />
        ))}
      </GroupedList>
    </main>
  );
}
