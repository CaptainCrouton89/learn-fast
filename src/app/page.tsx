import { createClient } from '@/utils/supabase/server';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import {
  Sparkles,
  Zap,
  Brain,
  Clock,
  FileText,
  TrendingUp,
  Target,
  CheckCircle2,
  ArrowRight,
  Upload,
  Wand2,
  GraduationCap,
  BarChart3,
  Users,
  Star,
} from 'lucide-react';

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
    <div className="min-h-screen">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-violet-50 via-white to-white dark:from-violet-950/20 dark:via-background dark:to-background">
        {/* Animated gradient orbs */}
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute -top-40 -right-40 w-96 h-96 bg-violet-400/30 rounded-full blur-3xl animate-pulse" />
          <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-blue-400/30 rounded-full blur-3xl animate-pulse delay-1000" />
        </div>

        <div className="container relative mx-auto px-4 py-24 sm:py-32">
          <div className="max-w-4xl mx-auto text-center space-y-8">
            {/* Trust Badge */}
            <Badge variant="secondary" className="gap-2 px-4 py-1.5">
              <Sparkles className="h-3.5 w-3.5" />
              AI-Powered Adaptive Learning
            </Badge>

            {/* Headline */}
            <h1 className="text-5xl sm:text-6xl lg:text-7xl font-bold tracking-tight">
              Turn Any Content Into{' '}
              <span className="bg-gradient-to-r from-violet-600 to-blue-600 bg-clip-text text-transparent">
                Mastery
              </span>{' '}
              in Half the Time
            </h1>

            {/* Subheadline */}
            <p className="text-xl sm:text-2xl text-muted-foreground max-w-3xl mx-auto leading-relaxed">
              AI transforms your PDFs, articles, and ideas into personalized courses with adaptive
              tutoring and spaced repetition.
            </p>

            {/* CTAs */}
            <div className="flex flex-col sm:flex-row gap-4 justify-center pt-4">
              <Button asChild size="lg" className="text-lg px-8 h-12 group">
                <Link href="/login">
                  Start Learning Free
                  <ArrowRight className="ml-2 h-5 w-5 group-hover:translate-x-1 transition-transform" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="text-lg px-8 h-12">
                <Link href="#how-it-works">See How It Works</Link>
              </Button>
            </div>

            {/* Social Proof */}
            <div className="flex items-center justify-center gap-6 pt-8 text-sm text-muted-foreground">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4" />
                <span>10,000+ learners</span>
              </div>
              <Separator orientation="vertical" className="h-4" />
              <div className="flex items-center gap-2">
                <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                <span>500K+ questions mastered</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Problem → Solution */}
      <section className="py-24 bg-muted/50">
        <div className="container mx-auto px-4">
          <div className="max-w-6xl mx-auto">
            <div className="grid md:grid-cols-2 gap-12 items-center">
              {/* Problem */}
              <Card className="border-destructive/50 bg-destructive/5">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    Traditional Learning
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-muted-foreground">
                  <div className="flex items-start gap-2">
                    <span className="text-destructive mt-0.5">•</span>
                    <p>Stacks of PDFs you'll never review</p>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="text-destructive mt-0.5">•</span>
                    <p>Passive reading with poor retention</p>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="text-destructive mt-0.5">•</span>
                    <p>No way to verify mastery</p>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="text-destructive mt-0.5">•</span>
                    <p>Generic courses that move too slow</p>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="text-destructive mt-0.5">•</span>
                    <p>Expensive 1-on-1 tutoring out of reach</p>
                  </div>
                </CardContent>
              </Card>

              {/* Solution */}
              <Card className="border-green-500/50 bg-green-500/5">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <CheckCircle2 className="h-5 w-5 text-green-600" />
                    LearnFast
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-muted-foreground">
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-green-600 mt-0.5 flex-shrink-0" />
                    <p>Any content becomes structured course</p>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-green-600 mt-0.5 flex-shrink-0" />
                    <p>Active learning with instant feedback</p>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-green-600 mt-0.5 flex-shrink-0" />
                    <p>Proven mastery through testing</p>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-green-600 mt-0.5 flex-shrink-0" />
                    <p>AI adapts to your pace & comprehension</p>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-green-600 mt-0.5 flex-shrink-0" />
                    <p>Personal AI tutor, always available</p>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-24">
        <div className="container mx-auto px-4">
          <div className="max-w-6xl mx-auto">
            <div className="text-center mb-16">
              <h2 className="text-4xl font-bold mb-4">How It Works</h2>
              <p className="text-xl text-muted-foreground">
                From content to mastery in three simple steps
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-8">
              {/* Step 1 */}
              <Card className="relative overflow-hidden group hover:shadow-xl transition-all">
                <div className="absolute top-4 right-4 text-6xl font-bold text-violet-100 dark:text-violet-950">
                  1
                </div>
                <CardHeader>
                  <div className="h-14 w-14 rounded-full bg-violet-100 dark:bg-violet-950 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                    <Upload className="h-7 w-7 text-violet-600 dark:text-violet-400" />
                  </div>
                  <CardTitle>Upload Content</CardTitle>
                  <CardDescription>
                    Drop PDFs, paste articles, or describe any topic you want to master
                  </CardDescription>
                </CardHeader>
              </Card>

              {/* Step 2 */}
              <Card className="relative overflow-hidden group hover:shadow-xl transition-all">
                <div className="absolute top-4 right-4 text-6xl font-bold text-blue-100 dark:text-blue-950">
                  2
                </div>
                <CardHeader>
                  <div className="h-14 w-14 rounded-full bg-blue-100 dark:bg-blue-950 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                    <Wand2 className="h-7 w-7 text-blue-600 dark:text-blue-400" />
                  </div>
                  <CardTitle>AI Generates Course</CardTitle>
                  <CardDescription>
                    Our AI creates a structured, personalized course in under 30 seconds
                  </CardDescription>
                </CardHeader>
              </Card>

              {/* Step 3 */}
              <Card className="relative overflow-hidden group hover:shadow-xl transition-all">
                <div className="absolute top-4 right-4 text-6xl font-bold text-green-100 dark:text-green-950">
                  3
                </div>
                <CardHeader>
                  <div className="h-14 w-14 rounded-full bg-green-100 dark:bg-green-950 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                    <GraduationCap className="h-7 w-7 text-green-600 dark:text-green-400" />
                  </div>
                  <CardTitle>Learn & Master</CardTitle>
                  <CardDescription>
                    AI tutor guides you through adaptive questions until you achieve mastery
                  </CardDescription>
                </CardHeader>
              </Card>
            </div>
          </div>
        </div>
      </section>

      {/* Key Features - Bento Grid */}
      <section className="py-24 bg-muted/50">
        <div className="container mx-auto px-4">
          <div className="max-w-6xl mx-auto">
            <div className="text-center mb-16">
              <h2 className="text-4xl font-bold mb-4">Powered by AI, Proven by Science</h2>
              <p className="text-xl text-muted-foreground">
                The most advanced adaptive learning system ever built
              </p>
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              {/* Feature 1 - Large card */}
              <Card className="md:col-span-2 bg-gradient-to-br from-violet-50 to-blue-50 dark:from-violet-950/20 dark:to-blue-950/20 border-violet-200 dark:border-violet-800">
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="h-12 w-12 rounded-lg bg-violet-600 flex items-center justify-center mb-4">
                        <Zap className="h-6 w-6 text-white" />
                      </div>
                      <CardTitle className="text-2xl mb-2">Instant Course Generation</CardTitle>
                      <CardDescription className="text-base">
                        Transform any content into a structured course in seconds. Upload PDFs,
                        paste text, or describe a topic – our AI does the rest.
                      </CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-2">
                    <Badge variant="secondary">
                      <FileText className="h-3 w-3 mr-1" />
                      PDF Support
                    </Badge>
                    <Badge variant="secondary">
                      <Sparkles className="h-3 w-3 mr-1" />
                      AI Content Analysis
                    </Badge>
                    <Badge variant="secondary">
                      <Target className="h-3 w-3 mr-1" />
                      Structured Learning
                    </Badge>
                  </div>
                </CardContent>
              </Card>

              {/* Feature 2 */}
              <Card className="hover:shadow-lg transition-shadow">
                <CardHeader>
                  <div className="h-12 w-12 rounded-lg bg-blue-600 flex items-center justify-center mb-4">
                    <Brain className="h-6 w-6 text-white" />
                  </div>
                  <CardTitle>AI Adaptive Tutor</CardTitle>
                  <CardDescription>
                    Real-time comprehension tracking adapts difficulty and provides instant,
                    personalized feedback.
                  </CardDescription>
                </CardHeader>
              </Card>

              {/* Feature 3 */}
              <Card className="hover:shadow-lg transition-shadow">
                <CardHeader>
                  <div className="h-12 w-12 rounded-lg bg-green-600 flex items-center justify-center mb-4">
                    <TrendingUp className="h-6 w-6 text-white" />
                  </div>
                  <CardTitle>Spaced Repetition</CardTitle>
                  <CardDescription>
                    SM-2 algorithm ensures optimal review timing for long-term retention and
                    mastery.
                  </CardDescription>
                </CardHeader>
              </Card>

              {/* Feature 4 */}
              <Card className="hover:shadow-lg transition-shadow">
                <CardHeader>
                  <div className="h-12 w-12 rounded-lg bg-orange-600 flex items-center justify-center mb-4">
                    <Clock className="h-6 w-6 text-white" />
                  </div>
                  <CardTitle>40% Faster Learning</CardTitle>
                  <CardDescription>
                    Personalized depth and time-aware planning help you master topics in half the
                    time.
                  </CardDescription>
                </CardHeader>
              </Card>

              {/* Feature 5 */}
              <Card className="hover:shadow-lg transition-shadow">
                <CardHeader>
                  <div className="h-12 w-12 rounded-lg bg-purple-600 flex items-center justify-center mb-4">
                    <BarChart3 className="h-6 w-6 text-white" />
                  </div>
                  <CardTitle>Progress Tracking</CardTitle>
                  <CardDescription>
                    Detailed analytics show exactly what you've mastered and what needs more
                    practice.
                  </CardDescription>
                </CardHeader>
              </Card>
            </div>
          </div>
        </div>
      </section>

      {/* The Science - 5 Phase System */}
      <section className="py-24">
        <div className="container mx-auto px-4">
          <div className="max-w-6xl mx-auto">
            <div className="text-center mb-16">
              <Badge variant="outline" className="mb-4">
                The Science
              </Badge>
              <h2 className="text-4xl font-bold mb-4">5-Phase Mastery System</h2>
              <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
                Our proven progression system ensures deep understanding, not surface-level
                knowledge
              </p>
            </div>

            <div className="space-y-4">
              {/* Phase 1 */}
              <Card className="hover:border-violet-500 transition-colors">
                <CardHeader className="flex flex-row items-center gap-4">
                  <div className="h-10 w-10 rounded-full bg-violet-600 text-white flex items-center justify-center font-bold">
                    1
                  </div>
                  <div className="flex-1">
                    <CardTitle>High-Level Overview</CardTitle>
                    <CardDescription>
                      Grasp the big picture - Advance at 70% comprehension
                    </CardDescription>
                  </div>
                  <CheckCircle2 className="h-5 w-5 text-muted-foreground" />
                </CardHeader>
              </Card>

              {/* Phase 2 */}
              <Card className="hover:border-blue-500 transition-colors">
                <CardHeader className="flex flex-row items-center gap-4">
                  <div className="h-10 w-10 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold">
                    2
                  </div>
                  <div className="flex-1">
                    <CardTitle>Concept Learning</CardTitle>
                    <CardDescription>
                      Deep dive into each concept - Achieve 100% mastery
                    </CardDescription>
                  </div>
                  <CheckCircle2 className="h-5 w-5 text-muted-foreground" />
                </CardHeader>
              </Card>

              {/* Phase 3 */}
              <Card className="hover:border-green-500 transition-colors">
                <CardHeader className="flex flex-row items-center gap-4">
                  <div className="h-10 w-10 rounded-full bg-green-600 text-white flex items-center justify-center font-bold">
                    3
                  </div>
                  <div className="flex-1">
                    <CardTitle>Memorization</CardTitle>
                    <CardDescription>
                      Reinforce with spaced repetition - 2+ successful recalls
                    </CardDescription>
                  </div>
                  <CheckCircle2 className="h-5 w-5 text-muted-foreground" />
                </CardHeader>
              </Card>

              {/* Phase 4 */}
              <Card className="hover:border-orange-500 transition-colors">
                <CardHeader className="flex flex-row items-center gap-4">
                  <div className="h-10 w-10 rounded-full bg-orange-600 text-white flex items-center justify-center font-bold">
                    4
                  </div>
                  <div className="flex-1">
                    <CardTitle>Drawing Connections</CardTitle>
                    <CardDescription>
                      Synthesize knowledge across concepts - Real-world application
                    </CardDescription>
                  </div>
                  <CheckCircle2 className="h-5 w-5 text-muted-foreground" />
                </CardHeader>
              </Card>

              {/* Phase 5 */}
              <Card className="border-2 border-primary shadow-lg">
                <CardHeader className="flex flex-row items-center gap-4">
                  <div className="h-10 w-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center">
                    <Sparkles className="h-5 w-5" />
                  </div>
                  <div className="flex-1">
                    <CardTitle className="flex items-center gap-2">
                      Mastery Complete
                      <Sparkles className="h-4 w-4 text-primary" />
                    </CardTitle>
                    <CardDescription>
                      Full comprehension with long-term retention guaranteed
                    </CardDescription>
                  </div>
                  <CheckCircle2 className="h-5 w-5 text-green-600" />
                </CardHeader>
              </Card>
            </div>
          </div>
        </div>
      </section>

      {/* Social Proof / Use Cases */}
      <section className="py-24 bg-muted/50">
        <div className="container mx-auto px-4">
          <div className="max-w-6xl mx-auto">
            <div className="text-center mb-16">
              <h2 className="text-4xl font-bold mb-4">Trusted by Learners Worldwide</h2>
              <p className="text-xl text-muted-foreground">
                From medical students to software engineers
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-6">
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-3 mb-4">
                    <div className="h-12 w-12 rounded-full bg-gradient-to-br from-violet-400 to-blue-400" />
                    <div>
                      <CardTitle className="text-base">Sarah Chen</CardTitle>
                      <CardDescription>Medical Student</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex gap-1 mb-3">
                    {[1, 2, 3, 4, 5].map((i) => (
                      <Star key={i} className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                    ))}
                  </div>
                  <p className="text-sm text-muted-foreground">
                    "LearnFast turned my dense medical textbooks into interactive courses. I'm
                    retaining 3x more than traditional studying."
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <div className="flex items-center gap-3 mb-4">
                    <div className="h-12 w-12 rounded-full bg-gradient-to-br from-green-400 to-teal-400" />
                    <div>
                      <CardTitle className="text-base">Marcus Rodriguez</CardTitle>
                      <CardDescription>Software Engineer</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex gap-1 mb-3">
                    {[1, 2, 3, 4, 5].map((i) => (
                      <Star key={i} className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                    ))}
                  </div>
                  <p className="text-sm text-muted-foreground">
                    "I paste technical docs and get a structured course instantly. Best way to
                    master new frameworks."
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <div className="flex items-center gap-3 mb-4">
                    <div className="h-12 w-12 rounded-full bg-gradient-to-br from-orange-400 to-red-400" />
                    <div>
                      <CardTitle className="text-base">Priya Patel</CardTitle>
                      <CardDescription>Product Manager</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex gap-1 mb-3">
                    {[1, 2, 3, 4, 5].map((i) => (
                      <Star key={i} className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                    ))}
                  </div>
                  <p className="text-sm text-muted-foreground">
                    "Finally, a way to actually learn from all those PDFs I download. The AI tutor
                    is incredible."
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="py-24 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-violet-600 to-blue-600" />
        <div className="absolute inset-0 bg-grid-white/10 [mask-image:linear-gradient(0deg,white,rgba(255,255,255,0.5))]" />

        <div className="container relative mx-auto px-4">
          <div className="max-w-4xl mx-auto text-center text-white space-y-8">
            <h2 className="text-4xl sm:text-5xl font-bold">
              Ready to Learn Smarter, Not Harder?
            </h2>
            <p className="text-xl text-violet-100">
              Create your first AI-powered course in 60 seconds – completely free
            </p>

            <div className="flex flex-col sm:flex-row gap-4 justify-center pt-4">
              <Button
                asChild
                size="lg"
                variant="secondary"
                className="text-lg px-8 h-12 bg-white text-violet-600 hover:bg-violet-50 group"
              >
                <Link href="/login">
                  Start Learning Free
                  <ArrowRight className="ml-2 h-5 w-5 group-hover:translate-x-1 transition-transform" />
                </Link>
              </Button>
            </div>

            <div className="flex items-center justify-center gap-3 text-sm text-violet-200">
              <span>No credit card required</span>
              <span className="text-violet-400">•</span>
              <span>Free forever</span>
              <span className="text-violet-400">•</span>
              <span>Join 10,000+ learners</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
