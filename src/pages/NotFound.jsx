import { useNavigate } from "react-router-dom";
import { BrandLogo } from "../components/BrandLogo";

export const NotFound = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bb-bg flex items-center justify-center px-4">
      <div className="text-center page-enter">
        <BrandLogo size="lg" className="mb-8" />
        <h1 className="text-8xl sm:text-9xl bb-headline bb-gold mb-4">404</h1>
        <h2 className="text-3xl sm:text-4xl bb-headline text-white mb-4">Page Not Found</h2>
        <p className="text-gray-300 text-lg mb-8">
          Sorry, the page you&apos;re looking for doesn&apos;t exist.
        </p>
        <button
          onClick={() => navigate("/")}
          className="bb-cta py-3 px-8"
        >
          Go Back Home
        </button>
      </div>
    </div>
  );
};

export default NotFound;
