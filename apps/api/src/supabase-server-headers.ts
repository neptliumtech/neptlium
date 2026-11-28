/** PostgREST gateway credentials. Modern secret keys belong in apikey, not in a user JWT header. */
export function supabaseServerHeaders(key: string): Record<string, string> {
  return key.startsWith('sb_secret_')
    ? { apikey: key }
    : { apikey: key, authorization: `Bearer ${key}` };
}
