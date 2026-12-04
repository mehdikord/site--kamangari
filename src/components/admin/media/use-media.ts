"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { MediaFolderItem, MediaItem, MediaKind } from "@/lib/media";

export interface FolderWithCount extends MediaFolderItem {
  count: number;
}

export interface MediaQuery {
  /** "" = all files, "root" = files outside folders, otherwise a folder id */
  folder: string;
  q: string;
  type: MediaKind | "";
  page: number;
}

interface MediaPage {
  items: MediaItem[];
  total: number;
  page: number;
  pages: number;
  folders: FolderWithCount[];
}

export function useMediaList(query: MediaQuery) {
  const [data, setData] = useState<MediaPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const controller = useRef<AbortController | null>(null);

  useEffect(() => {
    controller.current?.abort();
    const abort = new AbortController();
    controller.current = abort;
    const params = new URLSearchParams();
    if (query.folder) params.set("folder", query.folder);
    if (query.q) params.set("q", query.q);
    if (query.type) params.set("type", query.type);
    if (query.page > 1) params.set("page", String(query.page));
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    fetch(`/api/admins/media?${params}`, { signal: abort.signal, cache: "no-store" })
      .then(async (response) => {
        if (response.status === 401) throw new Error("نشست شما به پایان رسیده است. صفحه را دوباره بارگذاری کنید.");
        if (!response.ok) throw new Error("فهرست فایل‌ها دریافت نشد.");
        setData(await response.json());
        setError("");
      })
      .catch((e: unknown) => {
        if ((e as Error).name !== "AbortError") setError((e as Error).message);
      })
      .finally(() => {
        if (!abort.signal.aborted) setLoading(false);
      });
    return () => abort.abort();
  }, [query.folder, query.q, query.type, query.page, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { data, loading, error, reload, setData };
}

export interface UploadTask {
  id: string;
  name: string;
  progress: number;
  status: "uploading" | "done" | "error";
  error?: string;
}

/** Uploads files one at a time with XHR, so each row can show real progress. */
export function useUploader(onUploaded: (item: MediaItem) => void) {
  const [tasks, setTasks] = useState<UploadTask[]>([]);

  const patch = (id: string, change: Partial<UploadTask>) => setTasks((list) => list.map((t) => (t.id === id ? { ...t, ...change } : t)));

  const upload = useCallback(
    async (files: File[], folderId: number | null) => {
      const queued = files.map((file) => ({ file, task: { id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, name: file.name, progress: 0, status: "uploading" as const } }));
      setTasks((list) => [...queued.map((q) => q.task), ...list].slice(0, 30));
      for (const { file, task } of queued) {
        await new Promise<void>((resolve) => {
          const body = new FormData();
          body.append("file", file);
          if (folderId) body.append("folderId", String(folderId));
          const xhr = new XMLHttpRequest();
          xhr.open("POST", "/api/admins/media");
          xhr.responseType = "json";
          xhr.upload.onprogress = (e) => e.lengthComputable && patch(task.id, { progress: Math.round((e.loaded / e.total) * 100) });
          xhr.onload = () => {
            const response = xhr.response as { item?: MediaItem; error?: string } | null;
            if (xhr.status >= 200 && xhr.status < 300 && response?.item) {
              patch(task.id, { status: "done", progress: 100 });
              onUploaded(response.item);
            } else patch(task.id, { status: "error", error: response?.error ?? "بارگذاری انجام نشد." });
            resolve();
          };
          xhr.onerror = () => {
            patch(task.id, { status: "error", error: "ارتباط با سرور قطع شد." });
            resolve();
          };
          xhr.send(body);
        });
      }
    },
    [onUploaded],
  );

  const clearDone = () => setTasks((list) => list.filter((t) => t.status === "uploading"));
  return { tasks, upload, clearDone };
}
