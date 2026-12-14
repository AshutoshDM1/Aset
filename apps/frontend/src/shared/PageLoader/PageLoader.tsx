import Loader from './Loader';

const PageLoader = () => {
  return (
    <div
      className="min-h-screen w-full bg-background flex items-center justify-center"
      aria-live="polite"
    >
      <Loader variant="arc" size={32} label="Loading" />
    </div>
  );
};

export default PageLoader;
