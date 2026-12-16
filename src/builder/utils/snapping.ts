import type { BoundingBox, SnapLine } from "@/src/builder/store/use-builder-store";
import type {
  AutofitRect,
  ResizeActiveEdges,
} from "@/src/storefront-core/text-box-autofit";

const SNAP_THRESHOLD = 6;

export interface SnapResizeRectParams {
  startRect: AutofitRect;
  candidateRect: AutofitRect;
  activeEdges: ResizeActiveEdges;
  gridSize: number;
  maxWidth?: number;
  maxHeight?: number;
}

export interface SnapResizeRectResult {
  rect: AutofitRect;
  snapped: boolean;
}

/**
 * Snaps a candidate resize rectangle to the configured grid step while keeping
 * opposite edges anchored (`right` when dragging `left`, `bottom` when dragging `top`).
 */
export function snapResizeRect({
  startRect,
  candidateRect,
  activeEdges,
  gridSize,
  maxWidth,
  maxHeight,
}: SnapResizeRectParams): SnapResizeRectResult {
  const rightAnchor = startRect.x + startRect.width;
  const bottomAnchor = startRect.y + startRect.height;

  let width = candidateRect.width;
  let height = candidateRect.height;
  let x = candidateRect.x;
  let y = candidateRect.y;
  let snappedX = false;
  let snappedY = false;

  const capMaxWidth = (w: number) =>
    maxWidth != null && Number.isFinite(maxWidth) ? Math.min(maxWidth, w) : w;
  const capMaxHeight = (h: number) =>
    maxHeight != null && Number.isFinite(maxHeight) ? Math.min(maxHeight, h) : h;

  if (gridSize <= 1) {
    if (activeEdges.left || activeEdges.right) {
      width = capMaxWidth(width);
      x = activeEdges.left ? rightAnchor - width : startRect.x;
    }
    if (activeEdges.top || activeEdges.bottom) {
      height = capMaxHeight(height);
      y = activeEdges.top ? bottomAnchor - height : startRect.y;
    }
    return { rect: { x, y, width, height }, snapped: false };
  }

  if (activeEdges.left || activeEdges.right) {
    const rawSnappedWidth = Math.round(candidateRect.width / gridSize) * gridSize;
    width = capMaxWidth(rawSnappedWidth);
    x = activeEdges.left ? rightAnchor - width : startRect.x;
    snappedX = Math.abs(width - candidateRect.width) < 1;
  }

  if (activeEdges.top || activeEdges.bottom) {
    const rawSnappedHeight = Math.round(candidateRect.height / gridSize) * gridSize;
    height = capMaxHeight(rawSnappedHeight);
    y = activeEdges.top ? bottomAnchor - height : startRect.y;
    snappedY = Math.abs(height - candidateRect.height) < 1;
  }

  return {
    rect: { x, y, width, height },
    snapped: snappedX || snappedY,
  };
}

export interface SnappingOptions {
  canvasWidth?: number;
  canvasHeight?: number;
  contentFrameWidth?: number;
  sectionBounds?: BoundingBox | null;
}

export function calculateSnapping(
  activeId: string,
  newX: number,
  newY: number,
  width: number,
  height: number,
  allBounds: Record<string, BoundingBox>,
  canvasWidth?: number,
  canvasHeight?: number,
  options?: SnappingOptions,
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
  const otherIds = Object.keys(allBounds).filter((id) => id !== activeId);

  const checkX = (targetPos: number) => {
    const diffLeft = Math.abs(activeLeft - targetPos);
    if (diffLeft < minDiffX) {
      minDiffX = diffLeft;
      bestSnapX = { pos: targetPos, linePos: targetPos };
    }
    const diffCenter = Math.abs(activeCenterX - targetPos);
    if (diffCenter < minDiffX) {
      minDiffX = diffCenter;
      bestSnapX = { pos: targetPos - width / 2, linePos: targetPos };
    }
    const diffRight = Math.abs(activeRight - targetPos);
    if (diffRight < minDiffX) {
      minDiffX = diffRight;
      bestSnapX = { pos: targetPos - width, linePos: targetPos };
    }
  };

  const checkY = (targetPos: number) => {
    const diffTop = Math.abs(activeTop - targetPos);
    if (diffTop < minDiffY) {
      minDiffY = diffTop;
      bestSnapY = { pos: targetPos, linePos: targetPos };
    }
    const diffCenter = Math.abs(activeCenterY - targetPos);
    if (diffCenter < minDiffY) {
      minDiffY = diffCenter;
      bestSnapY = { pos: targetPos - height / 2, linePos: targetPos };
    }
    const diffBottom = Math.abs(activeBottom - targetPos);
    if (diffBottom < minDiffY) {
      minDiffY = diffBottom;
      bestSnapY = { pos: targetPos - height, linePos: targetPos };
    }
  };

  // 1. Canvas center & content frame column margins
  if (canvasWidth && canvasHeight) {
    checkX(canvasWidth / 2);
    checkY(canvasHeight / 2);

    const frameW = options?.contentFrameWidth;
    if (frameW && frameW < canvasWidth) {
      const marginLeft = (canvasWidth - frameW) / 2;
      const marginRight = marginLeft + frameW;
      checkX(marginLeft);
      checkX(marginRight);
    }
  }

  // 2. Parent section edges & center
  const sec = options?.sectionBounds;
  if (sec) {
    checkX(sec.x);
    checkX(sec.x + sec.width / 2);
    checkX(sec.x + sec.width);
    checkY(sec.y);
    checkY(sec.y + sec.height / 2);
    checkY(sec.y + sec.height);
  }

  // 3. Sibling edge & center snapping
  for (let i = 0; i < otherIds.length; i++) {
    const bounds = allBounds[otherIds[i]];
    checkX(bounds.x);
    checkX(bounds.x + bounds.width / 2);
    checkX(bounds.x + bounds.width);
    checkY(bounds.y);
    checkY(bounds.y + bounds.height / 2);
    checkY(bounds.y + bounds.height);
  }

  // 4. Equidistant gap snapping
  for (let i = 0; i < otherIds.length; i++) {
    for (let j = i + 1; j < otherIds.length; j++) {
      const b1 = allBounds[otherIds[i]];
      const b2 = allBounds[otherIds[j]];

      const overlapY = !(b1.y + b1.height < b2.y || b1.y > b2.y + b2.height);
      if (overlapY) {
        const leftBox = b1.x < b2.x ? b1 : b2;
        const rightBox = b1.x < b2.x ? b2 : b1;
        const gap = rightBox.x - (leftBox.x + leftBox.width);

        if (gap > 0) {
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

      const overlapX = !(b1.x + b1.width < b2.x || b1.x > b2.x + b2.width);
      if (overlapX) {
        const topBox = b1.y < b2.y ? b1 : b2;
        const bottomBox = b1.y < b2.y ? b2 : b1;
        const gap = bottomBox.y - (topBox.y + topBox.height);

        if (gap > 0) {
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

  const snappedX = bestSnapX ? (bestSnapX as { pos: number; linePos: number }).pos : newX;
  const snappedY = bestSnapY ? (bestSnapY as { pos: number; linePos: number }).pos : newY;

  if (bestSnapX && !lines.find((l) => l.axis === "x")) {
    lines.push({
      axis: "x",
      position: (bestSnapX as { pos: number; linePos: number }).linePos,
    });
  }
  if (bestSnapY && !lines.find((l) => l.axis === "y")) {
    lines.push({
      axis: "y",
      position: (bestSnapY as { pos: number; linePos: number }).linePos,
    });
  }

  return { snappedX, snappedY, lines };
}
