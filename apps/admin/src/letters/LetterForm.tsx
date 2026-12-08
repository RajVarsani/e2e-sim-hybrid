import { useState, type FormEvent } from "react";
import type { Letter, LetterInput, Recipient, Template } from "./types";

type Props = {
  editing: Letter | null;
  setEditing: (l: Letter | null) => void;
  recipients: Recipient[];
  templates: Template[];
  error: string;
  notice: string;
  setNotice: (s: string) => void;
  onSave: (editingId: number | null, body: LetterInput) => Promise<boolean>;
  onSaveTemplate: (form: HTMLFormElement) => void;
};

export default function LetterForm({ editing, setEditing, recipients, templates, error, notice, setNotice, onSave, onSaveTemplate }: Props) {
  const [draft, setDraft] = useState<{ title: string; body: string } | null>(null);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const ok = await onSave(editing?.id ?? null, { title: f.get("title"), body: f.get("body"), recipientId: Number(f.get("recipient")) });
    if (!ok) return;
    if (editing) setEditing(null);
    form.reset();
  }
  function pickTemplate(id: string) {
    const t = templates.find((x) => String(x.id) === id);
    setDraft(t ? { title: t.title, body: t.body } : null);
  }

  return (
    <>
      <h2>{editing ? `Edit letter #${editing.id}` : "Compose letter"}</h2>
      {!editing && (
        <label>Template
          <select onChange={(e) => pickTemplate(e.target.value)} defaultValue="">
            <option value="">Start from scratch</option>
            {templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </label>
      )}
      <form key={editing?.id ?? `new-${draft?.title ?? ""}-${draft?.body ?? ""}`} onSubmit={submit} aria-label={editing ? "Edit letter" : "Compose letter"}>
        <label>Title <input name="title" required defaultValue={editing?.title ?? draft?.title} /></label>
        <label>Body <textarea name="body" rows={4} required defaultValue={editing?.body ?? draft?.body} /></label>
        <label>Recipient
          <select name="recipient" required defaultValue={editing?.recipientId ?? ""}>
            <option value="" disabled>Select a recipient</option>
            {recipients.map((r) => <option key={r.id} value={r.id}>{r.name} ({r.email})</option>)}
          </select>
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        {notice && <p role="status">{notice}</p>}
        <div>
          <button type="submit">{editing ? "Save changes" : "Save draft"}</button>{" "}
          {!editing && <button type="button" className="secondary" onClick={(e) => { setNotice(""); onSaveTemplate(e.currentTarget.form!); }}>Save as template</button>}{" "}
          {editing && <button type="button" className="secondary" onClick={() => setEditing(null)}>Cancel</button>}
        </div>
      </form>
    </>
  );
}
