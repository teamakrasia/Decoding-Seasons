import { describe, expect, it } from 'vitest';
import {
  layoutCompactSettingsGrid,
  layoutDesktopSettings,
  type CompactSettingsGrid,
  type DesktopSettingsLayout,
} from '@/ui/settingsLayout';

const clamp = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, value));

function desktopLayout(w: number, h: number, touch = false): DesktopSettingsLayout {
  const u = clamp(Math.min(w / 1280, h / 720), 0.58, 2.2);
  const groundY = h - clamp(h * 0.085, 44, 96);
  const headingY = clamp(h * 0.1, 48 * u, 92 * u);
  const panelTop = headingY + 82 * u;
  const panelBottom = groundY - 24 * u;
  const panelW = Math.min(724 * u, w - 70 * u);
  const panelH = Math.max(120, panelBottom - panelTop);
  const rim = Math.max(24, Math.min(64, Math.round(Math.min(panelW, panelH) * 0.12)));
  return layoutDesktopSettings({
    panelTop,
    panelBottom: panelTop + panelH,
    panelW,
    rim,
    u,
    touch,
  });
}

function rowBoxes(layout: DesktopSettingsLayout) {
  const heights = [
    layout.toggleH,
    layout.toggleH,
    layout.toggleH,
    layout.toggleH,
    layout.buttonH,
    layout.buttonH,
  ];
  return layout.stack.centers.map((center, index) => ({
    top: center - heights[index]! / 2,
    bottom: center + heights[index]! / 2,
  }));
}

const EPS = 0.01;

describe('desktop Settings row layout', () => {
  const cases: Array<[string, number, number, boolean]> = [
    ['1920x1080', 1920, 1080, false],
    ['1440x900', 1440, 900, false],
    ['1280x720', 1280, 720, false],
    ['1024x768', 1024, 768, false],
    ['800x600', 800, 600, false],
    ['760x520', 760, 520, false],
    ['1024x768 touch', 1024, 768, true],
    ['800x600 touch', 800, 600, true],
  ];

  for (const [label, w, h, touch] of cases) {
    it(`fits all six rows and the footer on ${label}`, () => {
      const layout = desktopLayout(w, h, touch);
      const boxes = rowBoxes(layout);

      expect(boxes).toHaveLength(6);
      for (const box of boxes) {
        expect(box.top).toBeGreaterThanOrEqual(layout.contentTop - EPS);
        expect(box.bottom).toBeLessThanOrEqual(layout.rowBottom + EPS);
      }

      // Rows never touch or overlap.
      for (let i = 1; i < boxes.length; i++) {
        expect(boxes[i]!.top - boxes[i - 1]!.bottom).toBeGreaterThan(0.5);
      }

      // Divider sits between the display toggles and the data buttons.
      expect(layout.stack.dividerY).not.toBeNull();
      const dividerY = layout.stack.dividerY!;
      expect(dividerY).toBeGreaterThan(boxes[3]!.bottom);
      expect(dividerY).toBeLessThan(boxes[4]!.top);
      expect(Math.min(dividerY - boxes[3]!.bottom, boxes[4]!.top - dividerY)).toBeGreaterThan(3);

      // Status sits below the rows and the hint bar below the status.
      expect(layout.statusY - layout.statusFontSize / 2).toBeGreaterThan(boxes[5]!.bottom);
      expect(layout.statusY).toBeLessThan(layout.hintY + EPS);
      if (!touch) {
        expect(layout.hintH).toBeGreaterThanOrEqual(30);
        expect(layout.hintY - layout.hintH / 2).toBeGreaterThan(
          layout.statusY + layout.statusFontSize / 2,
        );
        expect(layout.hintY + layout.hintH / 2).toBeLessThanOrEqual(layout.contentBottom + EPS);
      } else {
        expect(layout.hintH).toBe(0);
      }

      expect(layout.statusY).toBeLessThanOrEqual(layout.contentBottom);
      expect(layout.contentTop).toBeGreaterThanOrEqual(30 - EPS);
    });
  }
});

