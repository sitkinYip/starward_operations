const playerUrl = "https://sitkin.top/questions/";

type StoreProps = { storeUrl: string };

function AppGalleryAction({ storeUrl }: StoreProps) {
  return storeUrl ? (
    <a className="action store" href={storeUrl} referrerPolicy="no-referrer" rel="noreferrer">
      安装或打开鸿蒙 App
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

export function Home({ storeUrl }: StoreProps) {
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
              <AppGalleryAction storeUrl={storeUrl} />
              <a className="action player" href={playerUrl}>进入玩家网页版 <span aria-hidden="true">↗</span></a>
            </div>
          </div>
          <StarAtlas />
        </section>
      </main>
    </>
  );
}

export function Invite({ storeUrl, markData }: StoreProps & { markData: string }) {
  return (
    <main className="invite">
      <img className="invite-mark" src={markData} alt="" width="72" height="72" />
      <h1>赴星之约</h1>
      <p>你已碰触 NFC 邀请卡。请在鸿蒙手机上安装或打开应用，接受这份邀请。</p>
      <AppGalleryAction storeUrl={storeUrl} />
      <p className="tap-again">安装完成后，请再次碰一下邀请卡。</p>
    </main>
  );
}
