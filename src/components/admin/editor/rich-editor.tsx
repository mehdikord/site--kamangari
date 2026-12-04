"use client";

import { useEffect, useState } from "react";
import { EditorContent, mergeAttributes, Node, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import TextAlign from "@tiptap/extension-text-align";
import Highlight from "@tiptap/extension-highlight";
import Youtube from "@tiptap/extension-youtube";
import Placeholder from "@tiptap/extension-placeholder";
import { TableKit } from "@tiptap/extension-table";
import { Color, TextStyle } from "@tiptap/extension-text-style";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Code2,
  Eraser,
  Film,
  Highlighter,
  ImagePlus,
  Italic,
  Link2,
  Link2Off,
  List,
  ListOrdered,
  Maximize2,
  Minimize2,
  Minus,
  Palette,
  Quote,
  Redo2,
  Strikethrough,
  Table as TableIcon,
  Underline,
  Undo2,
  SquarePlay as YoutubeIcon,
} from "lucide-react";
import { Popover, Tooltip } from "radix-ui";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fa } from "@/lib/format";
import { MediaPickerDialog } from "../media/media-picker";

/** Uploaded videos from the media library, rendered as a native <video>. */
const Video = Node.create({
  name: "video",
  group: "block",
  atom: true,
  draggable: true,
  addAttributes() {
    return { src: { default: null }, poster: { default: null } };
  },
  parseHTML() {
    return [{ tag: "video[src]" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["video", mergeAttributes({ controls: "true", preload: "metadata", playsinline: "true" }, HTMLAttributes)];
  },
});

const COLORS = ["#15171c", "#5a606b", "#bd3a0b", "#ff7a45", "#c9363f", "#a2660a", "#0f6b64", "#2f7a3a", "#2f5fd0", "#5b3fc4"];

function ToolButton({ label, active, disabled, onClick, children }: { label: string; active?: boolean; disabled?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={onClick}
          disabled={disabled}
          aria-label={label}
          aria-pressed={active}
          className={cn("grid size-8 shrink-0 place-items-center rounded-lg text-foreground/75 transition-colors hover:bg-mist hover:text-foreground disabled:opacity-35", active && "bg-carbon text-white hover:bg-carbon hover:text-white")}
        >
          {children}
        </button>
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content sideOffset={6} className="z-[70] rounded-md bg-carbon px-2 py-1 text-[0.7rem] text-white">{label}</Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

const Divider = () => <span className="mx-0.5 h-5 w-px shrink-0 bg-border" aria-hidden="true" />;

/** Validates link targets: web, mail, phone and in-site paths only. */
function normaliseHref(value: string) {
  const href = value.trim();
  if (!href) return null;
  if (/^(https?:\/\/|mailto:|tel:)/i.test(href) || href.startsWith("/") || href.startsWith("#")) return href;
  if (/^[\w.-]+\.[a-z]{2,}(\/.*)?$/i.test(href)) return `https://${href}`;
  return null;
}

function LinkPopover({ editor }: { editor: Editor }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [error, setError] = useState("");

  function apply() {
    if (!value.trim()) {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      setOpen(false);
      return;
    }
    const href = normaliseHref(value);
    if (!href) return setError("نشانی معتبر نیست.");
    const chain = editor.chain().focus().extendMarkRange("link");
    if (editor.state.selection.empty && !editor.isActive("link")) chain.insertContent({ type: "text", text: href, marks: [{ type: "link", attrs: { href } }] }).run();
    else chain.setLink({ href }).run();
    setOpen(false);
  }

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          setValue(editor.getAttributes("link").href ?? "");
          setError("");
        }
      }}
    >
      <Popover.Trigger asChild>
        <button type="button" onMouseDown={(e) => e.preventDefault()} aria-label="پیوند" className={cn("grid size-8 shrink-0 place-items-center rounded-lg text-foreground/75 hover:bg-mist", editor.isActive("link") && "bg-carbon text-white hover:bg-carbon")}>
          <Link2 className="size-4" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content sideOffset={6} align="start" className="z-[60] w-80 rounded-2xl border bg-white p-3 shadow-xl">
          <p className="mb-2 text-xs font-semibold">نشانی پیوند</p>
          <div className="flex gap-1.5">
            <Input dir="ltr" value={value} autoFocus placeholder="https://… یا /shop" onChange={(e) => { setValue(e.target.value); setError(""); }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); apply(); } }} className="h-9 rounded-lg text-left text-xs" aria-invalid={!!error} />
            <Button type="button" size="sm" variant="brand" onClick={apply} className="h-9">ثبت</Button>
          </div>
          {error && <p className="mt-1 text-xs text-danger">{error}</p>}
          <p className="mt-2 text-[0.68rem] leading-5 text-muted-foreground">پیوندهای بیرونی در زبانه‌ی جدید و با rel=&quot;nofollow&quot; باز می‌شوند.</p>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

