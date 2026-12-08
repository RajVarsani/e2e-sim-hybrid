import { useState } from "react";
import LetterForm from "./letters/LetterForm";
import LettersTable from "./letters/LettersTable";
import type { Letter } from "./letters/types";
import { useLetters } from "./letters/useLetters";
import Login from "./Login";
import { useSession } from "./useSession";

export default function App() {
  const { user, setUser, loading, logout } = useSession();
  if (loading) return <main><p>Loading...</p></main>;
  if (!user) return <Login role="admin" onLogin={setUser} />;
  return (
    <>
      <header>
        <h1>Letter Studio</h1>
        <span>{user.name} <button className="secondary" onClick={logout}>Sign out</button></span>
      </header>
      <Letters />
    </>
  );
}

function Letters() {
  const [editing, setEditing] = useState<Letter | null>(null);
  const ls = useLetters();
  return (
    <main>
      <LetterForm editing={editing} setEditing={setEditing} recipients={ls.recipients} templates={ls.templates} error={ls.error} notice={ls.notice} setNotice={ls.setNotice} onSave={ls.save} onSaveTemplate={ls.saveTemplate} />
      <LettersTable letters={ls.letters} recipients={ls.recipients} selected={ls.selected} bulkNotice={ls.bulkNotice} toggle={ls.toggle} publishSelected={ls.publishSelected} onEdit={setEditing} onDuplicate={ls.duplicate} onPublish={ls.publish} onRemove={ls.remove} />
    </main>
  );
}
