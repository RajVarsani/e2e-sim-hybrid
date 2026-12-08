import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import type { Crm } from "./types";
import { usePoll } from "./usePoll";

const CRM_URL = import.meta.env.VITE_CRM_URL as string;
export const REDIRECT_URI = `${location.origin}/crm/callback`;

export default function CrmPanel() {
  const fetchCrm = useCallback(() => api<Crm>("/crm/connection"), []);
  const { data, refresh } = usePoll(fetchCrm, 5000);
  const disconnect = async () => { await api("/crm/connection", { method: "DELETE" }); await refresh(); };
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
          <h3>Clients ({data.clients.length})</h3>
          <button className="secondary" onClick={disconnect}>Disconnect CRM</button>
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
