"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { isOperationPath } from "@/lib/operation-routing";
import { useToast } from "@/components/OperationFeedback";
import { feedbackKind } from "@/lib/feedback-store";

export default function OperationsConsole() {
  const pathname = usePathname();
  const [initialPath] = useState(() => isOperationPath(pathname) ? pathname : "/operation/content");
  const frame = useRef<HTMLIFrameElement>(null);
  const toast = useToast();

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow) return;
      const data = event.data;
      if (data?.type === "moonclaw:operation-route" && isOperationPath(data.path)) {
        if (window.location.pathname !== data.path) {
          if (["/operation", "/operations"].includes(window.location.pathname)) window.history.replaceState(null, "", data.path);
          else window.history.pushState(null, "", data.path);
        }
        return;
      }
      if (data?.type !== "moonclaw:operation-toast" || typeof data.message !== "string" || !data.message.trim() || data.message.length > 2000) return;
      const kind = feedbackKind(data.message);
      toast[kind === "plain" ? "info" : kind](data.message);
    };
    const onPopState = () => frame.current?.contentWindow?.postMessage({ type: "moonclaw:operation-navigate", path: isOperationPath(window.location.pathname) ? window.location.pathname : "/operation/content" }, window.location.origin);
    window.addEventListener("message", onMessage);
    window.addEventListener("popstate", onPopState);
    return () => { window.removeEventListener("message", onMessage); window.removeEventListener("popstate", onPopState); };
  }, [toast]);

  return <iframe ref={frame} title="MoonClaw 运营平台" onLoad={() => frame.current?.contentWindow?.postMessage({ type: "moonclaw:operation-navigate", path: isOperationPath(window.location.pathname) ? window.location.pathname : "/operation/content" }, window.location.origin)} src={`/operations-demo/index.html?route=${encodeURIComponent(initialPath)}`} style={{ position: "fixed", inset: 0, width: "100%", height: "100%", border: 0, background: "#faf7ff" }} allow="fullscreen" />;
}
