import { useState } from "react";
import type { Letter, Recipient } from "./types";

type Props = {
  letters: Letter[];
  recipients: Recipient[];
  selected: number[];
  bulkNotice: string;
  toggle: (id: number) => void;
  publishSelected: () => void;
  onEdit: (l: Letter) => void;
  onDuplicate: (l: Letter) => void;
  onPublish: (l: Letter) => void;
  onRemove: (l: Letter) => Promise<boolean>;
  canPublish: boolean;
};

const STATUSES = ["draft", "rendering", "delivered", "failed"];

export default function LettersTable({ letters, recipients, selected, bulkNotice, toggle, publishSelected, onEdit, onDuplicate, onPublish, onRemove, canPublish }: Props) {
  const [confirmingId, setConfirmingId] = useState<number | null>(null);
  const [filter, setFilter] = useState("");
  const shown = filter ? letters.filter((l) => l.status === filter) : letters;
  async function remove(l: Letter) {
    if (await onRemove(l)) setConfirmingId(null);
  }
  return (
    <>
      <h2>Letters</h2>
      {canPublish && <button disabled={selected.length === 0} onClick={publishSelected}>Publish selected</button>}
      {bulkNotice && <p className="ok" role="status">{bulkNotice}</p>}
      <label>Status
        <select value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="">All</option>
          {STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
        </select>
      </label>
      <table>
        <thead><tr><th></th><th>Title</th><th>Recipient</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>
          {shown.map((l) => (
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
                    {l.published ? <button className="secondary" onClick={() => onDuplicate(l)}>Duplicate</button> : <button className="secondary" onClick={() => onEdit(l)}>Edit</button>}{" "}
                    {canPublish && (!l.published || l.status === "failed") && <button onClick={() => onPublish(l)}>{l.status === "failed" ? "Resend" : "Send"}</button>}{" "}
                    <button className="secondary" onClick={() => setConfirmingId(l.id)}>Delete</button>
                  </>
                )}
              </td>
            </tr>
          ))}
          {shown.length === 0 && <tr><td colSpan={5}>{filter ? "No letters with this status." : "Nothing here yet. Compose your first letter above."}</td></tr>}
        </tbody>
      </table>
    </>
  );
}
