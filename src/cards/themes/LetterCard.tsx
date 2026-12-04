import { InstallAction, Note, PrimaryAction } from "../content";
import { StarMark } from "../StarMark";
import type { CardProps, CardTheme } from "../types";
import "./letter.css";

function LetterCard({ to, title, note, meta, cta, deepLink, storeUrl }: CardProps) {
  return (
    <main className="invite-page letter">
      <div className="invite-stack">
        <article className="invite-card letter-paper" aria-labelledby="invite-title">
          <div className="letter-seal"><StarMark variant="letter" /></div>
          <h1 id="invite-title">{title}</h1>
          {to && <p className="salutation">致 {to}</p>}
          <Note note={note} />
          {meta && <p className="invite-meta letter-signature">—— {meta}</p>}
        </article>
        <PrimaryAction cta={cta} deepLink={deepLink} storeUrl={storeUrl} />
        <InstallAction storeUrl={storeUrl} prompt="还没安装？" linkText="获取赴星之约鸿蒙版" />
      </div>
    </main>
  );
}

export const letter: CardTheme = {
  id: "letter",
  defaults: {
    title: "展信安",
    note: "有一封跨越星海的邀约，\n正等待你亲手启封。\n循着微光向前，答案就在旅途尽头。",
    cta: "启封并打开应用",
  },
  Card: LetterCard,
};
