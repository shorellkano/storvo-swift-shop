import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Navigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

type Summary = {
  asOf: string;
  accounts: { total: number; verified: number; recent: number };
  sites: {
    total: number; live: number; owners: number; live_free: number; free_owners: number;
    live_pro: number; pro_owners: number; expired_pro: number; inactive_pro: number; unclassified: number;
  };
};

export default function FounderGrowth() {
  const { user, loading } = useAuth();
  const [days, setDays] = useState(30);
  const { data, error, isFetching, refetch } = useQuery<Summary>({
    queryKey: ["founder-growth", user?.id, days],
    enabled: Boolean(user) && !loading,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("founder_growth_summary", { signup_days: days });
      if (error) throw error;
      return data as unknown as Summary;
    },
    retry: false,
    staleTime: 0,
    gcTime: 0,
  });

  if (loading) return <p className="p-6">Checking access…</p>;
  if (!user) return <Navigate to="/auth" replace />;

  const errorCode = (error as { code?: string } | null)?.code;
  return (
    <main className="mx-auto max-w-5xl space-y-6 px-5 py-8 sm:px-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-3xl font-bold">Storvo Growth</h1>
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="signup-period" className="text-sm font-medium">Signup window</label>
          <select id="signup-period" className="rounded-md border bg-background px-3 py-2"
            value={days} onChange={(event) => setDays(Number(event.target.value))}>
            {[7, 30, 90].map((value) => <option key={value} value={value}>Last {value} days</option>)}
          </select>
          <Button variant="outline" disabled={isFetching} onClick={() => void refetch()}>Refresh</Button>
        </div>
      </header>
      {isFetching && <p role="status">Loading counts…</p>}
      {error && <p role="alert">{errorCode === "42501"
        ? "Your account does not have access to Storvo Growth."
        : "Storvo Growth data is unavailable. Try refreshing."}</p>}
      {data && (
        <>
          <section aria-label="Accounts and websites" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {([
              ["Registered accounts", data.accounts.total],
              ["Email-verified accounts", data.accounts.verified],
              ["New accounts in selected window", data.accounts.recent],
              ["Websites created", data.sites.total],
              ["Website owners", data.sites.owners],
              ["Live websites", data.sites.live],
            ] as const).map(([label, count]) => (
              <div key={label} className="rounded-xl border p-4">
                <p className="text-sm text-muted-foreground">{label}</p>
                <p className="mt-1 text-2xl font-semibold">{count.toLocaleString()}</p>
              </div>
            ))}
          </section>
          <section className="rounded-xl border p-4">
            <h2 className="text-lg font-semibold">Live websites by plan</h2>
            <dl className="mt-3 divide-y">
              {([
                ["Free", data.sites.live_free],
                ["Active Pro", data.sites.live_pro],
                ["Expired Pro", data.sites.expired_pro],
                ["Inactive Pro", data.sites.inactive_pro],
                ["Without an active plan record", data.sites.unclassified],
              ] as const).map(([label, count]) => (
                <div key={label} className="flex justify-between gap-4 py-2"><dt>{label}</dt><dd>{count.toLocaleString()}</dd></div>
              ))}
            </dl>
            <p className="mt-3 text-sm text-muted-foreground">
              {data.sites.free_owners.toLocaleString()} owners have live Free sites and {data.sites.pro_owners.toLocaleString()} have live active Pro sites. An owner can appear in both counts.
            </p>
            <p className="mt-2 text-sm text-muted-foreground">Active Pro reflects Storvo subscription status. Payment reconciliation is pending.</p>
          </section>
          <p className="text-xs text-muted-foreground">Updated {new Date(data.asOf).toLocaleString()}</p>
        </>
      )}
    </main>
  );
}
