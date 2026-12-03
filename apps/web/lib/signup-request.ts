import type { AuthResponse, SignUpWithPasswordCredentials } from "@supabase/supabase-js";

export async function signupRequest(input: SignUpWithPasswordCredentials): Promise<AuthResponse> {
  const response = await fetch("/api/auth/signup", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input),
  });
  const result = await response.json();
  if (!response.ok) throw new Error("Signup request failed");
  return result;
}
