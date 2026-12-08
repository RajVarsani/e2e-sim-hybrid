export type Item = { id: number; title: string; status: string; content: string | null; read: boolean };
export type Crm = { connected: boolean; clients: { id: string; name: string; email: string }[] };
