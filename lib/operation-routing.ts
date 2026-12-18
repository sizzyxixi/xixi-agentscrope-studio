export const operationRouteEvent = "moonclaw:operation-route";
export function isOperationPath(path: unknown): path is string {
  return typeof path === "string" && /^\/operation\/(?:feedback|content(?:\/(?:new|[A-Za-z0-9_-]+\/edit))?|plugins(?:\/(?:new|[A-Za-z0-9_-]+\/edit))?)$/.test(path);
}
export function operationPathSnapshot() { return document.documentElement.dataset.operationPath ?? "/operation/plugins"; }
export function subscribeOperationPath(callback: () => void) { window.addEventListener(operationRouteEvent, callback); return () => window.removeEventListener(operationRouteEvent, callback); }
export function navigateOperation(path: string) { if (isOperationPath(path)) window.dispatchEvent(new CustomEvent("moonclaw:operation-navigate", { detail: path })); }
