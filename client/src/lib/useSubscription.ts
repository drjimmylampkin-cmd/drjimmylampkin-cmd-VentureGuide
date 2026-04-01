import { useQuery } from "@tanstack/react-query";

interface SubscriptionStatus {
  isPro: boolean;
}

export function useSubscription() {
  const { data, isLoading } = useQuery<SubscriptionStatus>({
    queryKey: ["/api/auth/pro-status"],
    queryFn: async () => {
      const res = await fetch("/api/auth/pro-status", { credentials: "include" });
      if (!res.ok) return { isPro: false };
      return res.json();
    },
    staleTime: 60_000,
    refetchOnWindowFocus: true,
  });

  return {
    isPro: data?.isPro ?? false,
    isLoading,
  };
}
