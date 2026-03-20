"use client";

import { useState, Suspense, useMemo, useEffect, useRef } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
  CardFooter,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableHeader,
  TableRow,
  TableHead,
  TableCell as TableCellUI,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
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
  Edit3,
  AlertTriangle,
  Send,
  Trophy,
  Zap,
  Check,
  ShieldCheck,
  Mail,
  Briefcase,
  ShoppingBag,
  MessageSquare,
  Crown,
  ExternalLink,
  RefreshCw,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
} from "recharts";
import { toast } from "@/hooks/use-toast";
import {
  useFirestore,
  useCollection,
  useMemoFirebase,
  useUser,
  setDocumentNonBlocking,
  deleteDocumentNonBlocking,
  updateDocumentNonBlocking,
} from "@/firebase";
import { collection, query, orderBy, doc, addDoc } from "firebase/firestore";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { analyticsService, AnalyticsStats } from "@/services/analyticsService";
import {
  diagnosisService,
  OperationalDiagnosis,
} from "@/services/diagnosisService";
import { chatService, Message } from "@/services/chatService";
import { missionsService } from "@/services/missions.service";

const roleLabels: Record<string, string> = {
  Admin: "Administrador",
  Coordinator: "Coordenador",
  Leader: "Líder",
};

const roleBadgeStyles: Record<string, string> = {
  Admin: "text-primary border-primary/30 bg-primary/5",
  Coordinator: "text-accent border-accent/30 bg-accent/5",
  Leader: "text-emerald-400 border-emerald-500/30 bg-emerald-500/5",
};

const teams = ["Equipe da Comunicação", "Equipe do Externo"];

