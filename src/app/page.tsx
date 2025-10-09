import { createClient } from '@/utils/supabase/server';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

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
            <Badge variant="secondary" className="text-base px-6 py-3">
              ✓ Signed in as {user.email}
            </Badge>
            <div className="flex gap-4 justify-center">
              <Button asChild size="lg">
                <Link href="/private">
                  Go to Private Page
                </Link>
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-6 text-center">
            <p className="text-muted-foreground">
              Sign in to access protected content
            </p>
            <div className="flex gap-4 justify-center">
              <Button asChild size="lg">
                <Link href="/login">
                  Sign In / Sign Up
                </Link>
              </Button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
