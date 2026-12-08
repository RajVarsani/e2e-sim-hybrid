import { useCallback, useState } from "react";
import { api } from "./api";
import { Link } from "./router";
import type { Item } from "./types";
import { usePoll } from "./usePoll";

export default function Inbox() {
  const fetchInbox = useCallback(() => api<Item[]>("/inbox"), []);
  const { data } = usePoll(fetchInbox, 1000);
  const [q, setQ] = useState("");
  const shown = data?.filter((l) => l.title.toLowerCase().includes(q.toLowerCase()));
  return (
    <main>
      <h2>My letters</h2>
      <label>Search letters <input type="search" value={q} onChange={(e) => setQ(e.target.value)} /></label>
      <table>
        <thead><tr><th>Letter</th><th>Status</th></tr></thead>
        <tbody>
          {shown?.map((l) => (
            <tr key={l.id}>
              <td>{l.status === "delivered" ? <Link href={`/letters/${l.id}`}>{l.title}</Link> : l.title}{l.status === "delivered" && !l.read && <> <span className="status">New</span></>}</td>
              <td><span className={`status status-${l.status}`}>{l.status}</span></td>
            </tr>
          ))}
          {data?.length === 0 && <tr><td colSpan={2}>You have no letters yet.</td></tr>}
          {data && data.length > 0 && shown?.length === 0 && <tr><td colSpan={2}>No letters match your search.</td></tr>}
        </tbody>
      </table>
    </main>
  );
}
