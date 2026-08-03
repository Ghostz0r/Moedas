import { createClient } from "@supabase/supabase-js";
import * as dotenv from "dotenv";
dotenv.config({ path: ".env" });
const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});
const { error, count } = await supabase
  .from("transactions")
  .delete({ count: "exact" })
  .like("raw_description", "[seed:demo-2026]%");
if (error) throw error;
console.log("deleted", count, "seeded transactions");