function ColorPopover({ editor, mode }: { editor: Editor; mode: "color" | "highlight" }) {
  const label = mode === "color" ? "رنگ متن" : "پس‌زمینه‌ی متن";
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button type="button" onMouseDown={(e) => e.preventDefault()} aria-label={label} className="grid size-8 shrink-0 place-items-center rounded-lg text-foreground/75 hover:bg-mist">
          {mode === "color" ? <Palette className="size-4" /> : <Highlighter className="size-4" />}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content sideOffset={6} className="z-[60] rounded-2xl border bg-white p-2.5 shadow-xl">
          <p className="mb-2 text-[0.7rem] font-semibold text-muted-foreground">{label}</p>
          <div className="grid grid-cols-5 gap-1.5">
            {(mode === "color" ? COLORS : ["#fff3a3", "#ffe0cc", "#d9f2ec", "#dde8ff", "#efe7ff"]).map((color) => (
              <button
                key={color}
                type="button"
                aria-label={color}
                onClick={() => (mode === "color" ? editor.chain().focus().setColor(color).run() : editor.chain().focus().toggleHighlight({ color }).run())}
                className="size-7 rounded-lg border ring-offset-1 hover:ring-2 hover:ring-carbon/30"
                style={{ background: color }}
              />
            ))}
          </div>
          <button type="button" onClick={() => (mode === "color" ? editor.chain().focus().unsetColor().run() : editor.chain().focus().unsetHighlight().run())} className="mt-2 w-full rounded-lg py-1.5 text-xs text-muted-foreground hover:bg-mist">
            بدون رنگ
          </button>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

function YoutubePopover({ editor }: { editor: Editor }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  return (
    <Popover.Root open={open} onOpenChange={(next) => { setOpen(next); setValue(""); setError(""); }}>
      <Popover.Trigger asChild>
        <button type="button" onMouseDown={(e) => e.preventDefault()} aria-label="ویدیوی یوتیوب" className="grid size-8 shrink-0 place-items-center rounded-lg text-foreground/75 hover:bg-mist"><YoutubeIcon className="size-4" /></button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content sideOffset={6} className="z-[60] w-80 rounded-2xl border bg-white p-3 shadow-xl">
          <p className="mb-2 text-xs font-semibold">نشانی ویدیوی یوتیوب</p>
          <div className="flex gap-1.5">
            <Input dir="ltr" value={value} autoFocus onChange={(e) => { setValue(e.target.value); setError(""); }} placeholder="https://www.youtube.com/watch?v=…" className="h-9 rounded-lg text-left text-xs" />
            <Button
              type="button"
              size="sm"
              variant="brand"
              className="h-9"
              onClick={() => {
                const ok = editor.chain().focus().setYoutubeVideo({ src: value.trim() }).run();
                if (!ok) setError("نشانی یوتیوب معتبر نیست.");
                else setOpen(false);
              }}
            >
              افزودن
            </Button>
          </div>
          {error && <p className="mt-1 text-xs text-danger">{error}</p>}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

function TableMenu({ editor }: { editor: Editor }) {
  const inTable = editor.isActive("table");
  const items: [string, () => boolean, boolean?][] = inTable
    ? [
        ["افزودن سطر پایین", () => editor.chain().focus().addRowAfter().run()],
        ["افزودن سطر بالا", () => editor.chain().focus().addRowBefore().run()],
        ["افزودن ستون بعد", () => editor.chain().focus().addColumnAfter().run()],
        ["افزودن ستون قبل", () => editor.chain().focus().addColumnBefore().run()],
        ["حذف سطر", () => editor.chain().focus().deleteRow().run()],
        ["حذف ستون", () => editor.chain().focus().deleteColumn().run()],
        ["ادغام یا جدا کردن خانه‌ها", () => editor.chain().focus().mergeOrSplit().run()],
        ["سطر عنوان روشن/خاموش", () => editor.chain().focus().toggleHeaderRow().run()],
        ["حذف جدول", () => editor.chain().focus().deleteTable().run(), true],
      ]
    : [
        ["جدول ۳×۳ با سطر عنوان", () => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()],
        ["جدول ۲ ستونه (مشخصات)", () => editor.chain().focus().insertTable({ rows: 4, cols: 2, withHeaderRow: false }).run()],
      ];
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button type="button" onMouseDown={(e) => e.preventDefault()} aria-label="جدول" className={cn("grid size-8 shrink-0 place-items-center rounded-lg text-foreground/75 hover:bg-mist", inTable && "bg-accent text-brand")}>
          <TableIcon className="size-4" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content sideOffset={6} className="z-[60] w-56 rounded-2xl border bg-white p-1.5 shadow-xl">
          {items.map(([label, action, danger]) => (
            <Popover.Close key={label} asChild>
              <button type="button" onClick={() => action()} className={cn("flex h-9 w-full items-center rounded-lg px-2.5 text-start text-xs hover:bg-mist", danger && "text-danger")}>{label}</button>
            </Popover.Close>
          ))}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

function Toolbar({ editor, fullscreen, setFullscreen }: { editor: Editor; fullscreen: boolean; setFullscreen: (value: boolean) => void }) {
  const [picker, setPicker] = useState<"IMAGE" | "VIDEO" | null>(null);
  // re-render the toolbar when the selection or marks change
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      block: e.isActive("heading", { level: 2 }) ? "h2" : e.isActive("heading", { level: 3 }) ? "h3" : e.isActive("heading", { level: 4 }) ? "h4" : "p",
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      underline: e.isActive("underline"),
      strike: e.isActive("strike"),
      bullet: e.isActive("bulletList"),
      ordered: e.isActive("orderedList"),
      quote: e.isActive("blockquote"),
      code: e.isActive("codeBlock"),
      link: e.isActive("link"),
      align: (["right", "center", "left", "justify"] as const).find((a) => e.isActive({ textAlign: a })) ?? "right",
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
      table: e.isActive("table"),
    }),
  });

  return (
    <div className="sticky top-16 z-10 flex flex-wrap items-center gap-0.5 rounded-t-2xl border-b bg-white/95 px-2 py-1.5 backdrop-blur" role="toolbar" aria-label="ابزارهای ویرایشگر">
      <ToolButton label="واگرد" disabled={!state.canUndo} onClick={() => editor.chain().focus().undo().run()}><Undo2 className="size-4" /></ToolButton>
      <ToolButton label="ازنو" disabled={!state.canRedo} onClick={() => editor.chain().focus().redo().run()}><Redo2 className="size-4" /></ToolButton>
      <Divider />
      <select
        aria-label="نوع بند"
        value={state.block}
        onChange={(e) => {
          const value = e.target.value;
          if (value === "p") editor.chain().focus().setParagraph().run();
          else editor.chain().focus().toggleHeading({ level: Number(value.slice(1)) as 2 | 3 | 4 }).run();
        }}
        className="h-8 rounded-lg border-0 bg-transparent px-1.5 text-xs font-semibold outline-none hover:bg-mist"
      >
        <option value="p">متن عادی</option>
        <option value="h2">تیتر ۲</option>
        <option value="h3">تیتر ۳</option>
        <option value="h4">تیتر ۴</option>
      </select>
      <Divider />
      <ToolButton label="پررنگ (Ctrl+B)" active={state.bold} onClick={() => editor.chain().focus().toggleBold().run()}><Bold className="size-4" /></ToolButton>
      <ToolButton label="کج (Ctrl+I)" active={state.italic} onClick={() => editor.chain().focus().toggleItalic().run()}><Italic className="size-4" /></ToolButton>
      <ToolButton label="زیرخط (Ctrl+U)" active={state.underline} onClick={() => editor.chain().focus().toggleUnderline().run()}><Underline className="size-4" /></ToolButton>
      <ToolButton label="خط‌خورده" active={state.strike} onClick={() => editor.chain().focus().toggleStrike().run()}><Strikethrough className="size-4" /></ToolButton>
      <ColorPopover editor={editor} mode="color" />
      <ColorPopover editor={editor} mode="highlight" />
      <Divider />
      <ToolButton label="راست‌چین" active={state.align === "right"} onClick={() => editor.chain().focus().setTextAlign("right").run()}><AlignRight className="size-4" /></ToolButton>
      <ToolButton label="وسط‌چین" active={state.align === "center"} onClick={() => editor.chain().focus().setTextAlign("center").run()}><AlignCenter className="size-4" /></ToolButton>
      <ToolButton label="چپ‌چین" active={state.align === "left"} onClick={() => editor.chain().focus().setTextAlign("left").run()}><AlignLeft className="size-4" /></ToolButton>
      <ToolButton label="هم‌تراز" active={state.align === "justify"} onClick={() => editor.chain().focus().setTextAlign("justify").run()}><AlignJustify className="size-4" /></ToolButton>
      <Divider />
      <ToolButton label="فهرست نقطه‌ای" active={state.bullet} onClick={() => editor.chain().focus().toggleBulletList().run()}><List className="size-4" /></ToolButton>
      <ToolButton label="فهرست شماره‌دار" active={state.ordered} onClick={() => editor.chain().focus().toggleOrderedList().run()}><ListOrdered className="size-4" /></ToolButton>
      <ToolButton label="نقل‌قول" active={state.quote} onClick={() => editor.chain().focus().toggleBlockquote().run()}><Quote className="size-4" /></ToolButton>
      <ToolButton label="کد" active={state.code} onClick={() => editor.chain().focus().toggleCodeBlock().run()}><Code2 className="size-4" /></ToolButton>
      <ToolButton label="خط جداکننده" onClick={() => editor.chain().focus().setHorizontalRule().run()}><Minus className="size-4" /></ToolButton>
      <Divider />
      <LinkPopover editor={editor} />
      {state.link && <ToolButton label="حذف پیوند" onClick={() => editor.chain().focus().extendMarkRange("link").unsetLink().run()}><Link2Off className="size-4" /></ToolButton>}
      <ToolButton label="تصویر از رسانه" onClick={() => setPicker("IMAGE")}><ImagePlus className="size-4" /></ToolButton>
      <ToolButton label="ویدیو از رسانه" onClick={() => setPicker("VIDEO")}><Film className="size-4" /></ToolButton>
      <YoutubePopover editor={editor} />
      <TableMenu editor={editor} />
      <Divider />
      <ToolButton label="پاک کردن قالب‌بندی" onClick={() => editor.chain().focus().unsetAllMarks().clearNodes().run()}><Eraser className="size-4" /></ToolButton>
      <span className="ms-auto" />
      <ToolButton label={fullscreen ? "خروج از تمام‌صفحه" : "تمام‌صفحه"} onClick={() => setFullscreen(!fullscreen)}>{fullscreen ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}</ToolButton>

      <MediaPickerDialog
        open={!!picker}
        onOpenChange={(open) => !open && setPicker(null)}
        accept={picker ?? "IMAGE"}
        multiple={picker === "IMAGE"}
        title={picker === "VIDEO" ? "انتخاب ویدیو" : "افزودن تصویر به متن"}
        onPick={(items) => {
          const chain = editor.chain().focus();
          for (const item of items) {
            if (item.type === "VIDEO") chain.insertContent({ type: "video", attrs: { src: item.url } });
            else chain.setImage({ src: item.url, alt: item.alt ?? "", title: item.title ?? undefined });
          }
          chain.run();
        }}
      />
    </div>
  );
}

