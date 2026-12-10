export function sidebarWidthBounds(availableWidth: number, overlay = availableWidth <= 850) {
  const available = Math.max(0, availableWidth);
  const max = overlay ? available : Math.min(960, Math.max(0, available - 320));
  return { min: Math.min(300, max), max };
}
export function clampSidebarWidth(width: number, availableWidth: number, overlay = availableWidth <= 850) {
  const { min, max } = sidebarWidthBounds(availableWidth, overlay);
  return Math.max(min, Math.min(max, Number.isFinite(width) ? width : 420));
}
