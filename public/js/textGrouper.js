/**
 * Groups text items into logical blocks for translation.
 * Merges items on the same line, then groups adjacent lines into blocks.
 */

export function groupTextItems(items) {
  if (!items.length) return [];

  // Sort by Y (top to bottom), then X (left to right)
  const sorted = [...items].sort((a, b) => {
    const yDiff = a.y - b.y;
    if (Math.abs(yDiff) > a.fontSize * 0.4) return yDiff;
    return a.x - b.x;
  });

  // Step 1: Group items into lines (same Y within threshold)
  const lines = [];
  let currentLine = [sorted[0]];

  for (let i = 1; i < sorted.length; i++) {
    const item = sorted[i];
    const prevItem = currentLine[currentLine.length - 1];
    const yThreshold = Math.max(item.fontSize, prevItem.fontSize) * 0.5;

    if (Math.abs(item.y - prevItem.y) <= yThreshold) {
      currentLine.push(item);
    } else {
      currentLine.sort((a, b) => a.x - b.x);
      lines.push(currentLine);
      currentLine = [item];
    }
  }
  currentLine.sort((a, b) => a.x - b.x);
  lines.push(currentLine);

  // Step 2: Compute line bounding boxes
  const lineBounds = lines.map(line => {
    const xs = line.map(it => it.x);
    const ys = line.map(it => it.y);
    const rights = line.map(it => it.x + it.width);
    const bottoms = line.map(it => it.y + it.height);
    const fontSize = mostFrequent(line.map(it => it.fontSize));
    const text = line.map(it => it.str).join('');

    return {
      items: line,
      text,
      x: Math.min(...xs),
      y: Math.min(...ys),
      right: Math.max(...rights),
      bottom: Math.max(...bottoms),
      fontSize
    };
  });

  // Step 3: Group lines into blocks
  const blocks = [];
  let currentBlock = [lineBounds[0]];

  for (let i = 1; i < lineBounds.length; i++) {
    const line = lineBounds[i];
    const prevLine = currentBlock[currentBlock.length - 1];

    const verticalGap = line.y - prevLine.bottom;
    const maxFontSize = Math.max(line.fontSize, prevLine.fontSize);
    const gapThreshold = maxFontSize * 1.8;

    // Check horizontal overlap
    const overlapLeft = Math.max(line.x, prevLine.x);
    const overlapRight = Math.min(line.right, prevLine.right);
    const overlap = Math.max(0, overlapRight - overlapLeft);
    const minWidth = Math.min(line.right - line.x, prevLine.right - prevLine.x);
    const overlapRatio = minWidth > 0 ? overlap / minWidth : 0;

    // Check if font sizes are similar
    const fontSizeRatio = Math.min(line.fontSize, prevLine.fontSize) / Math.max(line.fontSize, prevLine.fontSize);

    if (verticalGap <= gapThreshold && verticalGap >= -maxFontSize * 0.5 &&
        overlapRatio > 0.3 && fontSizeRatio > 0.6) {
      currentBlock.push(line);
    } else {
      blocks.push(currentBlock);
      currentBlock = [line];
    }
  }
  blocks.push(currentBlock);

  // Step 4: Convert blocks to output format
  return blocks.map((blockLines, index) => {
    const x = Math.min(...blockLines.map(l => l.x));
    const y = Math.min(...blockLines.map(l => l.y));
    const right = Math.max(...blockLines.map(l => l.right));
    const bottom = Math.max(...blockLines.map(l => l.bottom));
    const fontSize = mostFrequent(blockLines.map(l => l.fontSize));
    const text = blockLines.map(l => l.text).join('\n');

    return {
      id: `b${index}`,
      text,
      x,
      y,
      width: right - x,
      height: bottom - y,
      fontSize,
      lineCount: blockLines.length
    };
  });
}

function mostFrequent(arr) {
  const counts = {};
  let maxCount = 0;
  let maxVal = arr[0];
  for (const val of arr) {
    const key = Math.round(val * 10);
    counts[key] = (counts[key] || 0) + 1;
    if (counts[key] > maxCount) {
      maxCount = counts[key];
      maxVal = val;
    }
  }
  return maxVal;
}
