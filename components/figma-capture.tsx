'use client';

import { useEffect } from 'react';

export function FigmaCapture() {
  useEffect(() => {
    if (process.env.NODE_ENV === 'development') {
      void import('@/lib/figma-capture.js').catch(error => {
        console.warn('[Figma Capture]', error);
      });
    }
  }, []);

  return null;
}
