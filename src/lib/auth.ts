import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import { prisma } from '@/lib/prisma';
import { verifyTokenHash } from '@/lib/utils';
import { loginSchema } from '@/lib/validations';
import { createAuditLog, AuditActions } from '@/lib/audit';
import bcrypt from 'bcryptjs';

export const authOptions = {
  pages: {
    signIn: '/login',
    error: '/login',
  },
  providers: [
    Credentials({
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      authorize: async (credentials) => {
        const validated = loginSchema.safeParse(credentials);
        if (!validated.success) return null;
        
        const { email, password } = validated.data;
        
        const user = await prisma.user.findUnique({
          where: { email: email.toLowerCase() },
        });
        
        if (!user || !user.passwordHash) {
          await createAuditLog({
            action: 'LOGIN_FAILED',
            entityType: 'User',
            entityId: user?.id,
            newData: { email, reason: 'User not found or no password' },
          });
          return null;
        }
        
        const isValid = await bcrypt.compare(password, user.passwordHash);
        if (!isValid) {
          await createAuditLog({
            action: 'LOGIN_FAILED',
            entityType: 'User',
            entityId: user.id,
            newData: { email, reason: 'Invalid password' },
          });
          return null;
        }
        
        await createAuditLog({
          userId: user.id,
          action: 'LOGIN_SUCCESS',
          entityType: 'User',
          entityId: user.id,
        });
        
        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          image: user.image,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }: { token: any; user: any }) {
      if (user) {
        token.id = user.id as string;
        token.role = (user as { role: string }).role;
      }
      return token;
    },
    async session({ session, token }: { session: any; token: any }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = token.role as string;
      }
      return session;
    },
  },
  session: {
    strategy: 'jwt' as const,
    maxAge: 30 * 24 * 60 * 60,
  },
  secret: process.env.NEXTAUTH_SECRET,
};

export const { handlers, signIn, signOut, auth } = NextAuth(authOptions);