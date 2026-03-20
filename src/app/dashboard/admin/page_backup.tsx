"use client";

import { useState, Suspense, useMemo, useEffect } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableHeader, TableRow, TableHead, TableCell as TableCellUI } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { 
  Users, 
  Plus, 
  Activity,
  Trash2,
  Loader2,
  TrendingUp,
  Database,
  CheckCircle2,
  Edit3,
  ShieldAlert,
  AlertTriangle,
  Send,
  Timer,
  Clock,
  Calendar,
  Trophy,
  Medal,
  Briefcase,
  Zap,
  ShoppingBag,
  Plane,
  XCircle,
  CheckCircle,
  ClipboardList,
  MoreVertical,
  Search,
  UserCheck,
  History
} from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area } from 'recharts';
import { toast } from "@/hooks/use-toast";
import { useFirestore, useCollection, useMemoFirebase, useUser, setDocumentNonBlocking, deleteDocumentNonBlocking, updateDocumentNonBlocking } from "@/firebase";
import { collection, query, orderBy, doc, addDoc } from "firebase/firestore";
import { format, addMinutes, differenceInMinutes } from "date-fns";
import { ptBR } from "date-fns/locale";

const dataBI = [
  { name: 'Jan', missoes: 400, moedas: 2400 },
  { name: 'Fev', missoes: 300, moedas: 1398 },
  { name: 'Mar', missoes: 600, moedas: 9800 },
  { name: 'Abr', missoes: 278, moedas: 3908 },
  { name: 'Mai', missoes: 489, moedas: 4800 },
  { name: 'Jun', missoes: 590, moedas: 6800 },
];

const roleLabels: Record<string, string> = {
  Admin: "Administrador",
  Coordinator: "Coordenador",
  Leader: "Líder"
};

const roleBadgeStyles: Record<string, string> = {
  Admin: "text-primary border-primary/30 bg-primary/5",
  Coordinator: "text-accent border-accent/30 bg-accent/5",
  Leader: "text-emerald-400 border-emerald-500/30 bg-emerald-500/5"
};

const teams = ["Equipe da Comunicação", "Equipe do Externo"];

function MetricCard({ title, value, change, color, icon: Icon, description }: any) {
  return (
    <Card className="glass-card border-none shadow-xl border-b-4 border-primary/20 overflow-hidden group">
      <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
        <CardTitle className="text-[10px] font-black text-muted-foreground uppercase tracking-[0.2em]">{title}</CardTitle>
        <div className={`p-2.5 rounded-xl bg-white/5 ${color} group-hover:scale-110 transition-performance shadow-lg`}>
          <Icon className="h-4 w-4" />
        </div>
      </CardHeader>
      <CardContent>
        <div className="text-3xl font-headline text-white tracking-tighter italic">{value}</div>
        <div className="flex items-center gap-2 mt-1">
          <span className={`text-[10px] font-bold ${change.startsWith('+') ? 'text-green-400' : 'text-red-400'}`}>{change}</span>
          <span className="text-[9px] text-muted-foreground uppercase font-black tracking-widest opacity-60">{description}</span>
        </div>
      </CardContent>
    </Card>
  );
}

function MissionTimer({ createdAt, urgency, status }: { createdAt: string; urgency: string; status: string }) {
  const [timeLeft, setTimeLeft] = useState<{ label: string; color: string }>({ label: "Calculando...", color: "text-green-400" });

  useEffect(() => {
    if (status === "Concluída" || status === "Finalizada") {
      setTimeLeft({ label: "CONCLUÍDA", color: "text-emerald-400" });
      return;
    }

    const updateTimer = () => {
      const totalMinutes = parseInt(urgency) || 180;
      const deadline = addMinutes(new Date(createdAt), totalMinutes);
      const now = new Date();
      
      const diffInMinutes = differenceInMinutes(deadline, now);

      if (diffInMinutes <= 0) {
        setTimeLeft({ label: "EXPIRADA", color: "text-red-500 font-black animate-pulse" });
        return;
      }

      const h = Math.floor(diffInMinutes / 60);
      const m = diffInMinutes % 60;
      const label = `${h}h ${m}m restantes`;

      let color = "text-green-400";
      if (diffInMinutes < 60) {
        color = "text-red-500 animate-pulse font-black";
      } else if (diffInMinutes < 120) {
        color = "text-yellow-400 font-bold";
      }

      setTimeLeft({ label, color });
    };

    updateTimer();
    const interval = setInterval(updateTimer, 60000);
    return () => clearInterval(interval);
  }, [createdAt, urgency, status]);

  return (
    <div className={`flex items-center gap-1.5 text-[10px] uppercase tracking-widest ${timeLeft.color}`}>
      <Timer className="w-3.5 h-3.5" /> {timeLeft.label}
    </div>
  );
}

