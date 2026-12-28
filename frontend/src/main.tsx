import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider, createBrowserRouter, Navigate } from "react-router-dom";
import "./index.css";
import { ThemeProvider } from "./theme/ThemeProvider";
import { ToastProvider } from "./components/ui/Toast";
import RequireAuth from "./app/RequireAuth";
import Shell from "./app/Shell";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import Identify from "./pages/Identify";
import Detect from "./pages/Detect";
import History from "./pages/History";
import Profile from "./pages/Profile";
import Settings from "./pages/Settings";
import Notifications from "./pages/Notifications";
import Terms from "./pages/Terms";
import Privacy from "./pages/Privacy";
import HowToUse from "./pages/HowToUse";
import NotFound from "./pages/NotFound";

const router = createBrowserRouter([
  { path: "/login", element: <Login />, errorElement: <NotFound /> },
  { path: "/register", element: <Register />, errorElement: <NotFound /> },

  // Public legal / help pages — no login required
  { path: "/terms", element: <Terms />, errorElement: <NotFound /> },
  { path: "/privacy", element: <Privacy />, errorElement: <NotFound /> },
  { path: "/how-to-use", element: <HowToUse />, errorElement: <NotFound /> },

  {
    path: "/",
    element: <RequireAuth />,
    errorElement: <NotFound />,
    children: [
      {
        element: <Shell />,
        errorElement: <NotFound />,
        children: [
          { index: true, element: <Navigate to="/dashboard" replace /> },
          { path: "dashboard", element: <Dashboard /> },
          { path: "identify", element: <Identify /> },
          { path: "detect", element: <Detect /> },
          { path: "history", element: <History /> },
          { path: "profile", element: <Profile /> },
          { path: "settings", element: <Settings /> },
          { path: "notifications", element: <Notifications /> },
        ],
      },
    ],
  },
  { path: "*", element: <NotFound /> },
]);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider>
      <ToastProvider>
        <RouterProvider router={router} />
      </ToastProvider>
    </ThemeProvider>
  </StrictMode>
);