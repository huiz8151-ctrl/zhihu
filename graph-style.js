/* Shared stage colors and restrained visual tokens for both graph canvases. */
(() => {
  'use strict';
  const palette = ['#0f88eb', '#00b96b', '#ff9607', '#7c4dff', '#14b8a6', '#e54d8f', '#f79009', '#86b7fe'];
  function hex(value) {
    const color = String(value || '');
    if (/^#[0-9a-f]{6}$/i.test(color)) return color;
    if (/^#[0-9a-f]{3}$/i.test(color)) return '#' + [...color.slice(1)].map(c => c + c).join('');
    return palette[0];
  }
  function tint(color, strength) {
    const rgb = hex(color).slice(1).match(/../g).map(c => parseInt(c, 16));
    return '#' + rgb.map(c => Math.round(255 + (c - 255) * strength).toString(16).padStart(2, '0')).join('');
  }
  function phaseColors(nodes) {
    const result = new Map();
    nodes.forEach(n => {
      const phase = n.phase || '定位';
      if (!result.has(phase)) result.set(phase, palette[result.size % palette.length]);
    });
    return result;
  }
  function nodeStyle(color) {
    color = hex(color);
    return `--node-accent:${color};--node-tint:${tint(color, .13)};--node-wash:${tint(color, .035)};--node-border:${tint(color, .22)};`;
  }
  function arrowMarker(id, color) {
    return `<marker id="${id}" viewBox="0 0 12 12" refX="10" refY="6" markerWidth="10" markerHeight="10" markerUnits="userSpaceOnUse" orient="auto"><polygon points="1,1 11,6 1,11 3.5,6" fill="${hex(color)}" stroke="none"/></marker>`;
  }
  window.ZhituGraphStyle = { palette, hex, tint, phaseColors, nodeStyle, arrowMarker };
})();
