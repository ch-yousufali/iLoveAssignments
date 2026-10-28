"use client";

import { useState } from "react";
import PdfExportDialog from "@/components/editor/PdfExportDialog";
import FileDrop from "./FileDrop";
import Workspace, { PanelSection } from "./Workspace";
import { ErrorNote } from "./parts";
import { baseName, formatSize, isPdf, PDF_ACCEPT, pdfBlob, protectPdf, readPdfFile, ToolError, unlockPdf } from "@/lib/pdf-tools";

interface Source {
  file: File;
  bytes: Uint8Array;
  pageCount: number;
  lock: "open" | "restricted" | "none";
}

/** Opens one PDF, locked or not; shared by Protect and Unlock. */
function useLockSource() {
  const [source, setSource] = useState<Source | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const open = async (files: File[]) => {
    const file = files[0];
    setError(null);
    if (!isPdf(file)) return setError("Please choose a PDF file.");
    setLoading(true);
    try {
      setSource({ file, ...(await readPdfFile(file)) });
    } catch (err) {
      setError(err instanceof ToolError ? err.message : `"${file.name}" could not be opened.`);
    } finally {
      setLoading(false);
    }
  };
  return { source, setSource, error, setError, loading, open };
}

function Picker({ error, onClose, loading, onFiles }: { error: string | null; onClose: () => void; loading: boolean; onFiles: (f: File[]) => void }) {
  return (
    <>
      {error && <ErrorNote message={error} onClose={onClose} />}
      {loading ? (
        <p className="py-16 text-center text-sm text-stone-500">Opening your PDF...</p>
      ) : (
        <FileDrop accept={PDF_ACCEPT} onFiles={onFiles} label="Select PDF file" />
      )}
    </>
  );
}

function LockedFileCard({ source }: { source: Source }) {
  return (
    <div className="mx-auto flex max-w-sm flex-col items-center rounded-2xl border border-stone-200 bg-white p-8 text-center shadow-sm md:mt-12">
      <span className="flex h-20 w-16 items-center justify-center rounded-lg bg-brand-50 text-brand-700 shadow-card">
        <svg aria-hidden width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          {source.lock === "none" ? <path d="M7 11V8a5 5 0 0 1 9.6-2M5 11h14v10H5z" /> : <path d="M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z" />}
        </svg>
      </span>
      <p className="mt-5 max-w-full truncate font-medium text-stone-900" title={source.file.name}>
        {source.file.name}
      </p>
      <p className="mt-1 text-sm text-stone-500">
        {formatSize(source.file.size)} · {source.pageCount} {source.pageCount === 1 ? "page" : "pages"}
      </p>
      <p className="mt-3 text-xs font-medium text-stone-400">
        {source.lock === "open" ? "Locked with a password" : source.lock === "restricted" ? "Printing or copying is restricted" : "Not locked"}
      </p>
    </div>
  );
}

const inputClass =
  "w-full rounded-lg border border-stone-200 bg-white px-3 py-2.5 text-sm text-stone-900 outline-none transition focus:border-brand-600 focus:ring-1 focus:ring-brand-600";

function PasswordField({ label, value, onChange, show }: { label: string; value: string; onChange: (v: string) => void; show: boolean }) {
  return (
    <label className="mb-3 block">
      <span className="mb-1.5 block text-sm font-medium text-stone-700">{label}</span>
      <input type={show ? "text" : "password"} value={value} onChange={(e) => onChange(e.target.value)} autoComplete="new-password" className={inputClass} />
    </label>
  );
}

