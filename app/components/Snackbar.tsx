import { useSnackbarStore } from "~/lib/snackbarStore";

const typeStyles = {
  success: "bg-emerald-600 text-white border-emerald-700",
  error: "bg-red-600 text-white border-red-700",
  info: "bg-gray-900 text-white border-gray-800",
};

const Snackbar = () => {
  const { items, dismiss } = useSnackbarStore();

  if (items.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0"
    >
      {items.map((item) => (
        <div
          key={item.id}
          className={`pointer-events-auto flex items-center justify-between gap-3 rounded-xl border px-4 py-3 shadow-lg text-sm font-medium animate-in fade-in slide-in-from-bottom-2 duration-200 ${typeStyles[item.type]}`}
        >
          <span>{item.message}</span>
          <button
            type="button"
            onClick={() => dismiss(item.id)}
            aria-label="Close notification"
            className="text-white/80 hover:text-white font-bold text-base leading-none cursor-pointer"
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
};

export default Snackbar;
