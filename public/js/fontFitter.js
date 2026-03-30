/**
 * Auto-fits text into a bounding box by reducing font size.
 * Uses binary search for efficiency.
 */

export function fitText(element, maxFontSize, minFontSize = 5) {
  // Ensure element is in the DOM and has dimensions
  if (!element.clientHeight || !element.clientWidth) return;

  let lo = minFontSize;
  let hi = maxFontSize;

  // Quick check: does it already fit at max size?
  element.style.fontSize = hi + 'px';
  if (element.scrollHeight <= element.clientHeight + 1 &&
      element.scrollWidth <= element.clientWidth + 1) {
    return; // fits at original size
  }

  // Binary search for the largest font size that fits
  while (hi - lo > 0.5) {
    const mid = (lo + hi) / 2;
    element.style.fontSize = mid + 'px';
    element.style.lineHeight = '1.15';

    if (element.scrollHeight > element.clientHeight + 1 ||
        element.scrollWidth > element.clientWidth + 1) {
      hi = mid;
    } else {
      lo = mid;
    }
  }

  element.style.fontSize = lo + 'px';
  element.style.lineHeight = '1.15';
}

/**
 * Fits all overlay elements on a page
 */
export function fitAllOverlays(container) {
  const overlays = container.querySelectorAll('.text-block-overlay');
  overlays.forEach(el => {
    const maxSize = parseFloat(el.dataset.fontSize) || 14;
    fitText(el, maxSize);
  });
}
