import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, LockKeyhole, Mail, UserRound } from "lucide-react";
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
  signUpSchema,
  type SignUpFormValues,
} from "../features/auth/auth.schemas";
import { getRoleHomePath } from "../features/auth/auth.types";

export function SignUpPage() {
  const { isLoading, signUp, user } = useAuth();
  const navigate = useNavigate();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignUpFormValues>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { name: "", email: "", password: "" },
    mode: "onTouched",
  });

  if (isLoading) {
    return <PageLoadingState />;
  }

  if (user) {
    return <Navigate to={getRoleHomePath(user.role)} replace />;
  }

  async function onSubmit(values: SignUpFormValues) {
    try {
      await signUp(values);
      toast.success("Your account is ready. Sign in to continue.");
      navigate("/signin", { replace: true });
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error));
    }
  }

  return (
    <AuthLayout
      eyebrow="Start discovering"
      title="Create your account"
      description="One account gets you closer to live music, local culture, and the moments in between."
      footer={
        <p className="text-center text-sm text-slate-500">
          Already have an account?{" "}
          <Link
            to="/signin"
            className="font-bold text-violet-700 underline-offset-4 hover:underline"
          >
            Sign in
          </Link>
        </p>
      }
    >
      <form className="space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
        <FormField
          id="name"
          label="Full name"
          placeholder="Alex Morgan"
          autoComplete="name"
          registration={register("name")}
          error={errors.name?.message}
          icon={<UserRound className="size-4" />}
        />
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
        <div>
          <FormField
            id="password"
            label="Password"
            type="password"
            placeholder="At least 8 characters"
            autoComplete="new-password"
            registration={register("password")}
            error={errors.password?.message}
            icon={<LockKeyhole className="size-4" />}
          />
          <p className="mt-2 pl-1 text-xs text-slate-400">
            Use 8 or more characters.
          </p>
        </div>
        <AuthSubmitButton isSubmitting={isSubmitting}>
          Create account
          <ArrowRight className="size-4" />
        </AuthSubmitButton>
      </form>
      <p className="mt-4 text-center text-xs leading-5 text-slate-400">
        By creating an account, you agree to use Eventora responsibly.
      </p>
    </AuthLayout>
  );
}
