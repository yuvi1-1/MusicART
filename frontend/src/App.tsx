import { useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams } from "react-router-dom";
import CrashScreen from "./components/CrashScreen";
import PlayerBar from "./components/PlayerBar";
import SiteFooter from "./components/SiteFooter";
import SiteHeader from "./components/SiteHeader";
import { useUser } from "./lib/session";
import ActivityPage from "./pages/ActivityPage";
import AlbumPage from "./pages/AlbumPage";
import ArtistPage from "./pages/ArtistPage";
import AuthPage from "./pages/AuthPage";
import ClubPage from "./pages/ClubPage";
import ClubsPage from "./pages/ClubsPage";
import ComposePage from "./pages/ComposePage";
import { DuetInvitePage, DuetPage } from "./pages/DuetPage";
import FourPage from "./pages/FourPage";
import GalleryPage from "./pages/GalleryPage";
import HomePage from "./pages/HomePage";
import JoinPage from "./pages/JoinPage";
import ListPage from "./pages/ListPage";
import NewListPage from "./pages/NewListPage";
import NotFoundPage from "./pages/NotFoundPage";
import PeoplePage from "./pages/PeoplePage";
import PrintPage from "./pages/PrintPage";
import PrivacyPage from "./pages/PrivacyPage";
import SavedPage from "./pages/SavedPage";
import SearchPage from "./pages/SearchPage";
import SettingsPage from "./pages/SettingsPage";
import StartPage from "./pages/StartPage";
import YearPage from "./pages/YearPage";

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    // Braces matter: newer browsers return a promise here, and React would
    // mistake it for a cleanup function.
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

/** Galleries live at /@name. The router cannot match part of a word, so check here. */
function NameRoute() {
  const { name = "" } = useParams();
  return name.startsWith("@") ? <GalleryPage key={name} handle={name.slice(1)} /> : <NotFoundPage />;
}

/** Pages inside a gallery, like /@name/followers and /@name/2026. */
function NamePage() {
  const { name = "", page = "" } = useParams();
  if (name.startsWith("@") && (page === "followers" || page === "following")) {
    return <PeoplePage key={name + page} handle={name.slice(1)} list={page} />;
  }
  if (name.startsWith("@") && /^\d{4}$/.test(page)) return <YearPage key={name + page} handle={name.slice(1)} year={page} />;
  return <NotFoundPage />;
}

/** /me/2026 goes to your own year, whoever you are. */
function MyPage() {
  const user = useUser();
  const { page = "" } = useParams();
  return <Navigate to={user ? `/@${user.handle}/${page}` : `/login?next=${encodeURIComponent(`/me/${page}`)}`} replace />;
}

/** Old links to /profile still work. */
function OldProfile() {
  const user = useUser();
  return <Navigate to={user ? `/@${user.handle}` : "/login"} replace />;
}

function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <SiteHeader />
      <main>
        <CrashScreen>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="/album/:id" element={<AlbumPage />} />
            <Route path="/artist/:id" element={<ArtistPage />} />
            <Route path="/album/:id/new" element={<ComposePage />} />
            <Route path="/p/:id" element={<PrintPage />} />
            <Route path="/p/:id/edit" element={<ComposePage />} />
            <Route path="/clubs" element={<ClubsPage />} />
            <Route path="/club/:id" element={<ClubPage />} />
            <Route path="/join/:code" element={<JoinPage />} />
            <Route path="/duet/:left" element={<DuetInvitePage />} />
            <Route path="/duet/:left/:right" element={<DuetPage />} />
            <Route path="/four" element={<FourPage />} />
            <Route path="/activity" element={<ActivityPage />} />
            <Route path="/lists/new" element={<NewListPage />} />
            <Route path="/list/:id" element={<ListPage />} />
            <Route path="/me/:page" element={<MyPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/start" element={<StartPage />} />
            <Route path="/saved" element={<SavedPage />} />
            <Route path="/login" element={<AuthPage key="login" mode="login" />} />
            <Route path="/register" element={<AuthPage key="register" mode="register" />} />
            <Route path="/profile" element={<OldProfile />} />
            <Route path="/:name" element={<NameRoute />} />
            <Route path="/:name/:page" element={<NamePage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </CrashScreen>
      </main>
      <SiteFooter />
      <PlayerBar />
    </BrowserRouter>
  );
}

export default App;
