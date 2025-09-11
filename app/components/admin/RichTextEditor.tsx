"use client";

import { useCallback, useEffect } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import { cn } from "~/lib/utils";

type RichTextEditorProps = {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  className?: string;
  heightClass?: string; // e.g. "min-h-40" or fixed h- class
};

export default function RichTextEditor({ value, onChange, placeholder, className, heightClass = "min-h-40" }: RichTextEditorProps) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
      }),
      Placeholder.configure({ placeholder: placeholder || "Start typing…" }),
    ],
    content: value || "",
    onUpdate: ({ editor }) => {
      const html = editor.getHTML();
      onChange(html);
    },
    editorProps: {
      attributes: {
        class: cn(
          // Add a stable class so we can style TipTap semantics without relying on tailwind-typography
          "tiptap prose prose-sm focus:outline-none max-w-none",
          "leading-relaxed",
          heightClass
        ),
      },
    },
  });

  // Keep external value in sync (when swapping videos/modules)
  useEffect(() => {
    if (!editor) return;
    const current = editor.getHTML();
    if ((value || "") !== current) {
      editor.commands.setContent(value || "");
    }
  }, [value, editor]);

  const toggle = useCallback(
    (cb: () => void) => () => {
      if (!editor) return;
      cb();
    },
    [editor]
  );

  return (
    <div className={cn("border rounded-md", className)}>
      <div className="flex flex-wrap items-center gap-1 border-b px-2 py-1 text-sm">
        <ToolbarButton onClick={toggle(() => editor!.chain().focus().toggleBold().run())} active={!!editor?.isActive("bold")}>B</ToolbarButton>
        <ToolbarButton onClick={toggle(() => editor!.chain().focus().toggleItalic().run())} active={!!editor?.isActive("italic")}><i>I</i></ToolbarButton>
        <ToolbarButton onClick={toggle(() => editor!.chain().focus().toggleStrike().run())} active={!!editor?.isActive("strike")}><s>S</s></ToolbarButton>
        <span className="mx-1 text-muted-foreground">|</span>
        <ToolbarButton onClick={toggle(() => editor!.chain().focus().toggleHeading({ level: 1 }).run())} active={!!editor?.isActive("heading", { level: 1 })}>H1</ToolbarButton>
        <ToolbarButton onClick={toggle(() => editor!.chain().focus().toggleHeading({ level: 2 }).run())} active={!!editor?.isActive("heading", { level: 2 })}>H2</ToolbarButton>
        <ToolbarButton onClick={toggle(() => editor!.chain().focus().toggleHeading({ level: 3 }).run())} active={!!editor?.isActive("heading", { level: 3 })}>H3</ToolbarButton>
        <span className="mx-1 text-muted-foreground">|</span>
        <ToolbarButton onClick={toggle(() => editor!.chain().focus().toggleBulletList().run())} active={!!editor?.isActive("bulletList")}>• List</ToolbarButton>
        <ToolbarButton onClick={toggle(() => editor!.chain().focus().toggleOrderedList().run())} active={!!editor?.isActive("orderedList")}>1. List</ToolbarButton>
        <ToolbarButton onClick={toggle(() => editor!.chain().focus().toggleBlockquote().run())} active={!!editor?.isActive("blockquote")}>❝</ToolbarButton>
        <span className="mx-1 text-muted-foreground">|</span>
        <ToolbarButton onClick={toggle(() => editor!.chain().focus().undo().run())}>Undo</ToolbarButton>
        <ToolbarButton onClick={toggle(() => editor!.chain().focus().redo().run())}>Redo</ToolbarButton>
      </div>
      <div className="px-3 py-2">
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}

function ToolbarButton({ onClick, active, children }: { onClick: () => void; active?: boolean; children: any }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "px-2 py-1 rounded border text-xs",
        active ? "bg-primary/10 border-primary" : "border-transparent hover:bg-muted"
      )}
    >
      {children}
    </button>
  );
}


