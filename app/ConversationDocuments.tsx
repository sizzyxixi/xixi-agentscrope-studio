"use client";
import { createContext, useContext, useReducer, type ReactNode } from "react";
import { documentTabsReducer, emptyDocumentTabs, type DocumentTabs, type OpenDocument } from "./conversation-document-state";
const Context = createContext<(DocumentTabs & { openDocument: (document: OpenDocument) => void; selectDocument: (id: string | null) => void; closeDocument: (id: string) => void }) | null>(null);
export function ConversationDocumentsProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(documentTabsReducer, emptyDocumentTabs);
  return <Context.Provider value={{ ...state, openDocument: document => dispatch({type:"open",document}), selectDocument: id => dispatch({type:"select",id}), closeDocument: id => dispatch({type:"close",id}) }}>{children}</Context.Provider>;
}
export function useConversationDocuments() { return useContext(Context); }
