import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { getJwtSecret, JWT_ISSUER } from "../../config/jwt.js";
import { AppError } from "../../utils/app-error.js";
import { authRepository } from "./auth.repository.js";
import type { SigninInput, SignupInput } from "./auth.schema.js";

const PASSWORD_HASH_ROUNDS = 12;

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}

export const authService = {
  async signup(input: SignupInput) {
    const passwordHash = await bcrypt.hash(input.password, PASSWORD_HASH_ROUNDS);

    try {
      return await authRepository.createUser(input, passwordHash);
    } catch (error: unknown) {
      if (isUniqueConstraintError(error)) {
        throw new AppError("An account with this email already exists", 409);
      }
      throw error;
    }
  },

  async signin(input: SigninInput) {
    const user = await authRepository.findCredentialsByEmail(input.email);

    if (!user || !(await bcrypt.compare(input.password, user.password))) {
      throw new AppError("Invalid email or password", 401);
    }

    const { password: _passwordHash, ...safeUser } = user;
    const token = jwt.sign(
      { role: user.role },
      getJwtSecret(),
      {
        algorithm: "HS256",
        expiresIn: "1h",
        issuer: JWT_ISSUER,
        subject: user.id,
      },
    );

    return { user: safeUser, token };
  },

  async getCurrentUser(id: string) {
    const user = await authRepository.findPublicById(id);
    if (!user) {
      throw new AppError("Authenticated user no longer exists", 401);
    }
    return user;
  },
};
