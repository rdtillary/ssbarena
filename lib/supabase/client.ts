import { createBrowserClient } from '@supabase/ssr';

/**
 * Browser Supabase client. Its auth.getUser() answers from the session saved in this browser
 * instead of calling Supabase's auth server on every page: in the browser it only decides what
 * to show, and every read and write is still checked by the database's own rules (RLS) and by
 * the server routes. This removed thousands of auth calls a day from Supabase egress.
 */
export function createClient() {
  const client = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
  const auth = client.auth as any;
  if (!auth.__localGetUser) {
    const remote = auth.getUser.bind(auth);
    auth.__localGetUser = true;
    auth.getUser = async (jwt?: string) => {
      if (jwt) return remote(jwt);
      try {
        const { data, error } = await auth.getSession();
        if (!error) return { data: { user: data?.session?.user ?? null }, error: null };
      } catch {}
      return remote();
    };
  }
  return client;
}
