import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, LockKeyhole, Mail } from "lucide-react";
import { useForm } from "react-hook-form";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { AuthLayout } from "../components/AuthLayout";
import { AuthSubmitButton } from "../components/AuthSubmitButton";
import { FormField } from "../components/FormField";
import { PageLoadingState } from "../components/PageLoadingState";
import { getApiErrorMessage } from "../api/getApiErrorMessage";
import { useAuth } from "../features/auth/useAuth";
import {
  signInSchema,
  type SignInFormValues,
} from "../features/auth/auth.schemas";
import { getRoleHomePath } from "../features/auth/auth.types";

export function SignInPage() {
  const { isLoading, signIn, user } = useAuth();
  const navigate = useNavigate();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignInFormValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: "", password: "" },
    mode: "onTouched",
  });

  if (isLoading) {
    return <PageLoadingState />;
  }

  if (user) {
    return <Navigate to={getRoleHomePath(user.role)} replace />;
  }

  async function onSubmit(values: SignInFormValues) {
    try {
      const authenticatedUser = await signIn(values);
      toast.success(`Welcome back, ${authenticatedUser.name.split(" ")[0]}.`);
      navigate(getRoleHomePath(authenticatedUser.role), { replace: true });
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error));
    }
  }

  return (
    <AuthLayout
      eyebrow="Welcome back"
      title="Sign in to your account"
      description="Pick up where you left off and get back to the experiences you love."
      footer={
        <p className="text-center text-sm text-slate-500">
          New to Eventora?{" "}
          <Link
            to="/signup"
            className="font-bold text-violet-700 underline-offset-4 hover:underline"
          >
            Create an account
          </Link>
        </p>
      }
    >
      <form className="space-y-5" onSubmit={handleSubmit(onSubmit)} noValidate>
        <FormField
          id="email"
          label="Email address"
          type="email"
          placeholder="you@example.com"
          autoComplete="email"
          registration={register("email")}
          error={errors.email?.message}
          icon={<Mail className="size-4" />}
        />
        <FormField
          id="password"
          label="Password"
          type="password"
          placeholder="Enter your password"
          autoComplete="current-password"
          registration={register("password")}
          error={errors.password?.message}
          icon={<LockKeyhole className="size-4" />}
        />
        <AuthSubmitButton isSubmitting={isSubmitting}>
          Sign in
          <ArrowRight className="size-4" />
        </AuthSubmitButton>
      </form>
      <p className="mt-5 text-center text-xs leading-5 text-slate-400">
        Your account is securely verified with the Eventora API.
      </p>
    </AuthLayout>
  );
}
