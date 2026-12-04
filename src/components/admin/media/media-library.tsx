"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Check,
  ChevronDown,
  ChevronLeft,
  CircleAlert,
  Copy,
  File,
  FileText,
  Folder,
  FolderInput,
  FolderOpen,
  FolderPlus,
  Images,
  LoaderCircle,
  Music,
  Pencil,
  Search,
  Trash2,
  UploadCloud,
  Video,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { fa, faDate } from "@/lib/format";
import { ACCEPT_ATTRIBUTE, formatBytes, type MediaItem, type MediaKind } from "@/lib/media";
import { deleteFolder, deleteMedia, getMediaUsage, moveMedia, saveFolder, updateMedia } from "@/app/admins/(panel)/media/actions";
import { useConfirm } from "../confirm";
import { FormDialog } from "../form-dialog";
import { SelectField, TextField } from "../fields";
import { useAction } from "../use-action";
import { useMediaList, useUploader, type FolderWithCount, type MediaQuery } from "./use-media";

const KIND_LABEL: Record<MediaKind, string> = { IMAGE: "تصویر", VIDEO: "ویدیو", AUDIO: "صوت", DOCUMENT: "سند" };

export function KindIcon({ type, className }: { type: MediaKind; className?: string }) {
  const Icon = type === "VIDEO" ? Video : type === "AUDIO" ? Music : type === "DOCUMENT" ? FileText : File;
  return <Icon className={className} aria-hidden="true" />;
}

export function MediaPreview({ item, className }: { item: MediaItem; className?: string }) {
  if (item.type === "IMAGE") {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={item.url} alt={item.alt ?? ""} loading="lazy" decoding="async" className={cn("size-full object-contain", className)} />;
  }
  return (
    <span className={cn("grid size-full place-items-center bg-mist text-muted-foreground", className)}>
      <KindIcon type={item.type} className="size-8" />
    </span>
  );
}

/* ─── folder tree ───────────────────────────────────────── */

interface TreeNode extends FolderWithCount {
  children: TreeNode[];
}

function buildTree(folders: FolderWithCount[]) {
  const nodes = new Map<number, TreeNode>(folders.map((f) => [f.id, { ...f, children: [] }]));
  const roots: TreeNode[] = [];
  for (const node of nodes.values()) {
    const parent = node.parentId ? nodes.get(node.parentId) : undefined;
    if (parent) parent.children.push(node);
    else roots.push(node);
  }
  return roots;
}

function FolderRow({ node, depth, current, open, toggle, select }: { node: TreeNode; depth: number; current: string; open: Set<number>; toggle: (id: number) => void; select: (id: string) => void }) {
  const expanded = open.has(node.id);
  const active = current === String(node.id);
  return (
    <li>
      <div className={cn("group flex h-9 items-center gap-1 rounded-lg pe-2 text-[0.8125rem] transition-colors", active ? "bg-carbon text-white" : "hover:bg-mist")} style={{ paddingInlineStart: `${depth * 14 + 4}px` }}>
        <button type="button" onClick={() => toggle(node.id)} aria-label={expanded ? "بستن پوشه" : "باز کردن پوشه"} className={cn("grid size-6 shrink-0 place-items-center rounded-md", !node.children.length && "invisible")}>
          {expanded ? <ChevronDown className="size-3.5" /> : <ChevronLeft className="size-3.5" />}
        </button>
        <button type="button" onClick={() => select(String(node.id))} className="flex min-w-0 flex-1 items-center gap-2 text-start" aria-current={active ? "true" : undefined}>
          {active ? <FolderOpen className="size-4 shrink-0 text-flare" /> : <Folder className="size-4 shrink-0 text-muted-foreground" />}
          <span className="truncate">{node.name}</span>
        </button>
        <span className={cn("text-[0.65rem]", active ? "text-white/60" : "text-muted-foreground")}>{fa(node.count)}</span>
      </div>
      {expanded && node.children.length > 0 && (
        <ul>
          {node.children.map((child) => (
            <FolderRow key={child.id} node={child} depth={depth + 1} current={current} open={open} toggle={toggle} select={select} />
          ))}
        </ul>
      )}
    </li>
  );
}

/* ─── details panel ─────────────────────────────────────── */

