import { NextRequest } from "next/server";
import { z } from "zod";
import { requireUser, requireWorkspaceMember, HttpError } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { getStripe, appUrl } from "@/lib/stripe";
import { logger } from "@/lib/logger";
import { Role } from "@/generated/prisma/enums";

export const runtime = "nodejs";

const bodySchema = z.object({
  workspaceId: z.string().min(1),
});

export async function POST(req: NextRequest) {
  try {
    const { userId } = await requireUser();
    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      throw new HttpError(400, parsed.error.issues[0]?.message ?? "Invalid request.");
    }
    const { workspaceId } = parsed.data;

    await requireWorkspaceMember(userId, workspaceId, Role.ADMIN);

    const subscription = await prisma.subscription.findUnique({
      where: { workspaceId },
    });
    if (!subscription?.stripeCustomerId) {
      throw new HttpError(400, "This workspace has no billing account yet.");
    }

    const session = await getStripe().billingPortal.sessions.create({
      customer: subscription.stripeCustomerId,
      return_url: `${appUrl()}/settings/billing`,
    });
    return Response.json({ url: session.url });
  } catch (error) {
    if (error instanceof HttpError) {
      return Response.json({ error: error.message }, { status: error.status });
    }
    logger.error("portal_route_error", error);
    return Response.json(
      { error: "Couldn't open the billing portal. Please try again." },
      { status: 500 },
    );
  }
}
