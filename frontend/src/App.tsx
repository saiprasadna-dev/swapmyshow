import { useCallback, useEffect, useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { App as CapApp } from "@capacitor/app";
import { StatusBar, Style } from "@capacitor/status-bar";
import { fetchMe, signOut, type AuthUser } from "./authClient";
import { fetchUnreadCount } from "./apiClient";
import { UnreadContext } from "./unread";
import SignUp from "./screens/SignUp";
import AddPhone from "./screens/AddPhone";
import Home from "./screens/Home";
import Search from "./screens/Search";
import ListingDetail from "./screens/Listing";
import PostTicket from "./screens/PostTicket";
import Messages from "./screens/Messages";
import Chat from "./screens/Chat";
import Confirmed from "./screens/Confirmed";
import Profile from "./screens/Profile";
import Rate from "./screens/Rate";

export type Screen =
  | { name: "signup" }
  | { name: "addphone" }
  | { name: "home" }
  | { name: "search" }
  | { name: "post"; editId?: number }
  | { name: "messages" }
  | { name: "profile" }
  | { name: "listing"; id: number; from?: Screen }
  | { name: "chat"; swapId: number }
  | { name: "confirmed"; swapId: number }
  | { name: "rate"; swapId: number };

function App() {
  const [screen, setScreen] = useState<Screen>({ name: "signup" });
  const [user, setUser] = useState<AuthUser | null>(null);
  const go = (s: Screen) => setScreen(s);

  useEffect(() => { window.scrollTo(0, 0); }, [screen]);

  // Native app shell (Android via Capacitor): midnight status bar, and make the
  // hardware back button navigate between screens instead of closing the app.
  const screenRef = useRef(screen);
  screenRef.current = screen;
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    StatusBar.setBackgroundColor({ color: "#101c2b" }).catch(() => {});
    StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
    const sub = CapApp.addListener("backButton", () => {
      const s = screenRef.current;
      switch (s.name) {
        case "signup":
        case "addphone":
        case "home":
          CapApp.exitApp();
          break;
        case "chat":
        case "confirmed":
          setScreen({ name: "messages" });
          break;
        case "listing":
          setScreen(s.from ?? { name: "home" });
          break;
        case "rate":
          setScreen({ name: "profile" });
          break;
        default:
          // search / post / messages / profile → home
          setScreen({ name: "home" });
      }
    });
    return () => {
      sub.then((h) => h.remove()).catch(() => {});
    };
  }, []);

  // After any sign-in, everyone must have a phone on file: send accounts
  // without one (e.g. Google sign-ups) to the one-time add-phone step.
  const afterAuth = (u: AuthUser) => {
    setUser(u);
    go(u.phone ? { name: "home" } : { name: "addphone" });
  };

  // restore an existing session on load (verified against the backend)
  useEffect(() => {
    let active = true;
    fetchMe().then((u) => {
      if (active && u) {
        setUser(u);
        setScreen((s) =>
          s.name === "signup"
            ? u.phone
              ? { name: "home" }
              : { name: "addphone" }
            : s
        );
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const handleSignOut = () => {
    signOut();
    setUser(null);
    setUnread(0);
    go({ name: "signup" });
  };

  // Keep the Messages unread badge fresh while signed in: refresh on every
  // screen change (so it clears right after you read a chat) and poll gently.
  const [unread, setUnread] = useState(0);
  const refreshUnread = useCallback(() => {
    fetchUnreadCount()
      .then(setUnread)
      .catch(() => {});
  }, []);
  useEffect(() => {
    if (!user) {
      setUnread(0);
      return;
    }
    refreshUnread();
    const timer = setInterval(refreshUnread, 15000);
    return () => clearInterval(timer);
  }, [user, screen, refreshUnread]);

  const isAuth = screen.name === "signup" || screen.name === "addphone";

  return (
    <UnreadContext.Provider value={unread}>
    <div className={isAuth ? "app-shell auth-shell" : "app-shell"}>
      {screen.name === "signup" && (
        <SignUp onDone={() => go({ name: "home" })} onUser={afterAuth} />
      )}
      {screen.name === "addphone" && (
        <AddPhone
          onDone={(u) => {
            setUser(u);
            go({ name: "home" });
          }}
          onSignOut={handleSignOut}
        />
      )}
      {screen.name === "home" && <Home go={go} />}
      {screen.name === "search" && <Search go={go} />}
      {screen.name === "post" && <PostTicket go={go} editId={screen.editId} />}
      {screen.name === "messages" && <Messages go={go} />}
      {screen.name === "profile" && (
        <Profile go={go} user={user} onSignOut={handleSignOut} onUser={setUser} />
      )}
      {screen.name === "listing" && <ListingDetail id={screen.id} go={go} userId={user?.id} from={screen.from} />}
      {screen.name === "chat" && (
        <Chat key={screen.swapId} swapId={screen.swapId} user={user} go={go} />
      )}
      {screen.name === "confirmed" && (
        <Confirmed swapId={screen.swapId} go={go} />
      )}
      {screen.name === "rate" && <Rate swapId={screen.swapId} go={go} />}
    </div>
    </UnreadContext.Provider>
  );
}

export default App;