/**
 * Rich text editor for long content (product descriptions, posts, pages).
 * Emits HTML; the server sanitises it again on save, so nothing here is trusted.
 */
export function RichEditor({ value, onChange, placeholder = "متن را بنویسید…", label, error, minHeight = "22rem" }: { value: string; onChange: (html: string) => void; placeholder?: string; label?: string; error?: string; minHeight?: string }) {
  const [fullscreen, setFullscreen] = useState(false);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3, 4] },
        link: { openOnClick: false, autolink: true, defaultProtocol: "https", HTMLAttributes: { rel: null, target: null } },
      }),
      TextStyle,
      Color,
      Highlight.configure({ multicolor: true }),
      TextAlign.configure({ types: ["heading", "paragraph"], alignments: ["right", "center", "left", "justify"], defaultAlignment: "right" }),
      Image.configure({ inline: false, allowBase64: false }),
      Video,
      Youtube.configure({ nocookie: true, controls: true, width: 640, height: 360 }),
      TableKit.configure({ table: { resizable: false } }),
      Placeholder.configure({ placeholder }),
    ],
    content: value || "",
    editorProps: {
      attributes: { class: "rich-content min-h-[var(--editor-min)] px-5 py-4 outline-none", dir: "rtl", "aria-label": label ?? "ویرایشگر متن", role: "textbox", "aria-multiline": "true" },
      // pasted content keeps structure but loses foreign styling
      transformPastedHTML: (html) => html.replace(/\sstyle="[^"]*"/gi, "").replace(/\sclass="[^"]*"/gi, ""),
    },
    onUpdate: ({ editor: e }) => onChange(e.isEmpty ? "" : e.getHTML()),
  });

  const counts = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      if (!e) return { words: 0 };
      const text = e.state.doc.textContent.trim();
      return { words: text ? text.split(/\s+/).length : 0 };
    },
  });

  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setFullscreen(false);
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [fullscreen]);

  return (
    <div className={cn(fullscreen && "fixed inset-0 z-50 overflow-y-auto bg-mist p-4 sm:p-8")}>
      {label && !fullscreen && <p className="mb-1.5 text-xs font-semibold">{label}</p>}
      <div
        style={{ "--editor-min": fullscreen ? "calc(100svh - 10rem)" : minHeight } as React.CSSProperties}
        className={cn("rounded-2xl border bg-white transition-shadow focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/20", fullscreen && "mx-auto max-w-4xl shadow-xl", error && "border-danger")}
      >
        {editor ? <Toolbar editor={editor} fullscreen={fullscreen} setFullscreen={setFullscreen} /> : <div className="h-11 rounded-t-2xl border-b" />}
        <EditorContent editor={editor} />
        <div className="flex items-center justify-between border-t px-4 py-1.5 text-[0.68rem] text-muted-foreground">
          <span>{fa(counts?.words ?? 0)} واژه</span>
          <span>تصویر و ویدیو را از رسانه اضافه کنید · Ctrl+K برای جست‌وجو در پنل</span>
        </div>
      </div>
      {error && <p role="alert" className="mt-1 text-xs text-danger">{error}</p>}
    </div>
  );
}
