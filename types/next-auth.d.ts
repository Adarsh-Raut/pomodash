// src/types/next-auth.d.ts
import { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    guest?: { expiresAt: number; workspaceVersion: number };
    user: {
      id: string;
    } & DefaultSession["user"];
  }
}
