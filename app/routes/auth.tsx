import { InputAdornment, TextField, Typography } from "@mui/material";
import { useFormik } from "formik";
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import * as Yup from "yup";
import { useAuthStore } from "~/lib/authStore";

export const meta = () => [
  { title: "Resumind | Auth" },
  { name: "description", content: "Sign up or log into your Resumind account" },
];

const fieldSx = {
  "& .MuiOutlinedInput-root": {
    borderRadius: "12px",
    backgroundColor: "#f8fafc",
    transition: "all 0.2s ease",
    "& fieldset": {
      borderColor: "#e2e8f0",
      borderWidth: "1.5px",
    },
    "&:hover": {
      backgroundColor: "#ffffff",
      "& fieldset": {
        borderColor: "#a5b4fc",
      },
    },
    "&.Mui-focused": {
      backgroundColor: "#ffffff",
      boxShadow: "0 0 0 3px rgba(99, 102, 241, 0.14)",
      "& fieldset": {
        borderColor: "#6366f1",
        borderWidth: "1.5px",
      },
    },
  },
  "& .MuiInputLabel-root": {
    color: "#64748b",
    fontSize: "0.9rem",
    "&.Mui-focused": {
      color: "#4f46e5",
      fontWeight: 600,
    },
  },
};

const loginSchema = Yup.object({
  email: Yup.string()
    .trim()
    .email("Enter a valid email address")
    .required("Email is required"),
  password: Yup.string()
    .min(6, "Password must be at least 6 characters")
    .required("Password is required"),
});

const signupSchema = Yup.object({
  name: Yup.string()
    .trim()
    .min(2, "Full name must be at least 2 characters")
    .required("Full name is required"),
  email: Yup.string()
    .trim()
    .email("Enter a valid email address")
    .required("Email is required"),
  password: Yup.string()
    .min(6, "Password must be at least 6 characters")
    .required("Password is required"),
  confirmPassword: Yup.string()
    .oneOf([Yup.ref("password")], "Passwords do not match")
    .required("Confirm password is required"),
});

