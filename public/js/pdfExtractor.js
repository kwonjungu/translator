/**
 * PDF text extraction with position information using pdf.js
 */

export async function extractTextItems(page, viewport) {
  const textContent = await page.getTextContent();
  const items = [];

  for (const item of textContent.items) {
    if (!item.str || item.str.trim() === '') continue;

    const tx = pdfjsLib.Util.transform(viewport.transform, item.transform);

    const fontSize = Math.sqrt(item.transform[0] * item.transform[0] + item.transform[1] * item.transform[1]);
    const viewFontSize = Math.sqrt(tx[0] * tx[0] + tx[1] * tx[1]);

    // PDF coordinates: origin bottom-left, Y goes up
    // Viewport transform converts to screen coordinates (top-left origin)
    const x = tx[4];
    const y = tx[5] - viewFontSize; // adjust to top of text

    // Width from item
    const width = item.width * (viewport.scale || 1);
    const height = viewFontSize * 1.2; // approximate line height

    items.push({
      str: item.str,
      x: Math.round(x * 100) / 100,
      y: Math.round(y * 100) / 100,
      width: Math.round(width * 100) / 100,
      height: Math.round(height * 100) / 100,
      fontSize: Math.round(viewFontSize * 100) / 100,
      fontName: item.fontName || '',
      hasEOL: item.hasEOL || false
    });
  }

  return items;
}
