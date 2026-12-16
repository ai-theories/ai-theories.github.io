// Canvas chart from snapshot bars; live ticks append as a line.
export function drawChart(canvas, bars, livePrices = []) {
  const ctx = canvas.getContext('2d');
  const { width, height } = canvas;
  ctx.clearRect(0, 0, width, height);
  const values = bars.flatMap((b) => [b.high, b.low]).concat(livePrices);
  const min = Math.min(...values); const max = Math.max(...values);
  const pad = (max - min) * 0.08 || 1;
  const y = (v) => height - 28 - ((v - min + pad) / (max - min + pad * 2)) * (height - 48);
  ctx.strokeStyle = '#2e364d'; ctx.fillStyle = '#8b94a7'; ctx.font = '11px system-ui';
  for (let i = 0; i <= 4; i++) {
    const v = min + ((max - min) / 4) * i;
    ctx.beginPath(); ctx.moveTo(44, y(v)); ctx.lineTo(width - 8, y(v)); ctx.stroke();
    ctx.fillText(v.toFixed(2), 2, y(v) + 3);
  }
  const step = (width - 60) / Math.max(bars.length + livePrices.length, 1);
  bars.forEach((bar, i) => {
    const x = 48 + i * step;
    ctx.strokeStyle = bar.close >= bar.open ? '#089981' : '#f23645';
    ctx.fillStyle = ctx.strokeStyle;
    ctx.beginPath(); ctx.moveTo(x, y(bar.high)); ctx.lineTo(x, y(bar.low)); ctx.stroke();
    const top = y(Math.max(bar.open, bar.close));
    const bottom = y(Math.min(bar.open, bar.close));
    ctx.fillRect(x - Math.max(2, step * 0.32), top, Math.max(4, step * 0.64), Math.max(1, bottom - top));
  });
  if (livePrices.length) {
    ctx.strokeStyle = '#2962ff'; ctx.lineWidth = 2; ctx.beginPath();
    livePrices.forEach((price, i) => {
      const x = 48 + (bars.length + i) * step;
      if (i === 0) ctx.moveTo(x, y(price)); else ctx.lineTo(x, y(price));
    });
    ctx.stroke(); ctx.lineWidth = 1;
  }
}
