import { Icon, type IconName } from "./icon";
export function EmptyState({ icon, title, children }: { icon: IconName; title: string; children: React.ReactNode }) {
  return <section className="empty-state card"><div className="empty-icon"><Icon name={icon} size={30}/></div><h2>{title}</h2><p>{children}</p></section>;
}
