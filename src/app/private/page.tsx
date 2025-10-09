import { createClient } from '@/utils/supabase/server';
import { redirect } from 'next/navigation';
import { LogoutButton } from '@/components/LogoutButton';

export default async function PrivatePage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gray-50">
      <div className="w-full max-w-2xl space-y-8 rounded-lg bg-white p-8 shadow-lg">
        <div className="text-center">
          <h1 className="text-3xl font-bold mb-4">Private Page</h1>
          <div className="inline-block rounded-full bg-green-100 px-4 py-2 text-green-800 mb-6">
            ✓ You are authenticated
          </div>
        </div>

        <div className="space-y-4 border-t pt-6">
          <div className="bg-gray-50 rounded-lg p-4">
            <h2 className="text-lg font-semibold mb-2">User Information</h2>
            <div className="space-y-2 text-sm">
              <div>
                <span className="font-medium">Email:</span>{' '}
                <span className="text-gray-700">{user.email}</span>
              </div>
              <div>
                <span className="font-medium">User ID:</span>{' '}
                <span className="font-mono text-xs text-gray-600">{user.id}</span>
              </div>
              <div>
                <span className="font-medium">Email Confirmed:</span>{' '}
                <span className="text-gray-700">
                  {user.email_confirmed_at ? 'Yes' : 'No'}
                </span>
              </div>
            </div>
          </div>

          <div className="pt-4">
            <p className="text-center text-gray-600 mb-4">
              This page is protected and can only be accessed by authenticated users.
            </p>
            <div className="flex justify-center">
              <LogoutButton />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
