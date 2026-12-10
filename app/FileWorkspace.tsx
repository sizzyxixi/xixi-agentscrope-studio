"use client";
import { backgroundErrorMessage } from "../lib/console-api";
import { randomId } from '../lib/browser-id';
import { StudioButton, StudioInput } from "./StudioControls";

import { useFeedbackState, useToast } from "@/components/OperationFeedback";
/* eslint-disable @next/next/no-img-element -- Authenticated thumbnails are short-lived blob URLs. */
/* File controls use assistant-ui attachment primitives and its Radix component foundation. */
import { useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  AttachmentPrimitive,
  ComposerPrimitive,
  useAui,
  useAuiState,
  type AttachmentAdapter,
  type PendingAttachment,
  type CompleteAttachment,
} from "@assistant-ui/react";
import { ConversationArtifacts, ArtifactItem, ArtifactFileIcon } from "./ConversationArtifacts";
import { ConversationSidebar, type ConversationPanelTab } from "./ConversationSidebar";
import workspaceStyles from "./conversation-workspace.module.css";
import { AlertDialog } from "@/components/hero-ui/dialog";
import {
  ArrowLeft,
  FileText,
  Download,
  ArrowDownUp,
  EllipsisVertical,
  X,
  Link2,
  Trash2,
  LoaderCircle,
  Flag,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/hero-ui/dropdown-menu";
import { fileJson, fileRequest, fileSize, MAX_MESSAGE_ATTACHMENTS, uploadConversationAttachment, type StudioFile } from "./file-api";
import { ConversationFeedbackContext } from "./ConversationFeedback";
import feedbackStyles from "./conversation-feedback.module.css";
import { FilePreview } from "./FilePreview";

type Reference = {
  key: string;
  id: string;
  name: string;
  token: string;
  available: boolean;
};
import { useFiles } from "./file-context";
export { FileProvider } from "./file-context";

export function useFileController(
  token: string,
  sessionId: string,
  input: string,
  onInputChange: (text: string) => void,
  accountId: string,
) {
  const toast = useToast();
  const [files, setFiles] = useState<StudioFile[]>([]);
  const [error, setError] = useFeedbackState("auto");
  const [references, setReferences] = useState<Reference[]>([]);
  const [open, setOpen] = useState(false);
  const [tabs, setTabs] = useState<StudioFile[]>([]);
  const [active, setActive] = useState("files");
  const [panelTab,setPanelTab]=useState<ConversationPanelTab>("artifacts");
  const [width, setWidth] = useState(420);
  const [grid, setGrid] = useState(false);
  const [sort, setSort] = useState("updated");
  const [loaded, setLoaded] = useState("");
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState<StudioFile | null>(null);
  const uploaded = useRef(new Map<string, StudioFile>());
  const slots = useRef(new Set<string>());
  const [uploadRecords, setUploadRecords] = useState(
    new Map<string, StudioFile>(),
  );
  const controllers = useRef(new Map<string, AbortController>());
  const composerInput = useRef<HTMLTextAreaElement | null>(null);
  const stateKey = `xixi-file-panel:${accountId || "guest"}:${sessionId}`;
  useEffect(() => {
    queueMicrotask(() => {
      try {
        const saved = JSON.parse(localStorage.getItem(stateKey) || "null");
        if (saved) {
          setOpen(!!saved.open);
          setTabs(saved.tabs || []);
          setActive(saved.active || "files");
          setPanelTab(saved.panelTab === "expert" ? "expert" : "artifacts");
          setWidth(Math.max(320, Math.min(saved.width || 360, 900)));
          setGrid(!!saved.grid);
          setSort(saved.sort || "updated");
        }
      } catch {}
      try {
        const draft = JSON.parse(
          localStorage.getItem(`${stateKey}:draft`) || "null",
        ) as {
          uploads?: [string, StudioFile][];
          references?: Reference[];
          text?: string;
        } | null;
        if (draft) {
          const entries = draft.uploads || [];
          uploaded.current = new Map(entries);
          slots.current = new Set(entries.map(([id]) => id));
          setUploadRecords(new Map(entries));
          setReferences(draft.references || []);
          if (typeof draft.text === "string") onInputChange(draft.text);
        }
      } catch {}
      setLoaded(stateKey);
    });
  }, [stateKey, onInputChange]);
  useEffect(() => {
    if (loaded === stateKey)
      localStorage.setItem(
        stateKey,
        JSON.stringify({ open, tabs, active, width, grid, sort, panelTab }),
      );
  }, [loaded, stateKey, open, tabs, active, width, grid, sort, panelTab]);
  useEffect(() => {
    if (loaded === stateKey)
      localStorage.setItem(
        `${stateKey}:draft`,
        JSON.stringify({
          uploads: [...uploadRecords],
          references,
          text: input,
        }),
      );
  }, [loaded, stateKey, uploadRecords, references, input]);
  const refresh = async (background = false) => {
    if (!token) {
      setFiles([]);
      return;
    }
    setLoading(true);
    try {
      const result = await fileJson<{ files: StudioFile[] }>(
        token,
        `sessions/${encodeURIComponent(sessionId)}`,
      );
      setFiles(result.files);
      setError("");
      setReferences((previous) =>
        previous.map((ref) => ({
          ...ref,
          available: result.files.some((file) => file.id === ref.id),
        })),
      );
    } catch (error) {
      setError(background && !backgroundErrorMessage(error) ? "" : "文件列表加载失败，请重试。");
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    queueMicrotask(() => void refresh(true));
  }, [token, sessionId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(
    () => () => {
      for (const controller of controllers.current.values()) controller.abort();
    },
    [],
  );
  const preview = async (file: StudioFile) => {
    // Open identity first, so an unavailable historical card still displays the uniform notice.
    setTabs((previous) =>
      previous.some((item) => item.id === file.id)
        ? previous.map((item) => (item.id === file.id ? { ...file } : item))
        : [...previous, file],
    );
    setPanelTab("artifacts");
    setActive(file.id);
    setOpen(true);
  };
  const reference = async (
    file: StudioFile,
    match?: { start: number; end: number },
  ) => {
    try {
      const result = await fileJson<{ file: StudioFile }>(token, file.id);
      const value = result.file;
      const textToken = `@{${value.name}}`;
      const current = composerInput.current;
      const start = match?.start ?? current?.selectionStart ?? input.length;
      const end = match?.end ?? current?.selectionEnd ?? input.length;
      onInputChange(input.slice(0, start) + textToken + " " + input.slice(end));
      setReferences((previous) => [
        ...previous,
        {
          key: randomId(),
          id: value.id,
          name: value.name,
          token: textToken,
          available: true,
        },
      ]);
      requestAnimationFrame(() => {
        current?.focus();
        current?.setSelectionRange(
          start + textToken.length + 1,
          start + textToken.length + 1,
        );
      });
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const removeReference = (key: string) => {
    const ref = references.find((item) => item.key === key);
    if (ref) onInputChange(input.replace(ref.token, ""));
    setReferences((previous) => previous.filter((item) => item.key !== key));
  };
  const inputChanged = (text: string) => {
    onInputChange(text);
    const counts = new Map<string, number>();
    setReferences((previous) =>
      previous.filter((ref) => {
        const count = text.split(ref.token).length - 1;
        const used = counts.get(ref.token) || 0;
        counts.set(ref.token, used + 1);
        return used < count;
      }),
    );
  };
  const download = async (file: StudioFile) => {
    try {
      const response = await fileRequest(
        token,
        `${file.id}/content?download=true`,
      );
      if (Number(response.headers.get("x-file-version")) !== file.version)
        setError("文件已更新，下载的是最新版本。");
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = file.name;
      link.click();
      toast.success("文件已准备下载。");
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch (e) {
      setError((e as Error).message || "文件下载失败，请重试。");
    }
  };
  const confirmDelete = async () => {
    if (!deleting) return;
    try {
      await fileJson(token, deleting.id, {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ version: deleting.version }),
      });
      setDeleting(null);
      toast.success("文件已删除。");
      await refresh();
    } catch (e) {
      setError((e as Error).message);
      if ((e as Error).message.includes("文件已更新")) {
        try {
          const result = await fileJson<{ file: StudioFile }>(
            token,
            deleting.id,
          );
          setDeleting(result.file);
        } catch {}
      }
    }
  };
  const adapter = useMemo<AttachmentAdapter>(
    () => ({
      accept: "*",
      async *add({ file }) {
        const id = randomId();
        if (slots.current.size >= MAX_MESSAGE_ATTACHMENTS) {
          setError("单条消息最多 20 个附件。");
          throw new Error("单条消息最多 20 个附件。");
        }
        slots.current.add(id);
        const controller = new AbortController();
        controllers.current.set(id, controller);
        const attachment = {
          id,
          name: file.name,
          type: file.type.startsWith("image/") ? "image" : "document",
          contentType: file.type,
          file,
        };
        yield {
          ...attachment,
          status: { type: "running", reason: "uploading", progress: 0 },
        } as PendingAttachment;
        try {
          if (!token) throw new Error("请先登录后上传文件。");
          if (uploaded.current.size >= MAX_MESSAGE_ATTACHMENTS)
            throw new Error("单条消息最多 20 个附件。");
          const result = await uploadConversationAttachment(token, sessionId, file, controller.signal);
          toast.success(`${file.name} 上传成功。`);
          uploaded.current.set(id, result.file);
          setUploadRecords(new Map(uploaded.current));
          setFiles((previous) => [
            result.file,
            ...previous.filter((item) => item.id !== result.file.id),
          ]);
          yield {
            ...attachment,
            status: { type: "requires-action", reason: "composer-send" },
          } as PendingAttachment;
        } catch (e) {
          if ((e as Error).name !== "AbortError") {
            toast.error((e as Error).message || "文件上传失败。");
            yield {
              ...attachment,
              status: {
                type: "incomplete",
                reason: "error",
                message: (e as Error).message,
              },
            } as PendingAttachment;
          }
        } finally {
          controllers.current.delete(id);
        }
      },
      async send(attachment) {
        const file = uploaded.current.get(attachment.id);
        if (!file) throw new Error("附件尚未上传完成。");
        await fileJson(token, file.id);
        return {
          ...attachment,
          status: { type: "complete" },
          content: [
            { type: "text", text: `[文件：${file.name}，ID：${file.id}]` },
          ],
        } as CompleteAttachment;
      },
      async remove(attachment) {
        controllers.current.get(attachment.id)?.abort();
        const file = uploaded.current.get(attachment.id);
        slots.current.delete(attachment.id);
        uploaded.current.delete(attachment.id);
        setUploadRecords(new Map(uploaded.current));
        if (file) {
          setReferences((previous) =>
            previous.filter((ref) => ref.id !== file.id),
          );
          onInputChange(
            (composerInput.current?.value || "")
              .split(`@{${file.name}}`)
              .join(""),
          );
        }
      },
    }),
    [token, sessionId, onInputChange, toast, setError],
  );
  const clearUploads = () => {
    uploaded.current.clear();
    slots.current.clear();
    setUploadRecords(new Map());
  };
  return {
    clearUploads,
    token,
    sessionId,
    files,
    setFiles,
    error,
    setError,
    references,
    setReferences,
    open,
    setOpen,
    tabs,
    setTabs,
    active,
    setActive,
    panelTab,
    setPanelTab,
    width,
    setWidth,
    grid,
    setGrid,
    sort,
    setSort,
    loading,
    refresh,
    preview,
    reference,
    removeReference,
    inputChanged,
    download,
    deleting,
    setDeleting,
    confirmDelete,
    adapter,
    uploaded,
    uploadRecords,
    composerInput,
  };
}

export function FileCard({ file, artifact = false, feedbackMessageId }: { file: StudioFile; artifact?: boolean; feedbackMessageId?: string }) {
  const workspace = useFiles();
  const feedback = useContext(ConversationFeedbackContext);
  const [thumbnail, setThumbnail] = useState("");
  useEffect(() => {
    if (
      !file.available ||
      !(file.mime.startsWith("image/") || file.mime.startsWith("video/"))
    )
      return;
    let active = true;
    let url = "";
    void fileRequest(workspace.token, `${file.id}/thumbnail`)
      .then((response) => response.blob())
      .then((blob) => {
        url = URL.createObjectURL(blob);
        if (active) setThumbnail(url);
        else URL.revokeObjectURL(url);
      })
      .catch(() => {});
  return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [file.id, file.version, file.available, file.mime, workspace.token]);
  const actions = (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <StudioButton
            type="button"
            className="studio-icon"
            aria-label={`文件操作：${file.name}`}
          >
            {artifact ? <EllipsisVertical size={17}/> : "···"}
          </StudioButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="xixiDropdownPopup" align="end">
          <DropdownMenuItem onSelect={() => void workspace.preview(file)}>
            预览
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={!file.available}
            onSelect={() => void workspace.reference(file)}
          >
            <Link2 />
            引用
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={!file.available}
            onSelect={() => void workspace.download(file)}
          >
            <Download />
            下载
          </DropdownMenuItem>
          {file.kind !== "folder" && (
            <DropdownMenuItem
              disabled={!file.available}
              onSelect={() => {
                workspace.setError("");
                workspace.setDeleting(file);
              }}
            >
              <Trash2 />
              删除
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
  );
  if (artifact) return <ArtifactItem name={file.name} icon={thumbnail ? <img src={thumbnail} alt=""/> : <ArtifactFileIcon name={file.name}/>} size={fileSize(file.size)} updatedAt={file.updated_at} unavailable={!file.available} onOpen={()=>void workspace.preview(file)} actions={actions}/>;
  return (
    <div className={`studio-file-card ${feedbackStyles.imageFeedbackHost} ${!file.available ? "unavailable" : ""}`}>
      <StudioButton
        type="button"
        className="studio-file-open"
        onClick={() => void workspace.preview(file)}
      >
        <>
          {thumbnail ? (
            <img className="studio-file-thumbnail" src={thumbnail} alt="" />
          ) : (
            <FileText size={22} />
          )}
        </>
        <span>
          <strong>{file.name}</strong>
          <small>
            {fileSize(file.size)} · v{file.version}
            {!file.available ? " · 文件不存在。" : ""}
          </small>
        </span>
      </StudioButton>
      {actions}
      {feedbackMessageId && feedback.target && file.origin === "artifact" && file.mime.startsWith("image/") && <StudioButton className={feedbackStyles.imageFeedback} aria-label={`问题反馈：${file.name}`} onClick={() => feedback.report(feedback.target!, feedbackMessageId, "report", {id:file.id,name:file.name})}><Flag size={15}/>问题反馈</StudioButton>}
    </div>
  );
}

export function DraftAttachment() {
  const attachment = useAuiState((s) => s.attachment);
  const workspace = useFiles();
  const file = workspace.uploadRecords.get(attachment.id);
  return (
    <AttachmentPrimitive.Root className="studio-draft-file">
      <StudioButton
        type="button"
        disabled={!file}
        onClick={() => file && void workspace.preview(file)}
      >
        {attachment.status.type === "running" ? (
          <LoaderCircle className="studio-spin" size={18} />
        ) : (
          <FileText size={18} />
        )}
        <AttachmentPrimitive.Name />
      </StudioButton>
      {attachment.status.type === "incomplete" && (
        <span role="alert">{attachment.status.message || "上传失败"}</span>
      )}
      <AttachmentPrimitive.Remove
        className="studio-icon"
        aria-label={`移除附件 ${attachment.name}`}
      >
        <X size={14} />
      </AttachmentPrimitive.Remove>
    </AttachmentPrimitive.Root>
  );
}

export function MessageFiles() {
  // Runtime placeholders have no custom files yet. Keep the store snapshot
  // stable: allocating [] inside this selector causes an infinite render loop.
  const files = useAuiState(
    (s) => s.message.metadata.custom.studioFiles as StudioFile[] | undefined,
  );
  const role = useAuiState((s) => s.message.role);
  const messageId = useAuiState((s) => s.message.id);
  if (!files?.length) return null;
  const cards = (
    <div className="studio-message-files">
      {files.map((file) => (
        <FileCard file={file} key={file.id} feedbackMessageId={role === "assistant" ? messageId : undefined} />
      ))}
    </div>
  );
  return role === "user" ? (
    <details className="studio-uploaded-files" open={files.length <= 3}>
      <summary>附件 · {files.length}</summary>
      {cards}
    </details>
  ) : (
    cards
  );
}

export function ComposerFiles() {
  const workspace = useFiles();
  const aui = useAui();
  const attachments = useAuiState((s) => s.composer.attachments);
  useEffect(() => {
    for (const [id, file] of workspace.uploadRecords) {
      if (
        !aui.composer
          .getState()
          .attachments.some((attachment) => attachment.id === id)
      ) {
        void aui.composer.addAttachment({
          id,
          type: file.mime.startsWith("image/") ? "image" : "document",
          name: file.name,
          contentType: file.mime,
          content: [
            { type: "text", text: `[文件：${file.name}，ID：${file.id}]` },
          ],
        });
      }
    }
  }, [aui, workspace.uploadRecords, workspace.error]);

  const options = [
    ...new Map(
      [...workspace.files, ...workspace.uploadRecords.values()].map((file) => [
        file.id,
        file,
      ]),
    ).values(),
  ].filter(
    (file) =>
      (file.origin === "artifact" ||
        !!file.message_id ||
        [...workspace.uploadRecords.values()].some(
          (upload) => upload.id === file.id,
        )) &&
      file.available,
  );
  const mentionAdapter = {
    categories: () => [],
    categoryItems: () => [],
    search: (query: string) =>
      options
        .filter((file) => file.name.toLowerCase().includes(query.toLowerCase()))
        .slice(0, 30)
        .map((file) => ({
          id: file.id,
          type: "file",
          label: file.name,
          description: fileSize(file.size),
        })),
  };
  return (
    <>
      <ComposerPrimitive.AddAttachment
        id="chat-file-upload"
        style={{ display: "none" }}
        multiple
      />
      <div className="studio-draft-files">
        <ComposerPrimitive.Attachments
          components={{ Attachment: DraftAttachment }}
        />
      </div>
      {workspace.references.length > 0 && (
        <div className="studio-file-references">
          {workspace.references.map((ref) => (
            <span key={ref.key} className={ref.available ? "" : "invalid"}>
              <Link2 size={13} />
              {ref.name}
              {!ref.available && "（已失效）"}
              <StudioButton
                type="button"
                className="studio-icon"
                aria-label={`移除引用 ${ref.name}`}
                onClick={() => workspace.removeReference(ref.key)}
              >
                <X size={12} />
              </StudioButton>
            </span>
          ))}
        </div>
      )}
      <ComposerPrimitive.TriggerPopover
        char="@"
        adapter={mentionAdapter}
        className="studio-reference-menu"
        aria-label="引用文件"
      >
        <ComposerPrimitive.TriggerPopover.Directive
          formatter={{
            serialize: (item) => `@{${item.label}}`,
            parse: (text) => [{ kind: "text", text }],
          }}
          onInserted={(item) => {
            workspace.inputChanged(aui.composer.getState().text);
            const key = randomId();
            workspace.setReferences((previous) => [
              ...previous,
              {
                key,
                id: item.id,
                name: item.label,
                token: `@{${item.label}}`,
                available: true,
              },
            ]);
            void fileJson(workspace.token, item.id).catch(() => {
              workspace.setReferences((previous) =>
                previous.map((ref) =>
                  ref.key === key ? { ...ref, available: false } : ref,
                ),
              );
              workspace.setError("引用的文件已失效，请移除或重新上传。");
            });
          }}
        />
        <ComposerPrimitive.TriggerPopoverItems>
          {(items) =>
            items.length ? (
              items.map((item, index) => (
                <ComposerPrimitive.TriggerPopoverItem
                  key={item.id}
                  item={item}
                  index={index}
                >
                  <FileText size={15} />
                  {item.label}
                </ComposerPrimitive.TriggerPopoverItem>
              ))
            ) : (
              <p>暂无可引用文件。</p>
            )
          }
        </ComposerPrimitive.TriggerPopoverItems>
      </ComposerPrimitive.TriggerPopover>
      <StudioInput
        type="file"
        id="chat-folder-upload"
        hidden
        multiple
        {...{ webkitdirectory: "" }}
        onChange={async (event) => {
          const selected = Array.from(event.target.files || []);
          event.target.value = "";
          if (!selected.length) return;
          try {
            if (attachments.length >= 20 || selected.length > 1000)
              throw new Error(
                "文件夹最多包含 1000 个文件，单条消息最多 20 个附件。",
              );
            if (selected.reduce((sum, file) => sum + file.size, 0) > 1e9)
              throw new Error("文件夹超过 1 GB。");
            const { zip } = await import("fflate");
            const entries: Record<string, Uint8Array> = {};
            for (const file of selected) {
              const path = file.webkitRelativePath || file.name;
              if (path.split("/").length > 10 || path.split("/").includes(".."))
                throw new Error("文件夹最多 10 层。");
              entries[path] = new Uint8Array(await file.arrayBuffer());
            }
            const bytes = await new Promise<Uint8Array>((resolve, reject) =>
              zip(entries, (error, data) =>
                error ? reject(error) : resolve(data),
              ),
            );
            const folder = new File(
              [bytes as Uint8Array<ArrayBuffer>],
              `${selected[0].webkitRelativePath.split("/")[0]}.zip`,
              { type: "application/zip" },
            ) as File & { studioFolder: boolean };
            folder.studioFolder = true;
            await aui.composer.addAttachment(folder);
          } catch (error) {
            workspace.setError((error as Error).message);
          }
        }}
      />
    </>
  );
}

export function FilePanel({expert}:{expert?:ReactNode}) {
  const workspace=useFiles();
  const artifacts=workspace.files.filter(file=>file.origin==='artifact').sort((a,b)=>workspace.sort==='name'?a.name.localeCompare(b.name):workspace.sort==='size'?b.size-a.size:b.updated_at.localeCompare(a.updated_at));
  const preview=workspace.tabs.find(file=>file.id===workspace.active);
  const sorting=<DropdownMenu><DropdownMenuTrigger asChild><StudioButton className="iconButton" aria-label="产物排序"><ArrowDownUp size={16}/></StudioButton></DropdownMenuTrigger><DropdownMenuContent className="xixiDropdownPopup">{[['updated','更新时间'],['name','文件名'],['size','大小']].map(([value,label])=><DropdownMenuItem key={value} onSelect={()=>workspace.setSort(value)}>{label}</DropdownMenuItem>)}</DropdownMenuContent></DropdownMenu>;
  const content=preview?<><div className={workspaceStyles.previewBack}><StudioButton className="iconButton" aria-label="返回产物列表" onClick={()=>workspace.setActive('files')}><ArrowLeft size={16}/></StudioButton><span>{preview.name}</span></div><div className={workspaceStyles.preview}><FilePreview file={preview} active={workspace.panelTab==='artifacts'}/></div></>:<ConversationArtifacts items={artifacts} getName={file=>file.name} getKey={file=>file.id} renderItem={file=><FileCard file={file} artifact/>} loading={workspace.loading} error={workspace.error} grid={workspace.grid} onGridChange={workspace.setGrid} onRefresh={()=>void workspace.refresh()} tools={sorting}/>;
  return <>
    <AlertDialog.Root open={!!workspace.deleting} onOpenChange={open=>{if(!open)workspace.setDeleting(null);}}><AlertDialog.Portal><AlertDialog.Overlay className="studio-dialog-overlay"/><AlertDialog.Content className="studio-confirm"><AlertDialog.Title>确认删除此文件？</AlertDialog.Title><AlertDialog.Description>删除后将无法查看或使用。历史消息中的卡片会保留。</AlertDialog.Description><div><AlertDialog.Cancel asChild><StudioButton>取消</StudioButton></AlertDialog.Cancel><StudioButton className="danger" onClick={()=>void workspace.confirmDelete()}>确认删除</StudioButton></div></AlertDialog.Content></AlertDialog.Portal></AlertDialog.Root>
    <ConversationSidebar onClose={()=>workspace.setOpen(false)} open={workspace.open} tab={workspace.panelTab} onTab={workspace.setPanelTab} width={workspace.width} onWidth={workspace.setWidth} count={artifacts.length} expert={expert} artifacts={content}/>
  </>;
}
