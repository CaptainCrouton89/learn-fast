import { createClient } from '@/utils/supabase/server';
import { redirect } from 'next/navigation';
import { LogoutButton } from '@/components/LogoutButton';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';

export default async function PrivatePage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-8">
      <Card className="w-full max-w-2xl shadow-custom-lg">
        <CardHeader className="text-center">
          <CardTitle className="text-3xl mb-4">Private Page</CardTitle>
          <Badge variant="secondary" className="mx-auto text-base px-4 py-2">
            ✓ You are authenticated
          </Badge>
        </CardHeader>

        <Separator />

        <CardContent className="space-y-4 pt-6">
          <Card className="bg-muted/50">
            <CardHeader>
              <CardTitle className="text-lg">User Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div>
                <span className="font-medium">Email:</span>{' '}
                <span className="text-muted-foreground">{user.email}</span>
              </div>
              <div>
                <span className="font-medium">User ID:</span>{' '}
                <span className="font-mono text-xs text-muted-foreground">{user.id}</span>
              </div>
              <div>
                <span className="font-medium">Email Confirmed:</span>{' '}
                <span className="text-muted-foreground">
                  {user.email_confirmed_at ? 'Yes' : 'No'}
                </span>
              </div>
            </CardContent>
          </Card>
        </CardContent>

        <CardFooter className="flex flex-col items-center gap-4">
          <CardDescription className="text-center">
            This page is protected and can only be accessed by authenticated users.
          </CardDescription>
          <LogoutButton />
        </CardFooter>
      </Card>
    </div>
  );
}
