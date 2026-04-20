"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useReducer,
} from "react";
import type { Dispatch, ReactNode } from "react";

import type { ErrorCode } from "./errors";
import type { Estudio } from "./schema";

export type Density = "compact" | "normal" | "comfortable";
export type View = "empty" | "loading" | "result" | "error";
export type LoadingStage =
  | "receiving"
  | "extracting"
  | "analyzing"
  | "validating"
  | null;

export interface UploadedFile {
  name: string;
  sizeBytes: number;
}

export interface AppState {
  data: Estudio | null;
  view: View;
  loadingStage: LoadingStage;
  errorCode: ErrorCode | null;
  errorDetail: string | null;
  density: Density;
  activeSection: string;
  file: UploadedFile | null;
}

export type AppAction =
  | { type: "SET_DENSITY"; density: Density }
  | { type: "SET_ACTIVE_SECTION"; id: string }
  | { type: "START_UPLOAD"; file: UploadedFile }
  | { type: "SET_STAGE"; stage: LoadingStage }
  | { type: "SET_DATA"; data: Estudio }
  | {
      type: "SET_ERROR";
      code: ErrorCode;
      detail: string | null;
    }
  | { type: "RESET" };

export const TOC_SECTIONS: Array<{ id: string; label: string; roman: string }> = [
  { id: "s-res", label: "Resumen ejecutivo", roman: "I" },
  { id: "s-id", label: "Identificación", roman: "II" },
  { id: "s-trad", label: "Tradición", roman: "III" },
  { id: "s-grav", label: "Gravámenes", roman: "IV" },
  { id: "s-lim", label: "Limitaciones", roman: "V" },
  { id: "s-caut", label: "Medidas cautelares", roman: "VI" },
  { id: "s-fals", label: "Falsa tradición", roman: "VII" },
  { id: "s-conc", label: "Conclusión", roman: "VIII" },
  { id: "s-firma", label: "Firma", roman: "IX" },
];

const DENSITY_KEY = "titula_density";

function reducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case "SET_DENSITY":
      return { ...state, density: action.density };
    case "SET_ACTIVE_SECTION":
      return { ...state, activeSection: action.id };
    case "START_UPLOAD":
      return {
        ...state,
        view: "loading",
        loadingStage: "receiving",
        file: action.file,
        errorCode: null,
        errorDetail: null,
      };
    case "SET_STAGE":
      return { ...state, loadingStage: action.stage };
    case "SET_DATA":
      return {
        ...state,
        data: action.data,
        view: "result",
        loadingStage: null,
        errorCode: null,
        errorDetail: null,
      };
    case "SET_ERROR":
      return {
        ...state,
        view: "error",
        loadingStage: null,
        errorCode: action.code,
        errorDetail: action.detail,
      };
    case "RESET":
      return {
        ...state,
        view: state.data ? "result" : "empty",
        loadingStage: null,
        errorCode: null,
        errorDetail: null,
        file: null,
      };
    default:
      return state;
  }
}

interface AppContextValue {
  state: AppState;
  dispatch: Dispatch<AppAction>;
}

const AppContext = createContext<AppContextValue | null>(null);

interface ProviderProps {
  initialData: Estudio | null;
  children: ReactNode;
}

export function AppProvider({ initialData, children }: ProviderProps) {
  const [state, dispatch] = useReducer(reducer, {
    data: initialData,
    view: initialData ? "result" : "empty",
    loadingStage: null,
    errorCode: null,
    errorDetail: null,
    density: "normal",
    activeSection: TOC_SECTIONS[0].id,
    file: null,
  });

  useEffect(() => {
    try {
      const saved = localStorage.getItem(DENSITY_KEY);
      if (saved === "compact" || saved === "comfortable" || saved === "normal") {
        dispatch({ type: "SET_DENSITY", density: saved });
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(DENSITY_KEY, state.density);
    } catch {
      // ignore
    }
  }, [state.density]);

  const value = useMemo(() => ({ state, dispatch }), [state]);
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
