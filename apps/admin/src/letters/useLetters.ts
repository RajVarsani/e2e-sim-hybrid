import { useCallback, useEffect, useState } from "react";
import { api } from "../api";
import type { Letter, LetterInput, Recipient, Template } from "./types";

const forceQ = () => (new URLSearchParams(location.search).get("forceFail") === "1" ? "?forceFail=1" : "");

export function useLetters() {
  const [letters, setLetters] = useState<Letter[]>([]);
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<number[]>([]);
  const [bulkNotice, setBulkNotice] = useState("");
  const [templates, setTemplates] = useState<Template[]>([]);
  const [notice, setNotice] = useState("");

  const load = useCallback(() => api<Letter[]>("/letters").then(setLetters).catch((e) => setError(e.message)), []);
  useEffect(() => { load(); api<Recipient[]>("/users").then(setRecipients); api<Template[]>("/templates").then(setTemplates); }, [load]);
  useEffect(() => { const t = setInterval(load, 1000); return () => clearInterval(t); }, [load]);

  async function save(editingId: number | null, body: LetterInput) {
    try {
      if (editingId !== null) await api(`/letters/${editingId}`, { method: "PUT", body });
      else await api("/letters", { method: "POST", body });
      setError("");
      await load();
      return true;
    } catch (err) { setError((err as Error).message); return false; }
  }
  async function saveTemplate(form: HTMLFormElement) {
    const f = new FormData(form);
    try {
      await api("/templates", { method: "POST", body: { name: f.get("title"), title: f.get("title"), body: f.get("body") } });
      setTemplates(await api<Template[]>("/templates"));
      setNotice("Template saved");
    } catch (err) { setError((err as Error).message); }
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
      await load();
      return true;
    } catch (err) { setError((err as Error).message); return false; }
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

  return { letters, recipients, templates, error, notice, setNotice, bulkNotice, selected, toggle, save, saveTemplate, duplicate, publish, remove, publishSelected };
}
