import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import Navbar from "~/components/Navbar";
import { api } from "~/lib/api";
import { useAuthStore } from "~/lib/authStore";
import { useSnackbarStore } from "~/lib/snackbarStore";

const WipeApp = () => {
  const { user, isAuthenticated, isLoading, initialized } = useAuthStore();
  const navigate = useNavigate();
  const [resumes, setResumes] = useState<Resume[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [wiping, setWiping] = useState(false);
  const [error, setError] = useState("");

  const loadResumes = async () => {
    setLoadingList(true);
    setError("");
    try {
      const list = await api.getResumes();
      setResumes(list || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load resumes");
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    if (initialized && !isLoading && !isAuthenticated) {
      navigate("/auth?next=/wipe");
    }
  }, [initialized, isLoading, isAuthenticated, navigate]);

  useEffect(() => {
    if (isAuthenticated) {
      loadResumes();
    }
  }, [isAuthenticated]);

  const handleWipeAll = async () => {
    setWiping(true);
    setError("");
    try {
      await api.wipeResumes();
      useSnackbarStore.getState().show("All resumes wiped.", "info");
      await loadResumes();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to wipe data";
      setError(message);
      useSnackbarStore.getState().show(message, "error");
    } finally {
      setWiping(false);
    }
  };

  if (isLoading) {
    return <div className="p-8">Loading...</div>;
  }

  return (
    <main className="bg-[url('/images/bg-main.svg')] bg-cover min-h-screen">
      <Navbar />
      <section className="main-section max-w-3xl mx-auto p-6">
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-8 flex flex-col gap-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">
                Manage App Data
              </h1>
              <p className="text-sm text-gray-600 mt-1">
                Signed in as: {user?.name} ({user?.email})
              </p>
            </div>
            <Link to="/" className="back-button">
              Back to Home
            </Link>
          </div>

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <div>
            <h2 className="text-lg font-semibold text-gray-800 mb-3">
              Saved Resumes ({resumes.length})
            </h2>
            {loadingList ? (
              <p className="text-sm text-gray-500">Loading resumes...</p>
            ) : resumes.length === 0 ? (
              <p className="text-sm text-gray-500">No resumes stored.</p>
            ) : (
              <div className="flex flex-col gap-2">
                {resumes.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between rounded-xl border border-gray-200 px-4 py-3"
                  >
                    <div>
                      <p className="font-semibold text-gray-900">
                        {r.companyName || "Untitled Company"}
                      </p>
                      <p className="text-sm text-gray-500">
                        {r.jobTitle || "Resume"} — Score:{" "}
                        {r.feedback?.overallScore ?? 0}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await api.deleteResume(r.id);
                        await loadResumes();
                      }}
                      className="text-sm font-semibold text-red-600 hover:text-red-700 cursor-pointer"
                    >
                      Delete
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <button
              type="button"
              disabled={wiping || resumes.length === 0}
              onClick={handleWipeAll}
              className="bg-red-500 text-white px-5 py-2.5 rounded-xl font-semibold hover:bg-red-600 transition disabled:opacity-50 cursor-pointer"
            >
              {wiping ? "Wiping..." : "Wipe All App Data"}
            </button>
          </div>
        </div>
      </section>
    </main>
  );
};

export default WipeApp;
