import { Prisma } from "../../generated/prisma/client.js";
import { UserRole } from "../../generated/prisma/enums.js";
import { prisma } from "../../config/prisma.js";
import type { SignupInput } from "./auth.schema.js";

const publicUserSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

const credentialUserSelect = {
  ...publicUserSelect,
  password: true,
} satisfies Prisma.UserSelect;

export type PublicUser = Prisma.UserGetPayload<{
  select: typeof publicUserSelect;
}>;

export type UserWithPassword = Prisma.UserGetPayload<{
  select: typeof credentialUserSelect;
}>;

export const authRepository = {
  createUser(input: SignupInput, passwordHash: string): Promise<PublicUser> {
    return prisma.user.create({
      data: {
        name: input.name,
        email: input.email,
        password: passwordHash,
      },
      select: publicUserSelect,
    });
  },

  findCredentialsByEmail(email: string): Promise<UserWithPassword | null> {
    return prisma.user.findUnique({
      where: { email },
      select: credentialUserSelect,
    });
  },

  findPublicByEmail(email: string): Promise<PublicUser | null> {
    return prisma.user.findUnique({
      where: { email },
      select: publicUserSelect,
    });
  },

  findPublicById(id: string): Promise<PublicUser | null> {
    return prisma.user.findUnique({
      where: { id },
      select: publicUserSelect,
    });
  },

  createAdminUser(
    input: Pick<SignupInput, "name" | "email">,
    passwordHash: string,
  ): Promise<PublicUser> {
    return prisma.user.create({
      data: {
        ...input,
        password: passwordHash,
        role: UserRole.ADMIN,
      },
      select: publicUserSelect,
    });
  },
};
