import React, { createContext, useState, useContext } from "react";

export type Theme = "light" | "dark";

export interface ThemeContextType {
  theme: Theme;
  toggleTheme: () => void;
  colors: {
    background: string;
    surface: string;
    text: string;
    textSecondary: string;
    border: string;
    primary: string;
    blue: string;
    red: string;
    green: string;
    yellow: string;
    purple: string;
    primaryLight: string;
    redLight: string;
    greenLight: string;
    yellowLight: string;
    purpleLight: string;
  };
}

export const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

const lightColors = {
  background: "#f3f4f6",
  surface: "#ffffff",
  text: "#000000",
  textSecondary: "#666666",
  border: "#e5e7eb",
  primary: "#2563eb",
  blue: "#2563eb",
  red: "#dc2626",
  green: "#16a34a",
  yellow: "#ca8a04",
  purple: "#7c3aed",
  primaryLight: "#dbeafe",
  redLight: "#fecaca",
  greenLight: "#bbf7d0",
  yellowLight: "#fef08a",
  purpleLight: "#e9d5ff",
};

const darkColors = {
  background: "#0f172a",
  surface: "#1e293b",
  text: "#f1f5f9",
  textSecondary: "#cbd5e1",
  border: "#334155",
  primary: "#3b82f6",
  blue: "#3b82f6",
  red: "#ef4444",
  green: "#22c55e",
  yellow: "#eab308",
  purple: "#a855f7",
  primaryLight: "#1e3a8a",
  redLight: "#7f1d1d",
  greenLight: "#166534",
  yellowLight: "#713f12",
  purpleLight: "#581c87",
};

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<Theme>("light");

  const toggleTheme = () => {
    setTheme((prev) => (prev === "light" ? "dark" : "light"));
  };

  const colors = theme === "light" ? lightColors : darkColors;

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, colors }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within ThemeProvider");
  }
  return context;
}
