import { QueryClient } from "@tanstack/react-query";
import { useFocusEffect } from "expo-router";
import { useCallback, useRef } from "react";

/**
 * Single client for the whole app, created at module scope so it survives
 * re-renders of the root layout.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      gcTime: 5 * 60_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});


export const useRefreshOnFocus = (refetchFn: () => void) => {
  const firstTimeRef = useRef(true)

  useFocusEffect(useCallback(() => {
    if (firstTimeRef.current) {
      firstTimeRef.current = false;
      return;
    }
    refetchFn();
  }, [refetchFn]));
}
