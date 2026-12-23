import { Router, type Request, type Response } from "express";
import { prisma } from "@flowboard/database";
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from "@flowboard/shared";
import { env, isGoogleOAuthConfigured } from "../config/env";
import {
  generateOpaqueToken,
  hashPassword,
  hashToken,
  signSessionToken,
  verifyPassword,
} from "../lib/crypto";
import {
  sendPasswordResetEmail,
  sendVerificationEmail,
} from "../lib/mailer";
import {
  clearSessionCookie,
  requireAuth,
  setSessionCookie,
} from "../middleware/auth";

export const authRouter = Router();

const SESSION_TTL_SECONDS = env.SESSION_TTL_DAYS * 24 * 60 * 60;
const OAUTH_STATE_COOKIE = "fb_oauth_state";

function sanitizeUser(user: {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  emailVerifiedAt: Date | null;
  themePreference: string;
}) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    avatarUrl: user.avatarUrl,
    emailVerified: Boolean(user.emailVerifiedAt),
    themePreference: user.themePreference,
  };
}

authRouter.post("/register", async (req: Request, res: Response, next) => {
  try {
    const input = registerSchema.parse(req.body);
    const existing = await prisma.user.findUnique({
      where: { email: input.email },
      select: { id: true },
    });

    if (existing) {
      res.status(409).json({ error: "An account with this email already exists" });
      return;
    }

    const passwordHash = await hashPassword(input.password);
    const rawVerifyToken = generateOpaqueToken(32);
    const verifyExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    const user = await prisma.user.create({
      data: {
        name: input.name,
        email: input.email,
        passwordHash,
        emailVerifyTokenHash: hashToken(rawVerifyToken),
        emailVerifyExpiresAt: verifyExpiresAt,
      },
      select: {
        id: true,
        email: true,
        name: true,
        avatarUrl: true,
        emailVerifiedAt: true,
        themePreference: true,
      },
    });

    await sendVerificationEmail(user.email, rawVerifyToken);

    const sessionToken = signSessionToken(
      { sub: user.id, email: user.email },
      env.SESSION_SECRET,
      SESSION_TTL_SECONDS
    );
    setSessionCookie(res, sessionToken);

    res.status(201).json({
      user: sanitizeUser(user),
      requiresOnboarding: true,
      message: "Account created. Check your inbox to verify your email.",
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post("/login", async (req: Request, res: Response, next) => {
  try {
    const input = loginSchema.parse(req.body);
    const user = await prisma.user.findFirst({
      where: { email: input.email, deletedAt: null },
      select: {
        id: true,
        email: true,
        name: true,
        passwordHash: true,
        avatarUrl: true,
        emailVerifiedAt: true,
        themePreference: true,
        workspaceMembers: {
          where: { workspace: { deletedAt: null } },
          select: {
            role: true,
            workspace: { select: { id: true, name: true, slug: true } },
          },
          orderBy: { joinedAt: "asc" },
        },
      },
    });

    const valid = user
      ? await verifyPassword(input.password, user.passwordHash)
      : false;

    if (!user || !valid) {
      res.status(401).json({ error: "Invalid email or password" });
      return;
    }

    const sessionToken = signSessionToken(
      { sub: user.id, email: user.email },
      env.SESSION_SECRET,
      SESSION_TTL_SECONDS
    );
    setSessionCookie(res, sessionToken);

    res.json({
      user: sanitizeUser(user),
      workspaces: user.workspaceMembers.map((m) => ({
        ...m.workspace,
        role: m.role,
      })),
      requiresOnboarding: user.workspaceMembers.length === 0,
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post("/logout", (_req: Request, res: Response) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});

authRouter.get("/me", requireAuth, async (req: Request, res: Response, next) => {
  try {
    const memberships = await prisma.workspaceMember.findMany({
      where: {
        userId: req.user!.id,
        workspace: { deletedAt: null },
      },
      select: {
        role: true,
        workspace: {
          select: { id: true, name: true, slug: true, teamSize: true, purpose: true },
        },
      },
      orderBy: { joinedAt: "asc" },
    });

    res.json({
      user: sanitizeUser(req.user!),
      workspaces: memberships.map((m) => ({
        ...m.workspace,
        role: m.role,
      })),
      requiresOnboarding: memberships.length === 0,
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post("/verify-email", async (req: Request, res: Response, next) => {
  try {
    const { token } = verifyEmailSchema.parse(req.body);
    const tokenHash = hashToken(token);

    const user = await prisma.user.findFirst({
      where: {
        emailVerifyTokenHash: tokenHash,
        emailVerifyExpiresAt: { gt: new Date() },
        deletedAt: null,
      },
      select: { id: true },
    });

    if (!user) {
      res.status(400).json({ error: "Verification link is invalid or expired" });
      return;
    }

    await prisma.user.update({
      where: { id: user.id },
      data: {
        emailVerifiedAt: new Date(),
        emailVerifyTokenHash: null,
        emailVerifyExpiresAt: null,
      },
    });

    res.json({ ok: true, message: "Email verified successfully" });
  } catch (err) {
    next(err);
  }
});

authRouter.post("/forgot-password", async (req: Request, res: Response, next) => {
  try {
    const { email } = forgotPasswordSchema.parse(req.body);
    const user = await prisma.user.findFirst({
      where: { email, deletedAt: null },
      select: { id: true, email: true },
    });

    if (user) {
      const rawToken = generateOpaqueToken(32);
      await prisma.user.update({
        where: { id: user.id },
        data: {
          resetTokenHash: hashToken(rawToken),
          resetTokenExpiresAt: new Date(Date.now() + 60 * 60 * 1000),
        },
      });
      await sendPasswordResetEmail(user.email, rawToken);
    }

    // Enumeration-safe response
    res.json({
      ok: true,
      message:
        "If an account exists for that email, a password reset link has been sent.",
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post("/reset-password", async (req: Request, res: Response, next) => {
  try {
    const { token, password } = resetPasswordSchema.parse(req.body);
    const tokenHash = hashToken(token);

    const user = await prisma.user.findFirst({
      where: {
        resetTokenHash: tokenHash,
        resetTokenExpiresAt: { gt: new Date() },
        deletedAt: null,
      },
      select: { id: true },
    });

    if (!user) {
      res.status(400).json({ error: "Password reset link is invalid or expired" });
      return;
    }

    const passwordHash = await hashPassword(password);
    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
        resetTokenHash: null,
        resetTokenExpiresAt: null,
      },
    });

    res.json({ ok: true, message: "Password updated. You can now sign in." });
  } catch (err) {
    next(err);
  }
});

authRouter.get("/google", (_req: Request, res: Response) => {
  if (!isGoogleOAuthConfigured) {
    res.status(501).json({
      error:
        "Google OAuth is not configured on this server. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.",
    });
    return;
  }

  const state = generateOpaqueToken(24);
  res.cookie(OAUTH_STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: env.NODE_ENV === "production",
    maxAge: 10 * 60 * 1000,
    path: "/api/auth/google",
  });

  const redirectUri = `${env.API_PUBLIC_URL}/api/auth/google/callback`;
  const params = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state,
    prompt: "select_account",
  });

  res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
});

authRouter.get("/google/callback", async (req: Request, res: Response, next) => {
  try {
    if (!isGoogleOAuthConfigured) {
      res.redirect(`${env.WEB_APP_URL}/login?error=oauth_unconfigured`);
      return;
    }

    const code = String(req.query.code || "");
    const state = String(req.query.state || "");
    const storedState = req.cookies?.[OAUTH_STATE_COOKIE];

    res.clearCookie(OAUTH_STATE_COOKIE, { path: "/api/auth/google" });
    if (!code || !state || !storedState || state !== storedState) {
      res.redirect(`${env.WEB_APP_URL}/login?error=oauth_state_mismatch`);
      return;
    }

    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        redirect_uri: `${env.API_PUBLIC_URL}/api/auth/google/callback`,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenRes.ok) {
      res.redirect(`${env.WEB_APP_URL}/login?error=oauth_token_exchange_failed`);
      return;
    }

    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    const profileRes = await fetch(
      "https://www.googleapis.com/oauth2/v3/userinfo",
      {
        headers: { Authorization: `Bearer ${tokenJson.access_token}` },
      }
    );

    if (!profileRes.ok) {
      res.redirect(`${env.WEB_APP_URL}/login?error=oauth_profile_failed`);
      return;
    }

    const profile = (await profileRes.json()) as {
      sub: string;
      email: string;
      email_verified?: boolean;
      name?: string;
      picture?: string;
    };

    const email = profile.email.toLowerCase();
    let user = await prisma.user.findFirst({
      where: { OR: [{ googleSub: profile.sub }, { email }], deletedAt: null },
      include: { workspaceMembers: { select: { workspace: { select: { slug: true } } }, take: 1 } },
    });

    if (!user) {
      user = await prisma.user.create({
        data: {
          email,
          name: profile.name || email.split("@")[0],
          googleSub: profile.sub,
          avatarUrl: profile.picture ?? null,
          emailVerifiedAt: profile.email_verified ? new Date() : null,
        },
        include: { workspaceMembers: { select: { workspace: { select: { slug: true } } }, take: 1 } },
      });
    } else if (!user.googleSub) {
      await prisma.user.update({
        where: { id: user.id },
        data: {
          googleSub: profile.sub,
          avatarUrl: user.avatarUrl ?? profile.picture ?? null,
          emailVerifiedAt: user.emailVerifiedAt ?? (profile.email_verified ? new Date() : null),
        },
      });
    }

    const sessionToken = signSessionToken(
      { sub: user.id, email: user.email },
      env.SESSION_SECRET,
      SESSION_TTL_SECONDS
    );
    setSessionCookie(res, sessionToken);

    const firstSlug = user.workspaceMembers[0]?.workspace.slug;
    const target = firstSlug
      ? `${env.WEB_APP_URL}/workspace/${firstSlug}`
      : `${env.WEB_APP_URL}/onboarding`;
    res.redirect(target);
  } catch (err) {
    next(err);
  }
});
