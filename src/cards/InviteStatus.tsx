import { StarMark } from "./StarMark";
import { InstallAction } from "./content";

const titles = {
  invalid: "邀请函已失效或不存在",
  expired: "这份邀请函已失效或暂未开放",
  error: "暂时无法读取邀请函",
};

interface InviteStatusProps {
  kind: "loading" | keyof typeof titles;
  storeUrl: string;
  onRetry?: () => void;
}

export function InviteStatus({ kind, storeUrl, onRetry }: InviteStatusProps) {
  return (
    <main className={"invite-page aurora invite-status invite-status-" + kind}>
      <div className="invite-stack">
        <div className="aurora-sky" aria-hidden="true"><StarMark variant="aurora" /></div>
        <div className="invite-card aurora-glass">
          {kind === "loading" ? <p role="status">正在读取邀请函…</p> : <h1>{titles[kind]}</h1>}
          {kind === "error" && (
            <button className="invite-action" type="button" onClick={onRetry}>重新加载</button>
          )}
        </div>
        {kind !== "loading" && <InstallAction storeUrl={storeUrl} prompt="" linkText="前往获取鸿蒙版" />}
      </div>
    </main>
  );
}
