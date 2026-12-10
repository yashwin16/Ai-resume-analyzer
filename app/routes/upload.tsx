import { InputAdornment, TextField, Typography } from "@mui/material";
import { useFormik } from "formik";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import * as Yup from "yup";
import FileUploader from "~/components/FileUploader";
import Navbar from "~/components/Navbar";
import { api } from "~/lib/api";
import { useAuthStore } from "~/lib/authStore";
import { convertPdfToImage } from "~/lib/pdf2img";
import { useSnackbarStore } from "~/lib/snackbarStore";

const uploadValidationSchema = Yup.object({
  companyName: Yup.string()
    .trim()
    .min(2, "Company name must be at least 2 characters")
    .required("Company name is required"),
  jobTitle: Yup.string()
    .trim()
    .min(2, "Job title must be at least 2 characters")
    .required("Job title is required"),
  jobDescription: Yup.string()
    .trim()
    .min(10, "Job description must be at least 10 characters")
    .required("Job description is required"),
  file: Yup.mixed<File>()
    .nullable()
    .required("Please select a PDF resume to upload")
    .test(
      "is-pdf",
      "Only PDF files are supported",
      (value) => !value || value.type === "application/pdf",
    ),
});

const highlights = [
  "Instant ATS compatibility score out of 100",
  "Keyword gap check against your target job description",
  "Actionable tips on tone, content, structure & skills",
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

const Upload = () => {
  const { isAuthenticated, isLoading, initialized } = useAuthStore();
  const navigate = useNavigate();
  const [isProcessing, setIsProcessing] = useState(false);
  const [statusText, setStatusText] = useState("");
  const [errorText, setErrorText] = useState("");

  useEffect(() => {
    if (initialized && !isLoading && !isAuthenticated) {
      navigate("/auth?next=/upload");
    }
  }, [initialized, isLoading, isAuthenticated, navigate]);

  const formik = useFormik<{
    companyName: string;
    jobTitle: string;
    jobDescription: string;
    file: File | null;
  }>({
    initialValues: {
      companyName: "",
      jobTitle: "",
      jobDescription: "",
      file: null,
    },
    validationSchema: uploadValidationSchema,
    onSubmit: async (values) => {
      if (!values.file) return;
      setIsProcessing(true);
      setErrorText("");

      try {
        setStatusText("Converting PDF preview...");
        const imageResult = await convertPdfToImage(values.file);
        if (!imageResult.file) {
          throw new Error(imageResult.error || "Failed to convert PDF to image");
        }

        setStatusText("Uploading & Analyzing Resume...");
        const formData = new FormData();
        formData.append("resume", values.file);
        formData.append("image", imageResult.file);
        formData.append("companyName", values.companyName.trim());
        formData.append("jobTitle", values.jobTitle.trim());
        formData.append("jobDescription", values.jobDescription.trim());

        const created = await api.createResume(formData);
        setStatusText("Analysis Complete, Redirecting...");
        useSnackbarStore
          .getState()
          .show("Resume uploaded and analyzed!", "success");
        navigate(`/resume/${created.id}`);
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Failed to analyze resume";
        setErrorText(message);
        useSnackbarStore.getState().show(message, "error");
        setIsProcessing(false);
      }
    },
  });

  const handleFileSelect = (selected: File | null) => {
    formik.setFieldValue("file", selected);
    formik.setFieldTouched("file", true, false);
    setErrorText("");
  };

  return (
    <main className="bg-[url('/images/bg-main.svg')] bg-cover min-h-screen flex flex-col">
      <Navbar />

      <section className="flex-1 flex items-start justify-center w-full max-w-6xl mx-auto px-4 sm:px-8 pt-6 pb-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start w-full">
          {/* Left Side: Heading, Description & Highlights */}
          <div className="lg:col-span-5 flex flex-col gap-5 text-left lg:pt-4">
            <span className="inline-flex items-center w-fit px-3.5 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200/80">
              AI-Powered ATS Analyzer
            </span>

            <Typography
              variant="h3"
              component="h1"
              className="!font-bold !text-gradient !leading-tight !text-4xl sm:!text-5xl"
            >
              Smart feedback for your dream job
            </Typography>

            <Typography
              variant="body1"
              color="text.secondary"
              className="!text-base sm:!text-lg !leading-relaxed"
            >
              Drop your resume for an ATS score and personalized improvement tips
              tailored to the exact role you are applying for.
            </Typography>

            <div className="flex flex-col gap-3 pt-2">
              {highlights.map((item) => (
                <div key={item} className="flex items-center gap-3">
                  <span className="flex items-center justify-center w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 shrink-0">
                    <img src="/icons/check.svg" alt="" className="w-3.5 h-3.5" />
                  </span>
                  <Typography variant="body2" color="text.primary">
                    {item}
                  </Typography>
                </div>
              ))}
            </div>
          </div>

          {/* Right Side: Form Card */}
          <div className="lg:col-span-7 w-full">
            <div className="gradient-border shadow-xl">
              <div className="bg-white rounded-2xl p-6 sm:p-7">
                {isProcessing ? (
                  <div className="flex flex-col items-center justify-center gap-4 py-8 text-center">
                    <Typography
                      variant="h6"
                      color="text.primary"
                      sx={{ fontWeight: 600 }}
                    >
                      {statusText}
                    </Typography>
                    <img
                      src="/images/resume-scan.gif"
                      alt="Scanning resume"
                      className="w-full max-w-sm rounded-xl"
                    />
                  </div>
                ) : (
                  <form
                    id="upload-form"
                    onSubmit={formik.handleSubmit}
                    noValidate
                    className="flex flex-col gap-3.5 !items-stretch !mt-0"
                  >
                    {errorText && (
                      <div className="w-full rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-left">
                        <Typography variant="body2" color="error">
                          {errorText}
                        </Typography>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <TextField
                        fullWidth
                        size="small"
                        id="company-name"
                        name="companyName"
                        label="Company Name"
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
                                  <path d="M12 7V3H2v18h20V7H12zM6 19H4v-2h2v2zm0-4H4v-2h2v2zm0-4H4V9h2v2zm0-4H4V5h2v2zm4 12H8v-2h2v2zm0-4H8v-2h2v2zm0-4H8V9h2v2zm0-4H8V5h2v2zm10 12h-8v-2h2v-2h-2v-2h2v-2h-2V9h8v10zm-2-8h-2v2h2v-2zm0 4h-2v2h2v-2z" />
                                </svg>
                              </InputAdornment>
                            ),
                          },
                        }}
                        value={formik.values.companyName}
                        onChange={formik.handleChange}
                        onBlur={formik.handleBlur}
                        error={Boolean(
                          formik.touched.companyName &&
                            formik.errors.companyName,
                        )}
                        helperText={
                          formik.touched.companyName &&
                          formik.errors.companyName
                        }
                      />

                      <TextField
                        fullWidth
                        size="small"
                        id="job-title"
                        name="jobTitle"
                        label="Job Title"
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
                                  <path d="M20 6h-4V4c0-1.11-.89-2-2-2h-4c-1.11 0-2 .89-2 2v2H4c-1.11 0-1.99.89-1.99 2L2 19c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V8c0-1.11-.89-2-2-2zm-6 0h-4V4h4v2z" />
                                </svg>
                              </InputAdornment>
                            ),
                          },
                        }}
                        value={formik.values.jobTitle}
                        onChange={formik.handleChange}
                        onBlur={formik.handleBlur}
                        error={Boolean(
                          formik.touched.jobTitle && formik.errors.jobTitle,
                        )}
                        helperText={
                          formik.touched.jobTitle && formik.errors.jobTitle
                        }
                      />
                    </div>

                    <TextField
                      fullWidth
                      multiline
                      rows={3}
                      size="small"
                      id="job-description"
                      name="jobDescription"
                      label="Job Description"
                      sx={fieldSx}
                      value={formik.values.jobDescription}
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                      error={Boolean(
                        formik.touched.jobDescription &&
                          formik.errors.jobDescription,
                      )}
                      helperText={
                        formik.touched.jobDescription &&
                        formik.errors.jobDescription
                      }
                    />

                    <div className="form-div">
                      <Typography
                        component="label"
                        htmlFor="uploader"
                        variant="body2"
                        sx={{ fontWeight: 600 }}
                        color="text.primary"
                      >
                        Upload Resume (PDF)
                      </Typography>
                      <FileUploader onFileSelect={handleFileSelect} />
                      {formik.touched.file && formik.errors.file && (
                        <Typography variant="caption" color="error">
                          {formik.errors.file}
                        </Typography>
                      )}
                    </div>

                    <button
                      className="primary-button mt-1 py-3"
                      type="submit"
                      disabled={formik.isSubmitting}
                    >
                      <Typography
                        variant="button"
                        sx={{ fontWeight: 600 }}
                        color="inherit"
                      >
                        Analyze Resume
                      </Typography>
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
};

export default Upload;