export function ProtectTool() {
  const { source, setSource, error, setError, loading, open } = useLockSource();
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [show, setShow] = useState(false);
  const [exporting, setExporting] = useState(false);

  if (!source) return <Picker error={error} onClose={() => setError(null)} loading={loading} onFiles={open} />;

  const problem =
    source.lock !== "none"
      ? "This PDF is already locked. Use Unlock PDF first."
      : !password
        ? "Type a password to lock the PDF."
        : password !== repeat
          ? "The two passwords are not the same."
          : null;

  const build = async () => pdfBlob(await protectPdf(source.bytes, password));

  return (
    <Workspace
      title="Protect PDF"
      onStartOver={() => {
        setSource(null);
        setPassword("");
        setRepeat("");
      }}
      error={error}
      onErrorClose={() => setError(null)}
      info={problem ?? "Anyone opening the PDF will need this password."}
      action={{ label: "Protect PDF", disabled: !!problem, onClick: () => setExporting(true) }}
      panel={
        <PanelSection title="Set a password">
          <PasswordField label="Password" value={password} onChange={setPassword} show={show} />
          <PasswordField label="Repeat password" value={repeat} onChange={setRepeat} show={show} />
          <label className="flex items-center gap-2 text-sm text-stone-600">
            <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} className="h-4 w-4 accent-[rgb(var(--accent))]" />
            Show password
          </label>
          <p className="mt-4 text-xs leading-relaxed text-stone-400">Keep the password somewhere safe. A forgotten password cannot be recovered.</p>
        </PanelSection>
      }
    >
      <LockedFileCard source={source} />
      {exporting && (
        <PdfExportDialog
          doneTitle="PDF has been protected!"
          continueFrom="protect-pdf"
          onClose={() => setExporting(false)}
          build={build}
          filename={`${baseName(source.file.name)}-protected.pdf`}
        />
      )}
    </Workspace>
  );
}

export function UnlockTool() {
  const { source, setSource, error, setError, loading, open } = useLockSource();
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [checking, setChecking] = useState(false);
  const [unlocked, setUnlocked] = useState<Uint8Array | null>(null);
  const [exporting, setExporting] = useState(false);

  if (!source) return <Picker error={error} onClose={() => setError(null)} loading={loading} onFiles={open} />;

  const needsPassword = source.lock === "open";

  // The password is checked before the wait screen, so a typo shows here.
  const start = async () => {
    setError(null);
    setChecking(true);
    try {
      setUnlocked(await unlockPdf(source.bytes, needsPassword ? password : ""));
      setExporting(true);
    } catch (err) {
      setError(err instanceof ToolError ? err.message : "This PDF could not be unlocked.");
    } finally {
      setChecking(false);
    }
  };

  return (
    <Workspace
      title="Unlock PDF"
      onStartOver={() => {
        setSource(null);
        setPassword("");
      }}
      error={error}
      onErrorClose={() => setError(null)}
      info={
        source.lock === "none"
          ? "This PDF is not locked."
          : needsPassword
            ? "Type the password you use to open this PDF."
            : "No password needed: the restrictions will be removed."
      }
      action={{ label: checking ? "Checking..." : "Unlock PDF", disabled: source.lock === "none" || checking || (needsPassword && !password), onClick: start }}
      panel={
        needsPassword ? (
          <PanelSection title="Password">
            <PasswordField label="Password of this PDF" value={password} onChange={setPassword} show={show} />
            <label className="flex items-center gap-2 text-sm text-stone-600">
              <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} className="h-4 w-4 accent-[rgb(var(--accent))]" />
              Show password
            </label>
            <p className="mt-4 text-xs leading-relaxed text-stone-400">Only unlock PDFs that you own or have permission to change.</p>
          </PanelSection>
        ) : (
          <p className="text-sm leading-relaxed text-stone-600">
            {source.lock === "none" ? "Pick a PDF that asks for a password or blocks printing and copying." : "This PDF opens without a password but blocks printing, copying or editing. Unlocking removes those limits."}
          </p>
        )
      }
    >
      <LockedFileCard source={source} />
      {exporting && unlocked && (
        <PdfExportDialog
          doneTitle="PDF has been unlocked!"
          continueFrom="unlock-pdf"
          onClose={() => setExporting(false)}
          build={async () => pdfBlob(unlocked)}
          filename={`${baseName(source.file.name)}-unlocked.pdf`}
        />
      )}
    </Workspace>
  );
}
