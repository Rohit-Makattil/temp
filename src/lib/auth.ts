import { supabase } from "./supabase";

export async function signUp(
  email: string,
  password: string
) {
  if (!supabase) {
    console.log("Supabase not configured");
    return;
  }

  return await supabase.auth.signUp({
    email,
    password,
  });
}

export async function signIn(
  email: string,
  password: string
) {
  if (!supabase) {
    console.log("Supabase not configured");
    return;
  }

  return await supabase.auth.signInWithPassword({
    email,
    password,
  });
}

export async function signOut() {
  if (!supabase) return;

  return await supabase.auth.signOut();
}