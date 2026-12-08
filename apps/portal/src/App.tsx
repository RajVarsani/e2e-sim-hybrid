import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import Login from "./Login";
import { useSession } from "./useSession";

type Item = { id: number; title: string; status: string; content: string | null; read: boolean };
type Crm = { connected: boolean; clients: { id: string; name: string; email: string }[] };

const CRM_URL = import.meta.env.VITE_CRM_URL as string;
const REDIRECT_URI = `${location.origin}/crm/callback`;

export default function App() {
  const { user, setUser, loading, logout } = useSession();
  if (loading) return <main><p>Loading...</p></main>;
  if (!user) return <Login role="portal" onLogin={setUser} />;
  const path = location.pathname;
  const letterId = path.match(/^\/letters\/(\d+)$/)?.[1];
  return (
    <>
      <header>
        <h1><a href="/" style={{ color: "inherit", textDecoration: "none" }}>Portal</a></h1>
        <span><Notifications /> {user.name} <button className="secondary" onClick={logout}>Sign out</button></span>
      </header>
      {path === "/crm/callback" ? <CrmCallback /> : letterId ? <LetterView id={Number(letterId)} /> : <><Inbox /><CrmPanel /></>}
    </>
  );
}

function usePoll<T>(fn: () => Promise<T>, ms: number) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<{ status?: number; message: string } | null>(null);
  const run = useCallback(() => fn().then(setData).catch((e) => setError(e)), [fn]);
  useEffect(() => { run(); const t = setInterval(run, ms); return () => clearInterval(t); }, [run, ms]);
  return { data, error };
}

function Notifications() {
  const fetchInbox = useCallback(() => api<Item[]>("/inbox"), []);
  const { data } = usePoll(fetchInbox, 1000);
  const n = data?.filter((l) => l.status === "delivered" && !l.read).length ?? 0;
  return <span>Notifications ({n})</span>;
}

function Inbox() {
  const fetchInbox = useCallback(() => api<Item[]>("/inbox"), []);
  const { data } = usePoll(fetchInbox, 1000);
  return (
    <main>
      <h2>My letters</h2>
      <table>
        <thead><tr><th>Letter</th><th>Status</th></tr></thead>
        <tbody>
          {data?.map((l) => (
            <tr key={l.id}>
              <td>{l.status === "delivered" ? <a href={`/letters/${l.id}`}>{l.title}</a> : l.title}{l.status === "delivered" && !l.read && <> <span className="status">New</span></>}</td>
              <td><span className={`status status-${l.status}`}>{l.status}</span></td>
            </tr>
          ))}
          {data?.length === 0 && <tr><td colSpan={2}>You have no letters yet.</td></tr>}
        </tbody>
      </table>
    </main>
  );
}

function LetterView({ id }: { id: number }) {
  const fetchOne = useCallback(() => api<Item>(`/inbox/${id}`), [id]);
  const { data, error } = usePoll(fetchOne, 1000);
  if (error?.status === 404) return <main><p>Letter not found.</p><a href="/">Back to inbox</a></main>;
  if (!data) return <main><p>Loading...</p></main>;
  return (
    <main>
      <a href="/">Back to inbox</a>
      <h2>{data.title}</h2>
      <p>Status: <span className={`status status-${data.status}`}>{data.status}</span></p>
      {data.status === "delivered" ? <article aria-label="Letter content">{data.content}</article> : <p>This letter is being prepared...</p>}
    </main>
  );
}

function CrmPanel() {
  const fetchCrm = useCallback(() => api<Crm>("/crm/connection"), []);
  const { data } = usePoll(fetchCrm, 5000);
  const connect = () => {
    const q = new URLSearchParams({ client_id: "portal-app", response_type: "code", redirect_uri: REDIRECT_URI, state: crypto.randomUUID() });
    sessionStorage.setItem("crm_state", q.get("state")!);
    location.href = `${CRM_URL}/authorize?${q}`;
  };
  return (
    <main>
      <h2>CRM</h2>
      {data?.connected ? (
        <>
          <p className="ok" role="status">Your CRM is connected</p>
          <h3>Clients</h3>
          <ClientSearch />
        </>
      ) : (
        <button onClick={connect}>Connect your CRM</button>
      )}
    </main>
  );
}

function ClientSearch() {
  const [q, setQ] = useState("");
  const [clients, setClients] = useState<Crm["clients"] | null>(null);
  useEffect(() => {
    let live = true;
    api<Crm["clients"]>(`/crm/clients?q=${encodeURIComponent(q)}`).then((r) => { if (live) setClients(r); });
    return () => { live = false; };
  }, [q]);
  return (
    <>
      <label>Search clients <input type="search" value={q} onChange={(e) => setQ(e.target.value)} /></label>
      {clients?.length === 0 && <p>No clients found.</p>}
      <ul aria-label="CRM clients">{clients?.map((c) => <li key={c.id}>{c.name} ({c.email})</li>)}</ul>
    </>
  );
}

function CrmCallback() {
  const [msg, setMsg] = useState("Connecting to CRM...");
  useEffect(() => {
    const p = new URLSearchParams(location.search);
    const code = p.get("code");
    if (p.get("error") === "access_denied") { setMsg("CRM connection was cancelled."); return; }
    if (p.get("error") || !code || p.get("state") !== sessionStorage.getItem("crm_state")) { setMsg("CRM connection failed"); return; }
    api("/crm/connect", { method: "POST", body: { code, redirectUri: REDIRECT_URI } })
      .then(() => location.replace("/"))
      .catch(() => setMsg("CRM connection failed"));
  }, []);
  return <main><p role="status">{msg}</p>{msg !== "Connecting to CRM..." && <a href="/">Back to inbox</a>}</main>;
}
