import { BoundingBox, SnapLine } from "@/src/builder/store/useBuilderStore";

// Increased from 2 to 5 to give it a strong "magnetic" Canva lock-in feel
const SNAP_THRESHOLD = 6;

export function calculateSnapping(
  activeId: string,
  newX: number,
  newY: number,
  width: number,
  height: number,
  allBounds: Record<string, BoundingBox>,
  canvasWidth?: number, // 🟢 NEW: Pass canvas width
  canvasHeight?: number, // 🟢 NEW: Pass canvas height
): { snappedX: number; snappedY: number; lines: SnapLine[] } {
  const activeLeft = newX;
  const activeRight = newX + width;
  const activeCenterX = newX + width / 2;

  const activeTop = newY;
  const activeBottom = newY + height;
  const activeCenterY = newY + height / 2;

  let minDiffX = SNAP_THRESHOLD;
  let minDiffY = SNAP_THRESHOLD;

  let bestSnapX: { pos: number; linePos: number } | null = null;
  let bestSnapY: { pos: number; linePos: number } | null = null;

  const lines: SnapLine[] = [];
  const keys = Object.keys(allBounds);
  const otherIds = keys.filter((id) => id !== activeId);

  if (canvasWidth && canvasHeight) {
    const targetCenterX = canvasWidth / 2;
    const targetCenterY = canvasHeight / 2;

    // Check X center
    if (Math.abs(activeCenterX - targetCenterX) < minDiffX) {
      minDiffX = Math.abs(activeCenterX - targetCenterX);
      bestSnapX = { pos: targetCenterX - width / 2, linePos: targetCenterX };
    }

    // Check Y center
    if (Math.abs(activeCenterY - targetCenterY) < minDiffY) {
      minDiffY = Math.abs(activeCenterY - targetCenterY);
      bestSnapY = { pos: targetCenterY - height / 2, linePos: targetCenterY };
    }
  }

  // ==========================================
  // 1. STANDARD EDGE & CENTER SNAPPING
  // ==========================================
  for (let i = 0; i < otherIds.length; i++) {
    const id = otherIds[i];
    const bounds = allBounds[id];

    const targetLeft = bounds.x;
    const targetRight = bounds.x + bounds.width;
    const targetCenterX = bounds.x + bounds.width / 2;
    const targetTop = bounds.y;
    const targetBottom = bounds.y + bounds.height;
    const targetCenterY = bounds.y + bounds.height / 2;

    // --- X AXIS ---
    const targetXPositions = [targetLeft, targetCenterX, targetRight];

    for (let j = 0; j < 3; j++) {
      const targetPos = targetXPositions[j];

      if (Math.abs(activeLeft - targetPos) < minDiffX) {
        minDiffX = Math.abs(activeLeft - targetPos);
        bestSnapX = { pos: targetPos, linePos: targetPos };
      }
      if (Math.abs(activeCenterX - targetPos) < minDiffX) {
        minDiffX = Math.abs(activeCenterX - targetPos);
        bestSnapX = { pos: targetPos - width / 2, linePos: targetPos };
      }
      if (Math.abs(activeRight - targetPos) < minDiffX) {
        minDiffX = Math.abs(activeRight - targetPos);
        bestSnapX = { pos: targetPos - width, linePos: targetPos };
      }
    }

    // --- Y AXIS ---
    const targetYPositions = [targetTop, targetCenterY, targetBottom];

    for (let j = 0; j < 3; j++) {
      const targetPos = targetYPositions[j];

      if (Math.abs(activeTop - targetPos) < minDiffY) {
        minDiffY = Math.abs(activeTop - targetPos);
        bestSnapY = { pos: targetPos, linePos: targetPos };
      }
      if (Math.abs(activeCenterY - targetPos) < minDiffY) {
        minDiffY = Math.abs(activeCenterY - targetPos);
        bestSnapY = { pos: targetPos - height / 2, linePos: targetPos };
      }
      if (Math.abs(activeBottom - targetPos) < minDiffY) {
        minDiffY = Math.abs(activeBottom - targetPos);
        bestSnapY = { pos: targetPos - height, linePos: targetPos };
      }
    }
  }

  // ==========================================
  // 2. EQUIDISTANT (GAP) SNAPPING
  // ==========================================
  for (let i = 0; i < otherIds.length; i++) {
    for (let j = i + 1; j < otherIds.length; j++) {
      const b1 = allBounds[otherIds[i]];
      const b2 = allBounds[otherIds[j]];

      // Horizontal Gaps (Elements must roughly align vertically to matter)
      const overlapY = !(b1.y + b1.height < b2.y || b1.y > b2.y + b2.height);
      if (overlapY) {
        const leftBox = b1.x < b2.x ? b1 : b2;
        const rightBox = b1.x < b2.x ? b2 : b1;
        const gap = rightBox.x - (leftBox.x + leftBox.width);

        if (gap > 0) {
          // Check if Active is to the right of rightBox
          const currentGapRight = activeLeft - (rightBox.x + rightBox.width);
          if (Math.abs(currentGapRight - gap) < minDiffX) {
            minDiffX = Math.abs(currentGapRight - gap);
            bestSnapX = { pos: rightBox.x + rightBox.width + gap, linePos: 0 };

            lines.push({
              axis: "x",
              position: 0,
              isMeasurement: true,
              gap: Math.round(gap),
              startX: leftBox.x + leftBox.width,
              endX: rightBox.x,
              startY: activeCenterY,
              endY: activeCenterY,
            });
            lines.push({
              axis: "x",
              position: 0,
              isMeasurement: true,
              gap: Math.round(gap),
              startX: rightBox.x + rightBox.width,
              endX: rightBox.x + rightBox.width + gap,
              startY: activeCenterY,
              endY: activeCenterY,
            });
          }

          // Check if Active is to the left of leftBox
          const currentGapLeft = leftBox.x - activeRight;
          if (Math.abs(currentGapLeft - gap) < minDiffX) {
            minDiffX = Math.abs(currentGapLeft - gap);
            bestSnapX = { pos: leftBox.x - gap - width, linePos: 0 };

            lines.push({
              axis: "x",
              position: 0,
              isMeasurement: true,
              gap: Math.round(gap),
              startX: leftBox.x - gap,
              endX: leftBox.x,
              startY: activeCenterY,
              endY: activeCenterY,
            });
            lines.push({
              axis: "x",
              position: 0,
              isMeasurement: true,
              gap: Math.round(gap),
              startX: leftBox.x + leftBox.width,
              endX: rightBox.x,
              startY: activeCenterY,
              endY: activeCenterY,
            });
          }
        }
      }

      // Vertical Gaps (Elements must roughly align horizontally to matter)
      const overlapX = !(b1.x + b1.width < b2.x || b1.x > b2.x + b2.width);
      if (overlapX) {
        const topBox = b1.y < b2.y ? b1 : b2;
        const bottomBox = b1.y < b2.y ? b2 : b1;
        const gap = bottomBox.y - (topBox.y + topBox.height);

        if (gap > 0) {
          // Check if Active is below bottomBox
          const currentGapBottom = activeTop - (bottomBox.y + bottomBox.height);
          if (Math.abs(currentGapBottom - gap) < minDiffY) {
            minDiffY = Math.abs(currentGapBottom - gap);
            bestSnapY = {
              pos: bottomBox.y + bottomBox.height + gap,
              linePos: 0,
            };

            lines.push({
              axis: "y",
              position: 0,
              isMeasurement: true,
              gap: Math.round(gap),
              startY: topBox.y + topBox.height,
              endY: bottomBox.y,
              startX: activeCenterX,
              endX: activeCenterX,
            });
            lines.push({
              axis: "y",
              position: 0,
              isMeasurement: true,
              gap: Math.round(gap),
              startY: bottomBox.y + bottomBox.height,
              endY: bottomBox.y + bottomBox.height + gap,
              startX: activeCenterX,
              endX: activeCenterX,
            });
          }

          // Check if Active is above topBox
          const currentGapTop = topBox.y - activeBottom;
          if (Math.abs(currentGapTop - gap) < minDiffY) {
            minDiffY = Math.abs(currentGapTop - gap);
            bestSnapY = { pos: topBox.y - gap - height, linePos: 0 };

            lines.push({
              axis: "y",
              position: 0,
              isMeasurement: true,
              gap: Math.round(gap),
              startY: topBox.y - gap,
              endY: topBox.y,
              startX: activeCenterX,
              endX: activeCenterX,
            });
            lines.push({
              axis: "y",
              position: 0,
              isMeasurement: true,
              gap: Math.round(gap),
              startY: topBox.y + topBox.height,
              endY: bottomBox.y,
              startX: activeCenterX,
              endX: activeCenterX,
            });
          }
        }
      }
    }
  }

  const snappedX = bestSnapX ? bestSnapX.pos : newX;
  const snappedY = bestSnapY ? bestSnapY.pos : newY;

  // Add standard lines if we didn't override with a measurement
  if (bestSnapX && !lines.find((l) => l.axis === "x")) {
    lines.push({ axis: "x", position: bestSnapX.linePos });
  }
  if (bestSnapY && !lines.find((l) => l.axis === "y")) {
    lines.push({ axis: "y", position: bestSnapY.linePos });
  }

  return { snappedX, snappedY, lines };
}
