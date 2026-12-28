import { config } from "dotenv";
import { serve } from "@hono/node-server";
import { app } from "./app.js";

config({ path: "../../.env" });
config();

const port = Number(process.env.API_PORT ?? 4000);

serve(
  {
    fetch: app.fetch,
    port,
  },
  (info) => {
    console.log(`Pelican API listening on http://localhost:${info.port}`);
  },
);
