import { InstallAction, Note, PrimaryAction } from "../content";
import { StarMark } from "../StarMark";
import type { CardProps, CardTheme } from "../types";
import "./frost.css";

function FrostCard({ to, title, note, meta, cta, deepLink, storeUrl }: CardProps) {
  return (
    <main className="invite-page frost">
      <div className="invite-stack">
        <div className="frost-brand">
          <StarMark variant="frost" />
          <p>赴星之约</p>
        </div>
        <article className="invite-card frost-frame" aria-labelledby="invite-title">
          {to && <p className="salutation">致 · {to}</p>}
          <h1 id="invite-title">{title}</h1>
          <Note note={note} />
          {meta && <p className="invite-meta">{meta}</p>}
          <PrimaryAction cta={cta} deepLink={deepLink} storeUrl={storeUrl} />
        </article>
        <InstallAction storeUrl={storeUrl} prompt="首次使用？" linkText="前往安装鸿蒙版" />
      </div>
    </main>
  );
}

export const frost: CardTheme = {
  id: "frost",
  defaults: {
    title: "冬夜观测站 · 特别邀约",
    note: "你的专属旅程已准备就绪。点击下方按钮，即刻进入这场向着星辰的冒险。",
    cta: "接受邀请",
  },
  Card: FrostCard,
};
