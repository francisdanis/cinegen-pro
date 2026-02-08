import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { MainLayout } from "@/components/layout/MainLayout";
import { Dashboard } from "@/pages/Dashboard";
import { Personas } from "@/pages/Personas";
import { Templates } from "@/pages/Templates";
import { Generate } from "@/pages/Generate";
import { History } from "@/pages/History";
import { Settings } from "@/pages/Settings";
import { AuthPage } from "@/pages/AuthPage";

const Index = () => {
  const { user, loading, signOut } = useAuth();
  const [currentPath, setCurrentPath] = useState("/");
  const [processingCount] = useState(0);

  const handleNavigate = (path: string) => {
    setCurrentPath(path);
  };

  // Show loading state
  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // Show auth page if not logged in
  if (!user) {
    return <AuthPage onAuthSuccess={() => {}} />;
  }

  const renderPage = () => {
    switch (currentPath) {
      case "/":
        return <Dashboard onNavigate={handleNavigate} />;
      case "/personas":
        return <Personas />;
      case "/templates":
        return <Templates />;
      case "/generate":
        return <Generate />;
      case "/history":
        return <History onNavigate={handleNavigate} />;
      case "/settings":
        return <Settings onSignOut={signOut} />;
      default:
        return <Dashboard onNavigate={handleNavigate} />;
    }
  };

  return (
    <MainLayout 
      currentPath={currentPath} 
      onNavigate={handleNavigate}
      processingCount={processingCount}
    >
      {renderPage()}
    </MainLayout>
  );
};

export default Index;
