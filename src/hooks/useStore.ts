import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { type TeamRole } from "@/lib/teamPermissions";

interface UseStoreResult { store: any | null; role: TeamRole; loading: boolean; isOwner: boolean; loadError: boolean; retry: () => void }

export const useStore = (): UseStoreResult => {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [store, setStore] = useState<any>(null);
  const [role, setRole] = useState<TeamRole>("owner");
  const [loading, setLoading] = useState(true);

  const [loadError, setLoadError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    if (authLoading) return;
    setLoadError(false);
    if (!user) { setStore(null); setLoading(false); navigate("/auth"); return; }
    let alive = true, running = false;
    setLoading(true); setStore(null);
    const key = `storvo:active-store:${user.id}`;
    const fetchStore = async () => {
      if (!alive || running) return;
      running = true;
      try {
        if (alive) setLoadError(false);
        const selected = sessionStorage.getItem(key);
        if (selected) {
          const { data: candidate, error: storeError } = await supabase.from("stores").select("*").eq("id", selected).maybeSingle();
          if (storeError) throw storeError;
          if (!alive) return;
          if (candidate?.user_id === user.id) { setStore(candidate); setRole("owner"); return; }
          const { data: membership, error: memberError } = await (supabase as any).from("team_members").select("store_id, role").eq("user_id", user.id).eq("store_id", selected).eq("status", "active").maybeSingle();
          if (memberError) throw memberError;
          if (!alive) return;
          if (candidate && membership && ["admin","operations","customer_support","developer_support"].includes(membership.role)) { setStore(candidate); setRole(membership.role as TeamRole); return; }
          sessionStorage.removeItem(key); setStore(null);
        }
        const { data: ownedStore, error: ownedError } = await supabase.from("stores").select("*").eq("user_id", user.id).order("created_at", { ascending:false }).limit(1).maybeSingle();
        if (ownedError) throw ownedError;
        if (!alive) return;
        if (ownedStore) { setStore(ownedStore); setRole("owner"); return; }
        const { data: membership, error: memberError } = await (supabase as any).from("team_members").select("store_id, role").eq("user_id", user.id).eq("status", "active").limit(1).maybeSingle();
        if (memberError) throw memberError;
        if (!alive) return;
        if (membership && ["admin","operations","customer_support","developer_support"].includes(membership.role)) {
          const { data: teamStore, error: teamError } = await supabase.from("stores").select("*").eq("id", membership.store_id).maybeSingle();
          if (teamError) throw teamError;
          if (!alive) return;
          if (teamStore) { sessionStorage.setItem(key, membership.store_id); setStore(teamStore); setRole(membership.role as TeamRole); return; }
        }
        setStore(null); navigate("/setup");
      } catch {
        if (alive) setLoadError(true);
      }
      finally { running = false; if (alive) setLoading(false); }
    };
    void fetchStore();
    const refresh = () => void fetchStore();
    window.addEventListener("focus", refresh);
    const timer = window.setInterval(refresh, 30000);
    return () => { alive = false; window.removeEventListener("focus", refresh); window.clearInterval(timer); };
  }, [user?.id, authLoading, navigate, retryCount]);

  return { store, role, loading, isOwner: !!store && role === "owner",
    loadError, retry: () => setRetryCount(count => count + 1) };
};
