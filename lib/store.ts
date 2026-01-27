import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useContext } from "react";

// Types for the app state
// Available transition types
export const TRANSITION_TYPES = [
  { id: "random", name: "אקראי", icon: "shuffle" },
  { id: "fade", name: "דעיכה", icon: "circle.fill" },
  { id: "slideLeft", name: "החלקה שמאלה", icon: "arrow.left" },
  { id: "slideRight", name: "החלקה ימינה", icon: "arrow.right" },
  { id: "slideUp", name: "החלקה למעלה", icon: "arrow.up" },
  { id: "slideDown", name: "החלקה למטה", icon: "arrow.down" },
  { id: "zoomIn", name: "זום פנימה", icon: "plus.magnifyingglass" },
  { id: "zoomOut", name: "זום החוצה", icon: "minus.magnifyingglass" },
  { id: "wipeLeft", name: "מחיקה שמאלה", icon: "rectangle.lefthalf.filled" },
  { id: "wipeRight", name: "מחיקה ימינה", icon: "rectangle.righthalf.filled" },
  { id: "dissolve", name: "התמוססות", icon: "sparkles" },
] as const;

export type TransitionType = typeof TRANSITION_TYPES[number]["id"];

export interface MediaItem {
  id: string;
  uri: string;
  localUri?: string;
  type: "image" | "video";
  duration?: number;
  width: number;
  height: number;
  creationTime?: number;
  selected: boolean;
  aiScore?: number;
  isBlurry?: boolean;
  hasSmile?: boolean;
  similarityGroup?: string;
  transition?: TransitionType; // Transition effect for this item
}

export interface Project {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  mediaItems: MediaItem[];
  selectedMusic?: string;
  status: "draft" | "processing" | "completed";
  outputUri?: string;
}

export interface AppSettings {
  logoUri?: string;
  defaultMusicId?: string;
}

export interface AppState {
  currentProject: Project | null;
  projects: Project[];
  settings: AppSettings;
}

const STORAGE_KEYS = {
  PROJECTS: "highlight_video_maker_projects",
  SETTINGS: "highlight_video_maker_settings",
  CURRENT_PROJECT: "highlight_video_maker_current_project",
};

// Storage functions
export async function saveProjects(projects: Project[]): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEYS.PROJECTS, JSON.stringify(projects));
}

export async function loadProjects(): Promise<Project[]> {
  const data = await AsyncStorage.getItem(STORAGE_KEYS.PROJECTS);
  return data ? JSON.parse(data) : [];
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
}

export async function loadSettings(): Promise<AppSettings> {
  const data = await AsyncStorage.getItem(STORAGE_KEYS.SETTINGS);
  return data ? JSON.parse(data) : {};
}

export async function saveCurrentProject(project: Project | null): Promise<void> {
  if (project) {
    await AsyncStorage.setItem(STORAGE_KEYS.CURRENT_PROJECT, JSON.stringify(project));
  } else {
    await AsyncStorage.removeItem(STORAGE_KEYS.CURRENT_PROJECT);
  }
}

export async function loadCurrentProject(): Promise<Project | null> {
  const data = await AsyncStorage.getItem(STORAGE_KEYS.CURRENT_PROJECT);
  return data ? JSON.parse(data) : null;
}

// Generate unique ID
export function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

// Create a new project
export function createProject(title: string): Project {
  return {
    id: generateId(),
    title,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    mediaItems: [],
    status: "draft",
  };
}

// Context for app state
export const AppStateContext = createContext<{
  state: AppState;
  dispatch: React.Dispatch<AppAction>;
} | null>(null);

export function useAppState() {
  const context = useContext(AppStateContext);
  if (!context) {
    throw new Error("useAppState must be used within AppStateProvider");
  }
  return context;
}

