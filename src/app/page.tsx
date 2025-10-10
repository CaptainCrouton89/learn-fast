import { createClient } from '@/utils/supabase/server';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Sparkles, Zap, Brain, Clock } from 'lucide-react';

export default async function Home() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Redirect authenticated users to dashboard
  if (user) {
    redirect('/dashboard');
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted">
      {/* Hero Section */}
      <div className="container mx-auto px-4 py-16">
        <main className="flex flex-col gap-12 items-center max-w-4xl mx-auto">
          <div className="text-center space-y-6">
            <div className="flex items-center justify-center gap-2 mb-4">
              <Sparkles className="h-12 w-12 text-primary" />
              <h1 className="text-5xl font-bold">LearnFast</h1>
            </div>

            <p className="text-2xl text-muted-foreground max-w-2xl">
              AI-powered adaptive learning that transforms any content into personalized, interactive courses
            </p>

            <div className="flex gap-4 justify-center pt-4">
              <Button asChild size="lg" className="text-lg px-8">
                <Link href="/login">
                  <Sparkles className="h-5 w-5 mr-2" />
                  Get Started Free
                </Link>
              </Button>
            </div>
          </div>

          {/* Features */}
          <div className="grid md:grid-cols-3 gap-8 w-full mt-12">
            <div className="text-center space-y-3 p-6 rounded-lg border bg-card">
              <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto">
                <Zap className="h-6 w-6 text-primary" />
              </div>
              <h3 className="font-semibold text-lg">Instant Course Generation</h3>
              <p className="text-sm text-muted-foreground">
                Upload PDFs, paste text, or describe a topic. AI creates a structured course in seconds.
              </p>
            </div>

            <div className="text-center space-y-3 p-6 rounded-lg border bg-card">
              <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto">
                <Brain className="h-6 w-6 text-primary" />
              </div>
              <h3 className="font-semibold text-lg">Adaptive Learning</h3>
              <p className="text-sm text-muted-foreground">
                AI tutor adapts to your pace, provides instant feedback, and ensures mastery.
              </p>
            </div>

            <div className="text-center space-y-3 p-6 rounded-lg border bg-card">
              <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto">
                <Clock className="h-6 w-6 text-primary" />
              </div>
              <h3 className="font-semibold text-lg">Learn 40% Faster</h3>
              <p className="text-sm text-muted-foreground">
                Personalized depth and time-aware planning help you master topics efficiently.
              </p>
            </div>
          </div>

          {/* CTA */}
          <div className="text-center space-y-4 mt-8 p-8 rounded-lg border bg-card w-full">
            <h2 className="text-2xl font-semibold">Ready to learn smarter?</h2>
            <p className="text-muted-foreground">
              Join thousands of learners mastering new skills with AI-powered courses
            </p>
            <Button asChild size="lg">
              <Link href="/login">
                Start Learning Now
              </Link>
            </Button>
          </div>
        </main>
      </div>
    </div>
  );
}
