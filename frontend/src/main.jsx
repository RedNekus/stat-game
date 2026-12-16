import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import App from "./App.jsx";
import { AuthProvider } from "./auth.jsx";
import NavBar from "./components/NavBar.jsx";
import RequireAdmin from "./components/RequireAdmin.jsx";
import RequireAuth from "./components/RequireAuth.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import AccountPage from "./pages/AccountPage.jsx";
import SettingsPage from "./pages/SettingsPage.jsx";
import DictionaryPage from "./pages/DictionaryPage.jsx";
import GamesPage from "./pages/GamesPage.jsx";
import EVTestPage from "./pages/EVTestPage.jsx";
import ABTestPage from "./pages/ABTestPage.jsx";
import "./styles.css";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <NavBar />
        <Routes>
          <Route path="/" element={<App />} />
          <Route path="/test" element={<EVTestPage />} />
          <Route path="/abtest" element={<ABTestPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/account" element={<RequireAuth><AccountPage /></RequireAuth>} />
          <Route path="/admin/settings" element={<RequireAdmin><SettingsPage /></RequireAdmin>} />
          <Route path="/admin/dictionary" element={<RequireAdmin><DictionaryPage /></RequireAdmin>} />
          <Route path="/admin/games" element={<RequireAdmin><GamesPage /></RequireAdmin>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);
