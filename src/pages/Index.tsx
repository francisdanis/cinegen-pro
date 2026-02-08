import { useState } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { Dashboard } from "@/pages/Dashboard";
import { Personas } from "@/pages/Personas";
import { Templates } from "@/pages/Templates";
import { Generate } from "@/pages/Generate";
import { History } from "@/pages/History";
import { Settings } from "@/pages/Settings";

const Index = () => {
  const [currentPath, setCurrentPath] = useState("/");
  const [processingCount] = useState(1); // Simulating 1 processing video

  const handleNavigate = (path: string) => {
    setCurrentPath(path);
  };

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
        return <History />;
      case "/settings":
        return <Settings />;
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
