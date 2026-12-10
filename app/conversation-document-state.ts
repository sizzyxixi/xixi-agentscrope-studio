export type OpenDocument = { id: string; name: string; kind?: "skill" | "document"; sourceLabel?: string; kbId?: string; token?: string; content?: string; onReference?: () => void };
export type DocumentTabs = { documents: OpenDocument[]; activeId: string | null };
export type DocumentAction = { type: "open"; document: OpenDocument } | { type: "select"; id: string | null } | { type: "close"; id: string };
export const emptyDocumentTabs: DocumentTabs = { documents: [], activeId: null };
export function documentTabsReducer(state: DocumentTabs, action: DocumentAction): DocumentTabs {
  if (action.type === "open") return { documents: state.documents.some(item => item.id === action.document.id) ? state.documents.map(item => item.id === action.document.id ? action.document : item) : [...state.documents, action.document], activeId: action.document.id };
  if (action.type === "select") return { ...state, activeId: action.id && state.documents.some(item => item.id === action.id) ? action.id : null };
  return { documents: state.documents.filter(item => item.id !== action.id), activeId: state.activeId === action.id ? null : state.activeId };
}
