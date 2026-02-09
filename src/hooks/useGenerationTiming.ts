import { useEffect, useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Generation } from "@/lib/api";

interface TimingStats {
  voice: { avg: number; min: number; max: number; count: number };
  faceSwap: { avg: number; min: number; max: number; count: number };
  lipSync: { avg: number; min: number; max: number; count: number };
  finalize: { avg: number; min: number; max: number; count: number };
}

// Default fallback times (seconds)
const DEFAULT_TIMING: TimingStats = {
  voice: { avg: 8, min: 5, max: 15, count: 0 },
  faceSwap: { avg: 120, min: 60, max: 180, count: 0 },
  lipSync: { avg: 90, min: 45, max: 150, count: 0 },
  finalize: { avg: 15, min: 10, max: 30, count: 0 },
};

export const useGenerationTiming = () => {
  const [completedGenerations, setCompletedGenerations] = useState<Generation[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Fetch completed generations with timing data
  useEffect(() => {
    const fetchTimingData = async () => {
      try {
        const { data, error } = await supabase
          .from('generations')
          .select('*')
          .eq('status', 'completed')
          .not('voice_started_at', 'is', null)
          .not('finalize_completed_at', 'is', null)
          .order('created_at', { ascending: false })
          .limit(20); // Use last 20 completed generations for averaging

        if (error) {
          console.warn('Failed to fetch timing data:', error);
          return;
        }

        setCompletedGenerations(data || []);
      } catch (err) {
        console.warn('Error fetching timing data:', err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchTimingData();
  }, []);

  // Calculate timing statistics from completed generations
  const timingStats = useMemo((): TimingStats => {
    if (completedGenerations.length === 0) {
      return DEFAULT_TIMING;
    }

    const calculateStats = (durations: number[]) => {
      if (durations.length === 0) {
        return { avg: 0, min: 0, max: 0, count: 0 };
      }
      const sum = durations.reduce((a, b) => a + b, 0);
      return {
        avg: Math.round(sum / durations.length),
        min: Math.min(...durations),
        max: Math.max(...durations),
        count: durations.length,
      };
    };

    const voiceDurations: number[] = [];
    const faceSwapDurations: number[] = [];
    const lipSyncDurations: number[] = [];
    const finalizeDurations: number[] = [];

    completedGenerations.forEach((gen) => {
      // Voice duration
      if (gen.voice_started_at && gen.voice_completed_at) {
        const duration = Math.round(
          (new Date(gen.voice_completed_at).getTime() - 
           new Date(gen.voice_started_at).getTime()) / 1000
        );
        if (duration > 0 && duration < 300) { // Sanity check: max 5 min
          voiceDurations.push(duration);
        }
      }

      // Face swap duration
      if (gen.face_swap_started_at && gen.face_swap_completed_at) {
        const duration = Math.round(
          (new Date(gen.face_swap_completed_at).getTime() - 
           new Date(gen.face_swap_started_at).getTime()) / 1000
        );
        if (duration > 0 && duration < 600) { // Sanity check: max 10 min
          faceSwapDurations.push(duration);
        }
      }

      // Lip sync duration
      if (gen.lip_sync_started_at && gen.lip_sync_completed_at) {
        const duration = Math.round(
          (new Date(gen.lip_sync_completed_at).getTime() - 
           new Date(gen.lip_sync_started_at).getTime()) / 1000
        );
        if (duration > 0 && duration < 600) { // Sanity check: max 10 min
          lipSyncDurations.push(duration);
        }
      }

      // Finalize duration
      if (gen.finalize_started_at && gen.finalize_completed_at) {
        const duration = Math.round(
          (new Date(gen.finalize_completed_at).getTime() - 
           new Date(gen.finalize_started_at).getTime()) / 1000
        );
        if (duration > 0 && duration < 120) { // Sanity check: max 2 min
          finalizeDurations.push(duration);
        }
      }
    });

    return {
      voice: voiceDurations.length > 0 
        ? calculateStats(voiceDurations) 
        : DEFAULT_TIMING.voice,
      faceSwap: faceSwapDurations.length > 0 
        ? calculateStats(faceSwapDurations) 
        : DEFAULT_TIMING.faceSwap,
      lipSync: lipSyncDurations.length > 0 
        ? calculateStats(lipSyncDurations) 
        : DEFAULT_TIMING.lipSync,
      finalize: finalizeDurations.length > 0 
        ? calculateStats(finalizeDurations) 
        : DEFAULT_TIMING.finalize,
    };
  }, [completedGenerations]);

  // Get step estimates for DetailedProgress component
  const getStepEstimates = useMemo((): Array<{ id: number; estimatedSeconds: number; confidence: 'high' | 'medium' | 'low' }> => {
    return [
      { 
        id: 0, 
        estimatedSeconds: timingStats.voice.avg,
        confidence: timingStats.voice.count > 3 ? 'high' : timingStats.voice.count > 0 ? 'medium' : 'low',
      },
      { 
        id: 1, 
        estimatedSeconds: timingStats.faceSwap.avg,
        confidence: timingStats.faceSwap.count > 3 ? 'high' : timingStats.faceSwap.count > 0 ? 'medium' : 'low',
      },
      { 
        id: 2, 
        estimatedSeconds: timingStats.lipSync.avg,
        confidence: timingStats.lipSync.count > 3 ? 'high' : timingStats.lipSync.count > 0 ? 'medium' : 'low',
      },
      { 
        id: 3, 
        estimatedSeconds: timingStats.finalize.avg,
        confidence: timingStats.finalize.count > 3 ? 'high' : timingStats.finalize.count > 0 ? 'medium' : 'low',
      },
    ];
  }, [timingStats]);

  return {
    timingStats,
    isLoading,
    hasHistoricalData: completedGenerations.length > 0,
    dataPoints: completedGenerations.length,
    getStepEstimates,
  };
};
