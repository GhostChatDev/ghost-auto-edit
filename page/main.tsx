// The app alone, without the kit's pages around it: for trying it on a phone as a private page (npm run page).
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/space-grotesk/400.css";
import "@fontsource/space-grotesk/600.css";
import "@fontsource/space-grotesk/700.css";
import "../src/styles/index.css";
import { Problem } from "../src/components/Problem.tsx";
import AutoEdit from "../src/app/index.tsx";

createRoot(document.getElementById("root")!).render(<StrictMode><Problem><AutoEdit /></Problem></StrictMode>);
