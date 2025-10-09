import { createClient } from '@/utils/supabase/server';
import Link from 'next/link';

export default async function Home() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <div className="font-sans flex items-center justify-center min-h-screen p-8">
      <main className="flex flex-col gap-8 items-center max-w-2xl">
        <h1 className="text-4xl font-bold text-center">
          Welcome to Your App
        </h1>

        {user ? (
          <div className="space-y-6 text-center">
            <div className="inline-block rounded-full bg-green-100 px-6 py-3 text-green-800">
              ✓ Signed in as {user.email}
            </div>
            <div className="flex gap-4 justify-center">
              <Link
                href="/private"
                className="rounded-md bg-blue-600 px-6 py-3 text-white hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
              >
                Go to Private Page
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-6 text-center">
            <p className="text-gray-600">
              Sign in to access protected content
            </p>
            <div className="flex gap-4 justify-center">
              <Link
                href="/login"
                className="rounded-md bg-blue-600 px-6 py-3 text-white hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
              >
                Sign In / Sign Up
              </Link>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
