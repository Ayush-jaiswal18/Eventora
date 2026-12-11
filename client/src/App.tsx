import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "sonner";
import { AuthProvider } from "./features/auth/AuthContext";
import { useAuth } from "./features/auth/useAuth";
import { getRoleHomePath } from "./features/auth/auth.types";
import { NotFoundPage } from "./pages/NotFoundPage";
import { SignInPage } from "./pages/SignInPage";
import { SignUpPage } from "./pages/SignUpPage";
import { Navbar } from "./components/Navbar";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { PageLoadingState } from "./components/PageLoadingState";

const AdminDashboardPage = lazy(async () => {
  const module = await import("./pages/AdminDashboardPage");
  return { default: module.AdminDashboardPage };
});

const EventsPage = lazy(async () => {
  const module = await import("./pages/EventsPage");
  return { default: module.EventsPage };
});

const EventDetailsPage = lazy(async () => {
  const module = await import("./pages/EventDetailsPage");
  return { default: module.EventDetailsPage };
});

const MyBookingsPage = lazy(async () => {
  const module = await import("./pages/MyBookingsPage");
  return { default: module.MyBookingsPage };
});

function AppRoutes() {
  const { isLoading, user } = useAuth();

  return (
    <>
      <Navbar />
      <Routes>
        <Route
          path="/"
          element={
            isLoading ? (
              <PageLoadingState />
            ) : (
              <Navigate
                to={user ? getRoleHomePath(user.role) : "/signin"}
                replace
              />
            )
          }
        />
        <Route path="/signin" element={<SignInPage />} />
        <Route path="/signup" element={<SignUpPage />} />
        <Route
          path="/events"
          element={
            <ProtectedRoute allowedRoles={["USER"]}>
              <Suspense fallback={<PageLoadingState />}>
                <EventsPage />
              </Suspense>
            </ProtectedRoute>
          }
        />
        <Route
          path="/events/:eventId"
          element={
            <ProtectedRoute allowedRoles={["USER"]}>
              <Suspense fallback={<PageLoadingState />}>
                <EventDetailsPage />
              </Suspense>
            </ProtectedRoute>
          }
        />
        <Route
          path="/bookings"
          element={
            <ProtectedRoute allowedRoles={["USER"]}>
              <Suspense fallback={<PageLoadingState />}>
                <MyBookingsPage />
              </Suspense>
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRoles={["ADMIN"]}>
              <Suspense fallback={<PageLoadingState />}>
                <AdminDashboardPage />
              </Suspense>
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      <Toaster position="top-right" richColors closeButton />
    </>
  );
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