function AdminDashboardContent() {
  const db = useFirestore();
  const { user } = useUser();
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const currentTab = searchParams.get("tab") || "bi";
  
  const usersQuery = useMemoFirebase(() => {
    if (!user) return null;
    return query(collection(db, "userProfiles"), orderBy("fullName", "asc"));
  }, [db, user]);

  const missionsQuery = useMemoFirebase(() => {
    if (!user) return null;
    return query(collection(db, "missions"), orderBy("createdAt", "desc"));
  }, [db, user]);

  const broadcastQuery = useMemoFirebase(() => {
    if (!user) return null;
    return query(collection(db, "globalMessages"), orderBy("createdAt", "desc"));
  }, [db, user]);
  
  const { data: users, isLoading: usersLoading } = useCollection(usersQuery);
  const { data: missions, isLoading: missionsLoading } = useCollection(missionsQuery);
  const { data: sentMessages, isLoading: broadcastLoading } = useCollection(broadcastQuery);

  const [isMissionOpen, setIsMissionOpen] = useState(false);
  const [isEditMissionOpen, setIsEditMissionOpen] = useState(false);
  const [isRewardOpen, setIsRewardOpen] = useState(false);
  const [isEditRewardOpen, setIsEditRewardOpen] = useState(false);
  const [isUserOpen, setIsUserOpen] = useState(false);
  const [isEditUserOpen, setIsEditUserOpen] = useState(false);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [isMissionDeleteConfirmOpen, setIsMissionDeleteConfirmOpen] = useState(false);
  
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [selectedReward, setSelectedReward] = useState<any>(null);
  const [selectedMission, setSelectedMission] = useState<any>(null);
  const [selectedMissionId, setSelectedMissionId] = useState<string | null>(null);
  
  const [editUserData, setEditUserData] = useState({ fullName: "", email: "", team: "", profileType: "Leader" });
  const [editRewardData, setEditRewardData] = useState({ title: "", cost: 0, target: "Todos", description: "" });
  
  const [newMissionTime, setNewMissionTime] = useState({ hours: 3, minutes: 0 });
  const [editMissionTime, setEditMissionTime] = useState({ hours: 0, minutes: 0 });
  
  const [editMissionData, setEditMissionData] = useState({ title: "", reward: 0, description: "" });

  const [msgTitle, setMsgTitle] = useState("");
  const [msgContent, setMsgContent] = useState("");
  const [msgTarget, setMsgTarget] = useState("Todos");
  const [selectedBroadcastLeader, setSelectedBroadcastLeader] = useState("");
  const [selectedBroadcastTeam, setSelectedBroadcastTeam] = useState("");
  const [isSendingBroadcast, setIsSendingBroadcast] = useState(false);
  
  const [missionFilter, setMissionFilter] = useState("Todas");
  const [rankingFilter, setRankingFilter] = useState("Todos");
  const [rankingTeam, setRankingTeam] = useState("Todos");

  const [newMission, setNewMission] = useState({ title: "", reward: 100, description: "" });
  const [newReward, setNewReward] = useState({ title: "", cost: 500, target: "Todos", description: "" });
  const [newUser, setNewUser] = useState({ fullName: "", email: "", profileType: "Leader", team: "Equipe da Comunicação" });

  const [rewardsList, setRewardsList] = useState([
    { id: '1', title: 'Voucher Coffee Break', cost: 150, target: 'Todos', description: 'Vale café e acompanhamento na rede parceira.' },
    { id: '2', title: 'Almoço VIP', cost: 450, target: 'Líder', description: 'Almoço completo com acompanhante.' },
    { id: '3', title: 'Dia de Home Office Extra', cost: 750, target: 'Equipe', description: 'Liberação de um dia de trabalho remoto fora da escala.' },
    { id: '4', title: 'Viagem de Fim de Semana', cost: 1000, target: 'Coordenador', description: 'Pacote completo para destino nacional parceiro.' },
  ]);

  const leadersOnly = useMemo(() => {
    return users?.filter(u => u.profileType === "Leader") || [];
  }, [users]);

  const calculateExecutionTime = (createdAt: string, deliveredAt?: string | null) => {
    if (!deliveredAt) return "Pendente";
    const start = new Date(createdAt);
    const end = new Date(deliveredAt);
    const diffInMinutes = Math.floor((end.getTime() - start.getTime()) / 60000);
    
    if (diffInMinutes < 60) return `${diffInMinutes}m`;
    const hours = Math.floor(diffInMinutes / 60);
    const mins = Math.floor(diffInMinutes % 60);
    return `${hours}h ${mins}m`;
  };

  const handleCreateMission = () => {
    if (!newMission.title || !newMission.description) {
      toast({ variant: "destructive", title: "Erro", description: "Preencha os campos obrigatórios." });
      return;
    }

    const createdAt = new Date().toISOString();
    const totalMinutes = (newMissionTime.hours * 60) + (newMissionTime.minutes || 0);

    addDoc(collection(db, "missions"), {
      ...newMission,
      urgency: totalMinutes.toString(),
      status: "Em Andamento",
      assignedLeaderId: "global",
      createdAt,
      deliveredAt: null,
      updatedAt: createdAt
    });

    toast({ title: "Missão Lançada", description: "A nova missão estratégica foi publicada na nuvem." });
    setIsMissionOpen(false);
    setNewMission({ title: "", reward: 100, description: "" });
    setNewMissionTime({ hours: 3, minutes: 0 });
  };

  const handleUpdateMission = () => {
    if (!selectedMission) return;
    const totalMinutes = (editMissionTime.hours * 60) + (editMissionTime.minutes || 0);

    updateDocumentNonBlocking(doc(db, "missions", selectedMission.id), {
      ...editMissionData,
      urgency: totalMinutes.toString(),
      updatedAt: new Date().toISOString()
    });
    toast({ title: "Missão Atualizada", description: "As diretrizes operacionais foram sincronizadas." });
    setIsEditMissionOpen(false);
    setSelectedMission(null);
  };

  const handleCreateReward = () => {
    const cost = newReward.cost || 0;
    if (!newReward.title || !cost) {
      toast({ variant: "destructive", title: "Erro", description: "Título e Custo são obrigatórios." });
      return;
    }
    const id = Date.now().toString();
    setRewardsList(prev => [...prev, { ...newReward, id, cost }]);
    toast({ title: "Recompensa Cadastrada", description: `Item "${newReward.title}" adicionado à loja.` });
    setIsRewardOpen(false);
    setNewReward({ title: "", cost: 500, target: "Todos", description: "" });
  };

  const handleUpdateReward = () => {
    if (!selectedReward) return;
    setRewardsList(prev => prev.map(r => r.id === selectedReward.id ? { ...editRewardData, id: r.id } : r));
    toast({ title: "Prêmio Atualizado", description: `O item "${editRewardData.title}" foi modificado.` });
    setIsEditRewardOpen(false);
    setSelectedReward(null);
  };

  const handleRemoveReward = (id: string) => {
    setRewardsList(prev => prev.filter(r => r.id !== id));
    toast({ title: "Item Removido", description: "O prêmio foi retirado da vitrine." });
  };

  const handleCreateUser = () => {
    if (!newUser.fullName || !newUser.email) {
      toast({ variant: "destructive", title: "Erro", description: "Preencha os campos obrigatórios." });
      return;
    }
    const tempId = `user-${Date.now()}`;
    setDocumentNonBlocking(doc(db, "userProfiles", tempId), {
      ...newUser,
      id: tempId,
      jobTitle: `${roleLabels[newUser.profileType]} do Sistema`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }, { merge: true });

    setDocumentNonBlocking(doc(db, `roles_${newUser.profileType.toLowerCase()}`, tempId), { active: true }, { merge: true });

    toast({ title: "Usuário Provisionado", description: "O novo membro foi cadastrado e alocado na equipe." });
    setIsUserOpen(false);
    setNewUser({ fullName: "", email: "", profileType: "Leader", team: "Equipe da Comunicação" });
  };

  const confirmDeleteMission = () => {
    if (!selectedMissionId) return;
    deleteDocumentNonBlocking(doc(db, "missions", selectedMissionId));
    toast({ title: "Missão Removida", description: "O registro foi excluído do sistema." });
    setIsMissionDeleteConfirmOpen(false);
    setSelectedMissionId(null);
  };

  const confirmDeleteUser = () => {
    if (!selectedUser) return;
    
    // Deletar perfil
    deleteDocumentNonBlocking(doc(db, "userProfiles", selectedUser.id));
    
    // Deletar flags de permissão em todas as coleções possíveis para garantir limpeza
    deleteDocumentNonBlocking(doc(db, "roles_admin", selectedUser.id));
    deleteDocumentNonBlocking(doc(db, "roles_coordinator", selectedUser.id));
    deleteDocumentNonBlocking(doc(db, "roles_leader", selectedUser.id));
    
    toast({ title: "Usuário Removido", description: `${selectedUser.fullName} foi excluído do sistema.` });
    setIsDeleteConfirmOpen(false);
    setSelectedUser(null);
  };

  const handleUpdateUser = () => {
    if (!selectedUser) return;

    const oldRoleKey = selectedUser.profileType.toLowerCase();
    const newRoleKey = editUserData.profileType.toLowerCase();

    // Sincronizar Coleções de Roles se o cargo mudou
    if (oldRoleKey !== newRoleKey) {
      deleteDocumentNonBlocking(doc(db, `roles_${oldRoleKey}`, selectedUser.id));
      setDocumentNonBlocking(doc(db, `roles_${newRoleKey}`, selectedUser.id), { active: true }, { merge: true });
    }

    // Atualizar Perfil Principal
    updateDocumentNonBlocking(doc(db, "userProfiles", selectedUser.id), {
      fullName: editUserData.fullName,
      email: editUserData.email,
      team: editUserData.team,
      profileType: editUserData.profileType,
      jobTitle: `${roleLabels[editUserData.profileType]} do Sistema`,
      updatedAt: new Date().toISOString()
    });

    toast({ title: "Perfil Sincronizado", description: "As informações e permissões do usuário foram atualizadas." });
    setIsEditUserOpen(false);
    setSelectedUser(null);
  };

  const handleSendBroadcast = async () => {
    if (!msgTitle || !msgContent) {
      toast({ variant: "destructive", title: "Erro", description: "Preencha todos os campos do comunicado." });
      return;
    }

    setIsSendingBroadcast(true);

    let targetType = "all";
    let targetValue = "";
    let targetLabel = msgTarget;

    if (msgTarget === "Líder") {
      targetType = "role";
      targetValue = "Leader";
    } else if (msgTarget === "Coordenador") {
      targetType = "role";
      targetValue = "Coordinator";
    } else if (msgTarget === "LeaderSpecific") {
      targetType = "user";
      targetValue = selectedBroadcastLeader;
      const leader = leadersOnly.find(l => l.id === selectedBroadcastLeader);
      targetLabel = leader ? `Líder: ${leader.fullName}` : "Líder Específico";
    } else if (msgTarget === "TeamSpecific") {
      targetType = "team";
      targetValue = selectedBroadcastTeam;
      targetLabel = selectedBroadcastTeam || "Equipe Selecionada";
    }

    const createdAt = new Date().toISOString();

    try {
      await addDoc(collection(db, "globalMessages"), {
        title: msgTitle,
        content: msgContent,
        targetType,
        targetValue,
        senderId: user?.uid,
        senderName: "ADMINISTRAÇÃO",
        createdAt,
        updatedAt: createdAt
      });

      toast({ title: "Comunicado Disparado", description: `Mensagem enviada para: ${targetLabel} e sincronizada nos chats.` });
      setMsgTitle("");
      setMsgContent("");
      setSelectedBroadcastLeader("");
      setSelectedBroadcastTeam("");
    } catch (e) {
      toast({ variant: "destructive", title: "Falha técnica", description: "Não foi possível transmitir a mensagem para a nuvem." });
    } finally {
      setIsSendingBroadcast(false);
    }
  };

  const openEditDialog = (u: any) => {
    setSelectedUser(u);
    setEditUserData({ 
      fullName: u.fullName, 
      email: u.email, 
      team: u.team || "Equipe da Comunicação",
      profileType: u.profileType || "Leader"
    });
    setIsEditUserOpen(true);
  };

  const openEditRewardDialog = (r: any) => {
    setSelectedReward(r);
    setEditRewardData({ title: r.title, cost: r.cost, target: r.target, description: r.description });
    setIsEditRewardOpen(true);
  };

  const openEditMissionDialog = (m: any) => {
    setSelectedMission(m);
    const totalMinutes = parseInt(m.urgency) || 0;
    setEditMissionTime({
      hours: Math.floor(totalMinutes / 60),
      minutes: totalMinutes % 60
    });
    setEditMissionData({ 
      title: m.title, 
      reward: m.reward || 0, 
      description: m.description 
    });
    setIsEditMissionOpen(true);
  };

  const openDeleteDialog = (u: any) => {
    setSelectedUser(u);
    setIsDeleteConfirmOpen(true);
  };

  const updateFilterInUrl = (filterValue: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("filter", filterValue);
    router.replace(`${pathname}?${params.toString()}`);
  };

  const filteredMissionsTable = useMemo(() => {
    if (!missions) return [];
    if (missionFilter === "Todas") return missions;
    return missions.filter(m => m.status === missionFilter);
  }, [missions, missionFilter]);

  const filteredUsersTable = useMemo(() => {
    if (!users) return [];
    const filter = searchParams.get("filter") || "Todos";
    if (filter === "Todos") return users;
    const roleKey = filter === "Administradores" ? "Admin" : filter === "Coordenadores" ? "Coordinator" : "Leader";
    return users.filter(u => u.profileType === roleKey);
  }, [users, searchParams]);

  const filteredRanking = useMemo(() => {
    if (!users) return [];
    let list = [...users];
    
    if (rankingFilter === "Equipe") {
      list = users.filter(u => u.profileType === "Leader" || u.profileType === "Coordinator");
    } else if (rankingFilter === "Coordenador") {
      list = users.filter(u => u.profileType === "Coordinator");
    } else if (rankingFilter === "Líder") {
      list = users.filter(u => u.profileType === "Leader");
    }

    if (rankingTeam !== "Todos") {
      list = list.filter(u => u.team === rankingTeam);
    }
    
    return list.map((u, idx) => ({
      ...u,
      missionsDone: 42 - (idx * 2),
      level: 15 - (idx % 5)
    })).sort((a, b) => b.missionsDone - a.missionsDone);
  }, [users, rankingFilter, rankingTeam]);

  const pageTitle = useMemo(() => {
    switch (currentTab) {
      case "users": return <>Gestão de <span className="text-logo-gradient">Usuários</span></>;
      case "missions": return <>Gestão de <span className="text-logo-gradient">Missões</span></>;
      case "broadcast": return <>Comunicação <span className="text-logo-gradient">Global</span></>;
      case "ranking": return <>Classificação</>;
      case "rewards": return <>Gestão de <span className="text-logo-gradient">Recompensas</span></>;
      default: return <>Painel <span className="text-logo-gradient">Estratégico</span></>;
    }
  }, [currentTab]);

  return (
    <div className="p-4 md:p-6 space-y-8 animate-in fade-in duration-500 max-w-7xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/5 pb-8">
        <div>
          <h1 className="text-3xl font-headline text-white tracking-tight uppercase">
            {pageTitle}
          </h1>
          {currentTab === "bi" && (
            <p className="text-muted-foreground text-[10px] uppercase tracking-widest font-black opacity-60">
              Sincronização de Ativos Cloud em Tempo Real
            </p>
          )}
        </div>
      </div>

      <Tabs value={currentTab} className="w-full">
        <TabsList className="hidden">
          <TabsTrigger value="bi">BI</TabsTrigger>
          <TabsTrigger value="users">Usuários</TabsTrigger>
          <TabsTrigger value="missions">Missões</TabsTrigger>
          <TabsTrigger value="broadcast">Broadcast</TabsTrigger>
          <TabsTrigger value="ranking">Ranking</TabsTrigger>
          <TabsTrigger value="rewards">Rewards</TabsTrigger>
        </TabsList>

        <TabsContent value="bi" className="space-y-8 m-0 outline-none">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 gap-6">
            <MetricCard title="Missões Ativas" value={missions?.length || "0"} change="+12.5%" color="text-blue-400" icon={Activity} description="Volume operacional atual" />
            <MetricCard title="Membros" value={users?.length || "0"} change="+5.2%" color="text-emerald-400" icon={Users} description="Efetivo no ecossistema" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-8">
             <Card className="bg-card border-none shadow-xl border-t-4 border-primary overflow-hidden">
              <CardHeader className="bg-white/5 pb-6">
                <CardTitle className="text-xl font-headline flex items-center gap-2 uppercase tracking-tighter text-white">
                  <TrendingUp className="w-5 h-5 text-green-400" /> Fluxo de Moedas (₵)
                </CardTitle>
                <CardDescription className="text-[10px] uppercase font-black tracking-widest opacity-50">Moedas emitidas por performance técnica</CardDescription>
              </CardHeader>
              <CardContent className="h-[300px] md:h-[350px] p-6">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dataBI}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#333" vertical={false} />
                    <XAxis dataKey="name" stroke="#888" fontSize={10} tickLine={false} axisLine={false} />
                    <YAxis stroke="#888" fontSize={10} tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={{ backgroundColor: '#111', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px' }} />
                    <Bar dataKey="moedas" fill="hsl(var(--accent))" radius={[6, 6, 0, 0]} barSize={30} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card className="bg-card border-none shadow-xl border-t-4 border-accent overflow-hidden">
              <CardHeader className="bg-white/5 pb-6">
                <CardTitle className="text-xl font-headline flex items-center gap-2 uppercase tracking-tighter text-white">
                  <Activity className="w-5 h-5 text-orange-400" /> Histórico Operacional
                </CardTitle>
                <CardDescription className="text-[10px] uppercase font-black tracking-widest opacity-50">Crescimento operacional mensal do sistema</CardDescription>
              </CardHeader>
              <CardContent className="h-[300px] md:h-[350px] p-6">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={dataBI}>
                    <defs>
                      <linearGradient id="colorMissoes" x1="0" x1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#333" vertical={false} />
                    <XAxis dataKey="name" stroke="#888" fontSize={10} tickLine={false} axisLine={false} />
                    <YAxis stroke="#888" fontSize={10} tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={{ backgroundColor: '#111', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px' }} />
                    <Area type="monotone" dataKey="missoes" stroke="hsl(var(--primary))" fillOpacity={1} fill="url(#colorMissoes)" />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="users" className="space-y-6 m-0 outline-none">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-2">
            <h2 className="text-xl font-headline text-white uppercase tracking-tight flex items-center gap-3">
              <Users className="w-6 h-6 text-accent" /> Gestão
            </h2>
            <div className="flex flex-wrap gap-2 w-full md:w-auto">
              {["Todos", "Administradores", "Coordenadores", "Líderes"].map((f) => (
                <Button 
                  key={f} 
                  variant={searchParams.get("filter") === f || (!searchParams.get("filter") && f === "Todos") ? "default" : "secondary"} 
                  onClick={() => updateFilterInUrl(f)} 
                  size="sm" 
                  className={`flex-1 md:flex-none h-8 text-[10px] font-black uppercase tracking-widest ${ (searchParams.get("filter") === f || (!searchParams.get("filter") && f === "Todos")) ? 'bg-accent text-accent-foreground shadow-lg shadow-accent/20' : 'bg-white/5 text-muted-foreground'}`}
                >
                  {f}
                </Button>
              ))}
              <Dialog open={isUserOpen} onOpenChange={setIsUserOpen}>
                <DialogTrigger asChild>
                  <Button className="w-full md:w-auto bg-primary hide-border-b-2 hover:bg-primary/90 text-primary-foreground gap-2 h-8 text-[10px] font-black uppercase tracking-widest px-4 shadow-lg border-b-2 border-accent">
                    <Plus className="w-3 h-3" /> Novo Membro
                  </Button>
                </DialogTrigger>
                <DialogContent className="bg-card border-white/10 text-white rounded-3xl">
                  <DialogHeader>
                    <DialogTitle className="text-xl font-headline uppercase tracking-tighter">Novo Cadastro</DialogTitle>
                    <DialogDescription className="text-[10px] font-black uppercase tracking-widest opacity-50">Provisione um novo acesso corporativo seguro.</DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 py-4">
                    <div className="space-y-2">
                      <Label className="text-[9px] font-black uppercase tracking-[0.2em] ml-1 opacity-60">Nome Completo</Label>
                      <Input value={newUser.fullName} onChange={(e) => setNewUser({...newUser, fullName: e.target.value})} className="bg-secondary/50 border-white/5 focus:ring-accent h-12 rounded-xl" placeholder="Ex: PEDRO QUEIROZ" />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-[9px] font-black uppercase tracking-[0.2em] ml-1 opacity-60">E-mail</Label>
                      <Input value={newUser.email} onChange={(e) => setNewUser({...newUser, email: e.target.value})} className="bg-secondary/50 border-white/5 focus:ring-accent h-12 rounded-xl" placeholder="exemplo@connecta.com" />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label className="text-[9px] font-black uppercase tracking-[0.2em] ml-1 opacity-60">Cargo</Label>
                        <Select value={newUser.profileType} onValueChange={(v) => setNewUser({...newUser, profileType: v})}>
                          <SelectTrigger className="bg-secondary/50 border-white/5 h-12 rounded-xl"><SelectValue placeholder="Selecione" /></SelectTrigger>
                          <SelectContent><SelectItem value="Admin">Administrador</SelectItem><SelectItem value="Coordinator">Coordenador</SelectItem><SelectItem value="Leader">Líder</SelectItem></SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label className="text-[9px] font-black uppercase tracking-[0.2em] ml-1 opacity-60">Equipe</Label>
                        <Select value={newUser.team} onValueChange={(v) => setNewUser({...newUser, team: v})}>
                          <SelectTrigger className="bg-secondary/50 border-white/5 h-12 rounded-xl"><SelectValue placeholder="Selecione" /></SelectTrigger>
                          <SelectContent>
                            {teams.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>
                  <DialogFooter className="gap-2">
                    <Button variant="ghost" onClick={() => setIsUserOpen(false)} className="rounded-xl">Cancelar</Button>
                    <Button onClick={handleCreateUser} className="bg-accent text-accent-foreground font-bold h-12 px-8 rounded-xl shadow-xl shadow-accent/20">SALVAR REGISTRO</Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {usersLoading ? (
              <div className="col-span-full p-12 flex justify-center"><Loader2 className="w-8 h-8 animate-spin text-accent" /></div>
            ) : filteredUsersTable?.map((u) => (
              <Card key={u.id} className="bg-card border border-white/5 hover:border-accent/30 transition-all group relative overflow-hidden shadow-lg rounded-2xl">
                <div className="absolute top-0 right-0 w-24 h-24 bg-accent/5 rounded-full blur-3xl -mr-12 -mt-12" />
                <CardHeader className="pb-3 relative z-10">
                  <div className="flex justify-between items-start mb-2">
                    <Badge variant="outline" className={`${roleBadgeStyles[u.profileType] || 'text-accent border-accent/20'} uppercase text-[9px] font-black tracking-widest px-2 h-5 shadow-sm`}>
                      {roleLabels[u.profileType]}
                    </Badge>
                    <div className="flex items-center gap-1.5 bg-green-500/10 text-green-500 px-2 py-0.5 rounded-full border border-green-500/20">
                      <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
                      <span className="text-[8px] font-black uppercase tracking-widest">Ativo</span>
                    </div>
                  </div>
                  <CardTitle className="text-lg font-bold text-white tracking-tight truncate">{u.fullName}</CardTitle>
                  <CardDescription className="text-[9px] font-black uppercase text-muted-foreground tracking-widest truncate mt-1">
                    {u.email}
                  </CardDescription>
                </CardHeader>
                <CardContent className="pb-4 relative z-10">
                  <Badge variant="secondary" className={`${u.team === 'Equipe da Comunicação' ? 'bg-primary/10 text-primary border-primary/20' : 'bg-accent/10 text-accent border-accent/20'} border uppercase text-[9px] font-black tracking-widest w-full justify-center h-7 shadow-sm`}>
                    {u.team || "UNIDADE NÃO ATRIBUÍDA"}
                  </Badge>
                </CardContent>
                <CardFooter className="pt-0 flex gap-2 relative z-10">
                  <Button variant="ghost" size="sm" onClick={() => openEditDialog(u)} className="flex-1 h-9 text-[9px] font-black uppercase tracking-widest text-accent hover:bg-accent/10 gap-2 border border-accent/10 rounded-xl">
                    <Edit3 className="w-3.5 h-3.5" /> Editar
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => openDeleteDialog(u)} className="h-9 w-9 text-destructive hover:bg-destructive/10 border border-destructive/10 rounded-xl flex-shrink-0">
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </CardFooter>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="missions" className="space-y-6 m-0 outline-none">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-2">
            <h2 className="text-xl font-headline text-white uppercase tracking-tight flex items-center gap-3">
              <ClipboardList className="w-6 h-6 text-accent" /> Operações Ativas
            </h2>
            <div className="flex flex-wrap gap-2 w-full md:auto">
              {["Todas", "Concluída", "Em Andamento", "Finalizada"].map((f) => (
                <Button key={f} variant={missionFilter === f ? "default" : "secondary"} onClick={() => setMissionFilter(f)} size="sm" className={`flex-1 md:flex-none h-8 text-[10px] font-black uppercase tracking-widest ${missionFilter === f ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/20' : 'bg-white/5 text-muted-foreground'}`}>{f}</Button>
              ))}
              <Dialog open={isMissionOpen} onOpenChange={setIsMissionOpen}>
                <DialogTrigger asChild>
                  <Button className="w-full md:w-auto bg-accent text-accent-foreground font-black gap-2 h-8 text-[10px] uppercase tracking-widest shadow-lg shadow-accent/20 border-b-2 border-primary">
                    <Plus className="w-4 h-4" /> Nova Operação
                  </Button>
                </DialogTrigger>
                <DialogContent className="bg-card border-white/10 text-white rounded-3xl">
                  <DialogHeader><DialogTitle className="text-xl font-headline uppercase tracking-tighter">Publicar Missão</DialogTitle></DialogHeader>
                  <div className="space-y-4 py-4">
                    <div className="space-y-2">
                      <Label className="text-[9px] font-black uppercase tracking-[0.2em] ml-1 opacity-60">Título da Operação</Label>
                      <Input value={newMission.title} onChange={(e) => setNewMission({...newMission, title: e.target.value})} className="bg-secondary/50 border-white/5 focus:ring-primary h-12 rounded-xl" placeholder="EX: AUDITORIA DE SEGURANÇA" />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label className="text-[9px] font-black uppercase tracking-[0.2em] ml-1 opacity-60">Tempo (Horas / Minutos)</Label>
                        <div className="flex gap-2">
                          <Input 
                            type="number" 
                            min="0"
                            value={newMissionTime.hours} 
                            onChange={(e) => setNewMissionTime({...newMissionTime, hours: parseInt(e.target.value) || 0})} 
                            className="bg-secondary/50 border-white/5 focus:ring-primary h-12 rounded-xl" 
                            placeholder="Hrs"
                          />
                          <Input 
                            type="number" 
                            min="0"
                            max="59"
                            value={newMissionTime.minutes} 
                            onChange={(e) => setNewMissionTime({...newMissionTime, minutes: parseInt(e.target.value) || 0})} 
                            className="bg-secondary/50 border-white/5 focus:ring-primary h-12 rounded-xl" 
                            placeholder="Min"
                          />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label className="text-[9px] font-black uppercase tracking-[0.2em] ml-1 opacity-60">Recompensa (₵)</Label>
                        <Input type="number" value={newMission.reward} onChange={(e) => setNewMission({...newMission, reward: parseInt(e.target.value) || 0})} className="bg-secondary/50 border-white/5 focus:ring-primary h-12 rounded-xl" />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-[9px] font-black uppercase tracking-[0.2em] ml-1 opacity-60">Diretrizes e Objetivos</Label>
                      <Textarea value={newMission.description} onChange={(e) => setNewMission({...newMission, description: e.target.value})} className="bg-secondary/50 border-white/5 focus:ring-primary min-h-[120px] rounded-xl" placeholder="Descreva os requisitos técnicos da missão..." />
                    </div>
                  </div>
                  <DialogFooter><Button variant="ghost" onClick={() => setIsMissionOpen(false)} className="rounded-xl">Cancelar</Button><Button onClick={handleCreateMission} className="bg-primary text-primary-foreground font-bold h-12 px-8 rounded-xl shadow-xl shadow-primary/20">LANÇAR MISSÃO</Button></DialogFooter>
                </DialogContent>
              </Dialog>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {missionsLoading ? (
              <div className="col-span-full p-12 flex justify-center"><Loader2 className="w-8 h-8 animate-spin text-accent" /></div>
            ) : filteredMissionsTable?.map((m) => {
              const totalMins = parseInt(m.urgency) || 0;
              const h_display = Math.floor(totalMins / 60);
              const m_display = totalMins % 60;
              
              const urgencyColorClass = totalMins <= 60 ? "bg-red-500/10 text-red-500 border-red-500/20" : totalMins <= 180 ? "bg-accent/10 text-accent border-accent/20" : "bg-green-500/10 text-green-500 border-green-500/20";
              
              return (
                <Card key={m.id} className="bg-card border border-white/5 hover:border-primary/30 transition-all group relative overflow-hidden shadow-lg rounded-2xl flex flex-col">
                  <div className="absolute top-0 right-0 w-24 h-24 bg-primary/5 rounded-full blur-3xl -mr-12 -mt-12" />
                  <CardHeader className="pb-3 relative z-10">
                    <div className="flex justify-between items-start mb-2">
                      <Badge className={urgencyColorClass}>
                        {h_display.toString().padStart(2, '0')}:{m_display.toString().padStart(2, '0')}h
                      </Badge>
                      <div className="flex items-center gap-1 text-primary font-black text-sm">
                        <Zap className="w-3.5 h-3.5 fill-primary" /> ₵ {m.reward || 0}
                      </div>
                    </div>
                    <CardTitle className="text-lg font-bold text-white tracking-tight leading-tight line-clamp-2 min-h-[3rem]">{m.title}</CardTitle>
                    <div className="flex flex-col gap-1 mt-2">
                      <CardDescription className="text-[9px] font-black uppercase text-muted-foreground tracking-widest flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-blue-400" /> {format(new Date(m.createdAt), "dd/MM HH:mm", { locale: ptBR })}
                      </CardDescription>
                      <MissionTimer createdAt={m.createdAt} urgency={m.urgency} status={m.status} />
                    </div>
                  </CardHeader>
                  <CardContent className="pb-4 relative z-10 flex-1">
                    <p className="text-xs text-muted-foreground line-clamp-3 leading-relaxed opacity-80 mb-4">{m.description}</p>
                    <div className="flex flex-wrap gap-2 mt-auto">
                      <Badge variant="outline" className="border-primary/20 text-primary text-[10px] uppercase font-black px-2 h-6">{m.status}</Badge>
                      <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-muted-foreground bg-white/5 px-2 rounded-lg h-6">
                        {m.deliveredAt ? (
                          <span className="text-accent flex items-center gap-1">
                            <Timer className="w-3 h-3" /> {calculateExecutionTime(m.createdAt, m.deliveredAt)}
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 opacity-40">
                            <Clock className="w-3 h-3" /> ---
                          </span>
                        )}
                      </div>
                    </div>
                  </CardContent>
                  <CardFooter className="pt-0 pb-4 px-6 flex gap-2 relative z-10">
                    <Button variant="ghost" size="sm" onClick={() => openEditMissionDialog(m)} className="flex-1 h-9 text-[9px] font-black uppercase tracking-widest text-accent hover:bg-accent/10 gap-2 border border-accent/10 rounded-xl">
                      <Edit3 className="w-3.5 h-3.5" /> Editar
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => { setSelectedMissionId(m.id); setIsMissionDeleteConfirmOpen(true); }} className="h-9 w-9 text-destructive hover:bg-destructive/10 border border-destructive/10 rounded-xl flex-shrink-0">
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </CardFooter>
                </Card>
              );
            })}
          </div>
        </TabsContent>

        <TabsContent value="broadcast" className="space-y-8 m-0 outline-none pb-20">
          <div className="max-w-3xl mx-auto md:mx-0 space-y-8">
            <div>
              <h2 className="text-xl font-headline text-white mb-6 flex items-center gap-3 uppercase tracking-tight"><Send className="w-6 h-6 text-primary" /> Comunicação Global</h2>
              <Card className="bg-card border-none shadow-2xl p-6 md:p-10 space-y-6 border-l-4 border-accent rounded-3xl relative overflow-hidden">
                <div className="absolute top-0 right-0 w-40 h-40 bg-accent/5 rounded-full blur-3xl -mr-20 -mt-20" />
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 relative z-10">
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground opacity-60">Canal de Transmissão</Label>
                      <Select value={msgTarget} onValueChange={setMsgTarget}>
                        <SelectTrigger className="bg-secondary/50 border-white/5 h-14 rounded-2xl"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Todos">TODOS OS MEMBROS</SelectItem>
                          <SelectItem value="Líder">TODOS OS LÍDERES</SelectItem>
                          <SelectItem value="Coordenador">TODOS OS COORDENADORES</SelectItem>
                          <SelectItem value="LeaderSpecific">LÍDER ESPECÍFICO</SelectItem>
                          <SelectItem value="TeamSpecific">SELECIONAR EQUIPE</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {msgTarget === "LeaderSpecific" && (
                      <div className="space-y-2 animate-in fade-in slide-in-from-top-2">
                        <Label className="text-[10px] font-black uppercase tracking-widest text-accent opacity-80 flex items-center gap-2">
                          <UserCheck className="w-3 h-3" /> Selecionar Líder
                        </Label>
                        <Select value={selectedBroadcastLeader} onValueChange={setSelectedBroadcastLeader}>
                          <SelectTrigger className="bg-secondary/50 border-white/5 h-14 rounded-2xl"><SelectValue placeholder="Escolha o Líder" /></SelectTrigger>
                          <SelectContent>
                            {leadersOnly.map(leader => (
                              <SelectItem key={leader.id} value={leader.id}>{leader.fullName}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    )}

                    {msgTarget === "TeamSpecific" && (
                      <div className="space-y-2 animate-in fade-in slide-in-from-top-2">
                        <Label className="text-[10px] font-black uppercase tracking-widest text-accent opacity-80 flex items-center gap-2">
                          <Briefcase className="w-3 h-3" /> Selecionar Equipe
                        </Label>
                        <Select value={selectedBroadcastTeam} onValueChange={setSelectedBroadcastTeam}>
                          <SelectTrigger className="bg-secondary/50 border-white/5 h-14 rounded-2xl"><SelectValue placeholder="Escolha a Equipe" /></SelectTrigger>
                          <SelectContent>
                            {teams.map(t => (
                              <SelectItem key={t} value={t}>{t}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground opacity-60">Assunto / Tópico</Label>
                    <Input value={msgTitle} onChange={(e) => setMsgTitle(e.target.value)} className="bg-secondary/50 border-white/5 h-14 focus:ring-accent rounded-2xl" placeholder="EX: ALERTA DE MANUTENÇÃO" />
                  </div>
                </div>
                
                <div className="space-y-4 relative z-10">
                  <div className="flex justify-between items-center">
                    <Label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground opacity-60">Conteúdo do Comunicado</Label>
                    <Button 
                      onClick={() => setMsgContent("Você está recebendo advertência")}
                      variant="secondary"
                      size="sm"
                      className="bg-yellow-500 hover:bg-yellow-600 text-black font-black text-[9px] uppercase tracking-widest px-4 h-8 rounded-xl shadow-lg shadow-yellow-500/20 flex gap-2"
                    >
                      <AlertTriangle className="w-3 h-3" /> Advertência
                    </Button>
                  </div>
                  <Textarea value={msgContent} onChange={(e) => setMsgContent(e.target.value)} className="bg-secondary/50 border-white/5 min-h-[180px] focus:ring-accent rounded-2xl p-6" placeholder="Digite as diretrizes para transmissão..." />
                </div>
                
                <div className="flex justify-end pt-4 relative z-10">
                  <Button 
                    onClick={handleSendBroadcast} 
                    disabled={isSendingBroadcast}
                    className="w-full md:w-auto bg-primary hover:bg-primary/90 text-primary-foreground font-black h-16 px-12 rounded-2xl gap-3 shadow-2xl shadow-primary/30 border-b-4 border-accent uppercase tracking-widest transition-transform active:scale-95"
                  >
                    {isSendingBroadcast ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
                    {isSendingBroadcast ? "TRANSMITINDO..." : "TRANSMITIR AGORA"}
                  </Button>
                </div>
              </Card>
            </div>

            <div className="space-y-6">
              <h2 className="text-xl font-headline text-white flex items-center gap-3 uppercase tracking-tight"><History className="w-6 h-6 text-muted-foreground" /> Mensagens Enviadas</h2>
              <Card className="bg-card border-none shadow-2xl rounded-3xl overflow-hidden border-t-2 border-white/5">
                {broadcastLoading ? (
                  <div className="p-12 flex justify-center"><Loader2 className="w-8 h-8 animate-spin text-accent" /></div>
                ) : sentMessages && sentMessages.length > 0 ? (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader className="bg-white/5">
                        <TableRow className="border-white/5">
                          <TableHead className="text-[10px] font-black uppercase tracking-widest px-6 py-4">Data/Hora</TableHead>
                          <TableHead className="text-[10px] font-black uppercase tracking-widest px-6">Assunto</TableHead>
                          <TableHead className="text-[10px] font-black uppercase tracking-widest px-6">Destinatário</TableHead>
                          <TableHead className="text-[10px] font-black uppercase tracking-widest px-6">Conteúdo</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {sentMessages.map((msg) => (
                          <TableRow key={msg.id} className="border-white/5 hover:bg-white/5 transition-colors">
                            <TableCellUI className="px-6 py-4">
                              <span className="text-[10px] font-bold text-white whitespace-nowrap">
                                {format(new Date(msg.createdAt), "dd/MM HH:mm", { locale: ptBR })}
                              </span>
                            </TableCellUI>
                            <TableCellUI className="px-6">
                              <span className="text-[11px] font-black text-white uppercase tracking-tight truncate max-w-[150px] block">{msg.title}</span>
                            </TableCellUI>
                            <TableCellUI className="px-6">
                              <Badge variant="outline" className="bg-white/5 border-white/10 text-[9px] uppercase font-black px-2 py-0.5">
                                {msg.targetType === 'all' ? 'TODOS' : 
                                 msg.targetType === 'role' ? roleLabels[msg.targetValue] || msg.targetValue :
                                 msg.targetType === 'team' ? msg.targetValue :
                                 'USUÁRIO ESPECÍFICO'}
                              </Badge>
                            </TableCellUI>
                            <TableCellUI className="px-6">
                              <p className="text-[10px] text-muted-foreground line-clamp-1 italic max-w-[250px]">"{msg.content}"</p>
                            </TableCellUI>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                ) : (
                  <div className="p-12 text-center">
                    <p className="text-xs text-muted-foreground uppercase tracking-widest font-black opacity-40 italic">Nenhum comunicado transmitido até o momento.</p>
                  </div>
                )}
              </Card>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="ranking" className="space-y-6 m-0 outline-none">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-2">
            <h2 className="text-xl font-headline text-white flex items-center gap-3 uppercase tracking-tight">
              <Trophy className="w-7 h-7 text-accent" /> Classificação
            </h2>
            <div className="flex flex-col gap-4 w-full md:w-auto">
              <div className="flex flex-wrap gap-2">
                {["Todos", "Equipe", "Coordenador", "Líder"].map((f) => (
                  <Button key={f} variant={rankingFilter === f ? "default" : "secondary"} onClick={() => { setRankingFilter(f); setRankingTeam("Todos"); }} size="sm" className={`flex-1 md:flex-none h-8 text-[10px] font-black uppercase tracking-widest ${rankingFilter === f ? 'bg-accent text-accent-foreground shadow-lg shadow-accent/20' : 'bg-white/5 text-muted-foreground'}`}>
                    {f}
                  </Button>
                ))}
              </div>
              {rankingFilter === "Equipe" && (
                <div className="flex flex-wrap gap-2 p-2 bg-white/5 rounded-xl border border-white/5 animate-in slide-in-from-top-2 duration-300">
                  {["Todos", ...teams].map(t => (
                    <Button 
                      key={t} 
                      variant={rankingTeam === t ? "outline" : "ghost"} 
                      onClick={() => setRankingTeam(t)}
                      size="sm"
                      className={`flex-1 md:flex-none h-8 text-[9px] font-black uppercase tracking-widest ${rankingTeam === t ? 'border-accent text-accent bg-accent/5' : 'text-muted-foreground'}`}
                    >
                      {t}
                    </Button>
                  ))}
                </div>
              )}
            </div>
          </div>
          
          <Card className="bg-card border-none overflow-hidden shadow-2xl rounded-2xl">
             {usersLoading ? (
               <div className="p-12 flex justify-center"><Loader2 className="w-8 h-8 animate-spin text-accent" /></div>
             ) : (
               <div className="overflow-x-auto">
                 <Table>
                   <TableHeader className="bg-white/5">
                     <TableRow className="border-white/5">
                       <TableHead className="w-20 text-[10px] font-black uppercase tracking-widest">Rank</TableHead>
                       <TableHead className="text-[10px] font-black uppercase tracking-widest">Operador</TableHead>
                       <TableHead className="text-[10px] font-black uppercase tracking-widest">Equipe</TableHead>
                       <TableHead className="text-[10px] font-black uppercase tracking-widest">Nível</TableHead>
                       <TableHead className="text-right px-6 text-[10px] font-black uppercase tracking-widest">Performance</TableHead>
                     </TableRow>
                   </TableHeader>
                   <TableBody>
                     {filteredRanking.map((u, idx) => {
                       const rankStyles = idx === 0 
                         ? { icon: "text-yellow-500", bg: "bg-yellow-500/10", border: "border-yellow-500/20" } 
                         : idx === 1 
                         ? { icon: "text-slate-300", bg: "bg-slate-300/10", border: "border-slate-300/20" }
                         : idx === 2 
                         ? { icon: "text-amber-600", bg: "bg-amber-600/10", border: "border-amber-600/20" }
                         : { icon: "text-accent", bg: "bg-accent/10", border: "border-accent/20" };

                       return (
                         <TableRow key={u.id} className="border-white/5 hover:bg-white/5 transition-colors">
                           <TableCellUI className="font-black text-white text-lg">#{idx + 1}</TableCellUI>
                           <TableCellUI>
                             <div className="flex items-center gap-3">
                               <div className={`w-10 h-10 rounded-2xl ${rankStyles.bg} ${rankStyles.border} flex items-center justify-center border shadow-inner`}>
                                 {idx === 0 ? <Trophy className={`w-5 h-5 ${rankStyles.icon}`} /> : <Medal className={`w-5 h-5 ${rankStyles.icon}`} />}
                               </div>
                               <div className="flex flex-col">
                                 <span className="text-white font-bold">{u.fullName}</span>
                                 <span className="text-[9px] text-muted-foreground font-black uppercase tracking-tighter">{roleLabels[u.profileType]}</span>
                               </div>
                             </div>
                           </TableCellUI>
                           <TableCellUI>
                             <Badge variant="secondary" className={`${u.team === 'Equipe da Comunicação' ? 'bg-primary/10 text-primary border-primary/20' : 'bg-accent/10 text-accent border-accent/20'} border uppercase text-[9px] font-black tracking-widest`}>
                               {u.team || "---"}
                             </Badge>
                           </TableCellUI>
                           <TableCellUI>
                             <span className="text-xs font-black text-white bg-white/5 px-3 py-1 rounded-full border border-white/5">LVL {u.level}</span>
                           </TableCellUI>
                           <TableCellUI className="text-right px-6 text-accent font-black">
                             <div className="flex items-center justify-end gap-2 text-sm">
                               <CheckCircle className="w-4 h-4" /> {u.missionsDone} <span className="text-[9px] text-muted-foreground font-black opacity-50">MISSÕES</span>
                             </div>
                           </TableCellUI>
                         </TableRow>
                       );
                     })}
                   </TableBody>
                 </Table>
               </div>
             )}
          </Card>
        </TabsContent>

        <TabsContent value="rewards" className="space-y-6 m-0 outline-none">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-2">
            <h2 className="text-xl font-headline text-white flex items-center gap-3 uppercase tracking-tight">
              <ShoppingBag className="w-7 h-7 text-primary" /> Gestão de Recompensas
            </h2>
            <Dialog open={isRewardOpen} onOpenChange={setIsRewardOpen}>
              <DialogTrigger asChild>
                <Button className="w-full md:w-auto bg-accent text-accent-foreground gap-2 h-10 text-[10px] font-black uppercase tracking-widest px-6 shadow-lg shadow-accent/20 border-b-2 border-primary">
                  <Plus className="w-4 h-4" /> Adicionar Recompensa
                </Button>
              </DialogTrigger>
              <DialogContent className="bg-card border-white/10 text-white rounded-3xl">
                <DialogHeader><DialogTitle className="text-xl font-headline uppercase tracking-tighter">Cadastrar Ativo</DialogTitle></DialogHeader>
                <div className="space-y-4 py-4">
                  <div className="space-y-2"><Label className="text-[9px] font-black uppercase tracking-[0.2em] ml-1 opacity-60">Título da Recompensa</Label><Input value={newReward.title} onChange={(e) => setNewReward({...newReward, title: e.target.value})} className="bg-secondary/50 border-white/5 focus:ring-accent h-12 rounded-xl" /></div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2"><Label className="text-[9px] font-black uppercase tracking-[0.2em] ml-1 opacity-60">Custo (₵)</Label><Input type="number" value={newReward.cost} onChange={(e) => setNewReward({...newReward, cost: parseInt(e.target.value) || 0})} className="bg-secondary/50 border-white/5 focus:ring-accent h-12 rounded-xl" /></div>
                    <div className="space-y-2">
                      <Label className="text-[9px] font-black uppercase tracking-[0.2em] ml-1 opacity-60">Alvo</Label>
                      <Select value={newReward.target} onValueChange={(v) => setNewReward({...newReward, target: v})}>
                        <SelectTrigger className="bg-secondary/50 border-white/5 h-12 rounded-xl"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Todos">TODOS</SelectItem>
                          <SelectItem value="Equipe">EQUIPE</SelectItem>
                          <SelectItem value="Coordenador">COORDENADOR</SelectItem>
                          <SelectItem value="Líder">LÍDER</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="space-y-2"><Label className="text-[9px] font-black uppercase tracking-[0.2em] ml-1 opacity-60">Descrição Detalhada</Label><Textarea value={newReward.description} onChange={(e) => setNewReward({...newReward, description: e.target.value})} className="bg-secondary/50 border-white/5 focus:ring-accent min-h-[100px] rounded-xl" /></div>
                </div>
                <DialogFooter><Button variant="ghost" onClick={() => setIsRewardOpen(false)} className="rounded-xl">Cancelar</Button><Button onClick={handleCreateReward} className="bg-primary text-primary-foreground font-bold h-12 px-8 rounded-xl shadow-xl shadow-primary/20">ADICIONAR À LOJA</Button></DialogFooter>
              </DialogContent>
            </Dialog>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {rewardsList.map((reward) => (
              <Card key={reward.id} className="bg-card border-none shadow-xl hover:translate-y-[-4px] transition-all group overflow-hidden border-b-4 border-accent flex flex-col h-full rounded-2xl relative">
                <div className="absolute top-0 right-0 w-20 h-20 bg-accent/5 rounded-full blur-2xl -mr-10 -mt-10" />
                <CardHeader className="pb-2 relative z-10">
                  <div className="flex justify-between items-start mb-3">
                    <Badge variant="secondary" className="bg-primary/10 text-primary uppercase text-[8px] font-black tracking-[0.2em] border border-primary/10">{reward.target}</Badge>
                    <div className="text-accent font-black flex items-center gap-1 text-sm tracking-tighter">
                      {reward.title.includes("Viagem") ? <Plane className="w-3.5 h-3.5 text-accent" /> : <Zap className="w-3.5 h-3.5 fill-accent" />} 
                      ₵ {reward.cost || 0}
                    </div>
                  </div>
                  <CardTitle className="text-lg font-headline text-white tracking-tight leading-tight">{reward.title}</CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col flex-1 pb-4 relative z-10">
                  <p className="text-xs text-muted-foreground line-clamp-3 min-h-[48px] mb-6 italic opacity-70">"{reward.description}"</p>
                  <div className="mt-auto flex gap-2">
                    <Button variant="ghost" size="icon" onClick={() => openEditRewardDialog(reward)} className="h-10 w-10 text-accent hover:bg-accent/10 rounded-xl transition-colors border border-accent/10">
                      <Edit3 className="w-4 h-4" />
                    </Button>
                    <Button variant="ghost" onClick={() => handleRemoveReward(reward.id)} className="flex-1 text-destructive hover:bg-destructive/10 h-10 text-[9px] font-black uppercase tracking-widest gap-2 rounded-xl border border-destructive/10 group-hover:border-destructive/30 transition-all">
                      <Trash2 className="w-3.5 h-3.5" /> Remover
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>

      <Dialog open={isEditUserOpen} onOpenChange={(open) => { setIsEditUserOpen(open); if(!open) setSelectedUser(null); }}>
        <DialogContent className="bg-card border-white/10 text-white rounded-3xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-headline uppercase tracking-tighter">Editar Perfil</DialogTitle>
            <DialogDescription className="text-[10px] font-black uppercase tracking-widest opacity-50">Atualize as informações cadastrais e de unidade.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label className="text-[9px] font-black uppercase tracking-[0.2em] ml-1 opacity-60">Nome Completo</Label>
              <Input value={editUserData.fullName} onChange={(e) => setEditUserData({...editUserData, fullName: e.target.value})} className="bg-secondary/50 border-white/5 focus:ring-accent h-12 rounded-xl" />
            </div>
            <div className="space-y-2">
              <Label className="text-[9px] font-black uppercase tracking-[0.2em] ml-1 opacity-60">E-mail Corporativo</Label>
              <Input value={editUserData.email} onChange={(e) => setEditUserData({...editUserData, email: e.target.value})} className="bg-secondary/50 border-white/5 focus:ring-accent h-12 rounded-xl" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-[9px] font-black uppercase tracking-[0.2em] ml-1 opacity-60">Cargo</Label>
                <Select value={editUserData.profileType} onValueChange={(v) => setEditUserData({...editUserData, profileType: v})}>
                  <SelectTrigger className="bg-secondary/50 border-white/5 h-12 rounded-xl"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Admin">Administrador</SelectItem>
                    <SelectItem value="Coordinator">Coordenador</SelectItem>
                    <SelectItem value="Leader">Líder</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="text-[9px] font-black uppercase tracking-[0.2em] ml-1 opacity-60">Unidade Vinculada</Label>
                <Select value={editUserData.team} onValueChange={(v) => setEditUserData({...editUserData, team: v})}>
                  <SelectTrigger className="bg-secondary/50 border-white/5 h-12 rounded-xl"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {teams.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="ghost" onClick={() => setIsEditUserOpen(false)} className="rounded-xl">Cancelar</Button>
            <Button onClick={handleUpdateUser} className="bg-accent text-accent-foreground px-8 font-bold h-12 rounded-xl shadow-xl shadow-accent/20 uppercase tracking-widest">SALVAR ALTERAÇÕES</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isEditRewardOpen} onOpenChange={(open) => { setIsEditRewardOpen(open); if(!open) setSelectedReward(null); }}>
        <DialogContent className="bg-card border-white/10 text-white rounded-3xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-headline uppercase tracking-tighter">Editar Recompensa</DialogTitle>
            <DialogDescription className="text-[10px] font-black uppercase tracking-widest opacity-50">Modifique os detalhes deste item da vitrine.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2"><Label className="text-[9px] font-black uppercase tracking-[0.2em] ml-1 opacity-60">Título</Label><Input value={editRewardData.title} onChange={(e) => setEditRewardData({...editRewardData, title: e.target.value})} className="bg-secondary/50 border-white/5 focus:ring-accent h-12 rounded-xl" /></div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2"><Label className="text-[9px] font-black uppercase tracking-[0.2em] ml-1 opacity-60">Custo (₵)</Label><Input type="number" value={editRewardData.cost} onChange={(e) => setEditRewardData({...editRewardData, cost: parseInt(e.target.value) || 0})} className="bg-secondary/50 border-white/5 focus:ring-accent h-12 rounded-xl" /></div>
              <div className="space-y-2">
                <Label className="text-[9px] font-black uppercase tracking-[0.2em] ml-1 opacity-60">Alvo</Label>
                <Select value={editRewardData.target} onValueChange={(v) => setEditRewardData({...editRewardData, target: v})}>
                  <SelectTrigger className="bg-secondary/50 border-white/5 h-12 rounded-xl"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Todos">TODOS</SelectItem>
                    <SelectItem value="Equipe">EQUIPE</SelectItem>
                    <SelectItem value="Coordenador">COORDENADOR</SelectItem>
                    <SelectItem value="Líder">LÍDER</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2"><Label className="text-[9px] font-black uppercase tracking-[0.2em] ml-1 opacity-60">Descrição</Label><Textarea value={editRewardData.description} onChange={(e) => setEditRewardData({...editRewardData, description: e.target.value})} className="bg-secondary/50 border-white/5 focus:ring-accent min-h-[100px] rounded-xl" /></div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="ghost" onClick={() => setIsEditRewardOpen(false)} className="rounded-xl">Cancelar</Button>
            <Button onClick={handleUpdateReward} className="bg-accent text-accent-foreground px-8 font-bold h-12 rounded-xl shadow-xl shadow-accent/20">SALVAR ALTERAÇÕES</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isEditMissionOpen} onOpenChange={(open) => { setIsEditMissionOpen(open); if(!open) setSelectedMission(null); }}>
        <DialogContent className="bg-card border-white/10 text-white rounded-3xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-headline uppercase tracking-tighter">Editar Missão</DialogTitle>
            <DialogDescription className="text-[10px] font-black uppercase tracking-widest opacity-50">Ajuste os parâmetros estratégicos da operação.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label className="text-[9px] font-black uppercase tracking-[0.2em] ml-1 opacity-60">Título da Operação</Label>
              <Input value={editMissionData.title} onChange={(e) => setEditMissionData({...editMissionData, title: e.target.value})} className="bg-secondary/50 border-white/5 focus:ring-primary h-12 rounded-xl" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-[9px] font-black uppercase tracking-[0.2em] ml-1 opacity-60">Tempo (Horas / Minutos)</Label>
                <div className="flex gap-2">
                  <Input 
                    type="number" 
                    min="0"
                    value={editMissionTime.hours} 
                    onChange={(e) => setEditMissionTime({...editMissionTime, hours: parseInt(e.target.value) || 0})} 
                    className="bg-secondary/50 border-white/5 focus:ring-primary h-12 rounded-xl" 
                    placeholder="Hrs"
                  />
                  <Input 
                    type="number" 
                    min="0" 
                    max="59"
                    value={editMissionTime.minutes} 
                    onChange={(e) => setEditMissionTime({...editMissionTime, minutes: parseInt(e.target.value) || 0})} 
                    className="bg-secondary/50 border-white/5 focus:ring-primary h-12 rounded-xl" 
                    placeholder="Min"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-[9px] font-black uppercase tracking-[0.2em] ml-1 opacity-60">Recompensa (₵)</Label>
                <Input type="number" value={editMissionData.reward} onChange={(e) => setEditMissionData({...editMissionData, reward: parseInt(e.target.value) || 0})} className="bg-secondary/50 border-white/5 focus:ring-primary h-12 rounded-xl" />
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-[9px] font-black uppercase tracking-[0.2em] ml-1 opacity-60">Diretrizes</Label>
              <Textarea value={editMissionData.description} onChange={(e) => setEditMissionData({...editMissionData, description: e.target.value})} className="bg-secondary/50 border-white/5 focus:ring-primary min-h-[120px] rounded-xl" />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="ghost" onClick={() => setIsEditMissionOpen(false)} className="rounded-xl">Cancelar</Button>
            <Button onClick={handleUpdateMission} className="bg-primary text-primary-foreground px-8 font-bold h-12 rounded-xl shadow-xl shadow-primary/20 uppercase tracking-widest">SALVAR ALTERAÇÕES</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={isDeleteConfirmOpen} onOpenChange={setIsDeleteConfirmOpen}>
        <AlertDialogContent className="bg-card border-white/10 text-white rounded-3xl">
          <AlertDialogHeader><AlertDialogTitle className="flex items-center gap-3 text-destructive font-headline uppercase tracking-tighter"><AlertTriangle className="w-6 h-6" /> Confirmar Exclusão</AlertDialogTitle><AlertDialogDescription className="text-xs font-medium text-muted-foreground">Deseja excluir permanentemente o operador <span className="text-white font-bold">{selectedUser?.fullName}</span>? Esta ação não pode ser desfeita.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter className="gap-2"><AlertDialogCancel className="bg-transparent border-white/10 text-white rounded-xl">CANCELAR</AlertDialogCancel><AlertDialogAction onClick={confirmDeleteUser} className="bg-destructive hover:bg-destructive/90 text-white font-black rounded-xl px-8 uppercase tracking-widest text-[10px]">EXCLUIR AGORA</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={isMissionDeleteConfirmOpen} onOpenChange={setIsMissionDeleteConfirmOpen}>
        <AlertDialogContent className="bg-card border-white/10 text-white rounded-3xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-3 text-destructive font-headline uppercase tracking-tighter"><AlertTriangle className="w-6 h-6" /> Confirmar Exclusão</AlertDialogTitle>
            <AlertDialogDescription className="text-xs font-medium text-muted-foreground uppercase tracking-widest">Deseja remover esta missão permanentemente do ecossistema cloud?</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel className="bg-transparent border-white/10 text-white rounded-xl">CANCELAR</AlertDialogCancel><AlertDialogAction onClick={confirmDeleteMission} className="bg-destructive hover:bg-destructive/90 text-white font-black rounded-xl px-8 uppercase tracking-widest text-[10px]">REMOVER OPERAÇÃO</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export default function AdminDashboard() {
  return (
    <Suspense fallback={<div className="p-4 md:p-6 text-white animate-pulse">Sincronizando Ativos Estratégicos...</div>}>
      <AdminDashboardContent />
    </Suspense>
  );
}
