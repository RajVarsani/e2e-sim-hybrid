import { useCallback } from "react";
import { api } from "./api";
import { Link } from "./router";
import type { Item } from "./types";
import { usePoll } from "./usePoll";

export default function LetterView({ id }: { id: number }) {
  const fetchOne = useCallback(() => api<Item>(`/inbox/${id}`), [id]);
  const { data, error } = usePoll(fetchOne, 1000);
  if (error?.status === 404) return <main><p>Letter not found.</p><Link href="/">Back to inbox</Link></main>;
  if (!data) return <main><p>Loading...</p></main>;
  return (
    <main>
      <Link href="/">Back to inbox</Link>
      <h2>{data.title}</h2>
      <p>Status: <span className={`status status-${data.status}`}>{data.status}</span></p>
      {data.status === "delivered" ? <article aria-label="Letter content">{data.content}</article> : data.status === "failed" ? <p>This letter could not be delivered. Please contact support.</p> : <p>This letter is being prepared...</p>}
    </main>
  );
}
