/**
 * Renders translated text as HTML overlays on top of the PDF canvas.
 */

import { fitText } from './fontFitter.js';

export function renderOverlays(container, blocks, translations, targetLang) {
  // Remove existing overlay layer if any
  const existing = container.querySelector('.overlay-layer');
  if (existing) existing.remove();

  const overlayLayer = document.createElement('div');
  overlayLayer.className = 'overlay-layer';

  for (const block of blocks) {
    const translated = translations[block.id];
    if (!translated) continue;

    const div = document.createElement('div');
    div.className = 'text-block-overlay';
    div.setAttribute('data-lang', targetLang);
    div.setAttribute('data-block-id', block.id);
    div.setAttribute('data-fontSize', block.fontSize);

    // Position and size to exactly cover original text
    const padding = 1;
    div.style.left = (block.x - padding) + 'px';
    div.style.top = (block.y - padding) + 'px';
    div.style.width = (block.width + padding * 2) + 'px';
    div.style.height = (block.height + padding * 2) + 'px';
    div.style.fontSize = block.fontSize + 'px';
    div.style.lineHeight = '1.2';

    // Set text direction for specific languages
    if (targetLang === 'km') {
      div.style.lineHeight = '1.4'; // Khmer needs more line height
    }

    div.textContent = translated;
    overlayLayer.appendChild(div);
  }

  container.appendChild(overlayLayer);

  // Fit text in all overlays after DOM insertion
  requestAnimationFrame(() => {
    const overlays = overlayLayer.querySelectorAll('.text-block-overlay');
    overlays.forEach(el => {
      const maxSize = parseFloat(el.dataset.fontSize) || 14;
      fitText(el, maxSize);
    });
  });

  return overlayLayer;
}
