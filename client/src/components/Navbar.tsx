import {
  ArrowRight,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  TicketCheck,
} from "lucide-react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "../features/auth/useAuth";
import { getRoleHomePath } from "../features/auth/auth.types";

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `inline-flex items-center gap-2 rounded-full px-2.5 py-2 text-sm font-semibold transition-colors sm:px-3 ${
    isActive
      ? "bg-violet-50 text-violet-800"
      : "text-slate-600 hover:bg-slate-100 hover:text-violet-700"
  }`;

export function Navbar() {
  const { isLoading, signOut, user } = useAuth();
  const navigate = useNavigate();

  function handleSignOut() {
    signOut();
    toast.success("You have signed out.");
    navigate("/signin", { replace: true });
  }

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-xl">
      <nav
        className="mx-auto flex h-[68px] max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8"
        aria-label="Main navigation"
      >
        <Link
          to={user ? getRoleHomePath(user.role) : "/"}
          className="inline-flex items-center gap-3"
        >
          <span className="flex size-10 items-center justify-center rounded-xl bg-violet-700 text-white shadow-sm shadow-violet-900/10">
            <TicketCheck className="size-5" aria-hidden />
          </span>
          <span>
            <span className="block font-display text-lg font-bold leading-tight tracking-tight text-slate-950">
              Eventora
            </span>
            <span className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">
              Moments, booked
            </span>
          </span>
        </Link>

        <div className="flex items-center gap-2 sm:gap-3">
          {isLoading ? (
            <span className="hidden text-sm text-slate-400 sm:inline">
              Checking session…
            </span>
          ) : user ? (
            <>
              {user.role === "ADMIN" ? (
                <NavLink
                  to={getRoleHomePath(user.role)}
                  className={navLinkClass}
                >
                  <LayoutDashboard className="size-4" />
                  <span className="hidden sm:inline">Admin workspace</span>
                  <span className="sm:hidden">Admin</span>
                </NavLink>
              ) : (
                <>
                  <NavLink
                    to="/events"
                    aria-label="Events"
                    className={navLinkClass}
                  >
                    <TicketCheck className="size-4" />
                    <span className="hidden sm:inline">Events</span>
                  </NavLink>
                  <NavLink
                    to="/bookings"
                    aria-label="My bookings"
                    className={navLinkClass}
                  >
                    <ClipboardList className="size-4" />
                    <span className="hidden sm:inline">My bookings</span>
                  </NavLink>
                </>
              )}
              <span className="hidden max-w-36 truncate text-sm font-medium text-slate-500 md:block">
                {user.name}
              </span>
              <button
                type="button"
                onClick={handleSignOut}
                aria-label="Sign out"
                className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition-colors hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700"
              >
                <LogOut className="size-4" />
                <span className="hidden sm:inline">Sign out</span>
              </button>
            </>
          ) : (
            <>
              <Link
                to="/signin"
                className="rounded-full px-3.5 py-2 text-sm font-semibold text-slate-600 transition-colors hover:text-violet-700"
              >
                Sign in
              </Link>
              <Link
                to="/signup"
                className="inline-flex items-center gap-2 rounded-full bg-violet-700 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-violet-900/10 transition-colors hover:bg-violet-800"
              >
                Create account
                <ArrowRight className="size-4" />
              </Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