function MetricCard({
  title,
  value,
  change,
  color,
  icon: Icon,
  description,
}: any) {
  return (
    <Card className="bg-card border-none shadow-xl border-b-4 border-primary/20 overflow-hidden group w-full flex-1">
      <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
        <CardTitle className="text-[10px] font-black text-muted-foreground uppercase tracking-[0.2em]">
          {title}
        </CardTitle>
        <div
          className={`p-2.5 rounded-xl bg-white/5 ${color} group-hover:scale-110 transition-all shadow-lg`}
        >
          <Icon className="h-4 w-4" />
        </div>
      </CardHeader>

      <CardContent>
        <div className="text-3xl font-headline text-white tracking-tighter italic">
          {value}
        </div>
        <div className="flex items-center gap-2 mt-1">
          <span
            className={`text-[10px] font-bold ${
              String(change).startsWith("+") ? "text-green-400" : "text-red-400"
            }`}
          >
            {change}
          </span>
          <span className="text-[9px] text-muted-foreground uppercase font-black tracking-widest opacity-60">
            {description}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

function AdminDashboardContent() {
  const [mounted, setMounted] = useState(false);
  const db = useFirestore();
  const { user, isUserLoading } = useUser();
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const currentTab = searchParams.get("tab") || "bi";
  const userFilter = searchParams.get("filter") || "Todos";

  const [stats, setStats] = useState<AnalyticsStats | null>(null);
  const [systemDiagnosis, setSystemDiagnosis] =
    useState<OperationalDiagnosis | null>(null);
  const [isMigrating, setIsMigrating] = useState(false);

  useEffect(() => {
    setMounted(true);
    if (db) {
      analyticsService.getMissionStats(db).then((res) => {
        setStats(res);
        setSystemDiagnosis(diagnosisService.getDiagnosis(res));
      });
    }
  }, [db]);

  const usersQuery = useMemoFirebase(() => {
    if (!db || !user) return null;
    return query(collection(db, "userProfiles"), orderBy("fullName", "asc"));
  }, [db, user]);

  const missionsQuery = useMemoFirebase(() => {
    if (!db || !user) return null;
    return query(collection(db, "missions"), orderBy("createdAt", "desc"));
  }, [db, user]);

  const assignmentsQuery = useMemoFirebase(() => {
    if (!db || !user) return null;
    return query(
      collection(db, "missionAssignments"),
      orderBy("createdAt", "desc")
    );
  }, [db, user]);

  const rewardsQuery = useMemoFirebase(() => {
    if (!db || !user) return null;
    return query(collection(db, "rewards"), orderBy("cost", "asc"));
  }, [db, user]);

  const broadcastQuery = useMemoFirebase(() => {
    if (!db || !user) return null;
    return query(collection(db, "globalMessages"), orderBy("createdAt", "desc"));
  }, [db, user]);

  const { data: users, isLoading: usersLoading } = useCollection(usersQuery);
  const { data: missions, isLoading: missionsLoading } =
    useCollection(missionsQuery);
  const { data: allAssignments, isLoading: assignmentsLoading } =
    useCollection(assignmentsQuery);
  const { data: allRewards, isLoading: rewardsLoading } =
    useCollection(rewardsQuery);
  const { data: sentMessages, isLoading: broadcastLoading } =
    useCollection(broadcastQuery);

  const [isMissionOpen, setIsMissionOpen] = useState(false);
  const [isUserOpen, setIsUserOpen] = useState(false);
  const [isEditUserOpen, setIsEditUserOpen] = useState(false);
  const [isRewardOpen, setIsRewardOpen] = useState(false);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<any>(null);

  const [newMission, setNewMission] = useState({
    title: "",
    reward: 100,
    description: "",
  });
  const [missionTargetType, setMissionTargetType] = useState<string>("all");
  const [selectedMissionTargetValue, setSelectedMissionTargetValue] =
    useState<string>("");
  const [newMissionTime, setNewMissionTime] = useState({
    hours: 3,
    minutes: 0,
  });

  const [newUser, setNewUser] = useState({
    fullName: "",
    email: "",
    profileType: "Leader",
    team: "Equipe da Comunicação",
  });
  const [editUserData, setEditUserData] = useState({
    fullName: "",
    email: "",
    profileType: "Leader",
    team: "",
  });
  const [newReward, setNewReward] = useState({
    title: "",
    cost: 500,
    target: "Todos",
    description: "",
  });

  const [msgTitle, setMsgTitle] = useState("");
  const [msgContent, setMsgContent] = useState("");
  const [msgTarget, setMsgTarget] = useState("Todos");
  const [selectedBroadcastLeader, setSelectedBroadcastLeader] = useState("");
  const [selectedBroadcastTeam, setSelectedBroadcastTeam] = useState("");
  const [isSendingBroadcast, setIsSendingBroadcast] = useState(false);

  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [chatMsg, setChatMsg] = useState("");
  const [selectedChatUser, setSelectedChatUser] = useState<any>(null);
  const [isSendingChat, setIsSendingChat] = useState(false);

  const scrollAreaRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    if (scrollAreaRef.current) {
      const area = scrollAreaRef.current;
      area.scrollTop = area.scrollHeight;
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => scrollToBottom(), 100);
    return () => clearTimeout(timer);
  }, [messages, activeChatId]);

  const leadersOnly = useMemo(() => {
    return users?.filter((u) => u.profileType === "Leader") || [];
  }, [users]);

  const chatUsers = useMemo(() => {
    return users?.filter((u) => user && u.id !== user.uid) || [];
  }, [users, user]);

  const filteredUsersTable = useMemo(() => {
    if (!users) return [];
    if (userFilter === "Todos") return users;
    const roleKey =
      userFilter === "Administradores"
        ? "Admin"
        : userFilter === "Coordenadores"
        ? "Coordinator"
        : "Leader";
    return users.filter((u) => u.profileType === roleKey);
  }, [users, userFilter]);

  const receivedAssignments = useMemo(() => {
    if (!allAssignments) return [];
    return allAssignments.filter((a) =>
      ["concluída", "avaliada", "revisão admin", "submitted"].includes(
        String(a.status || "").toLowerCase()
      )
    );
  }, [allAssignments]);

  const rankingList = useMemo(() => {
    if (!users) return [];
    return [...users].sort((a, b) => (b.coins || 0) - (a.coins || 0));
  }, [users]);

  useEffect(() => {
    if (db && activeChatId) {
      return chatService.listenToMessages(db, activeChatId, setMessages);
    }
  }, [db, activeChatId]);

  const handleOpenChat = async (targetUser: any) => {
    if (!db || !user) return;
    setSelectedChatUser(targetUser);
    const chatId = await chatService.getOrCreateChat(db, user.uid, targetUser.id);
    setActiveChatId(chatId);
  };

  const handleSendMessage = async () => {
    if (!db || !chatMsg.trim() || !activeChatId || !user) return;

    setIsSendingChat(true);
    try {
      await chatService.sendMessage(
        db,
        activeChatId,
        user.uid,
        user.displayName || user.email?.split("@")[0].toUpperCase() || "ADMIN",
        chatMsg,
        "text"
      );
      setChatMsg("");
    } catch (error) {
      console.error("[CHAT UI ERROR]", error);
      toast({ variant: "destructive", title: "Erro ao enviar mensagem" });
    } finally {
      setIsSendingChat(false);
    }
  };

  const handleCreateMission = async () => {
    if (!db) return;
    if (!newMission.title || !newMission.description || !users) {
      return toast({ title: "Preencha todos os campos" });
    }

    const totalMinutes = newMissionTime.hours * 60 + (newMissionTime.minutes || 0);

    const missionBase = {
      ...newMission,
      urgency: totalMinutes.toString(),
      targetType: missionTargetType,
      targetValue: selectedMissionTargetValue,
      createdBy: user?.uid,
      createdByRole: "admin",
    };

    try {
      const result = await missionsService.distributeMission(db, missionBase, users);
      toast({
        title: `Missão Base Criada: ${result.total} atribuições individuais geradas.`,
      });
      setIsMissionOpen(false);
      setNewMission({ title: "", reward: 100, description: "" });
    } catch (e) {
      toast({ variant: "destructive", title: "Falha ao salvar missão" });
    }
  };

  const handleRunMigration = async () => {
    if (!db) return;
    setIsMigrating(true);
    try {
      const count = await missionsService.migrateLegacyMissionsToAssignments(db);
      toast({
        title: "Migração Concluída",
        description: `${count} atribuições retroativas geradas.`,
      });
    } catch (e) {
      toast({ variant: "destructive", title: "Erro na migração" });
    } finally {
      setIsMigrating(false);
    }
  };

  const handleCreateUser = () => {
    if (!db) return;
    if (!newUser.fullName || !newUser.email) {
      return toast({ variant: "destructive", title: "Campos obrigatórios" });
    }

    const tempId = `user-${Date.now()}`;
    setDocumentNonBlocking(
      doc(db, "userProfiles", tempId),
      {
        ...newUser,
        id: tempId,
        jobTitle: `${roleLabels[newUser.profileType]} do Sistema`,
        coins: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );

    toast({ title: "Usuário Provisionado com Sucesso" });
    setIsUserOpen(false);
    setNewUser({
      fullName: "",
      email: "",
      profileType: "Leader",
      team: "Equipe da Comunicação",
    });
  };

  const handleUpdateUser = () => {
    if (!db || !selectedUser) return;

    updateDocumentNonBlocking(doc(db, "userProfiles", selectedUser.id), {
      ...editUserData,
      jobTitle: `${roleLabels[editUserData.profileType]} do Sistema`,
      updatedAt: new Date().toISOString(),
    });

    toast({ title: "Perfil Sincronizado" });
    setIsEditUserOpen(false);
    setSelectedUser(null);
  };

  const handleCreateReward = () => {
    if (!db) return;
    if (!newReward.title || !newReward.cost) {
      return toast({ title: "Campos obrigatórios" });
    }

    const id = `rew-${Date.now()}`;
    setDocumentNonBlocking(
      doc(db, "rewards", id),
      { ...newReward, id, createdAt: new Date().toISOString() },
      { merge: true }
    );

    toast({ title: "Ativo cadastrado na loja" });
    setIsRewardOpen(false);
    setNewReward({ title: "", cost: 500, target: "Todos", description: "" });
  };

  const handleSendBroadcast = async () => {
    if (!db) return;
    if (!msgTitle || !msgContent) return toast({ title: "Preencha todos os campos" });

    setIsSendingBroadcast(true);
    let targetType = "all";
    let targetValue = "";

    if (msgTarget === "Líder") {
      targetType = "role";
      targetValue = "Leader";
    } else if (msgTarget === "Coordenador") {
      targetType = "role";
      targetValue = "Coordinator";
    } else if (msgTarget === "LeaderSpecific") {
      targetType = "user";
      targetValue = selectedBroadcastLeader;
    } else if (msgTarget === "TeamSpecific") {
      targetType = "team";
      targetValue = selectedBroadcastTeam;
    }

    try {
      await addDoc(collection(db, "globalMessages"), {
        title: msgTitle,
        content: msgContent,
        targetType,
        targetValue,
        senderId: user?.uid,
        senderName: "ADMINISTRAÇÃO",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });

      toast({ title: "Comunicado Transmitido" });
      setMsgTitle("");
      setMsgContent("");
    } catch (e) {
      toast({ variant: "destructive", title: "Erro na transmissão" });
    } finally {
      setIsSendingBroadcast(false);
    }
  };

  const updateFilterInUrl = (filterValue: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("filter", filterValue);
    router.replace(`${pathname}?${params.toString()}`);
  };

  const getStatusStyle = (status: string) => {
    const s = String(status || "").toUpperCase();
    if (
      s === "CONCLUÍDA" ||
      s === "FINALIZADA" ||
      s === "REVISÃO ADMIN" ||
      s === "SUBMITTED"
    ) {
      return "bg-emerald-500/10 text-emerald-500 border-emerald-500/20";
    }
    if (s === "AVALIADA") {
      return "bg-purple-500/10 text-purple-500 border-purple-500/20";
    }
    if (s === "EM ANDAMENTO" || s === "PENDENTE") {
      return "bg-orange-500/10 text-orange-500 border-orange-500/20";
    }
    return "bg-slate-500/10 text-slate-500 border-slate-500/20";
  };

  if (!mounted || (isUserLoading && !user)) return null;

  return (
    <div className="w-full space-y-8 animate-in fade-in duration-500 flex flex-col min-w-0 text-foreground">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-white/5 pb-8">
        <h1 className="text-3xl font-headline text-white tracking-tight uppercase">
          PAINEL ESTRATÉGICO
        </h1>
        <div className="flex gap-3">
          <Button
            variant="outline"
            onClick={handleRunMigration}
            disabled={isMigrating}
            className="border-primary/20 bg-primary/5 text-primary text-[10px] font-black uppercase tracking-widest gap-2 h-10 px-6 rounded-xl hover:bg-primary/10 transition-all"
          >
            {isMigrating ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <RefreshCw className="w-4 h-4" />
            )}
            Sincronizar Dados Legados
          </Button>
        </div>
      </div>

      <Tabs value={currentTab} className="w-full">
        <TabsList className="hidden">
          <TabsTrigger value="bi">BI</TabsTrigger>
          <TabsTrigger value="users">Usuários</TabsTrigger>
          <TabsTrigger value="missions">Missões</TabsTrigger>
          <TabsTrigger value="rewards">Rewards</TabsTrigger>
          <TabsTrigger value="broadcast">Broadcast</TabsTrigger>
          <TabsTrigger value="chat">Chat</TabsTrigger>
          <TabsTrigger value="ranking">Ranking</TabsTrigger>
        </TabsList>

        <TabsContent value="bi" className="space-y-8 m-0 outline-none w-full">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 w-full">
            <MetricCard
              title="Missões em Curso"
              value={stats?.pending || 0}
              change="+12%"
              color="text-blue-400"
              icon={Activity}
              description="Volume operacional"
            />
            <MetricCard
              title="Efetivo Total"
              value={users?.length || 0}
              change="+5%"
              color="text-emerald-400"
              icon={Users}
              description="Membros sincronizados"
            />
            <MetricCard
              title="Concluídas"
              value={stats?.completed || 0}
              change="+8%"
              color="text-primary"
              icon={Check}
              description="Entregas validadas"
            />
            <MetricCard
              title="Ativos Totais"
              value={`₵ ${stats?.totalRewards || 0}`}
              change="+15%"
              color="text-accent"
              icon={Zap}
              description="Moedas no ecossistema"
            />
          </div>

          {systemDiagnosis && (
            <Card
              className={`bg-card border-none shadow-2xl border-l-4 ${
                systemDiagnosis.riskLevel === "high"
                  ? "border-red-500"
                  : systemDiagnosis.riskLevel === "medium"
                  ? "border-amber-500"
                  : "border-green-500"
              }`}
            >
              <CardHeader className="py-4">
                <CardTitle className="text-sm font-headline flex items-center gap-2 uppercase tracking-tighter text-white">
                  <ShieldCheck className="w-4 h-4 text-primary" /> Saúde Global do
                  Sistema
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 pb-6">
                <div className="space-y-1">
                  <p className="text-xl font-bold text-white uppercase">
                    {systemDiagnosis.status}
                  </p>
                  <p className="text-xs text-muted-foreground italic">
                    "{systemDiagnosis.recommendation}"
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {systemDiagnosis.insights.map((insight, i) => (
                    <Badge
                      key={i}
                      variant="outline"
                      className="bg-white/5 border-white/10 text-[9px] uppercase font-black py-1 px-3"
                    >
                      {insight}
                    </Badge>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-8 w-full">
            <Card className="bg-card border-none shadow-xl border-t-4 border-primary overflow-hidden h-[400px]">
              <CardHeader className="bg-white/5">
                <CardTitle className="text-xl font-headline flex items-center gap-2 text-white uppercase tracking-tighter">
                  <TrendingUp className="w-5 h-5 text-green-400" /> FLUXO OPERACIONAL
                </CardTitle>
              </CardHeader>
              <CardContent className="h-full p-6">
                <ResponsiveContainer width="100%" height="80%">
                  <BarChart
                    data={[
                      { name: "Em Curso", val: stats?.pending || 0 },
                      { name: "Revisão", val: stats?.inReview || 0 },
                      { name: "Concluída", val: stats?.completed || 0 },
                    ]}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#333" vertical={false} />
                    <XAxis dataKey="name" stroke="#888" fontSize={10} />
                    <YAxis stroke="#888" fontSize={10} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#111",
                        border: "none",
                        borderRadius: "12px",
                      }}
                    />
                    <Bar
                      dataKey="val"
                      fill="hsl(var(--accent))"
                      radius={[6, 6, 0, 0]}
                      barSize={40}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card className="bg-card border-none shadow-xl border-t-4 border-accent overflow-hidden h-[400px]">
              <CardHeader className="bg-white/5">
                <CardTitle className="text-xl font-headline flex items-center gap-2 text-white uppercase tracking-tighter">
                  <Activity className="w-5 h-5 text-orange-400" /> CRESCIMENTO DO
                  CICLO
                </CardTitle>
              </CardHeader>
              <CardContent className="h-full p-6">
                <ResponsiveContainer width="100%" height="80%">
                  <AreaChart
                    data={[
                      { name: "Dia 1", val: 0 },
                      { name: "Atual", val: stats?.total || 0 },
                    ]}
                  >
                    <defs>
                      <linearGradient id="colorM" x1="0" y1="0" x2="0" y2="1">
                        <stop
                          offset="5%"
                          stopColor="hsl(var(--primary))"
                          stopOpacity={0.3}
                        />
                        <stop
                          offset="95%"
                          stopColor="hsl(var(--primary))"
                          stopOpacity={0}
                        />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#333" vertical={false} />
                    <XAxis dataKey="name" stroke="#888" fontSize={10} />
                    <YAxis stroke="#888" fontSize={10} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#111",
                        border: "none",
                        borderRadius: "12px",
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="val"
                      stroke="hsl(var(--primary))"
                      fillOpacity={1}
                      fill="url(#colorM)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="users" className="space-y-6 m-0 outline-none w-full">
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 mb-4 bg-white/5 p-4 rounded-2xl border border-white/5">
            <div className="flex flex-wrap gap-2">
              {["Todos", "Administradores", "Coordenadores", "Líderes"].map((f) => (
                <Button
                  key={f}
                  variant={userFilter === f ? "default" : "secondary"}
                  onClick={() => updateFilterInUrl(f)}
                  size="sm"
                  className={`h-8 text-[10px] font-black uppercase tracking-widest ${
                    userFilter === f
                      ? "bg-accent text-accent-foreground"
                      : "bg-white/5 text-muted-foreground"
                  }`}
                >
                  {f}
                </Button>
              ))}
            </div>
            <Button
              onClick={() => setIsUserOpen(true)}
              className="bg-primary text-white font-black h-9 text-[10px] uppercase gap-2 shadow-lg border-b-2 border-accent"
            >
              <Plus className="w-4 h-4" /> Novo Membro
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {usersLoading ? (
              <div className="col-span-full p-12 flex justify-center">
                <Loader2 className="w-8 h-8 animate-spin text-accent" />
              </div>
            ) : (
              filteredUsersTable?.map((u) => (
                <Card
                  key={u.id}
                  className="bg-card border border-white/5 hover:border-accent/30 transition-all group relative overflow-hidden shadow-lg rounded-2xl"
                >
                  <CardHeader className="pb-3 relative z-10">
                    <div className="flex justify-between items-start mb-2">
                      <Badge
                        variant="outline"
                        className={`${
                          roleBadgeStyles[u.profileType] || "text-accent border-accent/20"
                        } uppercase text-[9px] font-black tracking-widest px-2 h-5 shadow-sm`}
                      >
                        {roleLabels[u.profileType]}
                      </Badge>
                      <div className="flex items-center gap-1.5 bg-green-500/10 text-green-500 px-2 py-0.5 rounded-full border border-green-500/20">
                        <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
                        <span className="text-[8px] font-black uppercase tracking-widest">
                          Ativo
                        </span>
                      </div>
                    </div>
                    <CardTitle className="text-lg font-bold text-white tracking-tight truncate">
                      {u.fullName}
                    </CardTitle>
                    <CardDescription className="text-[9px] font-black uppercase text-muted-foreground tracking-widest truncate mt-1 flex items-center gap-2">
                      <Mail className="w-3 h-3" /> {u.email}
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="pb-4 relative z-10">
                    <Badge
                      variant="secondary"
                      className="bg-accent/10 border border-accent/20 text-accent uppercase text-[10px] font-black tracking-widest w-full justify-center h-8 shadow-sm"
                    >
                      <Briefcase className="w-3.5 h-3.5 mr-2" />{" "}
                      {u.team || "NÃO ATRIBUÍDO"}
                    </Badge>
                  </CardContent>

                  <CardFooter className="pt-0 flex gap-2 relative z-10">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setSelectedUser(u);
                        setEditUserData({
                          fullName: u.fullName,
                          email: u.email,
                          profileType: u.profileType,
                          team: u.team || "",
                        });
                        setIsEditUserOpen(true);
                      }}
                      className="flex-1 h-9 text-[9px] font-black uppercase tracking-widest text-accent hover:bg-accent/10 gap-2 border border-accent/10 rounded-xl"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> Editar Perfil
                    </Button>

                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => {
                        setSelectedUser(u);
                        setIsDeleteConfirmOpen(true);
                      }}
                      className="h-9 w-9 text-destructive hover:bg-destructive/10 border border-destructive/10 rounded-xl"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </CardFooter>
                </Card>
              ))
            )}
          </div>
        </TabsContent>

        <TabsContent value="missions" className="space-y-6 m-0 outline-none w-full">
          <Tabs defaultValue="bases" className="w-full">
            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 mb-4 bg-white/5 p-4 rounded-2xl border border-white/5">
              <TabsList className="bg-secondary/50 p-1 h-10 rounded-xl">
                <TabsTrigger
                  value="bases"
                  className="data-[state=active]:bg-primary data-[state=active]:text-white text-[10px] font-black uppercase tracking-widest px-6 rounded-lg h-8"
                >
                  Bases Operacionais
                </TabsTrigger>
                <TabsTrigger
                  value="inbox"
                  className="data-[state=active]:bg-primary data-[state=active]:text-white text-[10px] font-black uppercase tracking-widest px-6 rounded-lg h-8"
                >
                  Recebimento (Devolutivas)
                </TabsTrigger>
              </TabsList>
              <Button
                onClick={() => setIsMissionOpen(true)}
                className="bg-accent text-accent-foreground font-black h-9 text-[10px] uppercase gap-2 shadow-lg border-b-2 border-primary"
              >
                <Plus className="w-4 h-4" /> Nova Missão
              </Button>
            </div>

            <TabsContent value="bases" className="mt-0">
              <Card className="bg-card border-none shadow-2xl rounded-2xl overflow-hidden w-full flex flex-col">
                <div className="overflow-auto w-full">
                  <Table className="min-w-[800px] w-full border-collapse">
                    <TableHeader className="bg-card/80 sticky top-0 z-10 backdrop-blur-md border-b border-white/5">
                      <TableRow className="border-none hover:bg-transparent">
                        <TableHead className="text-[10px] font-black uppercase tracking-widest px-4 py-4 w-[140px] whitespace-nowrap">
                          Criada em
                        </TableHead>
                        <TableHead className="text-[10px] font-black uppercase tracking-widest px-4 whitespace-nowrap">
                          Missão / Alvo Base
                        </TableHead>
                        <TableHead className="text-right px-4 text-[10px] font-black uppercase tracking-widest w-[120px] whitespace-nowrap">
                          RECOMPENSA
                        </TableHead>
                        <TableHead className="text-right px-4 text-[10px] font-black uppercase tracking-widest w-[120px] whitespace-nowrap">
                          AÇÕES
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {missionsLoading ? (
                        <TableRow>
                          <TableCellUI colSpan={4} className="text-center p-12">
                            <Loader2 className="w-8 h-8 animate-spin mx-auto" />
                          </TableCellUI>
                        </TableRow>
                      ) : (
                        missions?.map((m) => (
                          <TableRow key={m.id} className="border-white/5 hover:bg-white/5 group">
                            <TableCellUI className="px-4 py-4">
                              <span className="text-[10px] text-muted-foreground uppercase font-black">
                                {format(new Date(m.createdAt), "dd/MM HH:mm", {
                                  locale: ptBR,
                                })}
                              </span>
                            </TableCellUI>
                            <TableCellUI className="px-4 py-4">
                              <div className="flex flex-col space-y-1">
                                <span className="text-xs font-bold text-white uppercase line-clamp-1">
                                  {m.title}
                                </span>
                                <Badge
                                  variant="secondary"
                                  className="bg-white/5 border-white/10 text-[8px] font-black uppercase h-4 px-1.5 w-fit text-white"
                                >
                                  {m.targetType === "all" ? "GLOBAL" : m.targetValue}
                                </Badge>
                              </div>
                            </TableCellUI>
                            <TableCellUI className="px-4 py-4 text-right">
                              <div className="flex items-center justify-end gap-1 text-primary font-black text-xs">
                                <Zap className="w-3.5 h-3.5 fill-primary" />₵ {m.reward}
                              </div>
                            </TableCellUI>
                            <TableCellUI className="px-4 py-4 text-right">
                              <div className="flex items-center justify-end gap-2">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-destructive border border-destructive/10 rounded-lg"
                                  onClick={() => {
                                    if (!db) return;
                                    deleteDocumentNonBlocking(doc(db, "missions", m.id));
                                  }}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </Button>
                              </div>
                            </TableCellUI>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </Card>
            </TabsContent>

            <TabsContent value="inbox" className="mt-0">
              <Card className="bg-card border-none shadow-2xl rounded-2xl overflow-hidden w-full flex flex-col">
                <div className="overflow-auto w-full">
                  <Table className="min-w-[800px] w-full border-collapse">
                    <TableHeader className="bg-card/80 sticky top-0 z-10 backdrop-blur-md border-b border-white/5">
                      <TableRow className="border-none hover:bg-transparent">
                        <TableHead className="text-[10px] font-black uppercase tracking-widest px-4 py-4 w-[140px] whitespace-nowrap">
                          Executado por
                        </TableHead>
                        <TableHead className="text-[10px] font-black uppercase tracking-widest px-4 whitespace-nowrap">
                          Missão Atribuída
                        </TableHead>
                        <TableHead className="text-[10px] font-black uppercase tracking-widest px-4 w-[100px] whitespace-nowrap">
                          Data Envio
                        </TableHead>
                        <TableHead className="text-[10px] font-black uppercase tracking-widest px-4 w-[120px] whitespace-nowrap">
                          Status
                        </TableHead>
                        <TableHead className="text-right px-4 text-[10px] font-black uppercase tracking-widest w-[140px] whitespace-nowrap">
                          AÇÕES / EVIDÊNCIA
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {assignmentsLoading ? (
                        <TableRow>
                          <TableCellUI colSpan={5} className="text-center p-12">
                            <Loader2 className="w-8 h-8 animate-spin mx-auto" />
                          </TableCellUI>
                        </TableRow>
                      ) : receivedAssignments.length === 0 ? (
                        <TableRow>
                          <TableCellUI
                            colSpan={5}
                            className="text-center p-12 text-muted-foreground uppercase text-[10px] font-black"
                          >
                            Nenhuma atribuição individual concluída.
                          </TableCellUI>
                        </TableRow>
                      ) : (
                        receivedAssignments.map((a) => (
                          <TableRow key={a.id} className="border-white/5 hover:bg-white/5 group">
                            <TableCellUI className="px-4 py-4">
                              <div className="flex items-center gap-2">
                                <Avatar className="h-6 w-6">
                                  <AvatarFallback className="bg-primary/10 text-primary text-[8px] font-black">
                                    {a.recipientName?.[0] || "?"}
                                  </AvatarFallback>
                                </Avatar>
                                <div className="flex flex-col">
                                  <span className="text-[11px] font-bold text-white uppercase truncate max-w-[100px]">
                                    {a.recipientName}
                                  </span>
                                  <span className="text-[8px] text-muted-foreground uppercase font-black">
                                    {a.recipientRole}
                                  </span>
                                </div>
                              </div>
                            </TableCellUI>
                            <TableCellUI className="px-4">
                              <span className="text-[11px] text-white/80 block line-clamp-1 uppercase font-medium">
                                {a.missionTitle}
                              </span>
                            </TableCellUI>
                            <TableCellUI className="px-4">
                              <span className="text-[10px] text-muted-foreground uppercase font-black whitespace-nowrap">
                                {a.submittedAt
                                  ? format(new Date(a.submittedAt), "dd/MM HH:mm", {
                                      locale: ptBR,
                                    })
                                  : "---"}
                              </span>
                            </TableCellUI>
                            <TableCellUI className="px-4">
                              <Badge
                                variant="outline"
                                className={`text-[9px] font-black uppercase px-2 py-0.5 whitespace-nowrap ${getStatusStyle(
                                  a.status
                                )}`}
                              >
                                {String(a.status || "").toUpperCase()}
                              </Badge>
                            </TableCellUI>
                            <TableCellUI className="px-4 text-right">
                              {a.attachmentUrl ? (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-8 text-[9px] font-black uppercase tracking-widest text-accent hover:bg-accent/10 gap-2 border border-accent/10 rounded-lg px-2"
                                  onClick={() => window.open(a.attachmentUrl, "_blank")}
                                >
                                  <ExternalLink className="w-3.5 h-3.5" /> Ver
                                </Button>
                              ) : (
                                <span className="text-[8px] text-muted-foreground font-black uppercase opacity-30">
                                  Sem Anexo
                                </span>
                              )}
                            </TableCellUI>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </Card>
            </TabsContent>
          </Tabs>
        </TabsContent>

        <TabsContent value="rewards" className="space-y-6 m-0 outline-none w-full">
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 mb-4 bg-white/5 p-4 rounded-2xl border border-white/5">
            <h2 className="text-xl font-headline text-white uppercase flex items-center gap-3">
              <ShoppingBag className="w-6 h-6 text-primary" /> GESTÃO DE RECOMPENSAS
            </h2>
            <Button
              onClick={() => setIsRewardOpen(true)}
              className="bg-primary text-white font-black h-9 text-[10px] uppercase gap-2 shadow-lg border-b-2 border-accent"
            >
              <Plus className="w-4 h-4" /> Novo Ativo
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {rewardsLoading ? (
              <div className="col-span-full p-12 flex justify-center">
                <Loader2 className="w-8 h-8 animate-spin text-accent" />
              </div>
            ) : (
              allRewards?.map((reward) => (
                <Card
                  key={reward.id}
                  className="bg-card border-none shadow-xl hover:translate-y-[-4px] transition-all group overflow-hidden border-b-4 border-accent flex flex-col h-full rounded-2xl relative"
                >
                  <div className="absolute top-0 right-0 w-20 h-20 bg-accent/5 rounded-full blur-2xl -mr-10 -mt-10" />
                  <CardHeader className="pb-2 relative z-10">
                    <div className="flex justify-between items-start mb-3">
                      <Badge
                        variant="secondary"
                        className="bg-primary/10 text-primary uppercase text-[8px] font-black tracking-[0.2em] border border-primary/10"
                      >
                        {reward.target}
                      </Badge>
                      <div className="text-accent font-black flex items-center gap-1 text-sm tracking-tighter">
                        <Zap className="w-3.5 h-3.5 fill-accent" /> ₵ {reward.cost || 0}
                      </div>
                    </div>
                    <CardTitle className="text-lg font-headline text-white tracking-tight leading-tight">
                      {reward.title}
                    </CardTitle>
                  </CardHeader>

                  <CardContent className="flex flex-col flex-1 pb-4 relative z-10">
                    <p className="text-xs text-muted-foreground line-clamp-3 min-h-[48px] mb-6 italic opacity-70">
                      "{reward.description}"
                    </p>
                    <div className="mt-auto flex gap-2">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-10 w-10 text-accent hover:bg-accent/10 rounded-xl transition-colors border border-accent/10"
                      >
                        <Edit3 className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        className="flex-1 text-destructive hover:bg-destructive/10 h-10 text-[9px] font-black uppercase tracking-widest gap-2 rounded-xl border border-destructive/10 transition-all"
                        onClick={() => {
                          if (!db) return;
                          deleteDocumentNonBlocking(doc(db, "rewards", reward.id));
                        }}
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Remover
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </TabsContent>

        <TabsContent value="broadcast" className="space-y-6 m-0 outline-none w-full">
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 mb-4 bg-white/5 p-4 rounded-2xl border border-white/5">
            <h2 className="text-xl font-headline text-white uppercase flex items-center gap-3">
              <Send className="w-6 h-6 text-primary" /> COMUNICAÇÃO GLOBAL
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <Card className="lg:col-span-1 bg-card border-none shadow-xl rounded-2xl p-6 space-y-6">
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label className="text-[10px] font-black uppercase opacity-60">
                    Canal
                  </Label>
                  <Select value={msgTarget} onValueChange={setMsgTarget}>
                    <SelectTrigger className="bg-secondary/50 h-12 rounded-xl text-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Todos">Todos</SelectItem>
                      <SelectItem value="Líder">Todos Líderes</SelectItem>
                      <SelectItem value="Coordenador">Todos Coords</SelectItem>
                      <SelectItem value="LeaderSpecific">Líder Específico</SelectItem>
                      <SelectItem value="TeamSpecific">Equipe</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {msgTarget === "LeaderSpecific" && (
                  <div className="space-y-2">
                    <Label className="text-[10px] font-black uppercase opacity-60">
                      Líder
                    </Label>
                    <Select
                      value={selectedBroadcastLeader}
                      onValueChange={setSelectedBroadcastLeader}
                    >
                      <SelectTrigger className="bg-secondary/50 h-12 rounded-xl text-white">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {leadersOnly.map((l) => (
                          <SelectItem key={l.id} value={l.id}>
                            {l.fullName}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                <div className="space-y-2">
                  <Label className="text-[10px] font-black uppercase opacity-60">
                    Assunto
                  </Label>
                  <Input
                    value={msgTitle}
                    onChange={(e) => setMsgTitle(e.target.value)}
                    className="bg-secondary/50 h-12 rounded-xl text-white"
                  />
                </div>

                <div className="space-y-2">
                  <Label className="text-[10px] font-black uppercase opacity-60">
                    Mensagem
                  </Label>
                  <Textarea
                    value={msgContent}
                    onChange={(e) => setMsgContent(e.target.value)}
                    className="bg-secondary/50 min-h-[150px] rounded-xl text-white"
                  />
                </div>

                <Button
                  onClick={handleSendBroadcast}
                  disabled={isSendingBroadcast}
                  className="w-full bg-primary text-white font-black h-12 rounded-xl shadow-xl uppercase text-[10px] tracking-widest"
                >
                  {isSendingBroadcast ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    "Transmitir Agora"
                  )}
                </Button>
              </div>
            </Card>

            <Card className="lg:col-span-2 bg-card border-none shadow-xl rounded-2xl overflow-hidden">
              <div className="p-4 border-b border-white/5 bg-white/5">
                <h3 className="text-xs font-black uppercase tracking-widest opacity-60">
                  Histórico de Transmissões
                </h3>
              </div>
              <div className="overflow-auto max-h-[600px]">
                <Table>
                  <TableHeader className="bg-white/5">
                    <TableRow>
                      <TableHead className="text-[9px] font-black uppercase px-4">
                        Data
                      </TableHead>
                      <TableHead className="text-[9px] font-black uppercase px-4">
                        Assunto
                      </TableHead>
                      <TableHead className="text-[9px] font-black uppercase px-4">
                        Destino
                      </TableHead>
                      <TableHead className="text-right px-4 text-[9px] font-black uppercase">
                        Ação
                      </TableHead>
                    </TableRow>
                  </TableHeader>

                  <TableBody>
                    {broadcastLoading ? (
                      <TableRow>
                        <TableCellUI colSpan={4} className="text-center p-8">
                          <Loader2 className="w-6 h-6 animate-spin mx-auto" />
                        </TableCellUI>
                      </TableRow>
                    ) : (
                      sentMessages?.map((msg) => (
                        <TableRow key={msg.id} className="hover:bg-white/5">
                          <TableCellUI className="px-4 text-[10px] font-bold text-muted-foreground">
                            {format(new Date(msg.createdAt), "dd/MM HH:mm", {
                              locale: ptBR,
                            })}
                          </TableCellUI>
                          <TableCellUI className="px-4 text-[11px] font-black text-white uppercase">
                            {msg.title}
                          </TableCellUI>
                          <TableCellUI className="px-4">
                            <Badge
                              variant="outline"
                              className="text-[8px] uppercase font-black text-white"
                            >
                              {msg.targetType === "all" ? "Todos" : msg.targetValue}
                            </Badge>
                          </TableCellUI>
                          <TableCellUI className="px-4 text-right">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-destructive"
                              onClick={() => {
                                setSelectedUser(msg);
                                setIsDeleteConfirmOpen(true);
                              }}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          </TableCellUI>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="chat" className="space-y-6 m-0 outline-none w-full">
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 h-[700px]">
            <Card className="lg:col-span-1 bg-card border-none shadow-xl rounded-2xl flex flex-col overflow-hidden">
              <div className="p-4 border-b border-white/5 bg-white/5">
                <h3 className="text-xs font-black uppercase tracking-widest opacity-60">
                  Operadores
                </h3>
              </div>
              <div className="flex-1 overflow-y-auto p-2 space-y-1">
                {chatUsers.map((u) => (
                  <button
                    key={u.id}
                    onClick={() => handleOpenChat(u)}
                    className={`w-full flex items-center gap-3 p-3 rounded-xl transition-all ${
                      selectedChatUser?.id === u.id
                        ? "bg-primary text-white shadow-lg"
                        : "hover:bg-white/5 text-muted-foreground"
                    }`}
                  >
                    <Avatar className="h-8 w-8 border-2 border-white/10">
                      <AvatarFallback className="text-[10px] font-black">
                        {u.fullName[0]}
                      </AvatarFallback>
                    </Avatar>
                    <div className="text-left">
                      <p className="text-[11px] font-black uppercase leading-none">
                        {u.fullName}
                      </p>
                      <p className="text-[8px] opacity-60 font-bold uppercase mt-1">
                        {roleLabels[u.profileType]}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </Card>

            <Card className="lg:col-span-3 bg-card border-none shadow-xl rounded-2xl flex flex-col overflow-hidden">
              {selectedChatUser ? (
                <>
                  <div className="p-4 border-b border-white/5 bg-white/5 flex justify-between items-center text-white">
                    <div className="flex items-center gap-3">
                      <Avatar className="h-8 w-8">
                        <AvatarFallback>
                          {selectedChatUser.fullName[0]}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="text-xs font-black uppercase">
                          {selectedChatUser.fullName}
                        </p>
                        <p className="text-[8px] text-green-500 font-black uppercase tracking-widest">
                          Sincronizado
                        </p>
                      </div>
                    </div>
                  </div>

                  <div
                    ref={scrollAreaRef}
                    className="flex-1 overflow-y-auto p-6 space-y-4 bg-black/20"
                  >
                    {messages.map((m, i) => (
                      <div
                        key={i}
                        className={`flex ${
                          m.senderId === user?.uid ? "justify-end" : "justify-start"
                        }`}
                      >
                        <div
                          className={`max-w-[70%] p-4 rounded-2xl shadow-lg ${
                            m.type === "warning"
                              ? "bg-destructive/30 border border-destructive/50 text-white"
                              : m.senderId === user?.uid
                              ? "bg-primary text-white"
                              : "bg-secondary/50 text-white"
                          }`}
                        >
                          {m.type === "warning" && (
                            <p className="text-[8px] font-black uppercase text-destructive-foreground mb-2 flex items-center gap-1">
                              <AlertTriangle className="w-2.5 h-2.5" /> ADVERTÊNCIA
                              OFICIAL
                            </p>
                          )}
                          <p className="text-sm font-medium leading-relaxed">{m.text}</p>
                          <p className="text-[8px] opacity-40 font-black text-right mt-2 uppercase">
                            {m.createdAt ? format(m.createdAt.toDate(), "HH:mm") : "..."}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="p-4 bg-white/5 border-t border-white/5">
                    <div className="flex gap-2 items-center">
                      <Input
                        value={chatMsg}
                        onChange={(e) => setChatMsg(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && handleSendMessage()}
                        placeholder="Transmitir diretrizes..."
                        className="flex-1 bg-secondary/50 border-none h-12 rounded-xl text-white"
                      />
                      <Button
                        onClick={handleSendMessage}
                        disabled={isSendingChat}
                        className="h-12 w-12 rounded-xl bg-primary shadow-lg p-0"
                      >
                        {isSendingChat ? (
                          <Loader2 className="w-5 h-5 animate-spin" />
                        ) : (
                          <Send className="w-5 h-5" />
                        )}
                      </Button>
                    </div>
                  </div>
                </>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground opacity-20">
                  <MessageSquare className="w-16 h-16 mb-4" />
                  <p className="text-xs font-black uppercase tracking-widest">
                    Selecione um operador para iniciar transmissão
                  </p>
                </div>
              )}
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="ranking" className="space-y-6 m-0 outline-none w-full">
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 mb-4 bg-white/5 p-4 rounded-2xl border border-white/5">
            <h2 className="text-xl font-headline text-white uppercase flex items-center gap-3">
              <Trophy className="w-6 h-6 text-accent" /> RANKING OPERACIONAL
            </h2>
          </div>

          <Card className="bg-card border-none shadow-2xl rounded-2xl overflow-hidden">
            <Table>
              <TableHeader className="bg-white/5">
                <TableRow>
                  <TableHead className="w-20 text-center px-4">Pos</TableHead>
                  <TableHead className="px-4">Operador</TableHead>
                  <TableHead className="px-4">Unidade</TableHead>
                  <TableHead className="text-right px-4">Patrimônio</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rankingList.map((u, i) => (
                  <TableRow
                    key={u.id}
                    className={`${i === 0 ? "bg-primary/5 shadow-inner" : "hover:bg-white/5"}`}
                  >
                    <TableCellUI className="text-center font-black text-lg px-4 text-white">
                      {i === 0 ? (
                        <Crown className="w-5 h-5 text-yellow-500 mx-auto" />
                      ) : (
                        `#${i + 1}`
                      )}
                    </TableCellUI>
                    <TableCellUI className="px-4">
                      <div className="flex items-center gap-3">
                        <Avatar className="h-10 w-10 border-2 border-white/5">
                          <AvatarFallback className="text-xs font-black">
                            {u.fullName[0]}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="text-sm font-black uppercase text-white leading-none">
                            {u.fullName}
                          </p>
                          <p className="text-[9px] font-bold uppercase opacity-40 mt-1 text-white">
                            {roleLabels[u.profileType]}
                          </p>
                        </div>
                      </div>
                    </TableCellUI>
                    <TableCellUI className="px-4">
                      <Badge
                        variant="outline"
                        className="text-[9px] uppercase font-black bg-white/5 text-white"
                      >
                        {u.team || "Externo"}
                      </Badge>
                    </TableCellUI>
                    <TableCellUI className="text-right px-4">
                      <div className="text-accent font-black text-sm flex items-center justify-end gap-1.5">
                        <Zap className="w-4 h-4 fill-accent" />₵ {u.coins || 0}
                      </div>
                    </TableCellUI>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={isMissionOpen} onOpenChange={setIsMissionOpen}>
        <DialogContent className="bg-card border-white/10 text-white rounded-3xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-headline uppercase tracking-tighter">
              LANÇAR MISSÃO BASE
            </DialogTitle>
            <DialogDescription className="text-[10px] uppercase font-black opacity-50">
              Será gerada uma atribuição individual para cada destinatário.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label className="text-[9px] font-black uppercase opacity-60">
                Título
              </Label>
              <Input
                value={newMission.title}
                onChange={(e) =>
                  setNewMission({ ...newMission, title: e.target.value })
                }
                className="bg-secondary/50 border-white/5 h-12 rounded-xl text-white"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-[9px] font-black uppercase opacity-60">
                Alvo
              </Label>
              <Select
                value={missionTargetType}
                onValueChange={(v) => {
                  setMissionTargetType(v);
                  setSelectedMissionTargetValue("");
                }}
              >
                <SelectTrigger className="bg-secondary/50 h-12 rounded-xl text-white">
                  <SelectValue placeholder="Escolha" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos os Operadores</SelectItem>
                  <SelectItem value="team">Equipe Específica</SelectItem>
                  <SelectItem value="user">Líder/Coord Específico</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {missionTargetType === "team" && (
              <div className="space-y-2">
                <Label className="text-[9px] font-black uppercase opacity-60">
                  Selecionar Equipe
                </Label>
                <Select
                  value={selectedMissionTargetValue}
                  onValueChange={setSelectedMissionTargetValue}
                >
                  <SelectTrigger className="bg-secondary/50 h-12 rounded-xl text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {teams.map((t) => (
                      <SelectItem key={t} value={t}>
                        {t}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {missionTargetType === "user" && (
              <div className="space-y-2">
                <Label className="text-[9px] font-black uppercase opacity-60">
                  Selecionar Usuário
                </Label>
                <Select
                  value={selectedMissionTargetValue}
                  onValueChange={setSelectedMissionTargetValue}
                >
                  <SelectTrigger className="bg-secondary/50 h-12 rounded-xl text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {users?.map((u) => (
                      <SelectItem key={u.id} value={u.id}>
                        {u.fullName} ({roleLabels[u.profileType]})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-[9px] font-black uppercase opacity-60">
                  Tempo (Horas)
                </Label>
                <Input
                  type="number"
                  value={newMissionTime.hours}
                  onChange={(e) =>
                    setNewMissionTime({
                      ...newMissionTime,
                      hours: parseInt(e.target.value) || 0,
                    })
                  }
                  className="bg-secondary/50 h-12 rounded-xl text-white"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-[9px] font-black uppercase opacity-60">
                  Prêmio (₵)
                </Label>
                <Input
                  type="number"
                  value={newMission.reward}
                  onChange={(e) =>
                    setNewMission({
                      ...newMission,
                      reward: parseInt(e.target.value) || 0,
                    })
                  }
                  className="bg-secondary/50 h-12 rounded-xl text-white"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-[9px] font-black uppercase opacity-60">
                Descrição
              </Label>
              <Textarea
                value={newMission.description}
                onChange={(e) =>
                  setNewMission({ ...newMission, description: e.target.value })
                }
                className="bg-secondary/50 min-h-[120px] rounded-xl text-white"
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              onClick={handleCreateMission}
              className="bg-primary text-white font-bold h-12 rounded-xl shadow-xl w-full uppercase text-[10px] tracking-widest"
            >
              DISTRIBUIR MISSÃO
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function AdminDashboard() {
  return (
    <Suspense
      fallback={
        <div className="p-12 flex justify-center text-white">
          <Loader2 className="text-primary animate-spin" />
        </div>
      }
    >
      <AdminDashboardContent />
    </Suspense>
  );
}