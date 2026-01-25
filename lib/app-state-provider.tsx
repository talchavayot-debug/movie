import React, { useReducer, useEffect, ReactNode } from "react";
import {
  AppStateContext,
  appReducer,
  initialAppState,
  loadProjects,
  loadSettings,
  loadCurrentProject,
  saveProjects,
  saveSettings,
  saveCurrentProject,
} from "./store";

interface AppStateProviderProps {
  children: ReactNode;
}

export function AppStateProvider({ children }: AppStateProviderProps) {
  const [state, dispatch] = useReducer(appReducer, initialAppState);

  // Load initial data from storage
  useEffect(() => {
    async function loadData() {
      try {
        const [projects, settings, currentProject] = await Promise.all([
          loadProjects(),
          loadSettings(),
          loadCurrentProject(),
        ]);

        dispatch({ type: "SET_PROJECTS", projects });
        dispatch({ type: "SET_SETTINGS", settings });
        if (currentProject) {
          dispatch({ type: "SET_CURRENT_PROJECT", project: currentProject });
        }
      } catch (error) {
        console.error("Failed to load app data:", error);
      }
    }

    loadData();
  }, []);

  // Save data when state changes
  useEffect(() => {
    saveProjects(state.projects).catch(console.error);
  }, [state.projects]);

  useEffect(() => {
    saveSettings(state.settings).catch(console.error);
  }, [state.settings]);

  useEffect(() => {
    saveCurrentProject(state.currentProject).catch(console.error);
  }, [state.currentProject]);

  return (
    <AppStateContext.Provider value={{ state, dispatch }}>
      {children}
    </AppStateContext.Provider>
  );
}
