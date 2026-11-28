"use client";
import { signIn, signOut } from "next-auth/react";

export function SignIn() {
  return <button className="primary" onClick={() => signIn("discord", { callbackUrl: "/dashboard" })}>Sign in with Discord</button>;
}
export function SignOut() {
  return <button onClick={() => signOut({ callbackUrl: "/" })}>Sign out</button>;
}
