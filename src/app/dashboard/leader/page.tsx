
"use client";

import { useState, Suspense, useEffect, useMemo, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Camera, Zap, ClipboardList, Loader2, Clock, Calendar, MessageSquare, Send, CheckCircle2, UploadCloud, FileUp, Target, Activity, ShieldCheck, AlertTriangle } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "@/hooks/use-toast";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useUser, useFirestore, useFirebase, useCollection, useMemoFirebase, useDoc, updateDocumentNonBlocking } from "@/firebase";
import { collection, query, orderBy, doc, where } from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { format, addMinutes, differenceInMinutes, isAfter } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { chatService, Message } from "@/services/chatService";
import { analyticsService, AnalyticsStats } from "@/services/analyticsService";
import { diagnosisService, OperationalDiagnosis } from "@/services/diagnosisService";
import { missionsService } from "@/services/missions.service";

function StatusBadge({ a }: { a: any }) {
  const status = String(a.status || "").toLowerCase();
  const totalMinutes = parseInt(a.urgency) || 180;
  const deadline = addMinutes(new Date(a.createdAt), totalMinutes);
  const isConcluded = ["concluída", "avaliada", "revisão admin", "finalizada"].includes(status);
  const isExpired = !isConcluded && isAfter(new Date(), deadline);

  if (status === "concluída" || status === "finalizada") 
    return <Badge className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20 text-[8px] font-black uppercase">CONCLUÍDA</Badge>;
  if (status === "avaliada") 
    return <Badge className="bg-purple-500/10 text-purple-500 border-purple-500/20 text-[8px] font-black uppercase">AVALIADA</Badge>;
  if (status === "revisão admin") 
    return <Badge className="bg-blue-500/10 text-blue-500 border-blue-500/20 text-[8px] font-black uppercase">REVISÃO ADMIN</Badge>;
  if (isExpired) 
    return <Badge className="bg-red-500/10 text-red-500 border-red-500/20 text-[8px] font-black uppercase">EXPIRADA</Badge>;
  
  return <Badge className="bg-orange-500/10 text-orange-500 border-orange-500/20 text-[8px] font-black uppercase">EM ANDAMENTO</Badge>;
}

function CountdownTimer({ createdAt, urgency, status }: { createdAt: string; urgency: string; status: string }) {
  const [timeLeft, setTimeLeft] = useState<string>("");
  const isConcluded = ["concluída", "avaliada", "revisão admin", "finalizada"].includes(String(status || "").toLowerCase());

  useEffect(() => {
    if (isConcluded) return;
    const updateTimer = () => {
      const totalMinutes = parseInt(urgency) || 180;
      const deadline = addMinutes(new Date(createdAt), totalMinutes);
      const now = new Date();
      if (isAfter(now, deadline)) { setTimeLeft("EXPIRADA"); return; }
      const diff = differenceInMinutes(deadline, now);
      setTimeLeft(`${Math.floor(diff / 60)}h ${diff % 60}m restantes`);
    };
    updateTimer();
    const interval = setInterval(updateTimer, 60000);
    return () => clearInterval(interval);
  }, [createdAt, urgency, status, isConcluded]);

  if (isConcluded) return (<span className="text-emerald-500 font-black flex items-center gap-1 text-[9px] uppercase"><CheckCircle2 className="w-3 h-3" /> SINCRONIZADA</span>);
  return (<span className={`font-black flex items-center gap-1 text-[9px] ${timeLeft === "EXPIRADA" ? "text-red-500" : "text-primary"}`}><Clock className="w-3 h-3" /> {timeLeft || "---"}</span>);
}

