import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import { prisma } from './prisma';
import { env } from './env';

export function configurePassport(): void {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    return;
  }

  passport.use(
    new GoogleStrategy(
      {
        clientID: env.GOOGLE_CLIENT_ID,
        clientSecret: env.GOOGLE_CLIENT_SECRET,
        callbackURL: env.GOOGLE_CALLBACK_URL,
      },
      async (_accessToken, _refreshToken, profile, done) => {
        try {
          const email = profile.emails?.[0]?.value?.toLowerCase();
          if (!email) {
            return done(new Error('Google account does not expose an email address'));
          }

          const existing = await prisma.user.findFirst({
            where: {
              OR: [{ googleId: profile.id }, { email }],
            },
          });

          if (existing) {
            const updated = await prisma.user.update({
              where: { id: existing.id },
              data: {
                googleId: existing.googleId || profile.id,
                avatarUrl: existing.avatarUrl || profile.photos?.[0]?.value || null,
              },
            });
            return done(null, { userId: updated.id, email: updated.email });
          }

          const created = await prisma.user.create({
            data: {
              name: profile.displayName || email.split('@')[0],
              email,
              googleId: profile.id,
              avatarUrl: profile.photos?.[0]?.value || null,
            },
          });

          return done(null, { userId: created.id, email: created.email });
        } catch (err) {
          return done(err as Error);
        }
      }
    )
  );
}
