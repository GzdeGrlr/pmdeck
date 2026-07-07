import NextAuth from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { authConfig } from "@/auth.config";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { logger } from "@/lib/logger";
import { AuditAction, Role } from "@/generated/prisma/enums";

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  adapter: PrismaAdapter(prisma),
  events: {
    /**
     * Every user must belong to a workspace: create a personal workspace
     * (OWNER role) and a FREE subscription on first sign-in.
     */
    async createUser({ user }) {
      if (!user.id) return;
      const firstName = user.name?.trim().split(/\s+/)[0];
      const workspaceName = firstName ? `${firstName}'s Workspace` : "My Workspace";
      try {
        await prisma.workspace.create({
          data: {
            name: workspaceName,
            memberships: {
              create: { userId: user.id, role: Role.OWNER },
            },
            subscription: { create: {} },
          },
        });
      } catch (error) {
        logger.error("workspace_bootstrap_failed", error, { userId: user.id });
      }
    },
    async signIn({ user }) {
      if (!user.id) return;
      const membership = await prisma.membership.findFirst({
        where: { userId: user.id },
        orderBy: { createdAt: "asc" },
      });
      if (membership) {
        await audit({
          workspaceId: membership.workspaceId,
          userId: user.id,
          action: AuditAction.LOGIN,
        });
      }
    },
  },
});
