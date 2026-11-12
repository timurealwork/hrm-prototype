'use client';

import { createContext, useContext, useEffect, type Dispatch, type SetStateAction } from 'react';

export const InsidePageBackContext = createContext<Dispatch<SetStateAction<(() => void) | null>> | null>(null);

/** Keeps the shared HeaderInside back button attached to the page's unsaved-change guard. */
export function useInsidePageBack(onBack: () => void) {
  const setBack = useContext(InsidePageBackContext);
  useEffect(() => {
    setBack?.(() => onBack);
    return () => setBack?.(null);
  }, [onBack, setBack]);
}
