"use client";

import { forwardRef, type ComponentPropsWithoutRef, type ReactNode } from "react";
import { ConversationDocumentsProvider } from "./ConversationDocuments";
import s from "./conversation-primitives.module.css";

export type ConversationComposerMode = "text" | "image" | "video";

/** The common canvas and content axis for every conversation, regardless of its runtime. */
export function ConversationLayout({ header, sidebar, children, conversationId, className = "", ...props }: ComponentPropsWithoutRef<"div"> & { header?: ReactNode; sidebar?: ReactNode; conversationId?: string }) {
  return <ConversationDocumentsProvider key={conversationId}><div {...props} className={`${s.layout} aui-workspace ${className}`}>
    <div className={s.main}>{header}{children}</div>
    {sidebar}
  </div></ConversationDocumentsProvider>;
}

export const ConversationViewport = forwardRef<HTMLDivElement, ComponentPropsWithoutRef<"div">>(function ConversationViewport({ className = "", children, ...props }, ref) {
  return <div {...props} ref={ref} className={`${s.viewport} ${className}`}>{children}</div>;
});

export function ConversationMessages({ className = "", ...props }: ComponentPropsWithoutRef<"div">) {
  return <div {...props} className={`${s.messages} aui-conversation-messages ${className}`}/>;
}

export function ConversationText({ className = "", ...props }: ComponentPropsWithoutRef<"div">) {
  return <div {...props} className={`${s.text} ${className}`}/>;
}

/** Assistant-ui can mount this with asChild; creative and demo conversations use it directly. */
export const ConversationMessage = forwardRef<HTMLDivElement, ComponentPropsWithoutRef<"div"> & {
  speaker: "user" | "assistant";
  toolbar?: ReactNode;
  afterBubble?: ReactNode;
  bubbleProps?: ComponentPropsWithoutRef<"div">;
}>(function ConversationMessage({ speaker, toolbar, afterBubble, bubbleProps, className = "", children, ...props }, ref) {
  return <div {...props} ref={ref} data-speaker={speaker} className={`${s.message} ${s[speaker]} aui-message aui-${speaker} ${className}`}>
    {speaker === "user" ? <div {...bubbleProps} className={`${s.userBubble} aui-user-bubble ${bubbleProps?.className ?? ""}`}>{children}</div> : children}
    {afterBubble}
    {toolbar && <div className={speaker === "user" ? s.userTools : s.assistantTools}>{toolbar}</div>}
  </div>;
});

/** One frame; only the controls inside change between text, image and video experts. */
export const ConversationComposer = forwardRef<HTMLFormElement, ComponentPropsWithoutRef<"form"> & { mode: ConversationComposerMode }>(function ConversationComposer({ mode, className = "", onSubmit, ...props }, ref) {
  return <form {...props} ref={ref} data-composer-mode={mode} className={`${s.composer} ${className}`} onSubmit={onSubmit ?? (event => event.preventDefault())}/>;
});

export function ConversationComposerTools({ left, right }: { left: ReactNode; right: ReactNode }) {
  return <div className={s.composerTools}><div className={s.leftTools}>{left}</div><div className={s.rightTools}>{right}</div></div>;
}
