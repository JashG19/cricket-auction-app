import { useEffect } from "react";
import { IoClose } from "react-icons/io5";

export const Modal = ({
  isOpen,
  title,
  children,
  onClose,
  onConfirm,
  onCancel,
  confirmText = "Confirm",
  cancelText = "Cancel",
  isDanger = false,
  confirmDisabled = false,
}) => {
  // Escape key handler and body scroll lock
  useEffect(() => {
    if (!isOpen) return;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4 animate-fade-in-up">
        {/* Header */}
        <div className="flex justify-between items-center p-6 border-b border-border">
          <h2 className="text-xl font-bold text-text">{title}</h2>
          <button
            onClick={onClose}
            className="text-textLight hover:text-text transition"
          >
            <IoClose size={24} />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 text-text">{children}</div>

        {/* Footer */}
        {(onConfirm || onCancel) && (
          <div className="flex gap-3 p-6 border-t border-border justify-end">
            {onCancel && (
              <button
                onClick={onCancel}
                className="px-4 py-2 rounded border border-border text-text hover:bg-lightBg transition"
              >
                {cancelText}
              </button>
            )}
            {onConfirm && (
              <button
                onClick={onConfirm}
                disabled={confirmDisabled}
                className={`px-4 py-2 rounded text-white transition disabled:opacity-40 disabled:cursor-not-allowed ${isDanger ? "bg-danger hover:bg-red-700 disabled:hover:bg-danger" : "bg-primary hover:bg-accent disabled:hover:bg-primary"}`}
              >
                {confirmText}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default Modal;
