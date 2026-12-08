// Load .env / .env.local like `next start` does (the worker runs outside Next).
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd(), process.env.NODE_ENV !== "production");
