import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import type { CodeEditorHandle } from "./CodeEditor";

interface PhoneEditorProps {
  starter: string;
  language?: string;
  handleRef?: RefObject<CodeEditorHandle | null>;
  onChange?: (code: string) => void;
}

/** Undo the "smart" punctuation phone keyboards substitute, which breaks code. */
const plainText = (text: string) =>
  text
    .replace(/[“”„«»]/g, '"')
    .replace(/[‘’‚]/g, "'")
    .replace(/—/g, "--")
    .replace(/[–−]/g, "-")
    .replace(/…/g, "...")
    .replace(/\u00a0/g, " ");

/**
 * Code editor for touch devices. A plain text box works with every phone's own
 * keyboard, cursor and copy/paste handles; Monaco does not support phones and is
 * a multi-megabyte download.
 */
export default function PhoneEditor({ starter, language = "cpp", handleRef, onChange }: PhoneEditorProps) {
  const boxRef = useRef<HTMLTextAreaElement>(null);
  const gutterRef = useRef<HTMLPreElement>(null);
  const previousRef = useRef(starter);
  const busyRef = useRef(false);
  const [lineCount, setLineCount] = useState(() => starter.split("\n").length);
  const unit = language === "python" ? 4 : 2;

  // A new starter means a different lesson or restored progress.
  useLayoutEffect(() => {
    if (!boxRef.current) return;
    boxRef.current.value = starter;
    boxRef.current.setSelectionRange(starter.length, starter.length);
    previousRef.current = starter;
    setLineCount(starter.split("\n").length);
  }, [starter]);

  useEffect(() => {
    if (!handleRef) return;
    handleRef.current = { getValue: () => boxRef.current?.value ?? "" };
    return () => {
      handleRef.current = null;
    };
  }, [handleRef]);

  // When the box opens or something above it takes space, keep the line being edited in view.
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const observer = new ResizeObserver(() => {
      const lineHeight = parseFloat(getComputedStyle(box).lineHeight);
      if (!box.clientHeight || !lineHeight) return;
      const line = box.value.slice(0, box.selectionStart).split("\n").length;
      const below = line * lineHeight + 2 * lineHeight - box.clientHeight;
      if (box.scrollTop < below || box.scrollTop > (line - 1) * lineHeight) box.scrollTop = Math.max(0, below);
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  /** Edit the way typing would, so the phone's own undo keeps working. */
  function replace(start: number, end: number, text: string) {
    const box = boxRef.current!;
    busyRef.current = true;
    box.setSelectionRange(start, end);
    if (!document.execCommand(text ? "insertText" : "delete", false, text)) box.setRangeText(text, start, end, "end");
    busyRef.current = false;
  }

  function tidy(inputType: string) {
    const box = boxRef.current!;
    const before = previousRef.current;

    // Straighten punctuation, but only in what was just typed or pasted.
    let from = 0;
    while (from < before.length && from < box.value.length && before[from] === box.value[from]) from++;
    let tail = 0;
    while (
      tail < before.length - from &&
      tail < box.value.length - from &&
      before[before.length - 1 - tail] === box.value[box.value.length - 1 - tail]
    )
      tail++;
    const typed = box.value.slice(from, box.value.length - tail);
    const plain = plainText(typed);
    if (plain !== typed) replace(from, from + typed.length, plain);

    const caret = box.selectionStart;
    if (caret !== box.selectionEnd) return;
    const lineStart = box.value.lastIndexOf("\n", caret - 1) + 1;
    const line = box.value.slice(lineStart, caret);

    if (inputType === "insertLineBreak" || inputType === "insertParagraph") {
      const above = box.value.slice(box.value.lastIndexOf("\n", lineStart - 2) + 1, lineStart - 1);
      const opens = language === "python" ? /:\s*(#.*)?$/.test(above) : /[{([]\s*$/.test(above);
      // Nothing can follow a return in the same block, so step back out of it.
      const closes = language === "python" && /^ *(return|break|continue|pass)\b/.test(above);
      const indent = above.match(/^ */)![0].slice(closes ? unit : 0) + (opens ? " ".repeat(unit) : "");
      if (indent && !line) replace(caret, caret, indent);
    } else if (inputType === "deleteContentBackward") {
      // One backspace steps back a whole indent level.
      const extra = line.length % unit;
      if (extra && !line.trim() && before[caret] === " ") replace(caret - extra, caret, "");
    } else if (plain === "}" && language !== "python" && /^ +}$/.test(line)) {
      replace(lineStart, lineStart + Math.min(unit, line.length - 1), "");
      const end = box.value.indexOf("}", lineStart) + 1;
      box.setSelectionRange(end, end);
    }
  }

  function handleInput(event: React.FormEvent<HTMLTextAreaElement>) {
    if (busyRef.current) return;
    const native = event.nativeEvent as InputEvent;
    // Predictive keyboards are still editing the word while composing.
    if (!native.isComposing) tidy(native.inputType);
    commit();
  }

  function commit() {
    const { value } = boxRef.current!;
    previousRef.current = value;
    setLineCount(value.split("\n").length);
    onChange?.(value);
  }

  return (
    <div className="phone-editor">
      <pre ref={gutterRef} aria-hidden="true">
        {Array.from({ length: lineCount }, (_, i) => i + 1).join("\n")}
      </pre>
      <textarea
        ref={boxRef}
        defaultValue={starter}
        aria-label="Code editor"
        wrap="off"
        spellCheck={false}
        autoCapitalize="none"
        autoCorrect="off"
        autoComplete="off"
        onInput={handleInput}
        onScroll={(event) => {
          if (gutterRef.current) gutterRef.current.scrollTop = event.currentTarget.scrollTop;
        }}
      />
    </div>
  );
}
