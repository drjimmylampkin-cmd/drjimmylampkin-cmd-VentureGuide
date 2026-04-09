import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import { setupClientMonitoring } from "@/lib/monitoring";

setupClientMonitoring();

createRoot(document.getElementById("root")!).render(<App />);