/** Reproduce `addCompactPanel` geometry for a viewport + header. */
function compactPanelGeometry(w: number, h: number, touch: boolean) {
  const insets = { top: 0, right: 0, bottom: 0, left: 0 };
  const left = insets.left + 12;
  const reserved = touch ? 48 + 10 + 8 : 0;
  const right = Math.max(left + 160, w - insets.right - reserved - 4);
  const top = insets.top + 8;
  const bottomBound = h - insets.bottom - 8;
  const groundY = h - clamp(h * 0.085, 44, 96);
  const panelTop = top + 44 + 10;
  const width = Math.min(720, right - left);
  const dx = (left + right) / 2;
  let bottom = groundY - 8;
  if (bottom - panelTop < 232) {
    bottom = Math.min(bottomBound, panelTop + 232);
  }
  const height = Math.max(120, bottom - panelTop);
  const y = panelTop + height / 2;
  const rim = clamp(Math.round(height * 0.1), 22, 30);
  return {
    innerLeft: dx - width / 2 + rim,
    innerRight: dx + width / 2 - rim,
    innerTop: y - height / 2 + rim,
    innerBottom: y + height / 2 - rim,
    height,
    width,
  };
}

function cellGrid(w: number, h: number, touch: boolean): CompactSettingsGrid {
  const geometry = compactPanelGeometry(w, h, touch);
  return layoutCompactSettingsGrid({
    innerLeft: geometry.innerLeft,
    innerRight: geometry.innerRight,
    innerTop: geometry.innerTop,
    innerBottom: geometry.innerBottom,
  });
}

function overlaps(
  a: { left: number; right: number; top: number; bottom: number },
  b: { left: number; right: number; top: number; bottom: number },
): boolean {
  return a.left < b.right - EPS && b.left < a.right - EPS && a.top < b.bottom - EPS && b.top < a.bottom - EPS;
}

describe('compact Settings tile grid', () => {
  const cases: Array<[string, number, number, boolean, number]> = [
    ['844x390 touch landscape', 844, 390, true, 3],
    ['844x390 desktop short window', 844, 390, false, 3],
    ['640x360 touch landscape', 640, 360, true, 3],
    ['568x320 touch landscape', 568, 320, true, 3],
    ['390x844 narrow portrait', 390, 844, false, 2],
    ['320x480 tiny portrait', 320, 480, false, 1],
  ];

  for (const [label, w, h, touch, expectedColumns] of cases) {
    it(`lays out six non-overlapping tiles on ${label}`, () => {
      const geometry = compactPanelGeometry(w, h, touch);
      const grid = cellGrid(w, h, touch);

      expect(grid.columns).toBe(expectedColumns);
      expect(grid.rows).toBe(Math.ceil(6 / expectedColumns));
      expect(grid.cells).toHaveLength(6);

      for (const cell of grid.cells) {
        const colW = cell.right - cell.left;
        expect(colW).toBeGreaterThanOrEqual(100);
        expect(cell.left).toBeGreaterThanOrEqual(geometry.innerLeft - EPS);
        expect(cell.right).toBeLessThanOrEqual(geometry.innerRight + EPS);
        expect(cell.top).toBeGreaterThanOrEqual(geometry.innerTop - EPS);
        expect(cell.bottom).toBeLessThanOrEqual(geometry.innerBottom + EPS);
        expect(grid.toggleWidth).toBeLessThanOrEqual(colW + EPS);
        expect(grid.buttonWidth).toBeLessThanOrEqual(colW + EPS);
        expect(grid.labelMaxWidth).toBeLessThanOrEqual(colW + EPS);
        expect(cell.labelY).toBeLessThan(cell.controlY);
        // Control stays inside the cell's vertical bounds.
        expect(cell.controlY - grid.controlHeight / 2).toBeGreaterThanOrEqual(cell.top - EPS);
        expect(cell.controlY + grid.controlHeight / 2).toBeLessThanOrEqual(cell.bottom + EPS);
      }

      for (let i = 0; i < grid.cells.length; i++) {
        for (let j = i + 1; j < grid.cells.length; j++) {
          expect(overlaps(grid.cells[i]!, grid.cells[j]!)).toBe(false);
        }
      }

      // Controls never drop below a usable touch size on real phones.
      if (touch && expectedColumns >= 2) {
        expect(grid.controlHeight).toBe(44);
      }
      expect(grid.controlHeight).toBeGreaterThanOrEqual(24);

      // The divider sits in the gap between two rows, never inside a tile.
      if (grid.dividerY !== null) {
        for (const cell of grid.cells) {
          expect(grid.dividerY < cell.top - 1 || grid.dividerY > cell.bottom + 1).toBe(true);
        }
        const tops = [...new Set(grid.cells.map((cell) => Math.round(cell.row)))].sort((a, b) => a - b);
        expect(tops.length).toBeGreaterThan(1);
      }
    });
  }
});
