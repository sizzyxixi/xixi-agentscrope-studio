"use client";

import { useEffect, useRef } from "react";
import { useToast } from "@/components/OperationFeedback";
import { feedbackKind } from "@/lib/feedback-store";

export default function OperationsConsole() {
  const frame = useRef<HTMLIFrameElement>(null);
  const toast = useToast();

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow) return;
      const data = event.data;
      if (data?.type !== "moonclaw:operation-toast" || typeof data.message !== "string" || !data.message.trim() || data.message.length > 2000) return;
      const kind = feedbackKind(data.message);
      toast[kind === "plain" ? "info" : kind](data.message);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [toast]);

  return <iframe ref={frame} title="MoonClaw 运营平台" src="/operations-demo/index.html" style={{ position: "fixed", inset: 0, width: "100%", height: "100%", border: 0, background: "#faf7ff" }} allow="fullscreen" />;
}
