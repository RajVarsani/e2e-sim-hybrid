import CrmCallback from "./CrmCallback";
import CrmPanel from "./CrmPanel";
import Inbox from "./Inbox";
import LetterView from "./LetterView";
import Login from "./Login";
import Notifications from "./Notifications";
import { Link, usePath } from "./router";
import { useSession } from "./useSession";

export default function App() {
  const { user, setUser, loading, logout } = useSession();
  if (loading) return <main><p>Loading...</p></main>;
  if (!user) return <Login role="portal" onLogin={setUser} />;
  return <Shell name={user.name} logout={logout} />;
}

function Shell({ name, logout }: { name: string; logout: () => void }) {
  const path = usePath();
  const letterId = path.match(/^\/letters\/(\d+)$/)?.[1];
  return (
    <>
      <header>
        <h1><Link href="/" style={{ color: "inherit", textDecoration: "none" }}>Portal</Link></h1>
        <span><Notifications /> {name} <button className="secondary" onClick={logout}>Sign out</button></span>
      </header>
      {path === "/crm/callback" ? <CrmCallback /> : letterId ? <LetterView id={Number(letterId)} /> : <><Inbox /><CrmPanel /></>}
    </>
  );
}
