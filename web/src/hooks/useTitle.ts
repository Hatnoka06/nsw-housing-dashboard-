import { useEffect } from 'react';

export function useTitle(title: string) {
  useEffect(() => {
    document.title = `${title} | NSW Housing Dashboard`;
  }, [title]);
}
