export default function AuthCodeErrorPage() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="text-center">
        <h1 className="text-2xl font-bold mb-4">Authentication Error</h1>
        <p className="mb-4">There was an error confirming your email.</p>
        <p className="text-sm text-gray-600">
          Please try signing up again or contact support if the problem persists.
        </p>
      </div>
    </div>
  );
}
