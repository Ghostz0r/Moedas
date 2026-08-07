import "react-native-url-polyfill/auto";
import { AppState } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const SUPABASE_PUBLISHABLE_KEY = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;

// Plain @supabase/supabase-js (NOT @supabase/ssr — that package is
// cookie/SSR-specific and has no equivalent in React Native), with
// AsyncStorage-backed session persistence per the api-mobile plan.
export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    storage: AsyncStorage,
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
  },
});

// autoRefreshToken relies on a live JS timer, which React Native suspends
// when the app is backgrounded — without this, the access token silently
// goes stale after the app sits backgrounded past its ~1hr lifetime,
// surfacing as unexplained 401s on resume. Documented Supabase RN gotcha,
// flagged up front in the api-mobile plan.
AppState.addEventListener("change", (state) => {
  if (state === "active") {
    supabase.auth.startAutoRefresh();
  } else {
    supabase.auth.stopAutoRefresh();
  }
});
