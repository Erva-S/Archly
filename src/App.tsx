import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import type { ReactNode } from "react";
import Landing from "./pages/Landing";
import SignIn from "./pages/auth/SignIn";
import SignUp from "./pages/auth/SignUp";
import AppShell from "./components/app/AppShell";
import Dashboard from "./pages/app/Dashboard";
import ImportRepo from "./pages/app/ImportRepo";
import RepoLayout from "./pages/app/RepoLayout";
import Overview from "./pages/app/Overview";
import Explorer from "./pages/app/Explorer";
import Assistant from "./pages/app/Assistant";
import Impact from "./pages/app/Impact";
import Docs from "./pages/app/Docs";
import { useAuth } from "./lib/auth";
import { FullPageSpinner } from "./components/app/States";

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <FullPageSpinner label="Checking your session…" />;
  if (!user) {
    return <Navigate to="/signin" replace state={{ from: location.pathname }} />;
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/signin" element={<SignIn />} />
      <Route path="/signup" element={<SignUp />} />

      <Route
        path="/app"
        element={
          <RequireAuth>
            <AppShell />
          </RequireAuth>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="import" element={<ImportRepo />} />
        <Route path="repo/:repoId" element={<RepoLayout />}>
          <Route index element={<Overview />} />
          <Route path="architecture" element={<Explorer />} />
          <Route path="assistant" element={<Assistant />} />
          <Route path="impact" element={<Impact />} />
          <Route path="docs" element={<Docs />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
