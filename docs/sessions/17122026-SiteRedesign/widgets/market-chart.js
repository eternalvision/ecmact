// market-chart: BTC / USD over a night glass panel; the line draws itself
(() => {
  WIDGET_FONTS.add('Barlow:wght@400;500;600');
  WIDGET_FONTS.add('Barlow+Semi+Condensed:wght@500;600');

  // a seeded walk, so the sample day is the same on every load
  const sampleDay = () => {
    let s = 11;
    let v = 95480;
    const out = [];
    for (let i = 0; i < 96; i++) {
      s = (s * 9301 + 49297) % 233280;
      v += (s / 233280 - 0.46) * 260;
      out.push(v);
    }
    return out;
  };

  const W = 340;
  const H = 150;
  const usd = (n) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });

  const chart = (v) => {
    const min = Math.min(...v);
    const max = Math.max(...v);
    const x = (i) => (i / (v.length - 1)) * (W - 24);
    const y = (p) => 18 + (1 - (p - min) / (max - min || 1)) * (H - 40);
    const pts = v.map((p, i) => `${x(i).toFixed(1)},${y(p).toFixed(1)}`);
    const line = 'M' + pts.join('L');
    const lx = x(v.length - 1);
    const ly = y(v[v.length - 1]);
    const oy = y(v[0]);
    return `<svg class="plot" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">
      <defs><linearGradient id="mc-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8ee3ff" stop-opacity=".28"/><stop offset="1" stop-color="#8ee3ff" stop-opacity="0"/></linearGradient></defs>
      <line class="open" x1="0" x2="${W}" y1="${oy.toFixed(1)}" y2="${oy.toFixed(1)}"/>
      <path class="area" d="${line}L${lx.toFixed(1)},${H}L0,${H}Z" fill="url(#mc-fill)"/>
      <path class="line" d="${line}" pathLength="1"/>
      <circle class="halo" cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="9"/>
      <circle class="pen" cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="3.5"/>
    </svg>`;
  };

  LOOKS['market-chart'] = (st, live) => {
    const v = live?.prices ?? sampleDay();
    const px = live?.last ?? v[v.length - 1];
    const ch = ((v[v.length - 1] - v[0]) / v[0]) * 100;
    const up = ch >= 0;
    const src =
      st === 'live' ? `Coinbase Exchange, updated ${live?.time ?? ''}` : 'Coinbase Exchange';
    return `<div class="wg wg-market-chart" data-look="market-chart">
      <div class="glass">
        <div class="top">
          <div class="pair"><span class="coin" aria-hidden="true">₿</span><span>Bitcoin <em>BTC / USD</em></span></div>
          <span class="chg${up ? ' up' : ' dn'}">${up ? '+' : '−'}${Math.abs(ch).toFixed(2)}%</span>
        </div>
        <div class="px">${usd(px)}</div>
        ${chart(v)}
        <div class="range" role="group" aria-label="Range">
          <button type="button" aria-pressed="true">1D</button><button type="button" aria-pressed="false">1W</button><button type="button" aria-pressed="false">1M</button><button type="button" aria-pressed="false">1Y</button>
        </div>
        <div class="foot"><span>Low ${usd(Math.min(...v)).replace(/\.\d+$/, '')}</span><span>High ${usd(Math.max(...v)).replace(/\.\d+$/, '')}</span></div>
        <div class="src">${src}</div>
        ${flag(st)}
      </div>
    </div>`;
  };
})();
