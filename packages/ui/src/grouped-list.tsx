import type { ReactNode } from "react";

type GroupedListProps = {
  title?: string;
  children: ReactNode;
};

export function GroupedList({ title, children }: GroupedListProps) {
  return (
    <section className="pelican-grouped">
      {title ? <h2 className="pelican-grouped-title">{title}</h2> : null}
      <div className="pelican-grouped-card">{children}</div>
    </section>
  );
}

type GroupedListItemProps = {
  badge: ReactNode;
  title: string;
  subtitle?: string;
  action?: ReactNode;
  last?: boolean;
};

export function GroupedListItem({
  badge,
  title,
  subtitle,
  action,
  last = false,
}: GroupedListItemProps) {
  return (
    <div className={`pelican-grouped-item${last ? " is-last" : ""}`}>
      <div className="pelican-grouped-badge">{badge}</div>
      <div className="pelican-grouped-copy">
        <p className="pelican-grouped-item-title">{title}</p>
        {subtitle ? <p className="pelican-grouped-item-subtitle">{subtitle}</p> : null}
      </div>
      {action ? <div className="pelican-grouped-action">{action}</div> : null}
    </div>
  );
}
