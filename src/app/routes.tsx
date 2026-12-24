import { createBrowserRouter, Navigate } from "react-router";
import { LandingPage } from "./pages/LandingPage";
import { WardrobeInventory } from "./pages/WardrobeInventory";
import { OutfitStudio } from "./pages/OutfitStudio";
import { QuickGenerateModal } from "./components/QuickGenerateModal";
import { OnboardingPage } from "./pages/OnboardingPage";
import { DashboardLayout } from "./layouts/DashboardLayout";
import { MainDashboard } from "./pages/MainDashboard";
import { AIStylist } from "./pages/AIStylist";
import { HistoryPage } from "./pages/HistoryPage";
import { SavedLooks } from "./pages/SavedLooks";
import { SettingsPage } from "./pages/SettingsPage";
import { PrivacyPolicy } from "./pages/PrivacyPolicy";
import { TermsConditions } from "./pages/TermsConditions";
import { StyleSyncProvider } from "@/context/StyleSyncContext";
import { LiveMirror } from "./pages/LiveMirror";
import { QuickGenerateProvider } from "@/context/QuickGenerateContext";

function AppShell() {
  return (
    <StyleSyncProvider>
      <QuickGenerateProvider>
        <DashboardLayout />
        <QuickGenerateModal />
      </QuickGenerateProvider>
    </StyleSyncProvider>
  );
}

export const router = createBrowserRouter([
  { path: "/", Component: LandingPage },
  { path: "/onboarding", Component: OnboardingPage },
  {
    path: "/app",
    element: <AppShell />,
    children: [
      { index: true, element: <Navigate to="/app/stylist" replace /> },
      { path: "dashboard", Component: MainDashboard },
      { path: "wardrobe", Component: WardrobeInventory },
      { path: "studio", Component: OutfitStudio },
      { path: "mirror", Component: LiveMirror },
      { path: "stylist", Component: AIStylist },
      { path: "history", Component: HistoryPage },
      { path: "saved", Component: SavedLooks },
      { path: "settings", Component: SettingsPage },
      {
        path: "recommendations",
        element: <Navigate to="/app/studio" replace />,
      },
      { path: "chat", element: <Navigate to="/app/stylist" replace /> },
    ],
  },
  { path: "/privacy", Component: PrivacyPolicy },
  { path: "/terms", Component: TermsConditions },
]);
