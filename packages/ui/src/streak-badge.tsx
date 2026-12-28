type StreakBadgeProps = {
  count: number;
};

export function StreakBadge({ count }: StreakBadgeProps) {
  return (
    <span className="pelican-streak" aria-label={`${count} day streak`}>
      <span aria-hidden="true">🔥</span>
      {count} day streak
    </span>
  );
}
