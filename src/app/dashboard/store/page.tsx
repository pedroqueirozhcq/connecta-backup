
"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Zap, Gift, Coffee, Pizza, Laptop, PackageCheck, History, Plane, ChevronRight, ShoppingBag, Loader2 } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { useUser, useFirestore, useCollection, useMemoFirebase, useDoc, addDocumentNonBlocking, updateDocumentNonBlocking } from "@/firebase";
import { collection, query, orderBy, doc, where } from "firebase/firestore";

export default function StorePage() {
  const [mounted, setMounted] = useState(false);
  const db = useFirestore();
  const { user } = useUser();
  
  useEffect(() => {
    setMounted(true);
  }, []);

  const userDocRef = useMemoFirebase(() => (!db || !user) ? null : doc(db, "userProfiles", user.uid), [db, user]);
  const { data: profile } = useDoc(userDocRef);

  const rewardsQuery = useMemoFirebase(() => {
    if (!db || !user) return null;
    return query(collection(db, "rewards"), orderBy("cost", "asc"));
  }, [db, user]);
  const { data: rewards } = useCollection(rewardsQuery);

  const [isRedeeming, setIsRedeeming] = useState<string | null>(null);

  const handleRedeem = async (item: any) => {
    if (!profile || profile.coins < item.cost) {
      toast({ variant: "destructive", title: "Saldo Insuficiente", description: `Faltam ₵ ${item.cost - (profile?.coins || 0)} para este resgate.` });
      return;
    }

    setIsRedeeming(item.id);
    const requestId = `req-${Date.now()}`;
    
    // Atualizar saldo do usuário
    updateDocumentNonBlocking(doc(db, "userProfiles", user!.uid), {
      coins: profile.coins - item.cost,
      updatedAt: new Date().toISOString()
    });

    // Registrar solicitação (Coleção de escrita permitida para Leader/Coord)
    addDocumentNonBlocking(collection(db, "rewardRequests"), {
      id: requestId,
      userId: user!.uid,
      userName: profile.fullName || user!.displayName,
      userRole: profile.profileType,
      rewardId: item.id,
      rewardName: item.title,
      rewardCost: item.cost,
      status: "pendente",
      createdAt: new Date().toISOString()
    });

    toast({ title: "Resgate Efetuado! 🎁", description: `Sua solicitação de "${item.title}" foi enviada para processamento.` });
    setIsRedeeming(null);
  };

  if (!mounted) return <div className="p-6 flex items-center justify-center min-h-[400px]"><Loader2 className="w-10 h-10 text-primary animate-spin" /></div>;

  return (
    <div className="space-y-8 animate-in fade-in duration-700 max-w-5xl mx-auto">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 border-b border-white/5 pb-8">
        <div>
          <h1 className="text-3xl font-headline text-white tracking-tighter uppercase">LOJA</h1>
          <p className="text-muted-foreground uppercase text-[9px] font-black tracking-[0.3em] mt-2 opacity-50">Performance convertida em benefícios</p>
        </div>
        
        <div className="bg-white/5 backdrop-blur-2xl px-5 py-2.5 rounded-2xl flex items-center gap-4 border border-white/10 shadow-2xl">
          <div className="p-2 bg-primary/10 rounded-xl">
            <Zap className="w-4 h-4 text-primary fill-primary" />
          </div>
          <div>
            <div className="text-[8px] font-black text-muted-foreground uppercase tracking-widest opacity-60 mb-1">Saldo Disponível</div>
            <div className="text-xl font-black text-white tracking-tighter">₵ {profile?.coins?.toLocaleString('pt-BR') || 0}</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {rewards?.map((r) => (
          <Card key={r.id} className="glass-card border-none hover:translate-y-[-4px] transition-all group flex flex-col h-full rounded-2xl shadow-xl relative overflow-hidden border-t-2 border-logo-gradient">
            <CardHeader className="p-6 pb-2">
              <div className="flex justify-between items-start mb-4">
                <div className="w-10 h-10 bg-white/5 rounded-xl flex items-center justify-center border border-white/5 shadow-lg">
                  <Gift className="w-5 h-5 text-logo-gradient" />
                </div>
                <Badge variant="outline" className="font-black text-xs tracking-tighter px-3 h-6 border-logo-gradient/30 text-logo-gradient">₵ {r.cost.toLocaleString('pt-BR')}</Badge>
              </div>
              <CardTitle className="text-lg font-headline text-white uppercase leading-tight group-hover:text-primary transition-colors">{r.title}</CardTitle>
            </CardHeader>
            
            <CardContent className="px-6 pb-4 flex-1">
              <p className="text-xs text-muted-foreground leading-relaxed italic opacity-70">"{r.description}"</p>
            </CardContent>
            
            <CardFooter className="p-6 pt-0">
              <Button 
                onClick={() => handleRedeem(r)} 
                disabled={isRedeeming === r.id}
                className="w-full bg-logo-gradient hover:opacity-90 text-white font-black h-10 rounded-xl transition-performance uppercase text-[9px] tracking-[0.2em] shadow-lg group/btn"
              >
                {isRedeeming === r.id ? <Loader2 className="w-4 h-4 animate-spin" /> : "Resgatar Item"} <ChevronRight className="w-4 h-4 ml-2 group-hover/btn:translate-x-1 transition-transform" />
              </Button>
            </CardFooter>
          </Card>
        ))}
      </div>

      <div className="pt-10 border-t border-white/5 text-center opacity-40">
        <p className="text-[10px] text-muted-foreground uppercase font-black tracking-[0.3em]">Ambiente de Ativos Sincronizado</p>
      </div>
    </div>
  );
}
