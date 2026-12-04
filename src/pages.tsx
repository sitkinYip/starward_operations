import { BrowserGuide, LaunchFallback } from "./cards/LaunchPanels.tsx";

const playerUrl = "https://sitkin.top/questions/";

export type StoreProps = { storeUrl: string; isTestInvite: boolean };

function AppGalleryAction({ storeUrl, isTestInvite }: StoreProps) {
  return storeUrl ? (
    <a className="action store" href={storeUrl} referrerPolicy="no-referrer" rel="noreferrer">
      {isTestInvite ? "参加鸿蒙邀请测试" : "安装或打开鸿蒙 App"}
    </a>
  ) : (
    <button className="action store" type="button" disabled>鸿蒙版 · 邀请测试中</button>
  );
}

function StarAtlas() {
  return (
    <div className="atlas" aria-hidden="true">
      <div className="orbit outer"><i /><i /></div>
      <div className="orbit middle"><i /></div>
      <div className="orbit inner"><i /></div>
      <img className="atlas-star" src="/brand/starward.webp" alt="" width="384" height="384" />
    </div>
  );
}

export function Home(store: StoreProps) {
  return (
    <>
      <header className="masthead">
        <div className="signature">
          <img src="/brand/icon-48.png" width="36" height="36" alt="" />
          <span lang="en">Starward</span>
        </div>
        <a className="header-link" href="#get-app">获取应用 <span aria-hidden="true">↓</span></a>
      </header>
      <main className="landing">
        <section className="hero" aria-labelledby="brand-title">
          <div className="hero-copy">
            <h1 id="brand-title">赴星之约</h1>
            <p className="intro">从一道题出发，循着线索探索，在旅途中收集来信与回忆。</p>
            <div className="actions" id="get-app">
              <AppGalleryAction {...store} />
              <a className="action player" href={playerUrl}>进入玩家网页版 <span aria-hidden="true">↗</span></a>
            </div>
          </div>
          <StarAtlas />
        </section>
      </main>
    </>
  );
}

export function Invite({ markData, storeUrl, isTestInvite }: StoreProps & { markData: string }) {
  const installLabel = isTestInvite ? "参加鸿蒙邀请测试" : "安装鸿蒙版";
  return (
    <>
      <main className="invite">
        <img className="invite-mark" src={markData} alt="" width="72" height="72" />
        <h1>赴星之约</h1>
        <p>你的星空邀约已就绪。打开赴星之约 App，接受这份邀请。</p>
        <div className="launch-actions">
          <button className="action store" type="button" data-launch-button disabled>
            <span data-launch-label>打开赴星之约 App</span>
          </button>
          <LaunchFallback storeUrl={storeUrl} installLabel={installLabel} />
        </div>
        {storeUrl ? (
          <a className="action nfc-install" href={storeUrl} referrerPolicy="no-referrer" rel="noreferrer">{installLabel}</a>
        ) : <p className="nfc-install tap-again">鸿蒙版 · 邀请测试中</p>}
        <p className="tap-again">安装完成后，请再次碰一下邀请卡。</p>
      </main>
      <BrowserGuide nfc />
    </>
  );
}