function Details({ item, folders, onChanged, onDeleted, onClose }: { item: MediaItem; folders: FolderWithCount[]; onChanged: (item: MediaItem) => void; onDeleted: (id: number) => void; onClose: () => void }) {
  const confirm = useConfirm();
  const { run, pending, errors } = useAction();
  const [alt, setAlt] = useState(item.alt ?? "");
  const [title, setTitle] = useState(item.title ?? "");
  const [name, setName] = useState(item.filename.replace(/\.[^.]*$/, ""));
  const [folderId, setFolderId] = useState(item.folderId ? String(item.folderId) : "");
  const [usage, setUsage] = useState<{ kind: string; label: string; href: string }[] | null>(null);

  useEffect(() => {
    let alive = true;
    getMediaUsage({ id: item.id }).then((result) => alive && result.ok && setUsage(result.data));
    return () => {
      alive = false;
    };
  }, [item.id]);

  const absolute = typeof window === "undefined" ? item.url : `${window.location.origin}${item.url}`;
  const moved = name !== item.filename.replace(/\.[^.]*$/, "") || folderId !== (item.folderId ? String(item.folderId) : "");

  async function save() {
    if (moved && !(await confirm({ title: "نشانی فایل تغییر می‌کند", description: "با تغییر نام یا پوشه، نشانی فایل عوض می‌شود و پیوندهایی که دستی در متن‌ها گذاشته شده‌اند کار نمی‌کنند. تصاویر محصولات و دسته‌ها خودکار به‌روز می‌شوند.", confirmLabel: "ادامه", tone: "default" }))) return;
    const updated = await run(() => updateMedia({ id: item.id, alt, title, filename: name, folderId: folderId ? Number(folderId) : null }), { refresh: false });
    if (updated) onChanged(updated);
  }

  async function remove() {
    if (!(await confirm({ title: "حذف فایل", description: `«${item.originalName}» برای همیشه حذف می‌شود.`, confirmLabel: "حذف" }))) return;
    const result = await run(() => deleteMedia({ ids: [item.id] }), { success: "فایل حذف شد.", refresh: false });
    if (result?.removed) onDeleted(item.id);
  }

  return (
    <aside className="flex min-h-0 flex-col border-s bg-white max-xl:fixed max-xl:inset-y-0 max-xl:end-0 max-xl:z-40 max-xl:w-[22rem] max-xl:max-w-full max-xl:shadow-2xl">
      <header className="flex h-12 shrink-0 items-center justify-between border-b px-4">
        <p className="heading text-sm">جزئیات فایل</p>
        <button type="button" onClick={onClose} className="grid size-8 place-items-center rounded-lg hover:bg-mist" aria-label="بستن جزئیات"><X className="size-4" /></button>
      </header>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
        <div className="relative aspect-[4/3] overflow-hidden rounded-xl border bg-[repeating-conic-gradient(#f3f4f6_0_25%,#fff_0_50%)] bg-[length:16px_16px]">
          {item.type === "VIDEO" ? (
            <video src={item.url} controls preload="metadata" className="size-full object-contain" />
          ) : item.type === "AUDIO" ? (
            <div className="grid size-full place-items-center p-4"><audio src={item.url} controls className="w-full" /></div>
          ) : (
            <MediaPreview item={item} />
          )}
        </div>
        <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
          <div><dt className="text-muted-foreground">نوع</dt><dd className="font-semibold">{KIND_LABEL[item.type]} · {item.extension.toUpperCase()}</dd></div>
          <div><dt className="text-muted-foreground">حجم</dt><dd className="font-semibold">{formatBytes(item.size)}</dd></div>
          {item.width && item.height && <div><dt className="text-muted-foreground">ابعاد</dt><dd dir="ltr" className="text-end font-semibold">{item.width}×{item.height}</dd></div>}
          <div><dt className="text-muted-foreground">بارگذاری</dt><dd className="font-semibold">{faDate(new Date(item.createdAt).getTime())}</dd></div>
          <div className="col-span-2"><dt className="text-muted-foreground">نام اصلی</dt><dd className="truncate font-semibold" title={item.originalName}>{item.originalName}</dd></div>
        </dl>
        <div>
          <p className="mb-1.5 text-xs font-semibold">نشانی فایل</p>
          <div className="flex gap-1.5">
            <input readOnly dir="ltr" value={absolute} onFocus={(e) => e.currentTarget.select()} className="h-9 min-w-0 flex-1 rounded-lg border bg-mist px-2.5 text-[0.7rem] outline-none" aria-label="نشانی فایل" />
            <Button type="button" variant="outline" size="icon-sm" aria-label="کپی نشانی" onClick={() => navigator.clipboard.writeText(absolute).then(() => toast.success("نشانی کپی شد."))}><Copy /></Button>
          </div>
        </div>
        <TextField label="متن جایگزین (alt)" hint="برای دسترس‌پذیری و سئو؛ تصویر را در یک جمله توصیف کنید." value={alt} onChange={setAlt} error={errors.alt} maxLength={255} />
        <TextField label="عنوان" value={title} onChange={setTitle} error={errors.title} maxLength={255} />
        <TextField label="نام فایل در نشانی" dir="ltr" hint="حروف انگلیسی، عدد و خط تیره." value={name} onChange={setName} error={errors.filename} maxLength={80} />
        <SelectField label="پوشه" value={folderId} onChange={setFolderId} placeholder="بدون پوشه" options={folders.map((f) => ({ value: String(f.id), label: f.path }))} />
        <div>
          <p className="mb-1.5 text-xs font-semibold">محل استفاده</p>
          {usage === null ? (
            <p className="text-xs text-muted-foreground">در حال بررسی…</p>
          ) : usage.length ? (
            <ul className="space-y-1">
              {usage.map((u) => (
                <li key={`${u.kind}-${u.href}-${u.label}`}>
                  <Link href={u.href} className="flex items-center gap-2 rounded-lg bg-mist px-2.5 py-1.5 text-xs hover:bg-secondary"><span className="text-muted-foreground">{u.kind}</span><span className="truncate font-semibold">{u.label}</span></Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-muted-foreground">در محصول، دسته، برند یا نوشته‌ای استفاده نشده است.</p>
          )}
        </div>
      </div>
      <footer className="flex shrink-0 gap-2 border-t p-3">
        <Button type="button" variant="brand" className="flex-1" onClick={save} disabled={pending}>{pending && <LoaderCircle className="animate-spin" />}ذخیره</Button>
        <Button type="button" variant="destructive" onClick={remove} disabled={pending || !!usage?.length} title={usage?.length ? "فایل در حال استفاده است" : undefined}><Trash2 />حذف</Button>
      </footer>
    </aside>
  );
}

/* ─── folder dialog ─────────────────────────────────────── */

function FolderDialog({ state, onClose, onSaved }: { state: { mode: "create"; parent: FolderWithCount | null } | { mode: "edit"; folder: FolderWithCount } | null; onClose: () => void; onSaved: (id: number) => void }) {
  const { run, pending, errors } = useAction();
  const editing = state?.mode === "edit" ? state.folder : null;
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [touched, setTouched] = useState(false);
  const key = state ? (state.mode === "edit" ? `e${state.folder.id}` : `c${state.parent?.id ?? 0}`) : "";
  const [lastKey, setLastKey] = useState("");
  if (key !== lastKey) {
    setLastKey(key);
    setName(editing?.name ?? "");
    setSlug(editing?.slug ?? "");
    setTouched(!!editing);
  }
  const parentPath = state?.mode === "create" ? state.parent?.path : editing?.path.split("/").slice(0, -1).join("/");

  return (
    <FormDialog
      open={!!state}
      onOpenChange={(open) => !open && onClose()}
      size="sm"
      title={editing ? "ویرایش پوشه" : "پوشه‌ی جدید"}
      description={parentPath ? `داخل /${parentPath}` : "در ریشه‌ی رسانه"}
      pending={pending}
      onSubmit={async () => {
        const saved = await run(() => saveFolder({ id: editing?.id, parentId: state?.mode === "create" ? (state.parent?.id ?? null) : editing?.parentId ?? null, name, slug }), { success: editing ? "پوشه ذخیره شد." : "پوشه ساخته شد.", refresh: false });
        if (saved) onSaved(saved.id);
      }}
    >
      <TextField label="نام نمایشی" required value={name} error={errors.name} maxLength={100} onChange={(v) => { setName(v); if (!touched) setSlug(v.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")); }} />
      <TextField label="نامک (در نشانی فایل‌ها)" required dir="ltr" value={slug} error={errors.slug} maxLength={100} hint={`/${parentPath ? `${parentPath}/` : ""}${slug || "…"}/file.webp`} onChange={(v) => { setTouched(true); setSlug(v); }} />
    </FormDialog>
  );
}

/* ─── library ───────────────────────────────────────────── */

export interface MediaLibraryProps {
  mode?: "manage" | "pick";
  multiple?: boolean;
  /** Restricts the picker to one kind of file */
  accept?: MediaKind;
  onPick?: (items: MediaItem[]) => void;
  onCancel?: () => void;
  /** Pick mode: files already chosen in the form, shown ticked so they can be unticked */
  initialSelected?: MediaItem[];
  /** Pick mode: confirming with nothing ticked is allowed (clears the field) */
  allowEmpty?: boolean;
  className?: string;
}

export function MediaLibrary({ mode = "manage", multiple = false, accept, onPick, onCancel, initialSelected, allowEmpty = false, className }: MediaLibraryProps) {
  const confirm = useConfirm();
  const { run, pending: acting } = useAction();
  const [query, setQuery] = useState<MediaQuery>({ folder: "", q: "", type: accept ?? "", page: 1 });
  const [search, setSearch] = useState("");
  const { data, loading, error, reload, setData } = useMediaList(query);
  const [selected, setSelected] = useState<MediaItem[]>(() => (mode === "pick" ? (initialSelected ?? []) : []));
  const initialCount = initialSelected?.length ?? 0;
  const [detail, setDetail] = useState<MediaItem | null>(null);
  const [open, setOpen] = useState<Set<number>>(new Set());
  const [folderDialog, setFolderDialog] = useState<Parameters<typeof FolderDialog>[0]["state"]>(null);
  const [dragging, setDragging] = useState(false);
  const [moveTarget, setMoveTarget] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const searchTimer = useRef<number | undefined>(undefined);

  const folders = useMemo(() => data?.folders ?? [], [data?.folders]);
  const tree = useMemo(() => buildTree(folders), [folders]);
  const currentFolder = folders.find((f) => String(f.id) === query.folder) ?? null;
  const uploadFolderId = currentFolder?.id ?? null;

  const onUploaded = useCallback(
    (item: MediaItem) => {
      setData((d) => (d ? { ...d, items: [item, ...d.items.filter((i) => i.id !== item.id)], total: d.total + 1 } : d));
      if (mode === "pick" && (!accept || item.type === accept)) setSelected((s) => (multiple ? [...s, item] : [item]));
    },
    [setData, mode, accept, multiple],
  );
  const { tasks, upload, clearDone } = useUploader(onUploaded);

  const setFolder = (folder: string) => {
    setQuery((q) => ({ ...q, folder, q: "", page: 1 }));
    setSearch("");
    setDetail(null);
    if (mode === "manage") setSelected([]);
  };

  function toggleOpen(id: number) {
    setOpen((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  // expand the ancestors of the current folder
  useEffect(() => {
    if (!currentFolder) return;
    const chain: number[] = [];
    let parent = currentFolder.parentId;
    while (parent) {
      chain.push(parent);
      parent = folders.find((f) => f.id === parent)?.parentId ?? null;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (chain.length) setOpen((s) => new Set([...s, ...chain]));
  }, [currentFolder, folders]);

  function onSearch(value: string) {
    setSearch(value);
    window.clearTimeout(searchTimer.current);
    searchTimer.current = window.setTimeout(() => setQuery((q) => ({ ...q, q: value.trim(), page: 1 })), 300);
  }

  function choose(item: MediaItem) {
    if (mode === "pick") {
      if (accept && item.type !== accept) return;
      setSelected((s) => (s.some((x) => x.id === item.id) ? s.filter((x) => x.id !== item.id) : multiple ? [...s, item] : [item]));
    } else setDetail(item);
  }

  function toggleSelect(item: MediaItem) {
    setSelected((s) => (s.some((x) => x.id === item.id) ? s.filter((x) => x.id !== item.id) : [...s, item]));
  }

  function filesFrom(list: FileList | null) {
    if (!list?.length) return;
    void upload([...list], uploadFolderId);
  }

  async function bulkDelete() {
    if (!(await confirm({ title: `حذف ${fa(selected.length)} فایل`, description: "فایل‌هایی که در محصول یا محتوایی استفاده شده‌اند حذف نمی‌شوند.", confirmLabel: "حذف" }))) return;
    const result = await run(() => deleteMedia({ ids: selected.map((s) => s.id) }), { success: false, refresh: false });
    if (result) {
      toast.success(`${fa(result.removed)} فایل حذف شد.${result.blocked.length ? ` ${fa(result.blocked.length)} فایل در حال استفاده بود و حذف نشد.` : ""}`);
      setSelected([]);
      reload();
    }
  }

  async function bulkMove() {
    const result = await run(() => moveMedia({ ids: selected.map((s) => s.id), folderId: moveTarget ? Number(moveTarget) : null }), { success: "فایل‌ها جابه‌جا شدند.", refresh: false });
    if (result !== undefined) {
      setSelected([]);
      setMoveTarget("");
      reload();
    }
  }

  async function removeFolder(folder: FolderWithCount) {
    if (!(await confirm({ title: "حذف پوشه", description: `پوشه‌ی «${folder.name}» حذف می‌شود. فقط پوشه‌ی خالی قابل حذف است.`, confirmLabel: "حذف" }))) return;
    const done = await run(() => deleteFolder({ id: folder.id }), { success: "پوشه حذف شد.", refresh: false });
    if (done !== undefined) setFolder(folder.parentId ? String(folder.parentId) : "");
  }

  const crumbs = useMemo(() => {
    const list: FolderWithCount[] = [];
    let node = currentFolder;
    while (node) {
      list.unshift(node);
      node = folders.find((f) => f.id === node!.parentId) ?? null;
    }
    return list;
  }, [currentFolder, folders]);

  const items = data?.items ?? [];
  const selectedIds = new Set(selected.map((s) => s.id));

  return (
    <div
      className={cn("relative grid min-h-0 grid-cols-1 overflow-hidden rounded-2xl border bg-white md:grid-cols-[15rem_minmax(0,1fr)]", detail && "xl:grid-cols-[15rem_minmax(0,1fr)_22rem]", className)}
      onDragEnter={(e) => {
        if (e.dataTransfer.types.includes("Files")) {
          e.preventDefault();
          setDragging(true);
        }
      }}
      onDragOver={(e) => e.dataTransfer.types.includes("Files") && e.preventDefault()}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        filesFrom(e.dataTransfer.files);
      }}
    >
      {/* folders */}
      <nav aria-label="پوشه‌ها" className="flex min-h-0 flex-col border-e bg-mist/40 max-md:hidden">
        <div className="flex h-12 shrink-0 items-center justify-between border-b px-3">
          <p className="heading text-xs text-muted-foreground">پوشه‌ها</p>
          <button type="button" onClick={() => setFolderDialog({ mode: "create", parent: currentFolder })} className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-white hover:text-foreground" aria-label="پوشه‌ی جدید" title="پوشه‌ی جدید">
            <FolderPlus className="size-4" />
          </button>
        </div>
        <ul className="min-h-0 flex-1 space-y-0.5 overflow-y-auto p-2">
          {[
            { id: "", label: "همه‌ی فایل‌ها", icon: Images },
            { id: "root", label: "بدون پوشه", icon: Folder },
          ].map((entry) => (
            <li key={entry.id || "all"}>
              <button type="button" onClick={() => setFolder(entry.id)} className={cn("flex h-9 w-full items-center gap-2 rounded-lg px-2.5 text-[0.8125rem]", query.folder === entry.id ? "bg-carbon text-white" : "hover:bg-white")}>
                <entry.icon className={cn("size-4", query.folder === entry.id ? "text-flare" : "text-muted-foreground")} />
                {entry.label}
              </button>
            </li>
          ))}
          <li aria-hidden="true" className="mx-2 my-1.5 h-px bg-border" />
          {tree.map((node) => (
            <FolderRow key={node.id} node={node} depth={0} current={query.folder} open={open} toggle={toggleOpen} select={setFolder} />
          ))}
        </ul>
      </nav>

      {/* files */}
      <section className="flex min-h-0 min-w-0 flex-col">
        <div className="flex flex-wrap items-center gap-2 border-b px-3 py-2 sm:px-4">
          <div className="flex min-w-0 flex-1 items-center gap-1 text-[0.8125rem]">
            <select value={query.folder} onChange={(e) => setFolder(e.target.value)} className="h-9 max-w-40 rounded-lg border bg-white px-2 text-xs md:hidden" aria-label="پوشه">
              <option value="">همه‌ی فایل‌ها</option>
              <option value="root">بدون پوشه</option>
              {folders.map((f) => <option key={f.id} value={f.id}>{f.path}</option>)}
            </select>
            <span className="flex min-w-0 items-center gap-1 max-md:hidden">
              <button type="button" onClick={() => setFolder("")} className="shrink-0 font-semibold text-muted-foreground hover:text-foreground">رسانه</button>
              {query.folder === "root" && <><ChevronLeft className="size-3.5 shrink-0 text-muted-foreground" /><span className="font-semibold">بدون پوشه</span></>}
              {crumbs.map((c) => (
                <span key={c.id} className="flex min-w-0 items-center gap-1">
                  <ChevronLeft className="size-3.5 shrink-0 text-muted-foreground" />
                  <button type="button" onClick={() => setFolder(String(c.id))} className="truncate font-semibold hover:text-brand">{c.name}</button>
                </span>
              ))}
            </span>
            {currentFolder && (
              <span className="ms-1 flex shrink-0 items-center">
                <button type="button" onClick={() => setFolderDialog({ mode: "edit", folder: currentFolder })} className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-mist hover:text-foreground" aria-label="ویرایش پوشه" title="ویرایش پوشه"><Pencil className="size-3.5" /></button>
                <button type="button" onClick={() => removeFolder(currentFolder)} className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-danger/10 hover:text-danger" aria-label="حذف پوشه" title="حذف پوشه"><Trash2 className="size-3.5" /></button>
              </span>
            )}
          </div>
          <div className="relative w-full sm:w-52">
            <Search className="pointer-events-none absolute start-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input type="search" value={search} onChange={(e) => onSearch(e.target.value)} placeholder="جست‌وجوی فایل…" aria-label="جست‌وجوی فایل" className="h-9 w-full rounded-lg border border-input ps-8 pe-2 text-xs outline-none focus-visible:border-ring" />
          </div>
          {!accept && (
            <select value={query.type} onChange={(e) => setQuery((q) => ({ ...q, type: e.target.value as MediaKind | "", page: 1 }))} aria-label="نوع فایل" className="h-9 rounded-lg border border-input bg-white px-2 text-xs">
              <option value="">همه‌ی انواع</option>
              {(Object.keys(KIND_LABEL) as MediaKind[]).map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
            </select>
          )}
          <Button type="button" size="sm" variant="brand" onClick={() => fileInput.current?.click()} className="h-9 rounded-lg">
            <UploadCloud />
            بارگذاری
          </Button>
          <input ref={fileInput} type="file" multiple accept={accept === "IMAGE" ? "image/*" : accept === "VIDEO" ? "video/*" : ACCEPT_ATTRIBUTE} className="hidden" onChange={(e) => { filesFrom(e.target.files); e.target.value = ""; }} />
        </div>

        {mode === "manage" && selected.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-b bg-accent/60 px-4 py-2 text-xs">
            <span className="font-semibold">{fa(selected.length)} فایل انتخاب شده</span>
            <button type="button" onClick={() => setSelected([])} className="text-muted-foreground underline-offset-2 hover:underline">لغو انتخاب</button>
            <span className="ms-auto flex flex-wrap items-center gap-1.5">
              <select value={moveTarget} onChange={(e) => setMoveTarget(e.target.value)} aria-label="پوشه‌ی مقصد" className="h-8 rounded-lg border bg-white px-2 text-xs">
                <option value="">بدون پوشه</option>
                {folders.map((f) => <option key={f.id} value={f.id}>{f.path}</option>)}
              </select>
              <Button type="button" size="sm" variant="outline" onClick={bulkMove} disabled={acting}><FolderInput />انتقال</Button>
              <Button type="button" size="sm" variant="destructive" onClick={bulkDelete} disabled={acting}><Trash2 />حذف</Button>
            </span>
          </div>
        )}

        {tasks.length > 0 && (
          <div className="border-b bg-mist/50 px-4 py-2">
            <div className="mb-1 flex items-center justify-between text-[0.7rem] text-muted-foreground">
              <span>بارگذاری‌ها</span>
              {tasks.every((t) => t.status !== "uploading") && <button type="button" onClick={clearDone} className="hover:text-foreground">پاک کردن</button>}
            </div>
            <ul className="max-h-28 space-y-1 overflow-y-auto">
              {tasks.map((t) => (
                <li key={t.id} className="flex items-center gap-2 text-xs">
                  {t.status === "done" ? <Check className="size-3.5 shrink-0 text-success" /> : t.status === "error" ? <CircleAlert className="size-3.5 shrink-0 text-danger" /> : <LoaderCircle className="size-3.5 shrink-0 animate-spin text-muted-foreground" />}
                  <span className="w-40 truncate" title={t.name}>{t.name}</span>
                  {t.status === "error" ? (
                    <span className="truncate text-danger">{t.error}</span>
                  ) : (
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary"><span className="block h-full bg-brand transition-[width]" style={{ width: `${t.progress}%` }} /></span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="relative min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
          {error ? (
            <p role="alert" className="py-16 text-center text-sm text-danger">{error}</p>
          ) : !data && loading ? (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-3">
              {Array.from({ length: 12 }, (_, i) => <div key={i} className="aspect-square animate-pulse rounded-xl bg-mist" />)}
            </div>
          ) : items.length === 0 ? (
            <button type="button" onClick={() => fileInput.current?.click()} className="flex w-full flex-col items-center rounded-2xl border-2 border-dashed px-6 py-16 text-center transition-colors hover:border-brand/40 hover:bg-accent/30">
              <UploadCloud className="size-9 text-muted-foreground" aria-hidden="true" />
              <span className="heading mt-3 text-sm">{query.q ? "فایلی با این نام پیدا نشد" : "این پوشه خالی است"}</span>
              <span className="mt-1 text-xs text-muted-foreground">فایل‌ها را اینجا رها کنید یا برای انتخاب کلیک کنید.</span>
            </button>
          ) : (
            <ul className={cn("grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-3 transition-opacity", loading && "opacity-60")}>
              {items.map((item) => {
                const isSelected = selectedIds.has(item.id);
                const disabled = mode === "pick" && !!accept && item.type !== accept;
                return (
                  <li key={item.id} className="group relative">
                    <button
                      type="button"
                      onClick={() => choose(item)}
                      onDoubleClick={() => mode === "pick" && !disabled && onPick?.([item])}
                      disabled={disabled}
                      aria-pressed={mode === "pick" ? isSelected : undefined}
                      className={cn(
                        "block w-full overflow-hidden rounded-xl border bg-white text-start transition-[box-shadow,border-color] disabled:opacity-40",
                        isSelected ? "border-brand ring-2 ring-brand/40" : detail?.id === item.id ? "border-carbon" : "hover:border-input hover:shadow-[0_6px_18px_-10px_rgb(21_23_28/0.35)]",
                      )}
                    >
                      <span className="block aspect-square bg-[repeating-conic-gradient(#f6f7f8_0_25%,#fff_0_50%)] bg-[length:14px_14px] p-1.5">
                        <MediaPreview item={item} className="rounded-lg" />
                      </span>
                      <span className="block border-t px-2 py-1.5">
                        <span className="block truncate text-[0.7rem] font-semibold" dir="ltr" title={item.filename}>{item.filename}</span>
                        <span className="block text-[0.65rem] text-muted-foreground">{formatBytes(item.size)}</span>
                      </span>
                    </button>
                    {item.type !== "IMAGE" && <span className="pointer-events-none absolute top-2 start-2 rounded-md bg-carbon/80 px-1.5 py-0.5 text-[0.6rem] font-semibold text-white">{KIND_LABEL[item.type]}</span>}
                    {mode === "manage" ? (
                      <button type="button" onClick={() => toggleSelect(item)} aria-label={isSelected ? "لغو انتخاب" : "انتخاب"} aria-pressed={isSelected} className={cn("absolute top-2 end-2 grid size-6 place-items-center rounded-md border bg-white/95 shadow-sm transition-opacity", isSelected ? "border-brand bg-brand text-white opacity-100" : "opacity-0 group-hover:opacity-100 focus-visible:opacity-100")}>
                        <Check className="size-3.5" />
                      </button>
                    ) : (
                      isSelected && <span className="pointer-events-none absolute top-2 end-2 grid size-6 place-items-center rounded-md bg-brand text-white shadow"><Check className="size-3.5" /></span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          {data && data.pages > 1 && (
            <div className="mt-4 flex items-center justify-center gap-2 text-xs">
              <Button type="button" size="sm" variant="outline" disabled={query.page <= 1} onClick={() => setQuery((q) => ({ ...q, page: q.page - 1 }))}>قبلی</Button>
              <span className="text-muted-foreground">صفحه‌ی {fa(data.page)} از {fa(data.pages)} · {fa(data.total)} فایل</span>
              <Button type="button" size="sm" variant="outline" disabled={query.page >= data.pages} onClick={() => setQuery((q) => ({ ...q, page: q.page + 1 }))}>بعدی</Button>
            </div>
          )}

          {dragging && (
            <div className="pointer-events-none absolute inset-2 grid place-items-center rounded-2xl border-2 border-dashed border-brand bg-accent/85 backdrop-blur-[1px]">
              <p className="heading flex items-center gap-2 text-sm text-brand"><UploadCloud className="size-5" />رها کنید تا در {currentFolder ? `«${currentFolder.name}»` : "رسانه"} بارگذاری شود</p>
            </div>
          )}
        </div>

        {mode === "pick" && (
          <footer className="flex flex-wrap items-center gap-2 border-t bg-mist/40 px-4 py-3">
            <div className="me-auto min-w-0">
              <p className="text-xs text-muted-foreground">
                {selected.length ? `${fa(selected.length)} فایل انتخاب شده` : multiple ? "یک یا چند فایل را انتخاب کنید" : "یک فایل را انتخاب کنید"}
                {initialCount > 0 && <span className="ms-1 text-[0.7rem]">· فایل‌های فعلی از قبل انتخاب شده‌اند؛ با × از انتخاب خارج می‌شوند.</span>}
              </p>
              {selected.length > 0 && (
                // the chosen files, whichever folder they are in, each removable on its own
                <ul aria-label="فایل‌های انتخاب‌شده" className="no-scrollbar mt-2 flex max-w-full gap-1.5 overflow-x-auto pb-0.5">
                  {selected.map((item) => (
                    <li key={item.id} className="relative size-11 shrink-0 overflow-hidden rounded-lg border bg-white">
                      <MediaPreview item={item} className="p-0.5" />
                      <button type="button" onClick={() => setSelected((s) => s.filter((x) => x.id !== item.id))} aria-label={`خارج کردن ${item.filename} از انتخاب`} title="خارج کردن از انتخاب" className="absolute top-0.5 end-0.5 grid size-4.5 place-items-center rounded-md bg-carbon/80 text-white hover:bg-danger">
                        <X className="size-3" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {selected.length > 0 && (
              <Button type="button" variant="ghost" className="text-danger" onClick={() => setSelected([])}>لغو همه‌ی انتخاب‌ها</Button>
            )}
            <Button type="button" variant="ghost" onClick={onCancel}>انصراف</Button>
            <Button type="button" variant="brand" disabled={!selected.length && !(allowEmpty && initialCount > 0)} onClick={() => onPick?.(selected)}>
              {selected.length || !allowEmpty ? "انتخاب" : "تأیید (بدون فایل)"}
            </Button>
          </footer>
        )}
      </section>

      {mode === "manage" && detail && (
        <Details
          key={detail.id}
          item={detail}
          folders={folders}
          onClose={() => setDetail(null)}
          onChanged={(item) => {
            setDetail(item);
            reload();
          }}
          onDeleted={(id) => {
            setDetail(null);
            setData((d) => (d ? { ...d, items: d.items.filter((i) => i.id !== id), total: d.total - 1 } : d));
          }}
        />
      )}

      <FolderDialog
        state={folderDialog}
        onClose={() => setFolderDialog(null)}
        onSaved={(id) => {
          setFolderDialog(null);
          reload();
          if (folderDialog?.mode === "create") setFolder(String(id));
        }}
      />
    </div>
  );
}
