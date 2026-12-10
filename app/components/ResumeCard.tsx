import { useEffect, useState } from "react";
import { Link } from "react-router";
import { api } from "~/lib/api";
import ScoreCircle from "./ScoreCircle";

const ResumeCard = ({
  resume: { id, jobTitle, companyName, feedback, imagePath },
}: {
  resume: Resume;
}) => {
  const [resumeUrl, setResumeUrl] = useState("");

  useEffect(() => {
    let objectUrl = "";
    let cancelled = false;

    const loadResumeImage = async () => {
      if (!imagePath) return;
      const blob = await api.fetchFileBlob(imagePath);
      if (!blob || cancelled) return;
      objectUrl = URL.createObjectURL(blob);
      setResumeUrl(objectUrl);
    };

    loadResumeImage();

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [imagePath]);

  return (
    <Link
      to={`/resume/${id}`}
      className="resume-card animate-in fade-in duration-1000"
    >
      <div className="resume-card-header">
        <div className="flex flex-col gap-2">
          {companyName && (
            <h2 className="!text-black font-bold break-words">{companyName}</h2>
          )}
          {jobTitle && (
            <h3 className="text-lg break-words text-grey-500">{jobTitle}</h3>
          )}
          {!companyName && !jobTitle && (
            <h2 className="!text-black font-bold">Resume</h2>
          )}
        </div>
        <div className="flex-shrink-0">
          <ScoreCircle score={feedback?.overallScore ?? 0} />
        </div>
      </div>
      {resumeUrl && (
        <div className="gradient-border animate-in fade-in duration-1000">
          <div className="w-full h-full">
            <img
              src={resumeUrl}
              alt="resume"
              className="w-full h-[350px] max-sm:h-[200px] object-cover object-top"
            />
          </div>
        </div>
      )}
    </Link>
  );
};

export default ResumeCard;
