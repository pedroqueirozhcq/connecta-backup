export const dynamic = "force-dynamic";

import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import DashboardSidebar from "@/components/dashboard/Sidebar";
import Header from "@/components/dashboard/Header";
import NotificationHandler from "@/components/dashboard/NotificationHandler";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full bg-background overflow-hidden">
        <NotificationHandler />
        <DashboardSidebar />
        <SidebarInset className="flex flex-col flex-1 min-w-0 h-screen overflow-hidden">
          <Header />
          <main className="flex-1 overflow-y-auto custom-scrollbar relative bg-[#05070A]/50">
            <div className="max-w-[1600px] mx-auto w-full p-4 md:p-6 lg:p-8 flex flex-col min-w-0">
              {children}
            </div>
          </main>
        </SidebarInset>
      </div>
    </SidebarProvider>
  );
}