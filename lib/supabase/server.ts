import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { cookies } from 'next/headers';

/**
 * Server Supabase client. Its auth.getUser() checks the sign-in token here on the server
 * (the token is signed with the project's ES256 key, whose public key is fetched once and
 * kept), instead of asking Supabase's auth server on every request: those calls were the
 * biggest single source of Supabase egress (about 15,000 a day). Tokens last one hour.
 * Use getFullUser() where fields outside the token are needed (created_at, email_confirmed_at).
 */
export function createServerSupabase() {
  const cookieStore = cookies();
  const client = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Ignored inside Server Components
          }
        },
      },
    }
  );

  const auth = client.auth as any;
  const remoteGetUser = auth.getUser.bind(auth);
  auth.__remoteGetUser = remoteGetUser;
  auth.getUser = async (jwt?: string) => {
    if (jwt) return remoteGetUser(jwt);
    try {
      const { data, error } = await auth.getClaims();
      const c = data?.claims;
      if (!error && c?.sub) {
        return {
          data: {
            user: {
              id: c.sub,
              aud: c.aud,
              role: c.role,
              email: c.email,
              phone: c.phone,
              app_metadata: c.app_metadata || {},
              user_metadata: c.user_metadata || {},
              is_anonymous: Boolean(c.is_anonymous),
            },
          },
          error: null,
        };
      }
      if (!data && !error) return { data: { user: null }, error: null }; // not signed in
    } catch {}
    return remoteGetUser();
  };
  return client;
}

/** The full user from Supabase's auth server (one network call). Only where token fields are not enough. */
export function getFullUser(client: ReturnType<typeof createServerSupabase>) {
  return (client.auth as any).__remoteGetUser() as ReturnType<typeof client.auth.getUser>;
}