const Auth = () => {
  const { isAuthenticated, isLoading, error, login, signup, clearError } =
    useAuthStore();
  const location = useLocation();
  const navigate = useNavigate();

  const searchParams = new URLSearchParams(location.search);
  const next = searchParams.get("next") || "/";

  const [mode, setMode] = useState<"login" | "signup">("login");

  useEffect(() => {
    if (isAuthenticated) {
      navigate(next, { replace: true });
    }
  }, [isAuthenticated, next, navigate]);

  const formik = useFormik({
    initialValues: {
      name: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
    validationSchema: mode === "login" ? loginSchema : signupSchema,
    enableReinitialize: true,
    onSubmit: async (values, { setSubmitting }) => {
      clearError();
      try {
        const ok =
          mode === "login"
            ? await login(values.email.trim(), values.password)
            : await signup(
                values.name.trim(),
                values.email.trim(),
                values.password,
              );
        if (ok) {
          navigate(next, { replace: true });
        }
      } finally {
        setSubmitting(false);
      }
    },
  });

  const switchMode = (nextMode: "login" | "signup") => {
    clearError();
    setMode(nextMode);
    formik.resetForm();
  };

  return (
    <main className="bg-[url('/images/bg-auth.svg')] bg-cover min-h-screen flex items-center justify-center p-4 !pt-4">
      <div
        className={`gradient-border shadow-xl w-full transition-all duration-200 ${
          mode === "signup" ? "max-w-xl" : "max-w-md"
        }`}
      >
        <section className="flex flex-col gap-5 bg-white rounded-2xl p-6 sm:p-8 w-full">
          <div className="flex flex-col items-center gap-1.5 text-center">
            <Typography
              variant="h4"
              component="h1"
              className="!font-bold !text-gradient !leading-tight !text-3xl sm:!text-4xl"
            >
              {mode === "login" ? "Welcome Back" : "Create Account"}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {mode === "login"
                ? "Log In to Continue Your Job Journey"
                : "Sign Up to Analyze and Track Your Resumes"}
            </Typography>
          </div>

          <div className="grid grid-cols-2 gap-2 bg-gray-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => switchMode("login")}
              className={`py-2 rounded-lg font-semibold text-sm transition cursor-pointer ${
                mode === "login"
                  ? "bg-white text-gray-900 shadow-sm"
                  : "text-gray-500 hover:text-gray-700"
              }`}
            >
              Log In
            </button>
            <button
              type="button"
              onClick={() => switchMode("signup")}
              className={`py-2 rounded-lg font-semibold text-sm transition cursor-pointer ${
                mode === "signup"
                  ? "bg-white text-gray-900 shadow-sm"
                  : "text-gray-500 hover:text-gray-700"
              }`}
            >
              Sign Up
            </button>
          </div>

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-2.5">
              <Typography variant="body2" color="error">
                {error}
              </Typography>
            </div>
          )}

          <form
            onSubmit={formik.handleSubmit}
            noValidate
            className="flex flex-col gap-4 !items-stretch !mt-0 w-full"
          >
            <div
              className={`grid gap-4 w-full ${
                mode === "signup" ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1"
              }`}
            >
              {mode === "signup" && (
                <TextField
                  fullWidth
                  size="small"
                  id="name"
                  name="name"
                  label="Full Name"
                  sx={fieldSx}
                  slotProps={{
                    input: {
                      startAdornment: (
                        <InputAdornment position="start">
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            viewBox="0 0 24 24"
                            fill="currentColor"
                            className="w-4 h-4 text-indigo-400"
                          >
                            <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
                          </svg>
                        </InputAdornment>
                      ),
                    },
                  }}
                  value={formik.values.name}
                  onChange={formik.handleChange}
                  onBlur={formik.handleBlur}
                  error={Boolean(formik.touched.name && formik.errors.name)}
                  helperText={formik.touched.name && formik.errors.name}
                />
              )}

              <TextField
                fullWidth
                size="small"
                id="email"
                name="email"
                type="email"
                label="Email"
                sx={fieldSx}
                slotProps={{
                  input: {
                    startAdornment: (
                      <InputAdornment position="start">
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          viewBox="0 0 24 24"
                          fill="currentColor"
                          className="w-4 h-4 text-indigo-400"
                        >
                          <path d="M20 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4l-8 5-8-5V6l8 5 8-5v2z" />
                        </svg>
                      </InputAdornment>
                    ),
                  },
                }}
                value={formik.values.email}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                error={Boolean(formik.touched.email && formik.errors.email)}
                helperText={formik.touched.email && formik.errors.email}
              />

              <TextField
                fullWidth
                size="small"
                id="password"
                name="password"
                type="password"
                label="Password"
                sx={fieldSx}
                slotProps={{
                  input: {
                    startAdornment: (
                      <InputAdornment position="start">
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          viewBox="0 0 24 24"
                          fill="currentColor"
                          className="w-4 h-4 text-indigo-400"
                        >
                          <path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z" />
                        </svg>
                      </InputAdornment>
                    ),
                  },
                }}
                value={formik.values.password}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
                error={Boolean(
                  formik.touched.password && formik.errors.password,
                )}
                helperText={formik.touched.password && formik.errors.password}
              />

              {mode === "signup" && (
                <TextField
                  fullWidth
                  size="small"
                  id="confirmPassword"
                  name="confirmPassword"
                  type="password"
                  label="Confirm Password"
                  sx={fieldSx}
                  slotProps={{
                    input: {
                      startAdornment: (
                        <InputAdornment position="start">
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            viewBox="0 0 24 24"
                            fill="currentColor"
                            className="w-4 h-4 text-indigo-400"
                          >
                            <path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z" />
                          </svg>
                        </InputAdornment>
                      ),
                    },
                  }}
                  value={formik.values.confirmPassword}
                  onChange={formik.handleChange}
                  onBlur={formik.handleBlur}
                  error={Boolean(
                    formik.touched.confirmPassword &&
                      formik.errors.confirmPassword,
                  )}
                  helperText={
                    formik.touched.confirmPassword &&
                    formik.errors.confirmPassword
                  }
                />
              )}
            </div>

            <button
              type="submit"
              disabled={formik.isSubmitting || isLoading}
              className="auth-button mt-1 disabled:opacity-60"
            >
              <Typography variant="button" sx={{ fontWeight: 600 }} color="inherit">
                {formik.isSubmitting
                  ? mode === "login"
                    ? "Signing In..."
                    : "Creating Account..."
                  : mode === "login"
                    ? "Log In"
                    : "Sign Up"}
              </Typography>
            </button>
          </form>
        </section>
      </div>
    </main>
  );
};

export default Auth;
