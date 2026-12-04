import { InstallAction, Note, PrimaryAction } from "../content";
import { StarMark } from "../StarMark";
import type { CardProps, CardTheme } from "../types";
import "./aurora.css";

const stars = [
  [32, 104, .9], [64, 220, 1.2], [82, 56, .8], [108, 168, 1], [126, 279, .9],
  [145, 91, 1.3], [163, 204, .65], [183, 51, .7], [200, 243, 1.1], [218, 129, .8],
  [240, 33, 1], [252, 294, .8], [276, 72, .7], [303, 256, .9], [318, 19, .9],
  [364, 53, .7], [382, 299, 1.1], [400, 92, .7], [426, 244, .8], [448, 30, .8],
  [477, 271, 1], [498, 81, .65], [512, 198, .9], [535, 41, 1.1], [553, 250, 1.2],
  [574, 112, .7], [601, 211, .8], [628, 64, 1], [655, 166, .9],
];

function AuroraCard({ to, title, note, meta, cta, deepLink, storeUrl }: CardProps) {
  return (
    <main className="invite-page aurora">
      <div className="invite-stack">
        <div className="aurora-sky" aria-hidden="true">
          <svg className="star-field" viewBox="0 0 680 310" fill="currentColor">
            {stars.map(([cx, cy, r]) => <circle key={cx} cx={cx} cy={cy} r={r} />)}
          </svg>
          <StarMark variant="aurora" />
        </div>
        <article className="invite-card aurora-glass" aria-labelledby="invite-title">
          {to && <p className="salutation">致 {to}</p>}
          <h1 id="invite-title">{title}</h1>
          <Note note={note} />
          {meta && <p className="invite-meta">{meta}</p>}
          <PrimaryAction cta={cta} deepLink={deepLink} storeUrl={storeUrl} />
        </article>
        <InstallAction storeUrl={storeUrl} prompt="尚未安装鸿蒙版？" linkText="前往获取" />
      </div>
    </main>
  );
}

export const aurora: CardTheme = {
  id: "aurora",
  defaults: {
    title: "赴星之约 · 冬夜观测",
    note: "星轨已为你校准。愿你在今夜的线索与来信里，找到属于自己的坐标。",
    cta: "开启赴星之约",
  },
  Card: AuroraCard,
};
