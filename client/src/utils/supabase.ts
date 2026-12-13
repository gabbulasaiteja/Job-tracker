import { createClient } from "@supabase/supabase-js";

const supabaseUrl =
  import.meta.env.VITE_SUPABASE_URL || "https://gxhqrlvxhdpgffjxawpc.supabase.co";
const supabaseKey =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  "sb_publishable_ayWTBwUgRj77SYqfPy2w8A_x8y0fhZZ";

export const supabase = createClient(supabaseUrl, supabaseKey);
