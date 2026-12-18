import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

export default function HomePage() {
  return (
    <div className="flex flex-col">
      <section className="relative bg-gradient-to-br from-primary/10 to-primary/5 py-20 lg:py-32">
        <div className="container mx-auto px-4 text-center">
          <h1 className="text-4xl lg:text-6xl font-bold text-foreground mb-6">
            Serving Humanity with Compassion
          </h1>
          <p className="text-xl lg:text-2xl text-muted-foreground mb-8 max-w-3xl mx-auto">
            Kashfudduja Welfare Organization is dedicated to helping those in need through various charitable programs including education, healthcare, and emergency relief.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href="/donate">
              <Button size="lg" className="w-full sm:w-auto px-8">
                Donate Now
              </Button>
            </Link>
            <Link href="/membership/apply">
              <Button size="lg" variant="outline" className="w-full sm:w-auto px-8">
                Become a Member
              </Button>
            </Link>
          </div>
        </div>
      </section>

      <section className="py-16 lg:py-24">
        <div className="container mx-auto px-4">
          <div className="grid md:grid-cols-3 gap-8">
            <Card>
              <CardContent className="p-6 text-center">
                <h3 className="text-xl font-semibold mb-2">General Fund</h3>
                <p className="text-muted-foreground">
                  Support our ongoing operational costs and general charitable activities.
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6 text-center">
                <h3 className="text-xl font-semibold mb-2">Zakat Fund</h3>
                <p className="text-muted-foreground">
                  Your Zakat donations distributed to eligible recipients according to Islamic guidelines.
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6 text-center">
                <h3 className="text-xl font-semibold mb-2">Special Campaigns</h3>
                <p className="text-muted-foreground">
                  Targeted fundraising for specific causes like disaster relief, education, and healthcare.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      <section className="bg-muted/50 py-16 lg:py-24">
        <div className="container mx-auto px-4">
          <h2 className="text-3xl font-bold text-center mb-12">Why Join Us?</h2>
          <div className="grid md:grid-cols-3 gap-8 max-w-4xl mx-auto">
            <div className="text-center p-6">
              <div className="text-4xl mb-4">🤝</div>
              <h3 className="text-xl font-semibold mb-2">Community Impact</h3>
              <p className="text-muted-foreground">Directly contribute to improving lives in your community.</p>
            </div>
            <div className="text-center p-6">
              <div className="text-4xl mb-4">📊</div>
              <h3 className="text-xl font-semibold mb-2">Transparent Finance</h3>
              <p className="text-muted-foreground">Full visibility into how funds are collected and distributed.</p>
            </div>
            <div className="text-center p-6">
              <div className="text-4xl mb-4">📜</div>
              <h3 className="text-xl font-semibold mb-2">Shariah Compliant</h3>
              <p className="text-muted-foreground">Zakat fund managed according to Islamic principles.</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}