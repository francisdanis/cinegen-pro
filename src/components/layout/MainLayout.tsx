import { ReactNode } from "react";
import { Sidebar } from "./Sidebar";

interface MainLayoutProps {
  children: ReactNode;
  currentPath: string;
  onNavigate: (path: string) => void;
  processingCount?: number;
}

export const MainLayout = ({ children, currentPath, onNavigate, processingCount }: MainLayoutProps) => {
  return (
    <div className="flex h-screen bg-background overflow-hidden">
      <Sidebar 
        currentPath={currentPath} 
        onNavigate={onNavigate}
        processingCount={processingCount}
      />
      <main className="flex-1 overflow-y-auto">
        {children}
      </main>
    </div>
  );
};
