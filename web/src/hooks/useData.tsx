import { createContext, useContext } from 'react';
import type { Dataset } from '../lib/loadData';

const DataContext = createContext<Dataset | null>(null);

export const DataProvider = DataContext.Provider;

export function useData(): Dataset {
  const data = useContext(DataContext);
  if (!data) throw new Error('useData needs a DataProvider');
  return data;
}
