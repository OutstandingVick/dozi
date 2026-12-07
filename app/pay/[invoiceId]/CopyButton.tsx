"use client";

import { IconCheck, IconCopy } from "@tabler/icons-react";
import { useState } from "react";

export function CopyButton({ value, label }: { value: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="inline-flex items-center gap-2 rounded-full border border-current px-4 py-2 text-sm font-medium opacity-90 transition hover:opacity-100"
      onClick={async () => {
        await navigator.clipboard.writeText(value);
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
    >
      {done ? <IconCheck size={16} stroke={2.4} aria-hidden /> : <IconCopy size={16} stroke={2} aria-hidden />}
      {done ? "Copied" : label}
    </button>
  );
}
