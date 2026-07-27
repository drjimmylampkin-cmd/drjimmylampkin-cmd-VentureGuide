import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import { setupClientMonitoring } from "@/lib/monitoring";

function activateGoogleFonts(): void {
  const stylesheet = document.querySelector<HTMLLinkElement>(
    "#google-font-stylesheet",
  );

  if (!stylesheet) return;

  const activate = () => {
    stylesheet.media = "all";
  };

  if (stylesheet.sheet) {
    activate();
    return;
  }

  stylesheet.addEventListener("load", activate, { once: true });
}

activateGoogleFonts();
setupClientMonitoring();

createRoot(document.getElementById("root")!).render(<App />);
