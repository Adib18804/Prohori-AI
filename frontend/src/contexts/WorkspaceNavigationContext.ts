import { createContext, useContext } from 'react';

export const WorkspaceNavigationContext = createContext<() => void>(() => undefined);

export function useOpenWorkspaceNavigation() {
  return useContext(WorkspaceNavigationContext);
}
