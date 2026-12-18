import { ClerkProvider } from "@clerk/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App.jsx";
import "./index.css";
import { ThemeProvider, useTheme } from "./lib/theme.jsx";

const PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;

if (!PUBLISHABLE_KEY) {
  console.warn("[clerk] Missing VITE_CLERK_PUBLISHABLE_KEY in Frontend/.env");
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false },
  },
});

function ThemedClerkProvider({ children }) {
  const { theme } = useTheme();

  const appearance =
    theme === "dark"
      ? {
          variables: {
            colorBackground: "#11131A",
            colorForeground: "#F4F5F7",
            colorMutedForeground: "#8A91A5",
            colorMuted: "#181B24",
            colorInput: "#181B24",
            colorInputForeground: "#F4F5F7",
            colorBorder: "#242938",
            colorPrimary: "#14B8A6",
            colorPrimaryForeground: "#042F2E",
            // Core 2 fallback keys
            colorText: "#F4F5F7",
            colorTextSecondary: "#8A91A5",
            colorInputBackground: "#181B24",
            colorInputText: "#F4F5F7",
          },
          elements: {
            headerTitle: { color: "#F4F5F7" },
            headerSubtitle: { color: "#8A91A5" },
            formFieldLabel: { color: "#D1D5DB" },
            dividerText: { color: "#8A91A5" },
            dividerLine: { backgroundColor: "#242938" },
            footerActionText: { color: "#8A91A5" },
            footerActionLink: { color: "#2DD4BF" },
            socialButtonsBlockButton: {
              backgroundColor: "#181B24",
              borderColor: "#242938",
              color: "#F4F5F7",
            },
            socialButtonsBlockButtonText: {
              color: "#F4F5F7",
            },
            formFieldInput: {
              backgroundColor: "#181B24",
              borderColor: "#242938",
              color: "#F4F5F7",
            },
          },
        }
      : {
          variables: {
            colorBackground: "#ffffff",
            colorForeground: "#111827",
            colorText: "#111827",
            colorPrimary: "#2563eb",
          },
        };

  return (
    <ClerkProvider
      publishableKey={PUBLISHABLE_KEY || "pk_test_placeholder"}
      appearance={appearance}
    >
      {children}
    </ClerkProvider>
  );
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <ThemeProvider>
      <ThemedClerkProvider>
        <QueryClientProvider client={queryClient}>
          <BrowserRouter>
            <App />
          </BrowserRouter>
        </QueryClientProvider>
      </ThemedClerkProvider>
    </ThemeProvider>
  </StrictMode>
);
