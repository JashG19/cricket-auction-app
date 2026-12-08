import { BrandLogo } from "./BrandLogo";

export const Loading = ({ message = "Loading..." }) => {
  return (
    <div className="flex items-center justify-center min-h-screen bb-bg">
      <div className="text-center">
        <BrandLogo size="lg" className="mb-6" />
        <div>
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-4 border-secondary"></div>
        </div>
        <p className="mt-4 text-lg text-gray-300">{message}</p>
      </div>
    </div>
  );
};

export default Loading;