// Actions
export type AppAction =
  | { type: "SET_CURRENT_PROJECT"; project: Project | null }
  | { type: "UPDATE_CURRENT_PROJECT"; updates: Partial<Project> }
  | { type: "ADD_MEDIA_ITEMS"; items: MediaItem[] }
  | { type: "REMOVE_MEDIA_ITEM"; id: string }
  | { type: "TOGGLE_MEDIA_SELECTION"; id: string }
  | { type: "SET_ALL_SELECTED"; selected: boolean }
  | { type: "UPDATE_MEDIA_ITEM"; id: string; updates: Partial<MediaItem> }
  | { type: "SET_PROJECTS"; projects: Project[] }
  | { type: "ADD_PROJECT"; project: Project }
  | { type: "DELETE_PROJECT"; id: string }
  | { type: "SET_SETTINGS"; settings: AppSettings }
  | { type: "UPDATE_SETTINGS"; updates: Partial<AppSettings> }
  | { type: "REORDER_MEDIA"; fromIndex: number; toIndex: number };

// Reducer
export function appReducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case "SET_CURRENT_PROJECT":
      return { ...state, currentProject: action.project };

    case "UPDATE_CURRENT_PROJECT":
      if (!state.currentProject) return state;
      return {
        ...state,
        currentProject: {
          ...state.currentProject,
          ...action.updates,
          updatedAt: Date.now(),
        },
      };

    case "ADD_MEDIA_ITEMS":
      if (!state.currentProject) return state;
      return {
        ...state,
        currentProject: {
          ...state.currentProject,
          mediaItems: [...state.currentProject.mediaItems, ...action.items],
          updatedAt: Date.now(),
        },
      };

    case "REMOVE_MEDIA_ITEM":
      if (!state.currentProject) return state;
      return {
        ...state,
        currentProject: {
          ...state.currentProject,
          mediaItems: state.currentProject.mediaItems.filter((item) => item.id !== action.id),
          updatedAt: Date.now(),
        },
      };

    case "TOGGLE_MEDIA_SELECTION":
      if (!state.currentProject) return state;
      return {
        ...state,
        currentProject: {
          ...state.currentProject,
          mediaItems: state.currentProject.mediaItems.map((item) =>
            item.id === action.id ? { ...item, selected: !item.selected } : item
          ),
          updatedAt: Date.now(),
        },
      };

    case "SET_ALL_SELECTED":
      if (!state.currentProject) return state;
      return {
        ...state,
        currentProject: {
          ...state.currentProject,
          mediaItems: state.currentProject.mediaItems.map((item) => ({
            ...item,
            selected: action.selected,
          })),
          updatedAt: Date.now(),
        },
      };

    case "UPDATE_MEDIA_ITEM":
      if (!state.currentProject) return state;
      return {
        ...state,
        currentProject: {
          ...state.currentProject,
          mediaItems: state.currentProject.mediaItems.map((item) =>
            item.id === action.id ? { ...item, ...action.updates } : item
          ),
          updatedAt: Date.now(),
        },
      };

    case "SET_PROJECTS":
      return { ...state, projects: action.projects };

    case "ADD_PROJECT":
      return { ...state, projects: [...state.projects, action.project] };

    case "DELETE_PROJECT":
      return {
        ...state,
        projects: state.projects.filter((p) => p.id !== action.id),
      };

    case "SET_SETTINGS":
      return { ...state, settings: action.settings };

    case "UPDATE_SETTINGS":
      return {
        ...state,
        settings: { ...state.settings, ...action.updates },
      };

    case "REORDER_MEDIA":
      if (!state.currentProject) return state;
      const items = [...state.currentProject.mediaItems];
      const [removed] = items.splice(action.fromIndex, 1);
      items.splice(action.toIndex, 0, removed);
      return {
        ...state,
        currentProject: {
          ...state.currentProject,
          mediaItems: items,
          updatedAt: Date.now(),
        },
      };

    default:
      return state;
  }
}

// Initial state
export const initialAppState: AppState = {
  currentProject: null,
  projects: [],
  settings: {},
};
