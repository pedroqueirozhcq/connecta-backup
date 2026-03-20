
"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { 
  Sidebar, 
  SidebarContent, 
  SidebarFooter, 
  SidebarHeader, 
  SidebarMenu, 
  SidebarMenuButton, 
  SidebarMenuItem, 
  SidebarGroup,
  SidebarGroupLabel,
  SidebarGroupContent,
  SidebarMenuSub,
  SidebarMenuSubItem,
  SidebarMenuSubButton
} from "@/components/ui/sidebar";
import { 
  Users, 
  ClipboardList, 
  BarChart3, 
  LogOut, 
  ShoppingBag,
  LayoutDashboard,
  Target,
  Send,
  Trophy,
  PackageCheck,
  MessageSquare,
  Loader2,
  Inbox
} from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams, useRouter } from "next/navigation";
import { useAuth, useFirestore, useUser, useDoc, useMemoFirebase } from "@/firebase";
import { signOut } from "firebase/auth";
import { doc } from "firebase/firestore";
import { toast } from "@/hooks/use-toast";

export default function DashboardSidebar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { user } = useUser();
  const db = useFirestore();
  const auth = useAuth();
  const router = useRouter();
  
  const currentTab = searchParams.get("tab");
  const currentFilter = searchParams.get("filter") || "Todos";
  
  const userDocRef = useMemoFirebase(() => (!db || !user) ? null : doc(db, "userProfiles", user.uid), [db, user]);
  const { data: profile, isLoading: isProfileLoading } = useDoc(userDocRef);

  const [role, setRole] = useState<string | null>(null);
  const [logoSrc, setLogoSrc] = useState("/branding/logo.png");

  useEffect(() => {
    if (profile) {
      const type = profile.profileType?.toLowerCase();
      setRole(type);
      localStorage.setItem("user_role", type); 
    } else {
      setRole(localStorage.getItem("user_role"));
    }
  }, [profile]);

  const handleSignOut = async () => {
    try {
      if (auth) {
        await signOut(auth);
        localStorage.clear(); 
        toast({ title: "Sessão Encerrada com Segurança" });
        router.replace("/");
      }
    } catch (error) {
      toast({ variant: "destructive", title: "Erro ao sair" });
    }
  };

  const isAdmin = role === "admin";
  const isCoord = role === "coordinator";
  const isLeader = role === "leader";

  const getNavItems = () => {
    const items = [];
    if (isAdmin) {
      items.push({ name: "Painel Estratégico", href: "/dashboard/admin?tab=bi", icon: BarChart3, tab: "bi" });
      items.push({ 
        name: "Gestão de Usuários", 
        href: "/dashboard/admin?tab=users", 
        icon: Users, 
        tab: "users",
        subItems: [
          { name: "Todos", filter: "Todos", href: "/dashboard/admin?tab=users&filter=Todos" },
          { name: "Coordenadores", filter: "Coordenadores", href: "/dashboard/admin?tab=users&filter=Coordenadores" },
          { name: "Líderes", filter: "Líderes", href: "/dashboard/admin?tab=users&filter=Líderes" },
        ]
      });
      items.push({ name: "Gestão de Missões", href: "/dashboard/admin?tab=missions", icon: ClipboardList, tab: "missions" });
      items.push({ name: "Gestão de Recompensas", href: "/dashboard/admin?tab=rewards", icon: PackageCheck, tab: "rewards" });
      items.push({ name: "Comunicação Global", href: "/dashboard/admin?tab=broadcast", icon: Send, tab: "broadcast" });
      items.push({ name: "Chat", href: "/dashboard/admin?tab=chat", icon: MessageSquare, tab: "chat" });
      items.push({ name: "Ranking", href: "/dashboard/admin?tab=ranking", icon: Trophy, tab: "ranking" });
    } else if (isCoord) {
      items.push({ name: "Painel Estratégico", href: "/dashboard/coordinator?tab=bi", icon: LayoutDashboard, tab: "bi" });
      items.push({ name: "Minha Equipe", href: "/dashboard/coordinator?tab=team", icon: Users, tab: "team" });
      items.push({ name: "Missões e Avaliações", href: "/dashboard/coordinator?tab=missions", icon: ClipboardList, tab: "missions" });
      items.push({ name: "Chat", href: "/dashboard/coordinator?tab=chat", icon: MessageSquare, tab: "chat" });
      items.push({ name: "Ranking", href: "/dashboard/coordinator?tab=ranking", icon: Trophy, tab: "ranking" });
    } else if (isLeader) {
      items.push({ name: "Minhas Missões", href: "/dashboard/leader?tab=missions", icon: ClipboardList, tab: "missions" });
      items.push({ name: "Chat", href: "/dashboard/leader?tab=chat", icon: MessageSquare, tab: "chat" });
      items.push({ name: "Ranking", href: "/dashboard/leader?tab=ranking", icon: Trophy, tab: "ranking" });
      items.push({ name: "Baú Digital", href: "/dashboard/chest", icon: PackageCheck, tab: "chest" });
      items.push({ name: "Status", href: "/dashboard/leader?tab=status", icon: Target, tab: "status" });
    }
    return items;
  };

  return (
    <Sidebar variant="sidebar" className="border-r border-white/5 bg-[#05070A]">
      <SidebarHeader className="p-4 md:p-6">
        <Link href="/" className="flex items-center gap-3">
          <div className="relative h-9 w-9">
            <Image src={logoSrc} alt="Connecta" fill className="object-contain rounded-xl shadow-lg" unoptimized onError={() => setLogoSrc("/logo.png")} />
          </div>
          <span className="font-headline text-xl tracking-tighter text-white">CONNECT<span className="text-logo-gradient">A</span></span>
        </Link>
      </SidebarHeader>

      <SidebarContent className="px-2">
        <SidebarGroup>
          <SidebarGroupLabel className="text-[9px] font-black uppercase tracking-[0.2em] px-3 py-3 opacity-40">Operações</SidebarGroupLabel>
          <SidebarGroupContent>
            {isProfileLoading && <div className="flex justify-center p-4"><Loader2 className="w-4 h-4 animate-spin text-primary" /></div>}
            <SidebarMenu className="gap-1">
              {getNavItems().map((item) => {
                const isTabActive = currentTab === item.tab || (!currentTab && item.tab === "bi");
                const isActive = pathname.includes(item.href.split('?')[0]) && isTabActive;
                return (
                  <SidebarMenuItem key={item.name}>
                    <SidebarMenuButton asChild isActive={isActive} className={`rounded-lg h-10 ${isActive ? 'bg-primary/10 border-l-2 border-primary' : 'hover:bg-white/5'}`}>
                      <Link href={item.href} className="gap-3 px-3">
                        <item.icon className={`w-4 h-4 ${isActive ? "text-primary" : "text-muted-foreground opacity-60"}`} />
                        <span className={`font-black text-[10px] uppercase tracking-widest ${isActive ? "text-white" : "text-muted-foreground"}`}>{item.name}</span>
                      </Link>
                    </SidebarMenuButton>
                    {item.subItems && isTabActive && (
                      <SidebarMenuSub>
                        {item.subItems.map((sub) => (
                          <SidebarMenuSubItem key={sub.name}>
                            <SidebarMenuSubButton asChild isActive={currentFilter === sub.filter}>
                              <Link href={sub.href}><span className="text-[9px] font-bold uppercase tracking-wider">{sub.name}</span></Link>
                            </SidebarMenuSubButton>
                          </SidebarMenuSubItem>
                        ))}
                      </SidebarMenuSub>
                    )}
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {!isAdmin && (
          <SidebarGroup>
            <SidebarGroupLabel className="text-[9px] font-black uppercase tracking-[0.2em] px-3 py-3 opacity-40">Ativos</SidebarGroupLabel>
            <SidebarMenu className="px-3">
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={pathname === "/dashboard/store"} className="rounded-lg h-10 hover:bg-white/5">
                  <Link href="/dashboard/store" className="gap-3">
                    <ShoppingBag className="w-4 h-4 text-muted-foreground opacity-60" />
                    <span className="font-black text-[10px] uppercase tracking-widest text-muted-foreground">Loja</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroup>
        )}
      </SidebarContent>

      <SidebarFooter className="p-4 border-t border-white/5">
        <SidebarMenuButton className="bg-destructive/10 hover:bg-destructive text-destructive hover:text-white rounded-xl h-11 px-4 flex justify-center gap-3 transition-performance" onClick={handleSignOut}>
          <LogOut className="w-4 h-4" />
          <span className="font-black uppercase tracking-widest text-[9px]">Encerrar Sessão</span>
        </SidebarMenuButton>
      </SidebarFooter>
    </Sidebar>
  );
}
