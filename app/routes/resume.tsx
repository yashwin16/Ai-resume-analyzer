import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router";
import ATS from "~/components/Ats";
import Details from "~/components/Details";
import Summary from "~/components/Summary";
import { api } from "~/lib/api";
import { useAuthStore } from "~/lib/authStore";
import { useSnackbarStore } from "~/lib/snackbarStore";

export const meta = () => [
  { title: "Resumind | Review" },
  { name: "description", content: "Detailed Overview of your Resume" },
];

const Resume = () => {
  const { isAuthenticated, isLoading, initialized } = useAuthStore();
  const { id } = useParams();
  const navigate = useNavigate();

  const [resumeData, setResumeData] = useState<Resume | null>(null);
  const [imageUrl, setImageUrl] = useState("");
  const [resumeUrl, setResumeUrl] = useState("");
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const [isEditing, setIsEditing] = useState(false);
  const [editCompany, setEditCompany] = useState("");
  const [editJobTitle, setEditJobTitle] = useState("");
  const [editJobDesc, setEditJobDesc] = useState("");
  const [reanalyze, setReanalyze] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    if (initialized && !isLoading && !isAuthenticated) {
      navigate(`/auth?next=/resume/${id}`);
    }
  }, [initialized, isLoading, isAuthenticated, id, navigate]);

  useEffect(() => {
    if (!isAuthenticated || !id) return;

    let pdfObjUrl = "";
    let imgObjUrl = "";
    let cancelled = false;

    const loadResume = async () => {
      try {
        const data = await api.getResume(id);
        if (cancelled) return;

        setResumeData(data);
        setFeedback(data.feedback);
        setEditCompany(data.companyName || "");
        setEditJobTitle(data.jobTitle || "");
        setEditJobDesc(data.jobDescription || "");

        const [resumeBlob, imageBlob] = await Promise.all([
          api.fetchFileBlob(data.resumePath),
          api.fetchFileBlob(data.imagePath),
        ]);

        if (cancelled) return;

        if (resumeBlob) {
          const pdfBlob = new Blob([resumeBlob], { type: "application/pdf" });
          pdfObjUrl = URL.createObjectURL(pdfBlob);
          setResumeUrl(pdfObjUrl);
        }

        if (imageBlob) {
          imgObjUrl = URL.createObjectURL(imageBlob);
          setImageUrl(imgObjUrl);
        }
      } catch (err) {
        console.error("Failed to load resume:", err);
      }
    };

    loadResume();

    return () => {
      cancelled = true;
      if (pdfObjUrl) URL.revokeObjectURL(pdfObjUrl);
      if (imgObjUrl) URL.revokeObjectURL(imgObjUrl);
    };
  }, [id, isAuthenticated]);

  const handleSaveEdit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!id) return;
    setSaving(true);
    setActionError("");
    try {
      const updated = await api.updateResume(id, {
        companyName: editCompany,
        jobTitle: editJobTitle,
        jobDescription: editJobDesc,
        reanalyze,
      });
      setResumeData(updated);
      setFeedback(updated.feedback);
      setIsEditing(false);
      useSnackbarStore
        .getState()
        .show("Resume details updated successfully!", "success");
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to update resume";
      setActionError(message);
      useSnackbarStore.getState().show(message, "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!id) return;
    setDeleting(true);
    setActionError("");
    try {
      await api.deleteResume(id);
      useSnackbarStore.getState().show("Resume deleted.", "info");
      navigate("/");
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to delete resume";
      setActionError(message);
      useSnackbarStore.getState().show(message, "error");
      setDeleting(false);
    }
  };

  return (
    <main className="!pt-0">
      <nav className="resume-nav">
        <Link to="/" className="back-button">
          <img src="/icons/back.svg" alt="logo" className="w-2.5 h-2.5" />
          <span className="text-gray-800 text-sm font-semibold">
            Back to Homepage
          </span>
        </Link>

        {resumeData && (
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setActionError("");
                setIsEditing((prev) => !prev);
              }}
              className="px-4 py-2 rounded-lg border border-gray-300 bg-white text-gray-800 text-sm font-semibold hover:bg-gray-50 transition cursor-pointer"
            >
              {isEditing ? "Cancel Edit" : "Edit Details"}
            </button>
            <button
              type="button"
              onClick={handleDelete}
              disabled={deleting}
              className="px-4 py-2 rounded-lg bg-red-500 text-white text-sm font-semibold hover:bg-red-600 transition disabled:opacity-60 cursor-pointer"
            >
              {deleting ? "Deleting..." : "Delete"}
            </button>
          </div>
        )}
      </nav>

      <div className="flex flex-row w-full max-lg:flex-col-reverse">
        <section className="feedback-section bg-[url('/images/bg-small.svg')] bg-cover h-[100vh] sticky top-0 items-center justify-center">
          {imageUrl && resumeUrl && (
            <div className="animate-in fade-in duration-1000 gradient-border max-sm:m-0 h-[90%] max-wxl:h-fit w-fit">
              <a href={resumeUrl} target="_blank" rel="noopener noreferrer">
                <img
                  src={imageUrl}
                  className="w-full h-full object-contain rounded-2xl"
                  title="resume"
                />
              </a>
            </div>
          )}
        </section>

        <section className="feedback-section">
          <div className="flex flex-col gap-1">
            <h2 className="text-4xl !text-black font-bold">Resume Review</h2>
            {resumeData && (resumeData.companyName || resumeData.jobTitle) && (
              <p className="text-gray-600 text-base">
                {[resumeData.companyName, resumeData.jobTitle]
                  .filter(Boolean)
                  .join(" • ")}
              </p>
            )}
          </div>

          {actionError && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
              {actionError}
            </div>
          )}

          {isEditing && (
            <form
              onSubmit={handleSaveEdit}
              className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm flex flex-col gap-4"
            >
              <h3 className="text-lg font-bold text-gray-900">
                Edit Job Details
              </h3>
              <div className="form-div">
                <label htmlFor="edit-company">Company Name</label>
                <input
                  id="edit-company"
                  type="text"
                  value={editCompany}
                  onChange={(e) => setEditCompany(e.target.value)}
                  placeholder="Company Name"
                />
              </div>
              <div className="form-div">
                <label htmlFor="edit-title">Job Title</label>
                <input
                  id="edit-title"
                  type="text"
                  value={editJobTitle}
                  onChange={(e) => setEditJobTitle(e.target.value)}
                  placeholder="Job Title"
                />
              </div>
              <div className="form-div">
                <label htmlFor="edit-desc">Job Description</label>
                <textarea
                  id="edit-desc"
                  rows={4}
                  value={editJobDesc}
                  onChange={(e) => setEditJobDesc(e.target.value)}
                  placeholder="Job Description"
                />
              </div>
              <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={reanalyze}
                  onChange={(e) => setReanalyze(e.target.checked)}
                  className="w-4 h-4"
                />
                Re-analyze resume against updated job details
              </label>
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="px-4 py-2 rounded-lg border border-gray-300 text-sm font-semibold text-gray-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="primary-button w-fit disabled:opacity-60"
                >
                  {saving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          )}

          {feedback ? (
            <div className="flex flex-col gap-8 animate-in fade-in duration-1000">
              <Summary feedback={feedback} />
              <ATS
                score={feedback.ATS.score || 0}
                suggestions={feedback.ATS.tips || []}
              />
              <Details feedback={feedback} />
            </div>
          ) : (
            <img src="/images/resume-scan-2.gif" className="w-full" />
          )}
        </section>
      </div>
    </main>
  );
};

export default Resume;
