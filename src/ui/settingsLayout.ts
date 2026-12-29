/**
 * Pure layout math for the Settings screen.
 *
 * Desktop uses a single column of rows spread across the cream panel, with the
 * six controls grouped into audio, display and data. Compact phone layouts use
 * a grid of label-above-control tiles so all six controls stay at touch size
 * even on short landscape screens.
 */

export interface SettingsStackInput {
  top: number;
  bottom: number;
  heights: number[];
  /** Row index after which the divider sits (between that row and the next). */
  dividerAfter?: number;
  /** Relative size of the divider gap compared with normal row gaps. */
  dividerWeight?: number;
  /** Relative size of the top/bottom outer margins compared with normal gaps. */
  outerWeight?: number;
  /** Optional cap for normal gaps; any leftover space is centred. */
  maxGap?: number;
}

export interface SettingsStackLayout {
  centers: number[];
  top: number;
  bottom: number;
  gap: number;
  dividerY: number | null;
}

const clamp = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, value));

/** Distribute rows and gaps evenly between `top` and `bottom`. */
export function layoutSettingsStack(input: SettingsStackInput): SettingsStackLayout {
  const {
    top,
    bottom,
    heights,
    dividerAfter = -1,
    dividerWeight = 1.7,
    outerWeight = 0.6,
    maxGap = Number.POSITIVE_INFINITY,
  } = input;

  const count = heights.length;
  if (count === 0) return { centers: [], top, bottom: top, gap: 0, dividerY: null };

  const totalHeight = heights.reduce((sum, height) => sum + height, 0);
  const gapWeights: number[] = [];
  for (let i = 0; i < count - 1; i++) {
    gapWeights.push(i === dividerAfter ? dividerWeight : 1);
  }
  const weightSum = gapWeights.reduce((sum, weight) => sum + weight, 0);
  const free = Math.max(0, bottom - top - totalHeight);
  let gap = free / (2 * outerWeight + weightSum);
  let offset: number;

  if (gap > maxGap) {
    gap = maxGap;
    const usedGaps = weightSum * gap;
    offset = Math.max(0, (free - usedGaps) / 2);
  } else {
    offset = outerWeight * gap;
  }

  const centers: number[] = [];
  let y = top + offset;
  let dividerY: number | null = null;
  for (let i = 0; i < count; i++) {
    const height = heights[i]!;
    centers.push(y + height / 2);
    y += height;
    if (i < count - 1) {
      const gapHeight = gapWeights[i]! * gap;
      if (i === dividerAfter) dividerY = y + gapHeight / 2;
      y += gapHeight;
    }
  }

  // If the divider would sit inside/touching a row (very tight layouts), hide it.
  if (dividerY !== null && dividerAfter >= 0 && dividerAfter + 1 < centers.length) {
    const prevBottom = centers[dividerAfter]! + heights[dividerAfter]! / 2;
    const nextTop = centers[dividerAfter + 1]! - heights[dividerAfter + 1]! / 2;
    if (dividerY <= prevBottom + 1 || dividerY >= nextTop - 1) dividerY = null;
  }

  return { centers, top: top + offset, bottom: y, gap, dividerY };
}

export interface DesktopSettingsInput {
  panelTop: number;
  panelBottom: number;
  panelW: number;
  rim: number;
  u: number;
  touch: boolean;
}

export interface DesktopSettingsLayout {
  panelH: number;
  contentInsetY: number;
  contentTop: number;
  contentBottom: number;
  toggleH: number;
  buttonH: number;
  hintH: number;
  hintY: number;
  hintMaxWidth: number;
  statusFontSize: number;
  statusY: number;
  rowBottom: number;
  stack: SettingsStackLayout;
}

/**
 * Vertical rhythm for the desktop/tablet Settings panel. The nine-slice rim is
 * sized for corners, so content only needs a small vertical inset while the
 * horizontal rim still keeps labels clear of the rounded corners.
 */
export function layoutDesktopSettings(input: DesktopSettingsInput): DesktopSettingsLayout {
  const { panelTop, panelBottom, panelW, rim, u, touch } = input;
  const panelH = Math.max(0, panelBottom - panelTop);
  const contentInsetY = Math.min(rim, Math.max(30, 30 * u));
  const contentTop = panelTop + contentInsetY;
  const contentBottom = panelBottom - contentInsetY;

  const hintH = touch ? 0 : Math.max(30, Math.round(28 * u));
  const hintY = contentBottom - hintH / 2;
  const statusFontSize = Math.max(8, Math.round(10 * u));
  const statusY = touch
    ? contentBottom - 6 * u - statusFontSize / 2
    : hintY - hintH / 2 - 8 * u - statusFontSize / 2;

  const toggleH = touch ? Math.max(42 * u, 44) : 42 * u;
  const buttonH = touch ? Math.max(46 * u, 44) : 46 * u;
  const rowBottom = statusY - statusFontSize / 2 - (touch ? 8 * u : 10 * u);

  const stack = layoutSettingsStack({
    top: contentTop,
    bottom: rowBottom,
    heights: [toggleH, toggleH, toggleH, toggleH, buttonH, buttonH],
    dividerAfter: 3,
    dividerWeight: 1.7,
    outerWeight: 0.6,
  });

  return {
    panelH,
    contentInsetY,
    contentTop,
    contentBottom,
    toggleH,
    buttonH,
    hintH,
    hintY,
    hintMaxWidth: Math.max(80, panelW - contentInsetY * 2 - 24 * u),
    statusFontSize,
    statusY,
    rowBottom,
    stack,
  };
}

