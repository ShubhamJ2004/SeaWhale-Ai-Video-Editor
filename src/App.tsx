import React from 'react';
import { StudioProvider, useStudio } from './context/StudioContext';
import { AiAssistantPage } from './pages/AiAssistantPage';
import { AuthPage } from './pages/AuthPage';
import { BrandIdentityPage } from './pages/BrandIdentityPage';
import { CreateProjectPage } from './pages/CreateProjectPage';
import { DashboardPage } from './pages/DashboardPage';
import { ExportVideoPage } from './pages/ExportVideoPage';
import { MediaLibraryPage } from './pages/MediaLibraryPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { ProjectLibraryPage } from './pages/ProjectLibraryPage';
import { PublicHomepage } from './pages/PublicHomepage';
import { RenderQueuePage } from './pages/RenderQueuePage';
import { SettingsPage } from './pages/SettingsPage';
import { TeamWorkspacePage } from './pages/TeamWorkspacePage';
import { VersionHistoryPage } from './pages/VersionHistoryPage';
import { VideoAnalysisPage } from './pages/VideoAnalysisPage';
import { VideoEditorPage } from './pages/VideoEditorPage';

const RouterView: React.FC = () => {
  const { route } = useStudio();

  switch (route) {
    case '/':
      return <PublicHomepage />;
    case '/dashboard':
      return <DashboardPage />;
    case '/projects':
      return <ProjectLibraryPage />;
    case '/new-project':
      return <CreateProjectPage />;
    case '/editor':
      return <VideoEditorPage />;
    case '/ai-assistant':
      return <AiAssistantPage />;
    case '/media':
      return <MediaLibraryPage />;
    case '/analysis':
      return <VideoAnalysisPage />;
    case '/render-queue':
      return <RenderQueuePage />;
    case '/export':
      return <ExportVideoPage />;
    case '/versions':
      return <VersionHistoryPage />;
    case '/team':
      return <TeamWorkspacePage />;
    case '/settings':
      return <SettingsPage />;
    case '/auth':
      return <AuthPage />;
    case '/onboarding':
      return <OnboardingPage />;
    case '/brand':
      return <BrandIdentityPage />;
    default:
      return <PublicHomepage />;
  }
};

export default function App() {
  return (
    <StudioProvider>
      <RouterView />
    </StudioProvider>
  );
}
