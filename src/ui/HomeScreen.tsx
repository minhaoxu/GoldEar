export function HomeScreen({
  onConfigureScaleDegree,
  onConfigureInterval,
}: {
  onConfigureScaleDegree: () => void;
  onConfigureInterval: () => void;
}) {
  return <section aria-labelledby="home-title"><p className="eyebrow">每天，听得更清楚一点</p><h1 id="home-title">开始倾听</h1><p className="muted">选择一种练习，专注于每一个音。</p><div className="module-grid"><button className="module-card" onClick={onConfigureScaleDegree}><span className="card-number" aria-hidden="true">01</span><strong>调内音级</strong><span>在大调语境中辨认 1–7 级</span><span className="card-action">配置训练 →</span></button><button className="module-card" onClick={onConfigureInterval}><span className="card-number" aria-hidden="true">02</span><strong>音程</strong><span>辨认两音之间的距离</span><span className="card-action">配置训练 →</span></button></div></section>;
}