export interface CompactGridInput {
  innerLeft: number;
  innerRight: number;
  innerTop: number;
  innerBottom: number;
  padX?: number;
  padY?: number;
  minColumnWidth?: number;
  maxGap?: number;
}

export interface SettingsGridCell {
  index: number;
  column: number;
  row: number;
  centerX: number;
  labelY: number;
  controlY: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface CompactSettingsGrid {
  columns: number;
  rows: number;
  labelFontSize: number;
  labelHeight: number;
  labelGap: number;
  labelMaxWidth: number;
  controlHeight: number;
  toggleWidth: number;
  buttonWidth: number;
  cellHeight: number;
  dividerY: number | null;
  dividerLeft: number;
  dividerRight: number;
  cells: SettingsGridCell[];
}

const ITEM_COUNT = 6;
const TOGGLE_WIDTH = 104;
const BUTTON_WIDTH = 132;
const CONTROL_HEIGHT = 44;

/**
 * Tile grid for compact Settings: three columns on landscape phones, two on
 * narrow portrait windows, and a single column as a last resort. Labels sit
 * above controls so every cell fits its column even when the window is short.
 */
export function layoutCompactSettingsGrid(input: CompactGridInput): CompactSettingsGrid {
  const {
    innerLeft,
    innerRight,
    innerTop,
    innerBottom,
    padX = 12,
    padY = 8,
    minColumnWidth = 118,
    maxGap = 28,
  } = input;

  const usableW = Math.max(0, innerRight - innerLeft - padX * 2);
  const usableH = Math.max(0, innerBottom - innerTop - padY * 2);

  const gapFor = (columns: number): number =>
    columns === 3 ? 12 : columns === 2 ? 14 : 0;
  const columns =
    usableW >= minColumnWidth * 3 + gapFor(3) * 2
      ? 3
      : usableW >= minColumnWidth * 2 + gapFor(2)
        ? 2
        : 1;
  const colGap = gapFor(columns);
  const colW = (usableW - colGap * (columns - 1)) / columns;
  const rows = Math.ceil(ITEM_COUNT / columns);

  const labelFontSize = colW >= 190 ? 13 : colW >= 150 ? 12 : 11;
  const labelHeight = labelFontSize + 2;
  const labelGap = 8;

  let controlHeight = CONTROL_HEIGHT;
  const needed = rows * (labelHeight + labelGap + controlHeight);
  if (needed > usableH) {
    const perRow = Math.floor(usableH / rows);
    controlHeight = clamp(perRow - labelHeight - labelGap, 24, CONTROL_HEIGHT);
  }

  const cellHeight = labelHeight + labelGap + controlHeight;
  const dividerAfter = columns === 1 ? 3 : columns === 3 ? 0 : 1;
  const stack = layoutSettingsStack({
    top: innerTop + padY,
    bottom: innerBottom - padY,
    heights: new Array<number>(rows).fill(cellHeight),
    dividerAfter,
    dividerWeight: 1.7,
    outerWeight: 0.6,
    maxGap,
  });

  const cells: SettingsGridCell[] = [];
  for (let index = 0; index < ITEM_COUNT; index++) {
    const row = Math.floor(index / columns);
    const column = index % columns;
    const rowTop = stack.centers[row]! - cellHeight / 2;
    const left = innerLeft + padX + column * (colW + colGap);
    const right = left + colW;
    cells.push({
      index,
      column,
      row,
      centerX: left + colW / 2,
      labelY: rowTop + labelHeight / 2,
      controlY: rowTop + labelHeight + labelGap + controlHeight / 2,
      left,
      right,
      top: rowTop,
      bottom: rowTop + cellHeight,
    });
  }

  return {
    columns,
    rows,
    labelFontSize,
    labelHeight,
    labelGap,
    labelMaxWidth: Math.max(40, colW - 6),
    controlHeight,
    toggleWidth: Math.min(TOGGLE_WIDTH, colW),
    buttonWidth: Math.min(BUTTON_WIDTH, colW),
    cellHeight,
    dividerY: stack.dividerY,
    dividerLeft: innerLeft + padX,
    dividerRight: innerRight - padX,
    cells,
  };
}
