import { useEffect, useState } from "react";
import { api } from "./api";
import { REDIRECT_URI } from "./CrmPanel";
import { Link } from "./router";

export default function CrmCallback() {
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
  return <main><p role="status">{msg}</p>{msg !== "Connecting to CRM..." && <Link href="/">Back to inbox</Link>}</main>;
}
