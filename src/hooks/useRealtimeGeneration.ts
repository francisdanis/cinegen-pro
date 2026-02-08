import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Generation } from "@/lib/api";

interface RealtimeGenerationState {
  generation: Generation | null;
  isSubscribed: boolean;
}

export const useRealtimeGeneration = (generationId: string | null) => {
  const [state, setState] = useState<RealtimeGenerationState>({
    generation: null,
    isSubscribed: false,
  });

  useEffect(() => {
    if (!generationId) {
      setState({ generation: null, isSubscribed: false });
      return;
    }

    // Fetch initial generation state
    const fetchGeneration = async () => {
      const { data, error } = await supabase
        .from("generations")
        .select(`
          *,
          persona:personas(*),
          template:templates(*)
        `)
        .eq("id", generationId)
        .single();

      if (!error && data) {
        setState((prev) => ({ ...prev, generation: data as Generation }));
      }
    };

    fetchGeneration();

    // Subscribe to realtime updates
    const channel = supabase
      .channel(`generation-${generationId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "generations",
          filter: `id=eq.${generationId}`,
        },
        (payload) => {
          console.log("Realtime update received:", payload.new);
          setState((prev) => ({
            ...prev,
            generation: {
              ...prev.generation,
              ...payload.new,
            } as Generation,
          }));
        }
      )
      .subscribe((status) => {
        setState((prev) => ({
          ...prev,
          isSubscribed: status === "SUBSCRIBED",
        }));
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [generationId]);

  return state;
};

// Hook to list all generations with realtime updates
export const useRealtimeGenerations = (userId: string | null) => {
  const [generations, setGenerations] = useState<Generation[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchGenerations = useCallback(async () => {
    if (!userId) return;

    const { data, error } = await supabase
      .from("generations")
      .select(`
        *,
        persona:personas(*),
        template:templates(*)
      `)
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (!error && data) {
      setGenerations(data as Generation[]);
    }
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    if (!userId) {
      setGenerations([]);
      setLoading(false);
      return;
    }

    fetchGenerations();

    // Subscribe to all changes for this user's generations
    const channel = supabase
      .channel(`user-generations-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "generations",
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          console.log("Generations realtime update:", payload);
          
          if (payload.eventType === "INSERT") {
            // Add new generation to the list
            setGenerations((prev) => [payload.new as Generation, ...prev]);
          } else if (payload.eventType === "UPDATE") {
            // Update existing generation
            setGenerations((prev) =>
              prev.map((gen) =>
                gen.id === payload.new.id
                  ? { ...gen, ...payload.new }
                  : gen
              )
            );
          } else if (payload.eventType === "DELETE") {
            // Remove deleted generation
            setGenerations((prev) =>
              prev.filter((gen) => gen.id !== payload.old.id)
            );
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, fetchGenerations]);

  return { generations, loading, refetch: fetchGenerations };
};
