export function BrowserGuide({ nfc = false }: { nfc?: boolean }) {
  return (
    <dialog className="browser-guide" aria-label="浏览器打开指引">
      <svg className="browser-guide-arrow" aria-hidden="true" viewBox="0 0 80 56" fill="none">
        <path d="M5 51C38 48 57 32 68 7M49 15L69 5l3 22" stroke="currentColor" strokeWidth="2.5"
          strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <div className="browser-guide-card">
        <p>点击右上角 <span className="browser-guide-menu">···</span>，选择<span className="browser-guide-choice">“<strong data-browser-menu>在默认浏览器中打开</strong>”</span>{nfc && (
          <span data-nfc-outcome>，即可直接进入赴星之约</span>
        )}</p>
        <button className="browser-guide-close" type="button" autoFocus>知道了</button>
      </div>
    </dialog>
  );
}

export function LaunchFallback({ storeUrl, installLabel = "安装鸿蒙版" }: { storeUrl: string; installLabel?: string }) {
  return (
    <div className="launch-fallback" hidden>
      <p role="status">未检测到已安装的赴星之约</p>
      {storeUrl ? (
        <a className="launch-install" href={storeUrl} rel="noreferrer" referrerPolicy="no-referrer">{installLabel}</a>
      ) : <p>鸿蒙版 · 邀请测试中</p>}
    </div>
  );
}