function LeaderDashboardContent() {
  const [mounted, setMounted] = useState(false);
  const db = useFirestore();
  const { storage } = useFirebase();
  const { user, isUserLoading } = useUser();
  const searchParams = useSearchParams();
  const currentTab = searchParams.get("tab") || "missions";
  
  const [assignments, setAssignments] = useState<any[]>([]);
  const [isMissionsLoading, setIsMissionsLoading] = useState(true);
  
  const [isSubmitDialogOpen, setIsSubmitDialogOpen] = useState(false);
  const [selectedAssignment, setSelectedAssignment] = useState<any>(null);
  const [proofDescription, setProofDescription] = useState("");
  const [attachedFiles, setAttachedFiles] = useState<File[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => { setMounted(true); }, []);

  const userDocRef = useMemoFirebase(() => (!db || !user) ? null : doc(db, "userProfiles", user.uid), [db, user]);
  const { data: profile } = useDoc(userDocRef);

  useEffect(() => {
    if (db && user) {
      const unsub = missionsService.subscribeUserAssignments(db, user.uid, (data) => {
        setAssignments(data);
        setIsMissionsLoading(false);
      });
      return () => unsub();
    }
  }, [db, user]);

  const handleConfirmSubmission = async () => {
    if (!selectedAssignment || !user || !profile || !storage) return;
    if (!proofDescription.trim() || attachedFiles.length === 0) return toast({ variant: "destructive", title: "Obrigatório" });

    setIsSubmitting(true);
    try {
      const file = attachedFiles[0];
      const storageRef = ref(storage, `missions/${selectedAssignment.missionId}/assignments/${selectedAssignment.id}/${file.name}`);
      const uploadResult = await uploadBytes(storageRef, file);
      const downloadUrl = await getDownloadURL(uploadResult.ref);

      const timestamp = new Date().toISOString();
      await updateDocumentNonBlocking(doc(db, "missionAssignments", selectedAssignment.id), {
        status: "Concluída",
        reportText: proofDescription,
        attachmentUrl: downloadUrl,
        attachmentName: file.name,
        submittedAt: timestamp,
        updatedAt: timestamp
      });

      toast({ title: "Missão Individual Enviada!" });
      setIsSubmitDialogOpen(false);
    } catch (e) { toast({ variant: "destructive", title: "Falha" }); }
    finally { setIsSubmitting(false); }
  };

  if (!mounted || (isUserLoading && !user)) return null;

  return (
    <div className="w-full space-y-8 animate-in slide-in-from-bottom-4 duration-700 h-full flex flex-col min-h-0 text-foreground">
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 border-b border-white/5 pb-6">
        <div><h1 className="text-2xl font-headline text-white uppercase tracking-tight">MINHAS MISSÕES</h1><p className="text-muted-foreground text-[10px] uppercase tracking-widest font-black opacity-60">OPERADOR: {profile?.fullName?.toUpperCase()}</p></div>
        <div className="bg-white/5 px-6 py-2 rounded-xl border border-primary/20 shadow-lg"><Zap className="w-4 h-4 text-primary fill-primary inline mr-2" /><span className="text-white font-black text-sm">₵ {profile?.coins || 0}</span></div>
      </div>

      <Tabs value={currentTab} className="w-full flex-1 flex flex-col min-h-0">
        <TabsList className="hidden"><TabsTrigger value="missions">Missões</TabsTrigger></TabsList>

        <TabsContent value="missions" className="space-y-6 flex-1 overflow-y-auto pr-2">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {isMissionsLoading ? (<div className="col-span-full flex justify-center p-12"><Loader2 className="w-10 h-10 animate-spin text-primary" /></div>) : assignments.map((a) => (
              <Card key={a.id} className="bg-card border-none border-l-4 border-primary shadow-xl flex flex-col h-full">
                <CardHeader className="py-4 px-5 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-[9px] text-muted-foreground uppercase font-black">{format(new Date(a.createdAt), "dd/MM HH:mm", { locale: ptBR })}</span>
                    <StatusBadge a={a} />
                  </div>
                  <CardTitle className="text-base font-headline text-white line-clamp-2">{a.missionTitle}</CardTitle>
                  <div className="text-primary font-black text-xs">₵ {a.reward}</div>
                </CardHeader>
                <CardContent className="space-y-4 pb-4 px-5 flex-grow">
                  <p className="text-xs text-muted-foreground line-clamp-2 opacity-80">"{a.missionDescription}"</p>
                  <div className="mt-auto bg-white/5 p-3 rounded-xl border border-white/5">
                    <div className="flex justify-between items-center mb-3">
                      <CountdownTimer createdAt={a.createdAt} urgency={a.urgency} status={a.status} />
                      <Badge variant="outline" className="text-[8px] text-primary border-primary/50">{a.urgency}m</Badge>
                    </div>
                    {["em andamento", "pendente"].includes(String(a.status || "").toLowerCase()) ? (
                      <Button onClick={() => { setSelectedAssignment(a); setIsSubmitDialogOpen(true); }} className="bg-primary text-white font-black w-full h-8 rounded-lg text-[9px] uppercase">ENVIAR EVIDÊNCIAS</Button>
                    ) : (
                      <Badge className="bg-green-500/10 text-green-500 border-none text-[8px] font-black uppercase w-full py-2 justify-center">REGISTRO FINALIZADO</Badge>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
            {!isMissionsLoading && assignments.length === 0 && (
              <div className="col-span-full p-12 text-center bg-white/5 border border-dashed border-white/10 rounded-2xl opacity-40 uppercase font-black text-[10px]">
                Nenhuma missão vinculada ao seu perfil.
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>

      <Dialog open={isSubmitDialogOpen} onOpenChange={setIsSubmitDialogOpen}>
        <DialogContent className="bg-card border-white/10 text-white rounded-3xl">
          <DialogHeader><DialogTitle className="text-xl font-headline flex items-center gap-3 uppercase tracking-tighter"><UploadCloud className="w-6 h-6 text-primary" /> Transmitir Protocolo</DialogTitle><DialogDescription className="text-[10px] uppercase font-black opacity-50">Atribuição Individual: {selectedAssignment?.missionTitle}</DialogDescription></DialogHeader>
          <div className="p-6 space-y-6">
            <div className="space-y-3"><Label className="text-[9px] font-black uppercase opacity-60">Evidência (Obrigatório)</Label><div className="flex gap-3"><label className="flex-1 flex flex-col items-center gap-3 p-6 rounded-2xl border-2 border-dashed border-primary/20 bg-primary/5 cursor-pointer"><Camera className="w-6 h-6 text-primary" /><span className="text-[9px] font-black uppercase">Foto</span><input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files && setAttachedFiles(Array.from(e.target.files))} /></label></div></div>
            <div className="space-y-2"><Label className="text-[9px] font-black uppercase opacity-60">Relatório</Label><Textarea placeholder="Descreva sua execução..." className="bg-secondary/50 border-white/5 min-h-[120px] rounded-2xl p-4" value={proofDescription} onChange={(e) => setProofDescription(e.target.value)} /></div>
          </div>
          <DialogFooter><Button onClick={handleConfirmSubmission} disabled={isSubmitting} className="w-full bg-primary text-white font-black h-12 rounded-xl">{isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : "TRANSMITIR AGORA"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function LeaderDashboard() {
  return (<Suspense fallback={<div className="p-12 flex justify-center"><Loader2 className="w-10 h-10 animate-spin text-primary" /></div>}><LeaderDashboardContent /></Suspense>);
}
