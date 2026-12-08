import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api } from "./api";
import Login from "./Login";
import { useSession } from "./useSession";

type Letter = { id: number; title: string; body: string; recipientId: number; published: boolean; status: string; version: number };
type Template = { id: number; name: string; title: string; body: string };
type Recipient = { id: number; name: string; email: string };

export default function App() {
  const { user, setUser, loading, logout } = useSession();
  if (loading) return <main><p>Loading...</p></main>;
  if (!user) return <Login roles={["admin", "editor"]} onLogin={setUser} />;
  return (
    <>
      <header>
        <h1>Letter Studio</h1>
        <span>{user.name} ({user.role}) <button className="secondary" onClick={logout}>Sign out</button></span>
      </header>
      <Letters canPublish={user.role === "admin"} />
    </>
  );
}

function Letters({ canPublish }: { canPublish: boolean }) {
  const [letters, setLetters] = useState<Letter[]>([]);
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [editing, setEditing] = useState<Letter | null>(null);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<number[]>([]);
  const [bulkNotice, setBulkNotice] = useState("");
  const [confirmingId, setConfirmingId] = useState<number | null>(null);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [notice, setNotice] = useState("");
  const [draft, setDraft] = useState<{ title: string; body: string } | null>(null);

  const load = useCallback(() => api<Letter[]>("/letters").then(setLetters).catch((e) => setError(e.message)), []);
  useEffect(() => { load(); api<Recipient[]>("/users").then(setRecipients); api<Template[]>("/templates").then(setTemplates); }, [load]);
  useEffect(() => { const t = setInterval(load, 1000); return () => clearInterval(t); }, [load]);

  const forceQ = () => (new URLSearchParams(location.search).get("forceFail") === "1" ? "?forceFail=1" : "");
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const body = { title: f.get("title"), body: f.get("body"), recipientId: Number(f.get("recipient")) };
    try {
      if (editing) {
        await api(`/letters/${editing.id}`, { method: "PUT", body });
        setEditing(null);
      } else {
        await api("/letters", { method: "POST", body });
      }
      form.reset();
      setError("");
      await load();
    } catch (err) { setError((err as Error).message); }
  }
  async function saveTemplate(form: HTMLFormElement) {
    const f = new FormData(form);
    try {
      await api("/templates", { method: "POST", body: { name: f.get("title"), title: f.get("title"), body: f.get("body") } });
      setTemplates(await api<Template[]>("/templates"));
      setNotice("Template saved");
    } catch (err) { setError((err as Error).message); }
  }
  function pickTemplate(id: string) {
    const t = templates.find((x) => String(x.id) === id);
    setDraft(t ? { title: t.title, body: t.body } : null);
  }
  async function duplicate(l: Letter) {
    try {
      await api("/letters", { method: "POST", body: { title: `Copy of ${l.title}`, body: l.body, recipientId: l.recipientId } });
      setError("");
      await load();
    } catch (err) { setError((err as Error).message); }
  }
  async function publish(l: Letter) {
    const q = forceQ();
    try { await api(`/letters/${l.id}/publish${q}`, { method: "POST" }); await load(); } catch (err) { setError((err as Error).message); }
  }
  async function remove(l: Letter) {
    try {
      await api(`/letters/${l.id}`, { method: "DELETE" });
      setConfirmingId(null);
      await load();
    } catch (err) { setError((err as Error).message); }
  }

  async function publishSelected() {
    const q = forceQ();
    const ids = selected;
    try {
      for (const id of ids) await api(`/letters/${id}/publish${q}`, { method: "POST" });
      setSelected([]);
      setBulkNotice(`Published ${ids.length} letters`);
      await load();
    } catch (err) { setError((err as Error).message); }
  }
  const toggle = (id: number) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  return (
    <main>
      <h2>{editing ? `Edit letter #${editing.id}` : "Compose letter"}</h2>
      {!editing && (
        <label>Template
          <select onChange={(e) => pickTemplate(e.target.value)} defaultValue="">
            <option value="">Start from scratch</option>
            {templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </label>
      )}
      <form key={editing?.id ?? `new-${draft?.title ?? ""}-${draft?.body ?? ""}`} onSubmit={save} aria-label={editing ? "Edit letter" : "Compose letter"}>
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
          {!editing && <button type="button" className="secondary" onClick={(e) => { setNotice(""); saveTemplate(e.currentTarget.form!); }}>Save as template</button>}{" "}
          {editing && <button type="button" className="secondary" onClick={() => setEditing(null)}>Cancel</button>}
        </div>
      </form>

      <h2>Letters</h2>
      {canPublish && <button disabled={selected.length === 0} onClick={publishSelected}>Publish selected</button>}
      {bulkNotice && <p className="ok" role="status">{bulkNotice}</p>}
      <table>
        <thead><tr><th></th><th>Title</th><th>Recipient</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>
          {letters.map((l) => (
            <tr key={l.id}>
              <td>{canPublish && !l.published && <input type="checkbox" aria-label={`Select ${l.title}`} checked={selected.includes(l.id)} onChange={() => toggle(l.id)} />}</td>
              <td>{l.title}</td>
              <td>{recipients.find((r) => r.id === l.recipientId)?.name ?? l.recipientId}</td>
              <td><span className={`status status-${l.status}`}>{l.status}</span></td>
              <td>
                {confirmingId === l.id ? (
                  <>
                    <span>Delete this letter?</span>{" "}
                    <button onClick={() => remove(l)}>Confirm delete</button>{" "}
                    <button className="secondary" onClick={() => setConfirmingId(null)}>Keep</button>
                  </>
                ) : (
                  <>
                    {l.published ? <button className="secondary" onClick={() => duplicate(l)}>Duplicate</button> : <button className="secondary" onClick={() => setEditing(l)}>Edit</button>}{" "}
                    {canPublish && (!l.published || l.status === "failed") && <button onClick={() => publish(l)}>{l.status === "failed" ? "Resend" : "Send"}</button>}{" "}
                    <button className="secondary" onClick={() => setConfirmingId(l.id)}>Delete</button>
                  </>
                )}
              </td>
            </tr>
          ))}
          {letters.length === 0 && <tr><td colSpan={5}>Nothing here yet. Compose your first letter above.</td></tr>}
        </tbody>
      </table>
    </main>
  );
}
